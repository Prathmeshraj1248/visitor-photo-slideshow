# Visitor Photo Slideshow

A Flask and MongoDB application where visitors register with their name and mobile number, upload photos after giving consent, and have approved photos displayed on a public slideshow. Returning visitors are matched by phone number so their earlier approved photos remain part of the slideshow.

## Technology Stack

- Frontend: HTML5, CSS3, Vanilla JavaScript
- Backend: Python Flask
- Database: MongoDB with PyMongo
- Real-time updates: Flask-SocketIO
- Image validation and processing: Pillow
- Security: Flask sessions, password hashing, CSRF protection, and rate limiting

See `START_HERE.txt` for local setup and run instructions. Copy `.env.example` to `.env` and configure your own secret key and admin password before starting the application. Never commit `.env` to GitHub.

This README is a development-stage overview. Complete assignment documentation and test results should be finalized after the full project is demonstrated and verified in its target environment.
