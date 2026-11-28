
/* =========================================================
   VisitorMoments
   Phase 6 - Live Slideshow Engine
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       1. COMMON API HELPER
       ===================================================== */

    const csrfToken =
        document.querySelector('meta[name="csrf-token"]')
            ?.getAttribute("content") || "";

    async function apiRequest(url, options = {}) {
        const headers = { ...(options.headers || {}) };

        if (csrfToken) {
            headers["X-CSRFToken"] = csrfToken;
        }

        if (
            options.body &&
            !(options.body instanceof FormData) &&
            !headers["Content-Type"]
        ) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(url, {
            ...options,
            headers,
            credentials: "same-origin"
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                `Request failed: ${response.status}`
            );
        }

        return data;
    }

    function showMessage(element, message, type = "error") {
        if (!element) return;

        element.textContent = message;
        element.className = `form-message ${type}`;
        element.style.display = "block";
    }

    function getPhotoArray(result) {
        if (Array.isArray(result)) return result;
        if (Array.isArray(result?.photos)) return result.photos;
        if (Array.isArray(result?.data)) return result.data;
        if (Array.isArray(result?.items)) return result.items;

        return [];
    }

    function getPhotoUrl(photo) {
        return (
            photo.image_url ||
            photo.photo_url ||
            photo.url ||
            photo.file_url ||
            ""
        );
    }

    function getPhotoId(photo) {
        return String(
            photo.photo_id ||
            photo.id ||
            photo._id ||
            getPhotoUrl(photo)
        );
    }


    /* =====================================================
       2. VISITOR REGISTRATION
       ===================================================== */

    const visitorForm =
        document.querySelector("[data-visitor-form]") ||
        document.getElementById("visitorForm");

    if (visitorForm) {
        visitorForm.addEventListener("submit", async event => {
            event.preventDefault();

            const name = visitorForm.querySelector(
                '[name="name"], #visitorName'
            )?.value.trim();

            const phone = visitorForm.querySelector(
                '[name="phone"], #visitorPhone'
            )?.value.trim();

            const message =
                visitorForm.querySelector("#formMessage") ||
                visitorForm.querySelector(".form-message");

            if (!name || !phone) {
                showMessage(
                    message,
                    "Please enter your name and phone number."
                );
                return;
            }

            const button =
                visitorForm.querySelector('[type="submit"]');

            if (button) {
                button.disabled = true;
                button.textContent = "Please wait...";
            }

            try {
                const result = await apiRequest(
                    "/api/visitors/register",
                    {
                        method: "POST",
                        body: JSON.stringify({ name, phone })
                    }
                );

                const visitorId = result.visitor_id;

                if (!visitorId) {
                    throw new Error(
                        "Visitor registration succeeded, but the visitor ID was not received."
                    );
                }

                sessionStorage.setItem(
                    "visitorId",
                    String(visitorId)
                );

                sessionStorage.setItem("visitorName", name);

                sessionStorage.setItem(
                    "returningVisitor",
                    String(result.returning_visitor ?? false)
                );

                sessionStorage.setItem(
                    "previousPhotoCount",
                    String(result.previous_photo_count ?? 0)
                );

                window.location.href = "/upload";

            } catch (error) {
                showMessage(message, error.message);

                if (button) {
                    button.disabled = false;
                    button.textContent = "Continue";
                }
            }
        });
    }


    /* =====================================================
       3. PHOTO UPLOAD
       ===================================================== */

    const photoForm =
        document.querySelector("[data-photo-form]");

    if (photoForm) {
        photoForm.addEventListener("submit", async event => {
            event.preventDefault();

            const message =
                photoForm.querySelector(".form-message");

            const photoInput =
                photoForm.querySelector('[name="photos"]');

            const consentInput =
                photoForm.querySelector('[name="consent"]');

            const files = photoInput?.files;

            if (!files || files.length === 0) {
                showMessage(
                    message,
                    "Please select at least one photo."
                );
                return;
            }

            if (!consentInput?.checked) {
                showMessage(
                    message,
                    "Please provide consent before uploading."
                );
                return;
            }

            const visitorId =
                sessionStorage.getItem("visitorId");

            if (!visitorId) {
                showMessage(
                    message,
                    "Your visitor session has expired. Please register again."
                );
                return;
            }

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (files.length > 10) {
                showMessage(
                    message,
                    "You can upload a maximum of 10 photos."
                );
                return;
            }

            for (const file of files) {
                if (!allowedTypes.includes(file.type)) {
                    showMessage(
                        message,
                        "Only JPEG, PNG and WebP images are allowed."
                    );
                    return;
                }

                if (file.size > 5 * 1024 * 1024) {
                    showMessage(
                        message,
                        `${file.name} is larger than 5 MB.`
                    );
                    return;
                }
            }

            const formData = new FormData();

            // The backend requires visitor_id.
            formData.append("visitor_id", visitorId);

            for (const file of files) {
                formData.append("photos", file);
            }

            formData.append("consent", "true");

            const button =
                photoForm.querySelector('[type="submit"]');

            if (button) {
                button.disabled = true;
                button.textContent = "Uploading...";
            }

            try {
                const result = await apiRequest(
                    "/api/photos/upload",
                    {
                        method: "POST",
                        body: formData
                    }
                );

                sessionStorage.setItem(
                    "uploadedCount",
                    String(
                        result.uploaded_count ??
                        result.uploadedCount ??
                        files.length
                    )
                );

                window.location.href = "/upload-success";

            } catch (error) {
                showMessage(message, error.message);

                if (button) {
                    button.disabled = false;
                    button.textContent = "Upload Photos";
                }
            }
        });
    }


    /* =====================================================
       4. UPLOAD SUCCESS PAGE
       ===================================================== */

    const uploadCount =
        document.querySelector("[data-upload-count]");

    if (uploadCount) {
        uploadCount.textContent =
            sessionStorage.getItem("uploadedCount") || "0";
    }


    /* =====================================================
       5. LIVE SLIDESHOW ENGINE
       ===================================================== */

    const slideshow =
        document.querySelector("[data-slideshow]") ||
        document.getElementById("tvScreen");

    if (slideshow) {

        const imageElement =
            document.getElementById("slideshowImage");

        const emptyState =
            document.getElementById("tvEmptyState");

        const connectionElement =
            document.getElementById("tvConnection");

        const fullscreenButton =
            document.getElementById("fullscreenButton");

        const counterElement =
            document.getElementById("slideshowCounter");

        const visitorNameElement =
            document.getElementById("slideshowName");

        let photos = [];
        let currentIndex = 0;
        let currentPhotoId = null;

        let displayDuration = 8;
        let autoPlay = true;

        let slideshowTimer = null;
        let refreshInProgress = false;
        let refreshRequested = false;

        let socket = null;
        let imageLoadVersion = 0;

        /* Connection status */

        function setConnectionStatus(connected) {
            if (!connectionElement) return;

            connectionElement.textContent = connected
                ? "Connected"
                : "Reconnecting...";

            connectionElement.classList.toggle(
                "connected",
                connected
            );

            connectionElement.classList.toggle(
                "disconnected",
                !connected
            );
        }

        /* Timer controls */

        function stopTimer() {
            if (slideshowTimer) {
                clearTimeout(slideshowTimer);
                slideshowTimer = null;
            }
        }

        function scheduleNextPhoto() {
            stopTimer();

            // Do not automatically change photos when autoplay is off.
            if (!autoPlay || !photos.length) {
                return;
            }

            slideshowTimer = setTimeout(() => {
                if (!photos.length) {
                    showEmptyState();
                    return;
                }

                showPhotoAt(
                    (currentIndex + 1) % photos.length
                );

            }, displayDuration * 1000);
        }

        /* Empty state */

        function showEmptyState() {
            stopTimer();

            imageLoadVersion++;
            currentPhotoId = null;

            if (imageElement) {
                imageElement.hidden = true;
                imageElement.removeAttribute("src");
            }

            if (visitorNameElement) {
                visitorNameElement.textContent = "";
            }

            if (emptyState) {
                emptyState.hidden = false;
                emptyState.style.display = "flex";
            }

            if (counterElement) {
                counterElement.textContent = "Waiting for photos";
            }
        }

        /* Display a photo */

        function showPhotoAt(index) {
            stopTimer();

            if (!photos.length) {
                showEmptyState();
                return;
            }

            if (!imageElement) {
                console.error(
                    "Slideshow image element was not found."
                );
                return;
            }

            const safeIndex =
                ((index % photos.length) + photos.length) %
                photos.length;

            const photo = photos[safeIndex];

            const photoId = getPhotoId(photo);
            const photoUrl = getPhotoUrl(photo);

            if (!photoUrl) {
                photos.splice(safeIndex, 1);

                if (!photos.length) {
                    showEmptyState();
                } else {
                    showPhotoAt(safeIndex);
                }

                return;
            }

            currentIndex = safeIndex;
            currentPhotoId = photoId;

            const loadVersion = ++imageLoadVersion;

            imageElement.onload = () => {
                if (loadVersion !== imageLoadVersion) return;

                imageElement.hidden = false;

                if (emptyState) {
                    emptyState.hidden = true;
                    emptyState.style.display = "none";
                }

                if (visitorNameElement) {
                    visitorNameElement.textContent =
                        photo.visitor_name ||
                        photo.name ||
                        "";
                }

                if (counterElement) {
                    counterElement.textContent =
                        `Photo ${currentIndex + 1} of ${photos.length}`;
                }

                // Automatically advance only when enabled.
                scheduleNextPhoto();
            };

            imageElement.onerror = () => {
                if (loadVersion !== imageLoadVersion) return;

                console.warn(
                    "Could not load photo:",
                    photoUrl
                );

                // Skip deleted or unavailable images.
                photos = photos.filter(
                    item => getPhotoId(item) !== photoId
                );

                currentPhotoId = null;

                if (!photos.length) {
                    showEmptyState();
                } else {
                    showPhotoAt(
                        Math.min(currentIndex, photos.length - 1)
                    );
                }
            };

            imageElement.src = photoUrl;
        }

        /* Refresh the slideshow queue */

        async function refreshSlideshow() {

            if (refreshInProgress) {
                refreshRequested = true;
                return;
            }

            refreshInProgress = true;

            try {
                const result = await apiRequest(
                    "/api/slideshow/photos"
                );

                const incomingPhotos = getPhotoArray(result);

                // Read duration from the backend.
                const duration = Number(result.duration_seconds);

                const newDuration =
                    Number.isFinite(duration) &&
                    duration >= 2 &&
                    duration <= 60
                        ? duration
                        : 8;

                const durationChanged =
                    newDuration !== displayDuration;

                displayDuration = newDuration;

                // Read automatic playback setting.
                const newAutoPlay =
                    typeof result.auto_play === "boolean"
                        ? result.auto_play
                        : true;

                const autoPlayChanged =
                    newAutoPlay !== autoPlay;

                autoPlay = newAutoPlay;

                // Remove invalid URLs and duplicate photo IDs.
                const seenIds = new Set();

                const newPhotos = incomingPhotos.filter(photo => {
                    const photoUrl = getPhotoUrl(photo);
                    const photoId = getPhotoId(photo);

                    if (!photoUrl || seenIds.has(photoId)) {
                        return false;
                    }

                    seenIds.add(photoId);
                    return true;
                });

                const previousPhotoId = currentPhotoId;
                const previousIndex = currentIndex;

                photos = newPhotos;

                // No eligible photos.
                if (!photos.length) {
                    showEmptyState();
                    return;
                }

                // Find the currently displayed photo in the new queue.
                const currentPosition = photos.findIndex(
                    photo => getPhotoId(photo) === previousPhotoId
                );

                if (currentPosition === -1) {
                    // Current photo was removed or lost consent.
                    // Start from the nearest available queue position.
                    currentPhotoId = null;

                    showPhotoAt(
                        Math.min(previousIndex, photos.length - 1)
                    );

                    return;
                }

                // Preserve the current photo instead of restarting it.
                currentIndex = currentPosition;

                // If autoplay was switched off, stop the timer.
                if (!autoPlay) {
                    stopTimer();
                }

                // If autoplay was switched on, start the timer.
                else if (autoPlayChanged || durationChanged) {
                    scheduleNextPhoto();
                }

                if (counterElement && currentPhotoId) {
                    counterElement.textContent =
                        `Photo ${currentIndex + 1} of ${photos.length}`;
                }

                // Start the slideshow on its first queue load.
                if (!previousPhotoId) {
                    showPhotoAt(0);
                }

            } catch (error) {
                console.error(
                    "Could not refresh slideshow:",
                    error
                );

            } finally {
                refreshInProgress = false;

                // Run another refresh if an event arrived
                // while the previous refresh was still running.
                if (refreshRequested) {
                    refreshRequested = false;
                    refreshSlideshow();
                }
            }
        }

        /* Full-screen button */

        if (fullscreenButton) {
            fullscreenButton.addEventListener("click", async () => {
                try {
                    if (!document.fullscreenElement) {
                        await slideshow.requestFullscreen();

                        fullscreenButton.textContent =
                            "Exit Full Screen";
                    } else {
                        await document.exitFullscreen();

                        fullscreenButton.textContent =
                            "Enter Full Screen";
                    }

                } catch (error) {
                    console.error(
                        "Full-screen error:",
                        error
                    );
                }
            });
        }

        document.addEventListener("fullscreenchange", () => {
            if (fullscreenButton) {
                fullscreenButton.textContent =
                    document.fullscreenElement
                        ? "Exit Full Screen"
                        : "Enter Full Screen";
            }
        });

        /* Socket.IO connection */

        function connectSocket() {
            if (typeof window.io !== "function") {
                console.error(
                    "Socket.IO is not loaded. Check base.html."
                );

                setConnectionStatus(false);
                return;
            }

            socket = window.io({
                reconnection: true,
                reconnectionAttempts: Infinity,
                reconnectionDelay: 1000,
                reconnectionDelayMax: 10000
            });

            socket.on("connect", () => {
                console.log(
                    "Connected to slideshow server."
                );

                setConnectionStatus(true);

                // Refresh the queue after reconnection.
                refreshSlideshow();
            });

            socket.on("disconnect", () => {
                console.warn(
                    "Slideshow connection lost."
                );

                setConnectionStatus(false);
            });

            socket.on("connect_error", error => {
                console.error(
                    "Socket connection error:",
                    error.message
                );

                setConnectionStatus(false);
            });

            socket.on("new_photos_available", () => {
                console.log("Photo queue changed.");
                refreshSlideshow();
            });

            socket.on("slideshow_settings_updated", () => {
                console.log("Slideshow settings changed.");
                refreshSlideshow();
            });

            socket.on("slideshow_queue_updated", () => {
                console.log("Slideshow queue updated.");
                refreshSlideshow();
            });
        }

        // Initial slideshow setup.
        showEmptyState();
        connectSocket();
        refreshSlideshow();

        // Backup refresh if a Socket.IO event is missed.
        setInterval(refreshSlideshow, 30000);
    }


    /* =====================================================
       6. ADMIN LOGIN
       ===================================================== */

    const adminLoginForm =
        document.querySelector("[data-admin-login]") ||
        document.getElementById("adminLoginForm");

    if (adminLoginForm) {
        adminLoginForm.addEventListener("submit", async event => {
            event.preventDefault();

            const username = adminLoginForm.querySelector(
                '[name="username"]'
            )?.value.trim();

            const password = adminLoginForm.querySelector(
                '[name="password"]'
            )?.value;

            const message =
                adminLoginForm.querySelector("#loginMessage") ||
                adminLoginForm.querySelector(".form-message");

            const button =
                adminLoginForm.querySelector('[type="submit"]');

            if (!username || !password) {
                showMessage(
                    message,
                    "Enter your username and password."
                );
                return;
            }

            if (button) {
                button.disabled = true;
                button.textContent = "Logging in...";
            }

            try {
                await apiRequest("/api/admin/login", {
                    method: "POST",
                    body: JSON.stringify({ username, password })
                });

                window.location.href = "/admin/dashboard";

            } catch (error) {
                showMessage(message, error.message);

                if (button) {
                    button.disabled = false;
                    button.textContent = "Login";
                }
            }
        });
    }


    /* =====================================================
       7. ADMIN DASHBOARD
       ===================================================== */

    const dashboard =
        document.querySelector("[data-admin-dashboard]");

    if (dashboard) {
        async function loadDashboard() {
            try {
                const result = await apiRequest(
                    "/api/admin/dashboard"
                );

                const stats = result.stats || result;

                const visitors = dashboard.querySelector(
                    '[data-stat="visitors"]'
                );

                const photos = dashboard.querySelector(
                    '[data-stat="photos"]'
                );

                const approved = dashboard.querySelector(
                    '[data-stat="approved"]'
                );

                if (visitors) {
                    visitors.textContent =
                        stats.total_visitors ??
                        stats.visitors ??
                        0;
                }

                if (photos) {
                    photos.textContent =
                        stats.total_photos ??
                        stats.photos ??
                        0;
                }

                if (approved) {
                    approved.textContent =
                        stats.approved_photos ??
                        stats.approved ??
                        0;
                }

            } catch (error) {
                console.error(
                    "Dashboard loading failed:",
                    error
                );
            }
        }

        loadDashboard();
    }


    /* =====================================================
       8. ADMIN PHOTO MANAGEMENT
       ===================================================== */

    const photoList =
        document.querySelector("[data-admin-photo-list]");

    if (photoList) {
        async function loadAdminPhotos() {
            try {
                const result = await apiRequest(
                    "/api/admin/photos"
                );

                const adminPhotos = getPhotoArray(result);

                photoList.innerHTML = "";

                if (!adminPhotos.length) {
                    photoList.textContent =
                        "No photos available.";
                    return;
                }

                adminPhotos.forEach(photo => {
                    const item = document.createElement("div");
                    item.className = "admin-photo-item";

                    const image = document.createElement("img");
                    image.src = getPhotoUrl(photo);
                    image.alt = "Visitor photo";
                    image.loading = "lazy";

                    const details = document.createElement("div");
                    details.className = "admin-photo-details";

                    const name = document.createElement("p");
                    name.textContent =
                        photo.visitor_name ||
                        photo.name ||
                        "Unknown visitor";

                    const deleteButton =
                        document.createElement("button");

                    deleteButton.type = "button";
                    deleteButton.textContent = "Remove";
                    deleteButton.className = "delete-button";

                    deleteButton.addEventListener(
                        "click",
                        async () => {
                            const photoId =
                                photo.photo_id ||
                                photo.id ||
                                photo._id;

                            if (!photoId) {
                                alert("Photo ID is missing.");
                                return;
                            }

                            if (!confirm(
                                "Are you sure you want to remove this photo?"
                            )) {
                                return;
                            }

                            try {
                                await apiRequest(
                                    `/api/admin/photos/${encodeURIComponent(photoId)}/remove`,
                                    { method: "POST" }
                                );

                                loadAdminPhotos();

                            } catch (error) {
                                alert(error.message);
                            }
                        }
                    );

                    details.appendChild(name);
                    details.appendChild(deleteButton);

                    item.appendChild(image);
                    item.appendChild(details);

                    photoList.appendChild(item);
                });

            } catch (error) {
                console.error(
                    "Photo management loading failed:",
                    error
                );

                photoList.textContent =
                    "Unable to load photos.";
            }
        }

        loadAdminPhotos();
    }


    /* =====================================================
       9. SLIDESHOW SETTINGS
       ===================================================== */

    const settingsForm =
        document.querySelector("[data-slideshow-settings]") ||
        document.getElementById("settingsForm");

    if (settingsForm) {

        const durationInput =
            settingsForm.querySelector(
                '[name="duration_seconds"]'
            ) ||
            settingsForm.querySelector("#duration");

        const displayOrderInput =
            settingsForm.querySelector(
                '[name="display_order"]'
            ) ||
            settingsForm.querySelector("#displayOrder");

        const autoPlayInput =
            settingsForm.querySelector(
                '[name="auto_play"]'
            ) ||
            settingsForm.querySelector("#autoPlay");

        const message =
            settingsForm.querySelector(".form-message") ||
            settingsForm.querySelector("#settingsMessage");

        /* Load all settings from the backend */

        async function loadSettings() {
            try {
                const result = await apiRequest(
                    "/api/admin/settings"
                );

                const settings = result.settings || result;

                if (durationInput) {
                    durationInput.value =
                        settings.duration_seconds ?? 8;
                }

                if (displayOrderInput) {
                    displayOrderInput.value =
                        settings.display_order || "oldest";
                }

                if (autoPlayInput) {
                    autoPlayInput.checked =
                        settings.auto_play !== false;
                }

            } catch (error) {
                showMessage(message, error.message);
            }
        }

        /* Save all settings */

        settingsForm.addEventListener("submit", async event => {
            event.preventDefault();

            const duration = Number(durationInput?.value);

            const displayOrder =
                displayOrderInput?.value || "oldest";

            const autoPlay =
                autoPlayInput
                    ? autoPlayInput.checked
                    : true;

            // Match the Python backend validation: 2 to 60.
            if (
                !Number.isInteger(duration) ||
                duration < 2 ||
                duration > 60
            ) {
                showMessage(
                    message,
                    "Enter a duration between 2 and 60 seconds."
                );
                return;
            }

            const allowedOrders = [
                "oldest",
                "newest",
                "random"
            ];

            if (!allowedOrders.includes(displayOrder)) {
                showMessage(
                    message,
                    "Please select a valid photo display order."
                );
                return;
            }

            const button =
                settingsForm.querySelector('[type="submit"]');

            if (button) {
                button.disabled = true;
                button.textContent = "Saving...";
            }

            try {
                await apiRequest("/api/admin/settings", {
                    method: "POST",
                    body: JSON.stringify({
                        duration_seconds: duration,
                        display_order: displayOrder,
                        auto_play: autoPlay
                    })
                });

                showMessage(
                    message,
                    "All slideshow settings saved successfully.",
                    "success"
                );

            } catch (error) {
                showMessage(message, error.message);

            } finally {
                if (button) {
                    button.disabled = false;
                    button.textContent = "Save Settings";
                }
            }
        });

        loadSettings();
    }


    /* =====================================================
       10. ADMIN LOGOUT
       ===================================================== */

    const logoutButton =
        document.querySelector("[data-admin-logout]");

    if (logoutButton) {
        logoutButton.addEventListener("click", async event => {
            event.preventDefault();

            try {
                await apiRequest("/api/admin/logout", {
                    method: "POST"
                });

                window.location.href = "/admin/login";

            } catch (error) {
                alert(error.message);
            }
        });
    }

});
