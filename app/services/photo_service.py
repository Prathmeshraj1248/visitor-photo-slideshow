import os
import uuid
from PIL import Image, UnidentifiedImageError
from flask import current_app
from werkzeug.utils import secure_filename

FORMAT_EXTENSIONS = {'JPEG': 'jpg', 'PNG': 'png', 'WEBP': 'webp'}


def validate_photo(file):
    if not file or not file.filename:
        raise ValueError('No photo was selected.')
    original = secure_filename(file.filename)
    if '.' not in original:
        raise ValueError('Invalid filename.')
    extension = original.rsplit('.', 1)[1].lower()
    if extension not in current_app.config['ALLOWED_EXTENSIONS']:
        raise ValueError('Only JPG, JPEG, PNG and WebP images are allowed.')
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size <= 0:
        raise ValueError('The selected image is empty.')
    if size > current_app.config['MAX_PHOTO_SIZE']:
        raise ValueError('Each photo must be 5 MB or smaller.')
    try:
        image = Image.open(file)
        image.verify()
        actual_format = image.format
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValueError('The selected file is not a valid image.')
    finally:
        file.seek(0)
    expected = FORMAT_EXTENSIONS.get(actual_format)
    if expected is None or (extension in ('jpg', 'jpeg') and expected != 'jpg') or (extension == 'png' and expected != 'png') or (extension == 'webp' and expected != 'webp'):
        raise ValueError('The image content does not match its file extension.')
    return expected


def save_photo(file):
    extension = validate_photo(file)
    upload_folder = current_app.config['UPLOAD_FOLDER']
    os.makedirs(upload_folder, exist_ok=True)
    filename = f'{uuid.uuid4().hex}.{extension}'
    file_path = os.path.join(upload_folder, filename)
    image = Image.open(file)
    image.load()
    if image.mode not in ('RGB', 'RGBA'):
        image = image.convert('RGB')
    image.save(file_path, format={'jpg': 'JPEG', 'png': 'PNG', 'webp': 'WEBP'}[extension])
    return filename, file_path
