# VisitorMoments — Visitor Photo Slideshow

## Overview

VisitorMoments is a web application that allows a visitor to register their name and phone number, provide consent, and upload photos. Uploaded photos are added to a slideshow that can be displayed on a TV or computer. When a returning visitor uses the same phone number, their previously uploaded eligible photos can also appear in the slideshow.

## Main features

- Visitor registration using name and phone number.
- Returning-visitor lookup using the phone number supplied during registration.
- Multiple-photo upload with client-side and server-side validation.
- Consent required before photos can be uploaded for public display.
- Live slideshow updates using Flask-SocketIO.
- Configurable slideshow duration, display order, and autoplay setting.
- Admin login, dashboard, photo review/management, and slideshow settings.
- MongoDB storage for visitor, photo, consent, admin, and settings data.
- Local file storage for uploaded images.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, Flask |
| Database | MongoDB with PyMongo |
| Live updates | Flask-SocketIO |
| Image validation and processing | Pillow |
| Form/request protection | Flask-WTF CSRF |
| Rate limiting | Flask-Limiter |
| Configuration | python-dotenv |
| Testing dependency | pytest |

The frontend uses vanilla JavaScript; Node.js and PHP are not required by this implementation.

## Requirements

- Python 3.10 or a compatible newer Python version.
- MongoDB running locally or a reachable MongoDB instance.
- Git (for repository work).
- A modern browser.

## Setup on Windows

Open Command Prompt or PowerShell and move into the project directory:

```powershell
cd C:\xampp\htdocs\visitor-photo-slideshow
```

Create and activate a virtual environment:

```powershell
python -m venv .venv
.venv\Scripts\activate
```

Install dependencies:

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Create the local environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set a unique secret key and a strong admin password. Do not commit `.env` to GitHub.

Make sure MongoDB is running and that `MONGO_URI` points to the correct MongoDB instance.

Start the application:

```powershell
python run.py
```

Open the application:

- Visitor home page: `http://127.0.0.1:5000/`
- Visitor registration: `http://127.0.0.1:5000/visitor`
- TV/computer slideshow: `http://127.0.0.1:5000/slideshow`
- Admin login: `http://127.0.0.1:5000/admin/login`

The first application startup creates the admin account if it does not already exist. The password is taken from `ADMIN_PASSWORD` when that account is first created. If an admin account already exists, changing `.env` alone does not automatically replace its stored password hash.

## Configuration

See `.env.example` for the supported configuration variables. Important settings include:

- `SECRET_KEY`: Flask session and CSRF signing secret.
- `MONGO_URI`: MongoDB connection string.
- `DATABASE_NAME`: database name.
- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: initial admin credentials.
- `UPLOAD_FOLDER`: local directory for uploaded images.
- `MAX_PHOTO_SIZE`: maximum size of one image in bytes.
- `MAX_PHOTOS_PER_BATCH`: maximum number of images per upload.
- `SLIDESHOW_DURATION`: default slide duration in seconds.

## Upload and privacy behavior

The implementation validates file extension, file size, and image content on the server. The current upload rules are JPG/JPEG, PNG, and WebP; up to 5 MB per image and up to 10 images per batch. A visitor must check the consent option before uploading.

Visitor matching is based on the phone number entered at registration. Unless an OTP or other verification feature is added, this is a lookup mechanism and does not prove ownership of that phone number.

Uploaded image files are stored locally, while their metadata is stored in MongoDB. A deployment must therefore provide persistent storage for the upload directory and backups for both the files and database.

## Tests

See [`TEST_PLAN.md`](TEST_PLAN.md) for the manual test plan and the distinction between checks reported by the developer and checks that still require independent execution.

## Deployment

No deployed URL is currently documented. Before public deployment:

1. Use HTTPS.
2. Set a strong, unique `SECRET_KEY` and admin password.
3. Configure secure session cookies for HTTPS.
4. Use a production WSGI/Socket.IO deployment configuration rather than Flask's development server.
5. Use persistent storage for uploaded files.
6. Restrict database network access and back up MongoDB and uploaded files.
7. Confirm that direct image delivery checks the photo's current consent status.

## Project structure

The application is organized into Flask route modules, services, templates, static assets, database connection code, and tests. Refer to `ARCHITECTURE.md` for the component diagram and data model.
