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

