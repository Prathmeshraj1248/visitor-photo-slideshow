(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('themeToggle');
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');
  if (toggle && icon) {
    const saved = localStorage.getItem('visitor-slideshow-theme');
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    function applyTheme(theme) {
      root.setAttribute('data-theme', theme);
      icon.textContent = theme === 'dark' ? '☀' : '☾';
      if (label) label.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      localStorage.setItem('visitor-slideshow-theme', theme);
    }
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
    toggle.addEventListener('click', () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  }

  // Photo selection/preview. Keep the native input synchronized so FormData uploads the selected files.
  const input = document.getElementById('photoInput');
  const preview = document.getElementById('photoPreview');
  const count = document.getElementById('photoCount');
  const consent = document.getElementById('photoConsent');
  const continueButton = document.getElementById('continueUpload');
  const message = document.getElementById('uploadMessage');
  const dropArea = document.getElementById('dropArea');
  if (input && preview) {
    const maxFiles = 10, maxBytes = 5 * 1024 * 1024;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    let selected = [];
    let previewUrls = [];
    const showMessage = (text, success = false) => {
      if (!message) return;
      message.textContent = text;
      message.classList.toggle('success', success);
    };
    function syncInput() {
      const transfer = new DataTransfer();
      selected.forEach(file => transfer.items.add(file));
      input.files = transfer.files;
    }
    function render() {
    // Remove old temporary image URLs
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = [];

    preview.replaceChildren();

    if (!selected.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-photos';
        empty.textContent = 'Your selected photos will appear here.';
        preview.appendChild(empty);
    }

    selected.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'photo-item';

        const img = document.createElement('img');
        const imageUrl = URL.createObjectURL(file);

        previewUrls.push(imageUrl);

        img.src = imageUrl;
        img.alt = `Selected photo ${index + 1}`;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'photo-remove';
        remove.textContent = '×';
        remove.setAttribute(
            'aria-label',
            `Remove photo ${index + 1}`
        );

        remove.addEventListener('click', () => {
            selected.splice(index, 1);
            syncInput();
            render();
        });

        item.append(img, remove);
        preview.appendChild(item);
    });

    if (count) {
        count.textContent = `${selected.length} / ${maxFiles}`;
    }
}
    function addFiles(files) {
      let errors = [];
      for (const file of Array.from(files)) {
        if (!allowed.includes(file.type)) { errors.push(`${file.name}: unsupported image format`); continue; }
        if (file.size > maxBytes) { errors.push(`${file.name}: larger than 5 MB`); continue; }
        if (selected.length >= maxFiles) { errors.push('Maximum 10 photos per upload'); break; }
        if (!selected.some(existing => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified)) selected.push(file);
      }
      syncInput(); render(); showMessage(errors.join('. '));
    }
    input.addEventListener('change', () => addFiles(input.files));
    dropArea?.addEventListener('dragover', event => { event.preventDefault(); dropArea.classList.add('drag-over'); });
    dropArea?.addEventListener('dragleave', () => dropArea.classList.remove('drag-over'));
    dropArea?.addEventListener('drop', event => { event.preventDefault(); dropArea.classList.remove('drag-over'); addFiles(event.dataTransfer.files); });
    continueButton?.addEventListener('click', () => {
      showMessage('');
      if (!selected.length) return showMessage('Please select at least one photo.');
      if (!consent?.checked) return showMessage('Please provide consent before continuing.');
      const form = document.getElementById('photoForm');
      if (form) form.requestSubmit();
    });
    render();
  }

  // Local filtering of the admin photo table.
  const search = document.getElementById('photoSearch');
  const filter = document.getElementById('photoFilter');
  function filterRows() {
    const query = (search?.value || '').toLowerCase();
    const selectedStatus = filter?.value || 'all';
    document.querySelectorAll('#photoTableBody tr[data-status]').forEach(row => {
      const matchesText = row.textContent.toLowerCase().includes(query);
      const matchesStatus = selectedStatus === 'all' || (selectedStatus === 'eligible' && row.dataset.status === 'approved');
      row.hidden = !(matchesText && matchesStatus);
    });
  }
  search?.addEventListener('input', filterRows);
  filter?.addEventListener('change', filterRows);
})();
