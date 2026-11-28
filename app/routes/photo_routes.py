import os
from datetime import datetime, timezone
from bson import ObjectId
from flask import Blueprint, request, jsonify, current_app, session
from app.database.connection import get_db
from app.services.photo_service import save_photo
from app.extensions import socketio
from functools import wraps

photo_bp = Blueprint('photos', __name__)


def photo_admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return jsonify(success=False, message='Admin login required.'), 401
        return fn(*args, **kwargs)
    return wrapper


@photo_bp.route('/api/photos/upload', methods=['POST'])
def upload_photos():
    visitor_id = request.form.get('visitor_id', '').strip()
    if not ObjectId.is_valid(visitor_id):
        return jsonify(success=False, message='Invalid visitor. Please register again.'), 400
    if request.form.get('consent', '').lower() != 'true':
        return jsonify(success=False, message='Consent is required before uploading.'), 400
    files = [f for f in request.files.getlist('photos') if f and f.filename]
    if not files:
        return jsonify(success=False, message='Please select at least one photo.'), 400
    if len(files) > current_app.config['MAX_PHOTOS_PER_BATCH']:
        return jsonify(success=False, message=f"You can upload a maximum of {current_app.config['MAX_PHOTOS_PER_BATCH']} photos at once."), 400
    db = get_db()
    visitor_oid = ObjectId(visitor_id)
    visitor = db.visitors.find_one({'_id': visitor_oid})
    if not visitor:
        return jsonify(success=False, message='Visitor not found. Please register again.'), 404

    saved_paths, inserted_ids, results = [], [], []
    now = datetime.now(timezone.utc)
    try:
        for file in files:
            filename, path = save_photo(file)
            saved_paths.append(path)
            inserted = db.photos.insert_one({
                'visitor_id': visitor_oid, 'filename': filename,
                'original_name': file.filename[:255], 'created_at': now,
                'status': 'approved', 'displayed': False,
            })
            inserted_ids.append(inserted.inserted_id)
            db.consents.insert_one({'visitor_id': visitor_oid, 'photo_id': inserted.inserted_id,
                                    'consent_given': True, 'consent_date': now})
            results.append({'photo_id': str(inserted.inserted_id), 'filename': filename})
    except ValueError as exc:
        for path in saved_paths:
            if os.path.exists(path): os.remove(path)
        if inserted_ids:
            db.photos.delete_many({'_id': {'$in': inserted_ids}})
            db.consents.delete_many({'photo_id': {'$in': inserted_ids}})
        return jsonify(success=False, message=str(exc)), 400
    except Exception:
        for path in saved_paths:
            if os.path.exists(path): os.remove(path)
        if inserted_ids:
            db.photos.delete_many({'_id': {'$in': inserted_ids}})
            db.consents.delete_many({'photo_id': {'$in': inserted_ids}})
        current_app.logger.exception('Photo batch upload failed')
        return jsonify(success=False, message='Upload failed. Please try again.'), 500

    socketio.emit('new_photos_available', {'count': len(results)})
    return jsonify(success=True, message='Photos uploaded successfully.', uploaded_count=len(results), photos=results), 201


@photo_bp.route('/api/admin/photos')
@photo_admin_required
def admin_list_photos():
    db = get_db()
    result = []
    for photo in db.photos.find().sort('created_at', -1):
        visitor = db.visitors.find_one({'_id': photo['visitor_id']})
        consent = db.consents.find_one({'photo_id': photo['_id'], 'consent_given': True})
        result.append({'photo_id': str(photo['_id']), 'filename': photo['filename'],
                       'image_url': f"/media/{photo['filename']}",
                       'visitor_name': visitor.get('name', 'Unknown') if visitor else 'Unknown',
                       'phone': visitor.get('phone', '') if visitor else '',
                       'status': photo.get('status', 'approved'),
                       'consent': bool(consent),
                       'created_at': photo['created_at'].isoformat()})
    return jsonify(success=True, photos=result)


@photo_bp.route('/api/admin/photos/<photo_id>/remove', methods=['POST'])
@photo_admin_required
def remove_photo(photo_id):
    if not ObjectId.is_valid(photo_id):
        return jsonify(success=False, message='Invalid photo ID.'), 400
    db = get_db()
    oid = ObjectId(photo_id)
    photo = db.photos.find_one({'_id': oid})
    if not photo:
        return jsonify(success=False, message='Photo not found.'), 404
    db.photos.delete_one({'_id': oid})
    db.consents.delete_many({'photo_id': oid})
    path = os.path.join(current_app.config['UPLOAD_FOLDER'], os.path.basename(photo['filename']))
    if os.path.isfile(path): os.remove(path)
    socketio.emit('new_photos_available', {'count': 0})
    return jsonify(success=True, message='Photo permanently removed.')
