from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, session
from app.database.connection import get_db

settings_bp = Blueprint('settings', __name__)


def require_admin():
    return session.get('admin_logged_in') is True


@settings_bp.route('/api/admin/settings', methods=['GET'])
def get_settings():
    if not require_admin():
        return jsonify(success=False, message='Admin login required.'), 401
    settings = get_db().settings.find_one({'key': 'slideshow'}) or {}
    return jsonify(success=True, duration_seconds=settings.get('duration_seconds', 8),
                   display_order=settings.get('display_order', 'oldest'),
                   auto_play=settings.get('auto_play', True))


@settings_bp.route('/api/admin/settings', methods=['POST'])
def update_settings():
    if not require_admin():
        return jsonify(success=False, message='Admin login required.'), 401
    data = request.get_json(silent=True) or {}
    try:
        duration = int(data.get('duration_seconds', 8))
    except (ValueError, TypeError):
        return jsonify(success=False, message='Duration must be a number.'), 400
    order = data.get('display_order', 'oldest')
    if not 2 <= duration <= 60:
        return jsonify(success=False, message='Duration must be between 2 and 60 seconds.'), 400
    if order not in ('oldest', 'newest', 'random'):
        return jsonify(success=False, message='Invalid photo display order.'), 400
    auto_play = data.get('auto_play', True) is True
    get_db().settings.update_one({'key': 'slideshow'}, {'$set': {
        'duration_seconds': duration, 'display_order': order,
        'auto_play': auto_play, 'updated_at': datetime.now(timezone.utc)
    }}, upsert=True)
    return jsonify(success=True, message='Slideshow settings saved.', duration_seconds=duration,
                   display_order=order, auto_play=auto_play)
