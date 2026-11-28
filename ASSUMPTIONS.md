# Assumptions — VisitorMoments

This document records decisions made where the assignment did not specify exact behavior.

| Area | Assumption / decision | Reason |
|---|---|---|
| Visitor identity | A visitor is looked up by the phone number entered during registration. | It gives returning visitors a practical lookup key. |
| Phone verification | Phone numbers are not verified with OTP in the current described implementation. | OTP delivery requires an external SMS provider and credentials. Therefore, the phone number is an identifier supplied by the visitor, not verified proof of identity. |
| Phone format | The current registration logic accepts a 10-digit Indian mobile number beginning with 6, 7, 8, or 9. | The application is being developed for the Indian context. |
| Visitor name | A name between 2 and 80 characters is accepted by the registration route. | This provides basic input validation. |
| Consent | A visitor must actively check a consent box before uploading photos for slideshow display. | Photos may show people and are displayed on a public screen. |
| Consent withdrawal | The described workflow allows an administrator to withdraw consent for a photo. | This supports removal from slideshow eligibility while retaining a record for administrative review. It is not visitor self-service in the current described implementation. |
| Slideshow eligibility | Only photos with approved status and active consent are intended to be included in the slideshow. | This prevents unapproved or withdrawn photos from being displayed in the slideshow queue. |
| Returning visitors | Eligible previous photos belonging to the matched visitor are included along with newly uploaded eligible photos. | This satisfies the returning-visitor requirement. |
| File formats | JPG/JPEG, PNG, and WebP are supported. | These are common web image formats supported by the image-processing library. |
| Per-photo size | Maximum 5 MB per photo. | This limits upload size while allowing typical phone photos. |
| Batch size | Maximum 10 photos per upload batch. | This limits the number of files processed in one request. |
| Slideshow duration | Default duration is 8 seconds per photo; admin settings can change it within the configured validation range. | A default is needed because the assignment does not specify a duration. |
| Display order | The slideshow supports oldest-first, newest-first, and random order in the described implementation. | These options allow the display sequence to be adjusted. |
| Concurrent uploads | Each saved photo receives a generated unique filename. Upload handling attempts to remove files and database records created by a failed batch. | Unique names reduce filename collisions; cleanup reduces partial-upload leftovers. |
| File storage | Image files are stored in the server's local upload directory; MongoDB stores metadata. | This keeps image bytes separate from database metadata and is straightforward for a local project. |
| Missing image files | A missing file should be skipped by the slideshow queue rather than stopping the entire slideshow. | One damaged or missing file should not prevent other photos from displaying. |
| Admin access | Administrative pages and API operations require an authenticated admin session. | Photo management and settings should not be available to ordinary visitors. |
| Facial recognition | No facial recognition or automatic identity matching from faces is used. | The assignment does not require biometric processing. |
| Deployment | A persistent upload directory is required if the application is deployed. | Local uploaded files must survive application restarts and redeployments. |

## Known limitations

- Phone-number matching does not establish that the person entering the number owns it unless an OTP verification feature is added.
- Consent withdrawal is described as administrator-mediated, not a visitor self-service workflow.
- Local file storage requires persistent disk and a backup strategy in a deployed environment.
- The application should be deployed behind HTTPS with production-grade session and server configuration.
