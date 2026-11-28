# AI Interaction Log — VisitorMoments

This log records representative AI-assisted development and review interactions. The entries distinguish actual code changes from suggestions that were rejected or corrected. Add the exact prompts from your own chat history if your instructor expects verbatim prompt transcripts.

## Key interactions

### 1. Project requirements and assumptions

**Prompt/interaction:** Asked AI to interpret the Visitor Photo Slideshow assignment and identify the required application behavior, privacy decisions, validation, concurrency handling, and repository files.

**Usefulness:** Helped organize the work into visitor registration, photo upload, slideshow, returning-visitor lookup, admin controls, and submission documentation.

**Developer action:** Reviewed the proposed scope against the assignment and selected phone-number lookup as the returning-visitor mechanism.

### 2. Technology and architecture planning

**Prompt/interaction:** Asked AI to help plan a Flask, MongoDB, and JavaScript implementation.

**Usefulness:** Produced a route/service structure and separated photo files from MongoDB metadata.

**Developer action:** Used the architecture as a guide and reviewed the actual project files during implementation.

### 3. Photo validation review

**Prompt/interaction:** Shared `app/services/photo_service.py` and asked AI to review upload validation.

**Usefulness:** The review checked filename extension, file size, image content, and generated filenames.

**Developer action:** Kept server-side validation as the authoritative validation layer rather than relying only on browser checks.

### 4. Upload form diagnosis — AI false alarm corrected

**Prompt/interaction:** AI reviewed `upload.html` and `backend.js`. It noticed that the Continue button had `type="button"` while the backend upload handler listened for form submission, and flagged a possible broken upload flow.

**What was wrong/incomplete:** The diagnosis was premature because the review had not yet included `app.js`.

**How it was noticed:** The developer shared the complete `app.js` file. It showed a click handler on the Continue button that validates the selection and calls `form.requestSubmit()`.

**Correction:** The diagnosis was corrected. The existing button type was retained; changing it to `type="submit"` was unnecessary and could have duplicated the intended submission flow.

### 5. Preview URL cleanup — incomplete AI review improved

**Prompt/interaction:** AI reviewed the photo-selection and preview JavaScript.

**What was missed initially:** A review that focuses only on whether previews render can miss cleanup of temporary object URLs when previews are repeatedly rebuilt.

**How it was noticed:** A closer review of the `render()` function showed that it created object URLs but did not revoke previous URLs.

**Correction:** Added a `previewUrls` array, revoked old URLs before rebuilding previews, and stored each newly created URL so it can be cleaned up on the next render.

### 6. CSRF integration review

**Prompt/interaction:** Shared the base template and frontend API helper for review.

**Usefulness:** AI checked that the page includes a CSRF token and that the shared API helper sends it in the `X-CSRFToken` header.

**Developer action:** Retained the shared helper for API requests and treated backend CSRF protection as necessary for state-changing requests.

### 7. Slideshow and consent review

**Prompt/interaction:** Shared the slideshow and photo route behavior for review.

**Usefulness:** AI reviewed the intended eligibility rules, Socket.IO refresh behavior, and consent withdrawal flow.

**Developer action:** Kept consent withdrawal administrator-mediated in the current scope and treated withdrawn photos as ineligible for slideshow display.

## Developer responsibility

AI suggestions were treated as review input, not proof that the application works. The developer inspected the code, rejected or corrected unsuitable suggestions, and used local checks to verify behavior. The test status is recorded separately in `TEST_PLAN.md`.
