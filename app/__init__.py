import os
from flask import Flask, render_template, jsonify, redirect, url_for, session
from werkzeug.security import generate_password_hash
from pymongo.errors import PyMongoError
from app.config import Config
from app.extensions import socketio, csrf, limiter
from app.database.connection import init_database, get_db
from app.routes.visitor_routes import visitor_bp
from app.routes.photo_routes import photo_bp
from app.routes.slideshow_routes import slideshow_bp
from app.routes.admin_routes import admin_bp
from app.routes.settings_routes import settings_bp


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)
    csrf.init_app(app)
    limiter.init_app(app)
    socketio.init_app(app)
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    try:
        with app.app_context():
            db = init_database(app)
            username = app.config['ADMIN_USERNAME']
            password = app.config['ADMIN_PASSWORD']
            if not password:
                raise RuntimeError('Set ADMIN_PASSWORD in your .env file before starting the application.')
            if not db.admins.find_one({'username': username}):
                db.admins.insert_one({'username': username, 'password_hash': generate_password_hash(password)})
            db.settings.update_one({'key': 'slideshow'}, {'$setOnInsert': {
                'duration_seconds': app.config['SLIDESHOW_DURATION'],
                'display_order': 'oldest', 'auto_play': True
            }}, upsert=True)
    except Exception as exc:
        app.logger.exception('Could not initialize MongoDB. Confirm that MongoDB is running and MONGO_URI is correct.')
        raise RuntimeError(f"MongoDB connection/initialization failed: {exc}") from exc

    app.register_blueprint(visitor_bp)
    app.register_blueprint(photo_bp)
    app.register_blueprint(slideshow_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(settings_bp)

    @app.route('/')
    def home():
        return render_template('index.html')

    @app.route('/visitor')
    def visitor_page():
        return render_template('visitor.html')

    @app.route('/upload')
    def upload_page():
        return render_template('upload.html')

    @app.route('/upload-progress')
    def upload_progress_page():
        return render_template('upload_progress.html')

    @app.route('/upload-success')
    def upload_success_page():
        return render_template('upload_success.html')

    @app.route('/slideshow')
    def slideshow_page():
        return render_template('slideshow.html')

    @app.route('/admin/login')
    def admin_login_page():
        if session.get('admin_logged_in'):
            return redirect(url_for('admin_dashboard_page'))
        return render_template('admin_login.html')

    def admin_page(template):
        if not session.get('admin_logged_in'):
            return redirect(url_for('admin_login_page'))
        return render_template(template)

    @app.route('/admin/dashboard')
    def admin_dashboard_page():
        return admin_page('admin_dashboard.html')

    @app.route('/admin/photos')
    def admin_photos_page():
        return admin_page('photo_management.html')

    @app.route('/admin/settings')
    def admin_settings_page():
        return admin_page('slideshow_settings.html')

    @app.errorhandler(413)
    def file_too_large(error):
        return jsonify(success=False, message='Upload too large. Maximum is 10 photos, 5 MB each.'), 413

    @app.errorhandler(404)
    def not_found(error):
        if app.accept_mimetypes.best == 'application/json':
            return jsonify(success=False, message='Not found.'), 404
        return 'Page not found', 404

    return app
