# Architecture — Visitor Photo Slideshow

## 1. Document status

- Project: Visitor Photo Slideshow
- Status: Architecture proposal for the academic assignment
- Backend: Python + Flask
- Database: MongoDB
- Image storage: Local server filesystem
- Frontend: HTML, CSS and vanilla JavaScript

This document describes the planned design. A design decision is not evidence that a feature has already been implemented or tested. Update this document if the implementation changes.

## 2. Project overview

The application allows a visitor to provide their name and photos. After a photo has been uploaded successfully, validated and covered by the required public-display consent, it becomes eligible for display in a slideshow on a smart TV or computer.

When a visitor returns, the application identifies the existing visitor record using their phone number and can include their earlier photos that remain eligible for public display.

The application has two main user experiences:

1. Visitor experience: identify the visitor, obtain consent, upload photos and receive upload feedback.
2. Slideshow and administrator experience: show eligible photos on a display and allow an authorized administrator to configure slideshow settings and manage photos.

## 3. Requirements from the assignment

The assignment explicitly requires:

- Ask each visitor for their name and photos.
- Display a photo in a slideshow as soon as its upload completes, for a specific duration.
- Include a returning visitor's previous photos in the slideshow.
- Document every assumption made to fill gaps in `ASSUMPTIONS.md`.
- Address returning-visitor identification.
- Address privacy and consent because photos are displayed publicly.
- Address file validation, upload size limits and simultaneous uploads.
- Provide `README.md`, `ASSUMPTIONS.md`, `AI_LOG.md`, `ARCHITECTURE.md`, tests or a documented manual test plan, `.env.example`, and meaningful Git commit history.
- Submit one public GitHub repository that is accessible without login.

The assignment does not prescribe a programming language, framework, database, exact upload limits, image formats, authentication method or slideshow ordering. Those are project design decisions and must be recorded as assumptions.

## 4. Selected technology stack

| Layer | Technology | Reason for selection |
|---|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript | Suitable for a browser-based visitor interface and full-screen slideshow without adding a frontend framework requirement. |
| Backend | Python with Flask | Lightweight Python web framework suitable for a small academic web application and API endpoints. |
| Database | MongoDB | Document database suitable for visitor, photo metadata, consent and settings documents. |
| MongoDB driver | PyMongo | Python driver used by Flask to communicate with MongoDB. |
| Real-time updates | Flask-SocketIO | Allows the backend to notify connected slideshow displays when a new eligible photo is available. |
| Image processing | Pillow | Used to inspect and process uploaded image files, such as normalizing orientation. |
| Upload handling | Flask/Werkzeug | Handles incoming multipart file uploads and request limits. |
| Admin authentication | Flask sessions and password hashing | Provides a login session for protected administrator pages. Passwords must be stored as hashes, not plain text. |
| Configuration | python-dotenv | Loads local configuration from environment variables. |
| CSRF protection | Flask-WTF | Provides CSRF protection for applicable form submissions. |
| Rate limiting | Flask-Limiter | Helps limit repeated requests to sensitive endpoints. |
| Testing | pytest and Playwright | pytest for backend tests and Playwright for browser-level tests. |
| Version control | Git and GitHub | Tracks project changes and provides the public submission repository. |

### Image storage decision

Actual image files will be stored on the server's local filesystem under `uploads/photos/`. MongoDB will store metadata and the relative storage path, not the image binary itself.

The deployment environment must provide persistent disk storage. If the application is deployed on a platform with temporary filesystems, local uploads may disappear after a restart or redeployment; such a platform is unsuitable unless persistent storage is configured.

## 5. High-level architecture

```mermaid
flowchart TD
    V[Visitor Browser] -->|HTTPS requests and photo uploads| F[Python Flask Application]
    A[Administrator Browser] -->|Login and settings requests| F
    TV[TV or Computer Slideshow Browser] -->|Fetch eligible photos| F
    F -->|Read and write documents| M[(MongoDB)]
    F -->|Save and serve image files| S[(Local Photo Storage)]
    F -->|New-photo and queue-update events| SO[Flask-SocketIO]
    SO --> TV
```

### Component responsibilities

- Visitor browser: collects visitor details, consent and photo files; displays upload status.
- Administrator browser: provides protected access to photo management and slideshow settings.
- Slideshow browser: requests eligible photos and listens for real-time queue updates.
- Flask application: validates requests, applies business rules, coordinates database and file operations, and serves application pages and APIs.
- MongoDB: stores visitor records, photo metadata, consent records, administrator records and settings.
- Local photo storage: stores the original or processed image files.
- Flask-SocketIO: notifies connected slideshow clients about newly eligible photos or queue changes.

## 6. Data model and MongoDB collections

The design uses separate collections and ObjectId references. The examples below are illustrative document shapes; actual BSON ObjectId and UTC date values should be used in the implementation.

### 6.1 `visitors`

Purpose: one record per identified visitor.

Example:

```json
{
  "_id": "ObjectId",
  "name": "Example Visitor",
  "phone": "9876543210",
  "created_at": "UTC datetime",
  "last_visit_at": "UTC datetime",
  "is_active": true
}
```

Rules:
- Normalize phone numbers before lookup and storage.
- Create a unique index on the normalized phone field.
- If the phone already exists, use the existing visitor record rather than creating a duplicate.
- A phone number is an application lookup identifier; by itself it does not prove the person's identity.

### 6.2 `photos`

Purpose: store metadata for each uploaded photo.

Example:

```json
{
  "_id": "ObjectId",
  "visitor_id": "ObjectId reference to visitors",
  "original_filename": "family.jpg",
  "stored_filename": "generated-unique-name.jpg",
  "storage_path": "uploads/photos/generated-unique-name.jpg",
  "mime_type": "image/jpeg",
  "size_bytes": 2048000,
  "upload_status": "completed",
  "display_status": "eligible",
  "uploaded_at": "UTC datetime",
  "deleted_at": null
}
```

Suggested status meanings:
- `upload_status`: `pending`, `completed` or `failed`.
- `display_status`: `awaiting_consent`, `eligible`, `withdrawn`, `removed` or `rejected`.

The implementation must enforce the consent check before setting a photo to `eligible`. Upload completion alone must never make a photo public.

### 6.3 `consents`

Purpose: keep a record of public-display consent for each photo.

Example:

```json
{
  "_id": "ObjectId",
  "visitor_id": "ObjectId reference to visitors",
  "photo_id": "ObjectId reference to photos",
  "consent_given": true,
  "consent_text_version": "1.0",
  "consent_given_at": "UTC datetime",
  "consent_withdrawn": false,
  "withdrawn_at": null
}
```

Consent should be associated with the relevant photo so that the application can determine which photos are allowed to appear publicly. The consent wording and version shown to the visitor should be retained for auditability.

### 6.4 `admins`

Purpose: store administrator accounts.

Example:

```json
{
  "_id": "ObjectId",
  "username": "admin",
  "password_hash": "generated-password-hash",
  "created_at": "UTC datetime",
  "is_active": true
}
```

Never store a plain-text administrator password. Protect administrator routes and use secure session settings.

### 6.5 `settings`

Purpose: store application-wide slideshow settings.

Example:

```json
{
  "_id": "slideshow_settings",
  "duration_seconds": 8,
  "display_order": "oldest_first",
  "auto_play": true,
  "updated_at": "UTC datetime"
}
```

The administrator can change the display duration. Eight seconds is the selected initial default; it is not a duration specified by the assignment.

## 7. Collection references and indexes

### References

- One visitor can have many photo documents.
- Each photo belongs to one visitor through `photos.visitor_id`.
- Each consent record references the relevant visitor and photo.
- Administrator documents are separate from visitor documents.
- The settings document stores application-wide slideshow configuration.

### Planned indexes

| Collection | Index | Purpose |
|---|---|---|
| `visitors` | `phone` unique | Avoid duplicate visitor records for the same normalized phone number. |
| `photos` | `visitor_id` | Retrieve a visitor's previous photos efficiently. |
| `photos` | `display_status`, `uploaded_at` | Query eligible slideshow photos in display order. |
| `consents` | `photo_id` | Find consent associated with a photo. |
| `consents` | `visitor_id` | Retrieve a visitor's consent records. |
| `admins` | `username` unique | Avoid duplicate administrator usernames. |

Indexes must be created during application initialization or a controlled setup command. The unique phone index also requires handling duplicate-key errors safely.

## 8. Planned application workflows

### 8.1 New visitor

1. Visitor opens the application.
2. Visitor enters their name and phone number.
3. Flask normalizes the phone number and searches the `visitors` collection.
4. If no visitor is found, Flask creates a visitor document.
5. The visitor is shown the public-display consent information.
6. The visitor selects photos and submits the upload.
7. Flask validates each file and enforces upload limits.
8. Valid files are saved using generated unique filenames.
9. Photo metadata and the consent record are saved in MongoDB.
10. Only photos with successful validation and recorded consent become eligible.
11. Flask-SocketIO notifies connected slideshow displays about the queue change.

### 8.2 Returning visitor

1. Visitor enters their phone number.
2. Flask searches the unique normalized phone field.
3. If a record exists, the existing visitor is retrieved.
4. The visitor can add more photos.
5. Earlier photos are included only if they still exist and remain eligible under the consent policy.
6. Newly uploaded photos follow the same validation and consent checks as other uploads.

### 8.3 Upload and simultaneous-upload handling

Each uploaded file must be handled independently.

Planned safeguards:
- Enforce a maximum request size and per-file size limit.
- Enforce a maximum number of files per upload request.
- Allow only the configured image formats.
- Do not trust the filename extension or browser-supplied MIME type alone.
- Verify that the content can be opened as an image.
- Generate a random unique stored filename; never use the visitor's original filename as the storage path.
- Avoid overwriting existing files.
- Save metadata only after the file has been successfully validated and stored.
- If the database write fails after the file is saved, remove the orphaned file where possible and log the failure.
- Do not expose a photo to the slideshow until all eligibility checks have succeeded.
- Return a clear success or failure result for each file.

The exact file size, file count and allowed formats are project assumptions to be finalized in `ASSUMPTIONS.md`.

### 8.4 Slideshow

1. The display browser opens the slideshow page.
2. It requests the current slideshow settings and eligible photos.
3. Flask returns only photos that are eligible for public display.
4. The browser displays photos using the configured duration and ordering.
5. Flask-SocketIO sends a queue-update event when a new eligible photo is available.
6. The display refreshes or updates its queue without requiring a manual page reload.
7. The browser handles an empty queue and temporary connection loss gracefully.

The server must re-check photo eligibility when serving photo files or updating the queue. A previously loaded URL must not bypass a later consent withdrawal or deletion.

### 8.5 Consent withdrawal and deletion

1. A visitor or authorized administrator initiates the applicable withdrawal or removal process.
2. The application updates the consent and photo status.
3. The photo is removed from future slideshow responses and queue updates.
4. The photo file is deleted according to the documented deletion policy.
5. Failures to delete files are logged for administrator follow-up.

The application must avoid serving a photo after its consent has been withdrawn. The final implementation must define who can request withdrawal and how the requester's authority is checked.

## 9. Planned API endpoints

These endpoints are a design proposal and may be refined during implementation.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/visitors` | Find or register a visitor using name and phone. |
| `GET` | `/api/visitors/lookup` | Look up an existing visitor. |
| `POST` | `/api/photos/upload` | Upload one or more photos. |
| `GET` | `/api/photos/visitor/<visitor_id>` | Retrieve the visitor's photo history subject to access rules. |
| `POST` | `/api/consent` | Record consent for photo display. |
| `POST` | `/api/consent/withdraw` | Withdraw consent for a photo. |
| `GET` | `/api/slideshow/photos` | Retrieve photos eligible for public display. |
| `GET` | `/api/slideshow/settings` | Retrieve slideshow settings. |
| `POST` | `/api/admin/login` | Authenticate an administrator. |
| `POST` | `/api/admin/logout` | End the administrator session. |
| `GET` | `/api/admin/photos` | List photos for authorized administration. |
| `DELETE` | `/api/admin/photos/<photo_id>` | Remove a photo. |
| `PUT` | `/api/admin/settings` | Update slideshow settings. |

All visitor-specific and administrator endpoints must enforce suitable authorization and input validation. State-changing requests must use CSRF protection where applicable.

## 10. Security and privacy design

- Obtain clear consent before a photo is displayed publicly.
- Explain that uploaded photos may appear on a shared TV or computer display.
- Do not use facial recognition.
- Treat phone numbers and uploaded photos as personal information.
- Do not expose original upload filenames or local filesystem paths unnecessarily.
- Validate image content and enforce upload limits.
- Generate unpredictable stored filenames.
- Keep `.env` and secrets out of Git.
- Hash administrator passwords.
- Protect administrator-only routes.
- Use secure session cookie settings in production.
- Apply CSRF protection to applicable state-changing forms.
- Apply rate limits to sensitive endpoints such as login and upload.
- Serve only eligible photos and re-check eligibility when serving files.
- Define a retention and deletion policy before production use.
- Use HTTPS in deployment.

## 11. Error handling and reliability

The application should handle:
- Invalid visitor details.
- Duplicate visitor registration attempts.
- Unsupported or corrupted image files.
- Files that exceed the configured size limit.
- Too many files in one request.
- Disk write failures.
- MongoDB connection or write failures.
- Duplicate-key errors.
- Interrupted uploads.
- Slideshow connection loss.
- Empty slideshow queues.
- Consent withdrawal while a slideshow is running.

Errors should be logged without exposing passwords, secrets or unnecessary personal information. The visitor interface should show understandable messages.

## 12. Testing approach

The project will use pytest for backend tests and Playwright for browser-level tests. The test plan should cover at least:

- New visitor registration.
- Returning visitor lookup using the same normalized phone number.
- Multiple photos associated with one visitor.
- Valid and invalid image uploads.
- File size and file count limits.
- Simultaneous uploads without filename collisions.
- Database failure and cleanup of orphaned files.
- Consent required before public display.
- Consent withdrawal removes a photo from the eligible slideshow.
- Previous eligible photos appear for returning visitors.
- Admin authentication and protected settings.
- Updating slideshow duration.
- Real-time slideshow queue update.
- Empty queue and reconnection behavior.

Record actual test results in `TEST_PLAN.md`. Do not mark a test as passed until it has been executed.

## 13. Deployment considerations

- Configure MongoDB connection details through environment variables.
- Configure a persistent directory for local photo storage.
- Use a production-appropriate Flask and Socket.IO deployment configuration.
- Enable HTTPS.
- Set secure session and cookie configuration.
- Create database indexes as part of setup.
- Create an administrator account securely; do not commit its password.
- Verify that the public GitHub repository contains no secrets or visitor photos.
- Test the deployed slideshow display and real-time connection.

## 14. Assumptions and decisions to track

The assignment leaves several implementation details open. Record the selected value and reason for each in `ASSUMPTIONS.md`, including:

- Phone number is used as the visitor lookup identifier.
- Whether phone verification is required; the current design does not assume OTP verification.
- Public-display consent is required before a photo becomes eligible.
- Actual image files are stored locally and metadata is stored in MongoDB.
- Default slideshow duration is eight seconds and can be changed by an administrator.
- Maximum photo size.
- Maximum number of photos per upload.
- Allowed image formats.
- Slideshow ordering.
- Photo retention and deletion behavior.
- Whether administrator moderation is included.
- How a visitor can request consent withdrawal.
- Whether the application is used on a trusted local network or exposed publicly.

Do not treat proposed defaults as assignment requirements. Keep `ASSUMPTIONS.md` synchronized with the final implemented behavior.

## 15. Architecture change history

Update this section when a significant architecture decision changes.

| Date | Change | Reason |
|---|---|---|
| To be filled | Initial architecture document | Initial project design |

