
import os
from datetime import datetime, timezone
from functools import wraps

from bson import ObjectId
from flask import Blueprint, request, jsonify, current_app, session

from app.database.connection import get_db
from app.services.photo_service import save_photo
from app.extensions import socketio


photo_bp = Blueprint('photos', __name__)


def photo_admin_required(fn):
    """Require an authenticated admin."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return jsonify(
                success=False,
                message='Admin login required.'
            ), 401

        return fn(*args, **kwargs)

    return wrapper


@photo_bp.route('/api/photos/upload', methods=['POST'])
def upload_photos():
    """Upload visitor photos after receiving display consent."""

    visitor_id = request.form.get('visitor_id', '').strip()

    if not ObjectId.is_valid(visitor_id):
        return jsonify(
            success=False,
            message='Invalid visitor. Please register again.'
        ), 400

    if request.form.get('consent', '').lower() != 'true':
        return jsonify(
            success=False,
            message='Consent is required before uploading.'
        ), 400

    files = [
        f for f in request.files.getlist('photos')
        if f and f.filename
    ]

    if not files:
        return jsonify(
            success=False,
            message='Please select at least one photo.'
        ), 400

    max_photos = current_app.config['MAX_PHOTOS_PER_BATCH']

    if len(files) > max_photos:
        return jsonify(
            success=False,
            message=f'You can upload a maximum of {max_photos} photos at once.'
        ), 400

    db = get_db()
    visitor_oid = ObjectId(visitor_id)

    visitor = db.visitors.find_one({'_id': visitor_oid})

    if not visitor:
        return jsonify(
            success=False,
            message='Visitor not found. Please register again.'
        ), 404

    saved_paths = []
    inserted_ids = []
    results = []

    now = datetime.now(timezone.utc)

    try:
        for file in files:
            filename, path = save_photo(file)
            saved_paths.append(path)

            inserted = db.photos.insert_one({
                'visitor_id': visitor_oid,
                'filename': filename,
                'original_name': file.filename[:255],
                'created_at': now,
                'status': 'approved',
                'displayed': False,
                'consent_given': True
            })

            inserted_ids.append(inserted.inserted_id)

            db.consents.insert_one({
                'visitor_id': visitor_oid,
                'photo_id': inserted.inserted_id,
                'consent_given': True,
                'consent_date': now
            })

            results.append({
                'photo_id': str(inserted.inserted_id),
                'filename': filename
            })

    except ValueError as exc:
        for path in saved_paths:
            if os.path.exists(path):
                os.remove(path)

        if inserted_ids:
            db.photos.delete_many({
                '_id': {'$in': inserted_ids}
            })
            db.consents.delete_many({
                'photo_id': {'$in': inserted_ids}
            })

        return jsonify(success=False, message=str(exc)), 400

    except Exception:
        for path in saved_paths:
            if os.path.exists(path):
                os.remove(path)

        if inserted_ids:
            db.photos.delete_many({
                '_id': {'$in': inserted_ids}
            })
            db.consents.delete_many({
                'photo_id': {'$in': inserted_ids}
            })

        current_app.logger.exception('Photo batch upload failed')

        return jsonify(
            success=False,
            message='Upload failed. Please try again.'
        ), 500

    socketio.emit(
        'new_photos_available',
        {'count': len(results)}
    )

    return jsonify(
        success=True,
        message='Photos uploaded successfully.',
        uploaded_count=len(results),
        photos=results
    ), 201


@photo_bp.route('/api/admin/photos')
@photo_admin_required
def admin_list_photos():
    """Return uploaded photos for admin management."""

    db = get_db()
    result = []

    for photo in db.photos.find().sort('created_at', -1):
        visitor = db.visitors.find_one({
            '_id': photo['visitor_id']
        })

        consent = db.consents.find_one({
            'photo_id': photo['_id'],
            'consent_given': True
        })

        result.append({
            'photo_id': str(photo['_id']),
            'filename': photo['filename'],
            'image_url': f"/media/{photo['filename']}",
            'visitor_name': visitor.get('name', 'Unknown') if visitor else 'Unknown',
            'phone': visitor.get('phone', '') if visitor else '',
            'status': photo.get('status', 'approved'),
            'consent': bool(consent),
            'created_at': photo['created_at'].isoformat()
        })

    return jsonify(success=True, photos=result)


@photo_bp.route(
    '/api/admin/photos/<photo_id>/withdraw-consent',
    methods=['POST']
)
@photo_admin_required
def withdraw_photo_consent(photo_id):
    """
    Withdraw public-display consent for an existing photo.

    The photo remains stored, but is excluded from the public slideshow.
    """

    if not ObjectId.is_valid(photo_id):
        return jsonify(
            success=False,
            message='Invalid photo ID.'
        ), 400

    db = get_db()
    photo_oid = ObjectId(photo_id)

    photo = db.photos.find_one({'_id': photo_oid})

    if not photo:
        return jsonify(
            success=False,
            message='Photo not found.'
        ), 404

    now = datetime.now(timezone.utc)

    # Set every consent record for this photo to false.
    consent_result = db.consents.update_many(
        {'photo_id': photo_oid},
        {
            '$set': {
                'consent_given': False,
                'withdrawn_at': now
            }
        }
    )

    # Create a withdrawal record if no consent record existed.
    if consent_result.matched_count == 0:
        db.consents.insert_one({
            'visitor_id': photo['visitor_id'],
            'photo_id': photo_oid,
            'consent_given': False,
            'consent_date': photo.get('created_at', now),
            'withdrawn_at': now
        })

    # Keep the photo record but make it ineligible for public display.
    db.photos.update_one(
        {'_id': photo_oid},
        {
            '$set': {
                'consent_given': False,
                'consent_withdrawn_at': now
            }
        }
    )

    # Notify connected slideshow screens to refresh their queues.
    socketio.emit(
        'new_photos_available',
        {'count': 0}
    )

    return jsonify(
        success=True,
        message='Photo display consent withdrawn successfully. The photo will no longer appear in the public slideshow.',
        photo_id=photo_id
    )


@photo_bp.route(
    '/api/admin/photos/<photo_id>/remove',
    methods=['POST']
)
@photo_admin_required
def remove_photo(photo_id):
    """Permanently delete a photo and its consent records."""

    if not ObjectId.is_valid(photo_id):
        return jsonify(
            success=False,
            message='Invalid photo ID.'
        ), 400

    db = get_db()
    oid = ObjectId(photo_id)

    photo = db.photos.find_one({'_id': oid})

    if not photo:
        return jsonify(
            success=False,
            message='Photo not found.'
        ), 404

    db.photos.delete_one({'_id': oid})
    db.consents.delete_many({'photo_id': oid})

    filename = os.path.basename(photo['filename'])

    path = os.path.join(
        current_app.config['UPLOAD_FOLDER'],
        filename
    )

    if os.path.isfile(path):
        os.remove(path)

    socketio.emit(
        'new_photos_available',
        {'count': 0}
    )

    return jsonify(
        success=True,
        message='Photo permanently removed.'
    )
