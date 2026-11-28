
from functools import wraps

from flask import Blueprint, request, jsonify, session
from werkzeug.security import check_password_hash

from app.database.connection import get_db
from app.extensions import limiter

admin_bp = Blueprint('admin', __name__)


def admin_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if session.get('admin_logged_in') is not True:
            return jsonify(
                success=False,
                message='Admin login required.'
            ), 401

        return function(*args, **kwargs)

    return wrapper


@admin_bp.route('/api/admin/login', methods=['POST'])
@limiter.limit("5 per minute")
def admin_login():
    data = request.get_json(silent=True) or {}

    username = str(data.get('username', '')).strip()
    password = str(data.get('password', ''))

    if not username or not password:
        return jsonify(
            success=False,
            message='Username and password are required.'
        ), 400

    admin = get_db().admins.find_one({'username': username})

    if not admin or not check_password_hash(
        admin.get('password_hash', ''),
        password
    ):
        return jsonify(
            success=False,
            message='Invalid username or password.'
        ), 401

    session.clear()
    session.permanent = True
    session['admin_logged_in'] = True
    session['admin_username'] = username

    return jsonify(
        success=True,
        message='Login successful.'
    )


@admin_bp.route('/api/admin/logout', methods=['POST'])
@admin_required
def admin_logout():
    session.clear()

    return jsonify(
        success=True,
        message='Logged out successfully.'
    )


@admin_bp.route('/api/admin/dashboard')
@admin_required
def dashboard_data():
    db = get_db()

    settings = db.settings.find_one({'key': 'slideshow'}) or {}

    return jsonify(
        success=True,
        total_visitors=db.visitors.count_documents({}),
        total_photos=db.photos.count_documents({}),
        approved_photos=db.photos.count_documents({
            'status': 'approved'
        }),
        duration_seconds=settings.get('duration_seconds', 8)
    )
