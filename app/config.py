
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


class Config:
    SECRET_KEY = os.getenv('SECRET_KEY')

    if not SECRET_KEY:
        raise RuntimeError(
            'SECRET_KEY is missing. Set SECRET_KEY in your .env file.'
        )

    MONGO_URI = os.getenv('MONGO_URI', 'mongodb://127.0.0.1:27017/')
    DATABASE_NAME = os.getenv('DATABASE_NAME', 'visitor_photo_slideshow')

    ADMIN_USERNAME = os.getenv('ADMIN_USERNAME', 'admin')
    ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', '')

    UPLOAD_FOLDER = str(
        (BASE_DIR / os.getenv('UPLOAD_FOLDER', 'uploads/photos')).resolve()
    )

    MAX_CONTENT_LENGTH = int(
        os.getenv('MAX_CONTENT_LENGTH', 55 * 1024 * 1024)
    )

    MAX_PHOTO_SIZE = int(
        os.getenv('MAX_PHOTO_SIZE', 5 * 1024 * 1024)
    )

    MAX_PHOTOS_PER_BATCH = int(
        os.getenv('MAX_PHOTOS_PER_BATCH', 10)
    )

    SLIDESHOW_DURATION = int(
        os.getenv('SLIDESHOW_DURATION', 8)
    )

    ALLOWED_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}

    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_COOKIE_SECURE = (
        os.getenv('COOKIE_SECURE', 'false').lower() == 'true'
    )

    PERMANENT_SESSION_LIFETIME = 3600
