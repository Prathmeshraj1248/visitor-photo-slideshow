# Architecture — VisitorMoments

## 1. Stack choice

| Component | Selected technology | Purpose |
|---|---|---|
| User interface | HTML, CSS, vanilla JavaScript | Visitor pages, upload UI, admin pages, and slideshow screen |
| Application server | Python Flask | Routes, sessions, validation, and application logic |
| Database | MongoDB / PyMongo | Visitor records, photo metadata, consent records, admin account, and settings |
| Live communication | Flask-SocketIO | Notify the slideshow when new photos or settings are available |
| Image processing | Pillow | Inspect and validate uploaded image content and re-encode saved images |
| CSRF protection | Flask-WTF | Protect state-changing form/API requests |
| Rate limiting | Flask-Limiter | Apply request limits |
| Environment configuration | python-dotenv | Load local environment variables |
| Automated test framework | pytest | Test support included in project dependencies |

The stack uses Python/Flask and vanilla JavaScript. PHP and Node.js are not part of the described application stack.

## 2. High-level component diagram

```mermaid
flowchart TD
    V[Visitor browser] -->|HTTP / HTTPS| F[Flask application]
    A[Admin browser] -->|HTTP / HTTPS| F
    TV[TV or computer slideshow] -->|HTTP / HTTPS| F

    F --> VR[Visitor routes]
    F --> PR[Photo routes]
    F --> SR[Slideshow routes]
    F --> AR[Admin routes]
    F --> SET[Settings routes]

    VR --> DB[(MongoDB)]
    PR --> PS[Photo service]
    PS --> UP[(Local upload directory)]
    PR --> DB
    SR --> DB
    SR --> UP
    AR --> DB
    SET --> DB

    PR -->|new photos event| SIO[Flask-SocketIO]
    SET -->|settings event| SIO
    SIO --> TV
```

## 3. Main request flows

### Visitor registration

1. Visitor enters a name and phone number.
2. The visitor route validates the input.
3. MongoDB is queried using the phone number.
4. If a matching visitor exists, the existing visitor record is updated and the visitor is treated as returning.
5. Otherwise, a new visitor record is created.
6. The browser receives the visitor identifier and registration result.

### Photo upload

1. The visitor selects one or more images.
2. Frontend JavaScript checks the selected file count, MIME type, file size, and consent checkbox.
3. The browser sends the files and visitor identifier to the upload API.
4. The backend checks the visitor, consent, batch size, file size, extension, and actual image content.
5. The photo service generates a unique filename and saves the validated image.
6. MongoDB stores photo metadata and consent information.
7. The application emits a Socket.IO event so the slideshow can refresh its queue.

### Slideshow

1. The slideshow page requests the current eligible photo queue and settings.
2. The server returns photo URLs, visitor names, slide duration, order, and autoplay setting.
3. The browser displays the photos in sequence.
4. Socket.IO events and periodic refresh allow the browser to discover new uploads or setting changes.
5. Missing image files are intended to be skipped so other photos can continue displaying.

### Admin operations

1. The administrator signs in.
2. The server checks the stored password hash and creates an authenticated session.
3. Admin-only routes provide dashboard data, photo management, and slideshow settings.
4. Photo removal or consent withdrawal updates the database and notifies the slideshow to refresh.

## 4. MongoDB data model

The following describes the collections and fields visible in the implementation shared during development. Exact optional fields may vary with the final route code.

### `visitors`

| Field | Purpose |
|---|---|
| `_id` | MongoDB visitor identifier |
| `name` | Visitor's name |
| `phone` | Phone number used for returning-visitor lookup; unique index |
| `created_at` | Registration timestamp, if stored by the route |
| `last_seen` | Most recent registration/lookup timestamp |

### `photos`

| Field | Purpose |
|---|---|
| `_id` | Photo record identifier |
| `visitor_id` | Reference to the visitor |
| `filename` | Generated image filename |
| `status` | Photo review/display status, such as `approved` |
| `consent_given` | Current consent flag on the photo record |
| `created_at` | Upload timestamp |

### `consents`

| Field | Purpose |
|---|---|
| `_id` | Consent record identifier |
| `photo_id` | Related photo identifier |
| `consent_given` | Whether consent is active |
| `withdrawn_at` | Withdrawal timestamp when applicable |

### `admins`

| Field | Purpose |
|---|---|
| `_id` | Admin record identifier |
| `username` | Admin username |
| `password_hash` | Hashed admin password |

### `settings`

| Field | Purpose |
|---|---|
| `_id` | MongoDB record identifier |
| `key` | Settings document key; slideshow settings use `slideshow` |
| `duration_seconds` | Duration of each slide |
| `display_order` | `oldest`, `newest`, or `random` |
| `auto_play` | Whether automatic slideshow playback is enabled |

## 5. Important indexes

The shared database initialization code creates:

- A unique index on `visitors.phone`.
- A compound index on `photos(visitor_id, created_at)`.
- A compound index on `photos(status, created_at)`.
- An index on `consents.photo_id`.
- A unique index on `settings.key`.

## 6. File storage

Image files are saved under the configured `UPLOAD_FOLDER`. MongoDB stores the file metadata and generated filename. The upload directory and MongoDB database must both be backed up. A production deployment must use persistent storage and must not rely on an ephemeral application filesystem.
