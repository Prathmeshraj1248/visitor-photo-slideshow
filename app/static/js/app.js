(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('themeToggle');
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');

  if (!toggle || !icon || !label) return;

  const savedTheme = localStorage.getItem('visitor-slideshow-theme');
  const systemPrefersDark = window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (systemPrefersDark ? 'dark' : 'light');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    icon.textContent = isDark ? '☀' : '☾';
    label.textContent = isDark ? 'Light mode' : 'Dark mode';
    toggle.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    localStorage.setItem('visitor-slideshow-theme', theme);
  }

  applyTheme(initialTheme);

  toggle.addEventListener('click', () => {
    const current = root.getAttribute('data-theme') || 'light';
    applyTheme(current === 'light' ? 'dark' : 'light');
  });
})();


/* =====================================
   VISITOR REGISTRATION FORM
===================================== */

const visitorForm = document.getElementById("visitorForm");

if (visitorForm) {

    visitorForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const name = document
            .getElementById("visitorName")
            .value.trim();

        const phone = document
            .getElementById("visitorPhone")
            .value.trim();

        const message = document.getElementById("formMessage");

        message.textContent = "";
        message.classList.remove("success");

        if (name.length < 2) {
            message.textContent =
                "Please enter a valid full name.";
            return;
        }

        if (!/^[6-9][0-9]{9}$/.test(phone)) {
            message.textContent =
                "Please enter a valid 10-digit Indian mobile number.";
            return;
        }

        message.textContent =
            "Details validated! Backend visitor lookup will be connected in the next development step.";

        message.classList.add("success");

        console.log("Visitor name:", name);
        console.log("Visitor phone:", phone);

    });

}

/* =====================================
   SCREEN 3 - PHOTO SELECTION
===================================== */

const photoInput = document.getElementById("photoInput");
const photoPreview = document.getElementById("photoPreview");
const photoCount = document.getElementById("photoCount");
const emptyPhotos = document.getElementById("emptyPhotos");
const photoConsent = document.getElementById("photoConsent");
const continueUpload = document.getElementById("continueUpload");
const uploadMessage = document.getElementById("uploadMessage");
const dropArea = document.getElementById("dropArea");

if (photoInput && photoPreview) {

    const MAX_PHOTOS = 10;
    const MAX_FILE_SIZE = 5 * 1024 * 1024;

    const ALLOWED_TYPES = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    let selectedPhotos = [];

    function showMessage(message, success = false) {
        uploadMessage.textContent = message;
        uploadMessage.classList.toggle("success", success);
    }

    function updatePhotoCount() {
        photoCount.textContent =
            `${selectedPhotos.length} / ${MAX_PHOTOS}`;
    }

    function renderPhotos() {

        photoPreview.innerHTML = "";

        if (selectedPhotos.length === 0) {

            const emptyMessage = document.createElement("div");

            emptyMessage.className = "empty-photos";
            emptyMessage.textContent =
                "Your selected photos will appear here.";

            photoPreview.appendChild(emptyMessage);

            updatePhotoCount();
            return;
        }

        selectedPhotos.forEach((photo, index) => {

            const photoItem = document.createElement("div");
            photoItem.className = "photo-item";

            const image = document.createElement("img");
            image.src = URL.createObjectURL(photo);
            image.alt = `Selected photo ${index + 1}`;

            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "photo-remove";
            removeButton.textContent = "×";
            removeButton.setAttribute(
                "aria-label",
                `Remove photo ${index + 1}`
            );

            removeButton.addEventListener("click", () => {

                selectedPhotos.splice(index, 1);

                showMessage("");
                renderPhotos();

            });

            photoItem.appendChild(image);
            photoItem.appendChild(removeButton);

            photoPreview.appendChild(photoItem);

        });

        updatePhotoCount();
    }

    function addPhotos(files) {

        showMessage("");

        const incomingPhotos = Array.from(files);

        for (const file of incomingPhotos) {

            if (!ALLOWED_TYPES.includes(file.type)) {
                showMessage(
                    `${file.name}: Only JPEG, PNG and WebP images are allowed.`
                );
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                showMessage(
                    `${file.name}: File size must not exceed 5 MB.`
                );
                continue;
            }

            if (selectedPhotos.length >= MAX_PHOTOS) {
                showMessage(
                    "You can select a maximum of 10 photos."
                );
                break;
            }

            selectedPhotos.push(file);
        }

        renderPhotos();

        // Allows selecting the same file again after removal.
        photoInput.value = "";
    }

    photoInput.addEventListener("change", function () {
        addPhotos(this.files);
    });

    // Drag and drop support.
    dropArea.addEventListener("dragover", function (event) {
        event.preventDefault();
        dropArea.classList.add("drag-over");
    });

    dropArea.addEventListener("dragleave", function () {
        dropArea.classList.remove("drag-over");
    });

    dropArea.addEventListener("drop", function (event) {
        event.preventDefault();

        dropArea.classList.remove("drag-over");

        addPhotos(event.dataTransfer.files);
    });

    // Consent and selection validation.
   // Consent and selection validation.
continueUpload.addEventListener("click", function () {

    showMessage("");

    if (selectedPhotos.length === 0) {
        showMessage("Please select at least one photo.");
        return;
    }

    if (!photoConsent.checked) {
        showMessage("Please provide consent before continuing.");
        return;
    }

    sessionStorage.setItem("photoConsent", "true");

    showMessage("Details validated. Opening upload progress...", true);

    setTimeout(() => {
        window.location.href = "/upload-progress";
    }, 700);

});

    renderPhotos();
}

/* =========================================
   SCREENS 4 TO 10 - FRONTEND INTERACTIONS
========================================= */

// Screen 7: Admin login form
const adminLoginForm = document.getElementById("adminLoginForm");

if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const message = document.getElementById("loginMessage");

        message.textContent =
            "Login API is not connected yet. Backend authentication will be added later.";
    });
}


// Screen 9: Photo search interface
const photoSearch = document.getElementById("photoSearch");

if (photoSearch) {
    photoSearch.addEventListener("input", function () {
        const query = this.value.trim().toLowerCase();
        const rows = document.querySelectorAll("#photoTableBody tr");

        rows.forEach(row => {
            row.hidden = !row.textContent.toLowerCase().includes(query);
        });
    });
}


// Screen 10: Slideshow settings form
const settingsForm = document.getElementById("settingsForm");

if (settingsForm) {
    settingsForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const message = document.getElementById("settingsMessage");

        message.textContent =
            "Settings are selected. Saving them to MongoDB will be enabled after backend integration.";

        message.classList.add("success");
    });
}

