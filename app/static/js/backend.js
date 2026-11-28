(() => {
  const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (csrf) headers['X-CSRFToken'] = csrf;
    const response = await fetch(url, { ...options, headers, credentials: 'same-origin' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
  }
  function message(text, success = false, target = 'backend-message') {
    let el = document.getElementById(target);
    if (!el) { el = document.createElement('p'); el.id = target; el.setAttribute('role', 'alert'); (document.querySelector('main') || document.body).prepend(el); }
    el.textContent = text; el.classList.toggle('success', success);
  }

  const visitorForm = document.querySelector('[data-visitor-form]');
  visitorForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = visitorForm.querySelector('[type="submit"]');
    const name = visitorForm.elements.name.value.trim();
    const phone = visitorForm.elements.phone.value.trim();
    if (submit) submit.disabled = true;
    try {
      const result = await api('/api/visitors/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone }) });
      sessionStorage.setItem('visitorId', result.visitor_id);
      sessionStorage.setItem('visitorName', name);
      sessionStorage.setItem('returningVisitor', String(result.returning_visitor));
      sessionStorage.setItem('previousPhotoCount', String(result.previous_photo_count || 0));
      window.location.assign('/upload');
    } catch (err) { message(err.message); if (submit) submit.disabled = false; }
  });

  const photoForm = document.querySelector('[data-photo-form]');
  photoForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const visitorId = sessionStorage.getItem('visitorId');
    const files = photoForm.querySelector('[name="photos"]')?.files;
    const consent = photoForm.querySelector('[name="consent"]');
    if (!visitorId) { message('Visitor details are missing. Please register again.'); return; }
    if (!files?.length) { message('Please select at least one photo.'); return; }
    if (!consent?.checked) { message('Consent is required before uploading.'); return; }
    const data = new FormData(); data.append('visitor_id', visitorId); data.append('consent', 'true');
    Array.from(files).forEach(file => data.append('photos', file));
    const button = photoForm.querySelector('[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Uploading...'; }
    try {
      const result = await api('/api/photos/upload', { method: 'POST', body: data });
      sessionStorage.setItem('uploadedCount', String(result.uploaded_count));
      window.location.assign('/upload-success');
    } catch (err) { message(err.message, false, 'uploadMessage'); if (button) { button.disabled = false; button.textContent = 'Upload Photos'; } }
  });

  const uploadCount = document.querySelector('[data-upload-count]');
  if (uploadCount) uploadCount.textContent = sessionStorage.getItem('uploadedCount') || '0';

  // TV slideshow: retains the current photo between refreshes and refreshes the queue on Socket.IO events.
  const slideshow = document.querySelector('#tvScreen');
  if (slideshow) {
    const image = document.getElementById('slideshowImage');
    const empty = document.getElementById('tvEmptyState');
    const counter = document.getElementById('slideshowCounter');
    let photos = [], index = 0, timer = null, duration = 8, autoPlay = true, loading = false;
    function show() {
      if (!photos.length) { image.hidden = true; empty.hidden = false; counter.textContent = 'Waiting for photos'; return; }
      image.src = photos[index].image_url; image.hidden = false; empty.hidden = true;
      counter.textContent = `${index + 1} / ${photos.length} · ${photos[index].visitor_name}`;
      clearTimeout(timer);
      if (autoPlay) timer = setTimeout(() => { index = (index + 1) % photos.length; show(); }, duration * 1000);
    }
    async function refresh() {
      if (loading) return; loading = true;
      try {
        const data = await api('/api/slideshow/photos');
        const previousId = photos[index]?.photo_id;
        photos = data.photos || []; duration = Number(data.duration_seconds) || 8; autoPlay = data.auto_play !== false;
        const found = photos.findIndex(p => p.photo_id === previousId);
        index = found >= 0 ? found : Math.min(index, Math.max(photos.length - 1, 0));
        show();
      } catch (err) { console.error('Unable to refresh slideshow:', err); }
      finally { loading = false; }
    }
    refresh();
    if (typeof io === 'function') { const socket = io(); socket.on('new_photos_available', refresh); }
    window.setInterval(refresh, 30000);
  }

  const login = document.querySelector('[data-admin-login]');
  login?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = login.querySelector('[type="submit"]'); if (button) button.disabled = true;
    try {
      await api('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: login.elements.username.value.trim(), password: login.elements.password.value }) });
      window.location.assign('/admin/dashboard');
    } catch (err) { message(err.message, false, 'loginMessage'); if (button) button.disabled = false; }
  });

  const dashboard = document.querySelector('[data-admin-dashboard]');
  if (dashboard) api('/api/admin/dashboard').then(data => {
    document.getElementById('totalVisitors').textContent = data.total_visitors;
    document.getElementById('totalPhotos').textContent = data.total_photos;
    document.getElementById('eligiblePhotos').textContent = data.approved_photos;
    document.getElementById('dashboardDuration').textContent = `${data.duration_seconds} sec`;
  }).catch(err => message(err.message));

  const photoBody = document.querySelector('#photoTableBody');
  if (photoBody) api('/api/admin/photos').then(data => {
    photoBody.replaceChildren();
    if (!data.photos.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 6; cell.textContent = 'No photos have been uploaded yet.'; row.appendChild(cell); photoBody.appendChild(row); return; }
    data.photos.forEach(photo => {
      const row = document.createElement('tr'); row.dataset.status = photo.status;
      const imageCell = document.createElement('td'), img = document.createElement('img'); img.src = photo.image_url; img.alt = `Photo uploaded by ${photo.visitor_name}`; img.width = 70; imageCell.appendChild(img);
      const visitorCell = document.createElement('td'); visitorCell.textContent = `${photo.visitor_name} ${photo.phone}`;
      const dateCell = document.createElement('td'); dateCell.textContent = new Date(photo.created_at).toLocaleString();
      const consentCell = document.createElement('td'); consentCell.textContent = photo.consent ? 'Yes' : 'No';
      const statusCell = document.createElement('td'); statusCell.textContent = photo.status;
      const actionCell = document.createElement('td'), remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove';
      remove.addEventListener('click', async () => { if (!window.confirm('Permanently remove this photo?')) return; remove.disabled = true; try { await api(`/api/admin/photos/${photo.photo_id}/remove`, { method: 'POST' }); row.remove(); } catch (err) { message(err.message); remove.disabled = false; } });
      actionCell.appendChild(remove); row.append(imageCell, visitorCell, dateCell, consentCell, statusCell, actionCell); photoBody.appendChild(row);
    });
  }).catch(err => message(err.message));

  const settings = document.querySelector('#settingsForm');
  if (settings) {
    const duration = settings.elements.duration, order = settings.elements.display_order, auto = settings.elements.auto_play;
    api('/api/admin/settings').then(data => { duration.value = String(data.duration_seconds); order.value = data.display_order || 'oldest'; auto.checked = data.auto_play !== false; }).catch(err => message(err.message));
    settings.addEventListener('submit', async event => {
      event.preventDefault();
      try { const result = await api('/api/admin/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ duration_seconds: duration.value, display_order: order.value, auto_play: auto.checked }) }); message(result.message, true, 'settingsMessage'); }
      catch (err) { message(err.message, false, 'settingsMessage'); }
    });
  }

  document.querySelectorAll('[data-admin-logout]').forEach(button => button.addEventListener('click', async event => {
    event.preventDefault();
    try { await api('/api/admin/logout', { method: 'POST' }); window.location.assign('/admin/login'); }
    catch (err) { message(err.message); }
  }));
})();
