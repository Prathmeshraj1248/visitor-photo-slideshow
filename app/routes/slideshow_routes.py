
import os
import random

from flask import Blueprint, jsonify, send_from_directory, current_app
from app.database.connection import get_db

slideshow_bp = Blueprint('slideshow', __name__)


@slideshow_bp.route('/api/slideshow/photos', methods=['GET'])
def get_slideshow_photos():
    """
    Return eligible photos for the live slideshow.

    Only approved photos with recorded public-display consent
    and existing image files are included.
    """

    db = get_db()

    # Get slideshow settings from MongoDB.
    settings = db.settings.find_one({'key': 'slideshow'}) or {}

    duration = settings.get('duration_seconds', 8)
    order = settings.get('display_order', 'oldest')
    auto_play = settings.get('auto_play', True)

    # Validate settings before using them.
    try:
        duration = int(duration)
    except (ValueError, TypeError):
        duration = 8

    if not 2 <= duration <= 60:
        duration = 8

    if order not in ('oldest', 'newest', 'random'):
        order = 'oldest'

    if not isinstance(auto_play, bool):
        auto_play = True

    # Determine photo sorting order.
    sort_direction = -1 if order == 'newest' else 1

    photo_records = list(
        db.photos.find({
            'status': 'approved'
        }).sort('created_at', sort_direction)
    )

    # Return an empty queue when there are no approved photos.
    if not photo_records:
        return jsonify(
            success=True,
            duration_seconds=duration,
            display_order=order,
            auto_play=auto_play,
            photos=[]
        )

    # Get photo IDs.
    photo_ids = [
        photo['_id']
        for photo in photo_records
    ]

    # Find photos with recorded consent.
    consented_ids = {
        consent['photo_id']
        for consent in db.consents.find(
            {
                'photo_id': {'$in': photo_ids},
                'consent_given': True
            },
            {
                'photo_id': 1
            }
        )
    }

    output = []

    upload_folder = current_app.config['UPLOAD_FOLDER']

    # Prepare eligible photos.
    for photo in photo_records:

        # Skip photos without consent.
        if photo['_id'] not in consented_ids:
            continue

        filename = os.path.basename(
            photo.get('filename', '')
        )

        # Protect against unsafe filenames.
        if not filename or filename != photo.get('filename'):
            continue

        file_path = os.path.join(
            upload_folder,
            filename
        )

        # Skip missing files.
        if not os.path.isfile(file_path):
            current_app.logger.warning(
                'Skipping slideshow photo %s because its file is missing.',
                photo['_id']
            )
            continue

        # Find the visitor who uploaded the photo.
        visitor = db.visitors.find_one(
            {
                '_id': photo['visitor_id']
            },
            {
                'name': 1
            }
        )

        if not visitor:
            continue

        output.append({
            'photo_id': str(photo['_id']),
            'image_url': f'/media/{filename}',
            'visitor_name': visitor.get(
                'name',
                'Visitor'
            )
        })

    # Shuffle photos if random order is selected.
    if order == 'random':
        random.shuffle(output)

    # Return photos and slideshow settings.
    return jsonify(
        success=True,
        duration_seconds=duration,
        display_order=order,
        auto_play=auto_play,
        photos=output
    )



@slideshow_bp.route('/media/<path:filename>', methods=['GET'])
def serve_photo(filename):
    """Serve only approved photos with active display consent."""

    safe_name = os.path.basename(filename)

    if safe_name != filename or '..' in safe_name:
        return jsonify(
            success=False,
            message='Invalid filename.'
        ), 400

    db = get_db()

    photo = db.photos.find_one({
        'filename': safe_name,
        'status': 'approved'
    })

    if not photo:
        return jsonify(
            success=False,
            message='Photo not available.'
        ), 404

    consent = db.consents.find_one({
        'photo_id': photo['_id'],
        'consent_given': True
    })

    if not consent:
        return jsonify(
            success=False,
            message='Photo display consent is not active.'
        ), 404

    response = send_from_directory(
        current_app.config['UPLOAD_FOLDER'],
        safe_name,
        as_attachment=False,
        conditional=True
    )

    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Cache-Control'] = 'no-store'

    return response
