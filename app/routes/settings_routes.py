
from datetime import datetime, timezone

from flask import Blueprint, request, jsonify, session

from app.database.connection import get_db
from app.extensions import socketio


settings_bp = Blueprint('settings', __name__)


def require_admin():
    return session.get('admin_logged_in') is True


@settings_bp.route('/api/admin/settings', methods=['GET'])
def get_settings():
    if not require_admin():
        return jsonify(
            success=False,
            message='Admin login required.'
        ), 401

    settings = get_db().settings.find_one(
        {'key': 'slideshow'}
    ) or {}

    return jsonify(
        success=True,
        duration_seconds=settings.get('duration_seconds', 8),
        display_order=settings.get('display_order', 'oldest'),
        auto_play=settings.get('auto_play', True)
    )


@settings_bp.route('/api/admin/settings', methods=['POST'])
def update_settings():
    if not require_admin():
        return jsonify(
            success=False,
            message='Admin login required.'
        ), 401

    data = request.get_json(silent=True) or {}

    db = get_db()

    existing_settings = db.settings.find_one(
        {'key': 'slideshow'}
    ) or {}

    # Preserve existing values when the request does not include them.
    try:
        duration = int(
            data.get(
                'duration_seconds',
                existing_settings.get('duration_seconds', 8)
            )
        )
    except (ValueError, TypeError):
        return jsonify(
            success=False,
            message='Duration must be a number.'
        ), 400

    if not 2 <= duration <= 60:
        return jsonify(
            success=False,
            message='Duration must be between 2 and 60 seconds.'
        ), 400

    order = data.get(
        'display_order',
        existing_settings.get('display_order', 'oldest')
    )

    if order not in ('oldest', 'newest', 'random'):
        return jsonify(
            success=False,
            message='Invalid photo display order.'
        ), 400

    auto_play = data.get(
        'auto_play',
        existing_settings.get('auto_play', True)
    )

    if not isinstance(auto_play, bool):
        return jsonify(
            success=False,
            message='Auto-play must be true or false.'
        ), 400

    updated_settings = {
        'duration_seconds': duration,
        'display_order': order,
        'auto_play': auto_play,
        'updated_at': datetime.now(timezone.utc)
    }

    db.settings.update_one(
        {'key': 'slideshow'},
        {
            '$set': updated_settings
        },
        upsert=True
    )

    # This event name matches backend.js.
    socketio.emit(
        'slideshow_settings_updated',
        {
            'duration_seconds': duration,
            'display_order': order,
            'auto_play': auto_play
        }
    )

    return jsonify(
        success=True,
        message='Slideshow settings saved successfully.',
        duration_seconds=duration,
        display_order=order,
        auto_play=auto_play
    )
