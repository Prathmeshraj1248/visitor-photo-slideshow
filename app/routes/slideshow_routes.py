import os
from flask import Blueprint, jsonify, send_from_directory, current_app
from app.database.connection import get_db

slideshow_bp = Blueprint('slideshow', __name__)


@slideshow_bp.route('/api/slideshow/photos')
def get_slideshow_photos():
    db = get_db()
    settings = db.settings.find_one({'key': 'slideshow'}) or {}
    query = {'status': 'approved'}
    order = settings.get('display_order', 'oldest')
    sort = [('created_at', -1 if order == 'newest' else 1)]
    photos_cursor = db.photos.find(query).sort(sort)
    photos = list(photos_cursor)
    if order == 'random':
        import random
        random.shuffle(photos)
    output = []
    for photo in photos:
        visitor = db.visitors.find_one({'_id': photo['visitor_id']})
        filename = os.path.basename(photo.get('filename', ''))
        if visitor and filename and os.path.isfile(os.path.join(current_app.config['UPLOAD_FOLDER'], filename)):
            output.append({'photo_id': str(photo['_id']), 'image_url': f'/media/{filename}',
                           'visitor_name': visitor.get('name', 'Visitor')})
    return jsonify(success=True, duration_seconds=settings.get('duration_seconds', 8),
                   auto_play=settings.get('auto_play', True), photos=output)


@slideshow_bp.route('/media/<path:filename>')
def serve_photo(filename):
    safe_name = os.path.basename(filename)
    if safe_name != filename or '..' in safe_name:
        return jsonify(success=False, message='Invalid filename.'), 400
    return send_from_directory(current_app.config['UPLOAD_FOLDER'], safe_name, as_attachment=False)
