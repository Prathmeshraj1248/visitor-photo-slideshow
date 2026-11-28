import re
from datetime import datetime, timezone
from pymongo.errors import DuplicateKeyError
from flask import Blueprint, request, jsonify
from app.database.connection import get_db

visitor_bp = Blueprint('visitor', __name__)


@visitor_bp.route('/api/visitors/register', methods=['POST'])
def register_visitor():
    data = request.get_json(silent=True) or {}
    name = str(data.get('name', '')).strip()
    phone = re.sub(r'[^0-9]', '', str(data.get('phone', '')))
    if len(name) < 2 or len(name) > 80:
        return jsonify(success=False, message='Enter a name between 2 and 80 characters.'), 400
    if not re.fullmatch(r'[6-9]\d{9}', phone):
        return jsonify(success=False, message='Enter a valid 10-digit Indian mobile number.'), 400

    db = get_db()
    now = datetime.now(timezone.utc)
    visitor = db.visitors.find_one({'phone': phone})
    if visitor:
        db.visitors.update_one({'_id': visitor['_id']}, {'$set': {'name': name, 'last_seen': now}})
        return jsonify(success=True, visitor_id=str(visitor['_id']), returning_visitor=True,
                       previous_photo_count=db.photos.count_documents({'visitor_id': visitor['_id'], 'status': 'approved'}),
                       message='Welcome back! Your previous photos will be included.'), 200
    try:
        result = db.visitors.insert_one({'name': name, 'phone': phone, 'created_at': now, 'last_seen': now})
        return jsonify(success=True, visitor_id=str(result.inserted_id), returning_visitor=False,
                       previous_photo_count=0, message='Visitor registered successfully.'), 201
    except DuplicateKeyError:
        visitor = db.visitors.find_one({'phone': phone})
        db.visitors.update_one({'_id': visitor['_id']}, {'$set': {'name': name, 'last_seen': now}})
        return jsonify(success=True, visitor_id=str(visitor['_id']), returning_visitor=True,
                       previous_photo_count=db.photos.count_documents({'visitor_id': visitor['_id'], 'status': 'approved'}),
                       message='Welcome back!'), 200
