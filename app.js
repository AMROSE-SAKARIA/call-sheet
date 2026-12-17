(function () {
  const C = window.CallSheet;
  const KEY = 'callsheet.v1';
  const $ = (s) => document.querySelector(s);
  const uid = () => Math.random().toString(36).slice(2, 8);
  const blank = () => ({ day: { title: '', date: '', location: '', callTime: '', notes: '' }, scenes: [], cast: [] });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let isShared = false;
  let state = load();

  function load() {
    if (location.hash.startsWith('#s=')) {
      const data = C.decodeShare(location.hash.slice(3));
      if (data) { isShared = true; return withIds(data); }
    }
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return withIds(Object.assign(blank(), JSON.parse(raw)));
    } catch (e) { /* ignore corrupt storage */ }
    return blank();
  }
  function withIds(s) {
    s.scenes.forEach((x) => { x.id = x.id || uid(); });
    s.cast.forEach((x) => { x.id = x.id || uid(); });
    return s;
  }
  function save() {
    if (isShared) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.style.display = 'block';
    setTimeout(() => { t.style.display = 'none'; }, 2200);
  }

  // ---------- rendering ----------
  function renderDayFields() {
    document.querySelectorAll('[data-day]').forEach((el) => { el.value = state.day[el.dataset.day] || ''; });
  }

  function renderRows() {
    $('#sceneRows').innerHTML = state.scenes.map((s) => `
      <div class="row">
        <input aria-label="Scene number" placeholder="Sc" value="${esc(s.number)}" data-list="scenes" data-id="${s.id}" data-key="number">
        <input aria-label="Scene description" placeholder="Short description" value="${esc(s.desc)}" data-list="scenes" data-id="${s.id}" data-key="desc">
        <input aria-label="Scene time" type="time" value="${esc(C.normalizeTime(s.time) || '')}" data-list="scenes" data-id="${s.id}" data-key="time">
        <button class="del" aria-label="Delete scene" data-action="del" data-list="scenes" data-id="${s.id}">✕</button>
      </div>`).join('') || '<p class="hint">No scenes yet.</p>';

    $('#castRows').innerHTML = state.cast.map((c) => `
      <div class="row cast">
        <input aria-label="Actor name" placeholder="Name" value="${esc(c.name)}" data-list="cast" data-id="${c.id}" data-key="name">
        <input aria-label="Character" placeholder="Character" value="${esc(c.character)}" data-list="cast" data-id="${c.id}" data-key="character">
        <input aria-label="Cast call time" type="time" value="${esc(C.normalizeTime(c.time) || '')}" data-list="cast" data-id="${c.id}" data-key="time">
        <button class="del" aria-label="Delete cast member" data-action="del" data-list="cast" data-id="${c.id}">✕</button>
      </div>`).join('') || '<p class="hint">No cast yet.</p>';
  }

  function renderSheet() {
    const d = state.day;
    const items = C.buildSchedule(state);
    const hasHead = d.title || d.date || d.location || d.callTime;
    if (!hasHead && !items.length) {
      $('#sheet').innerHTML = '<div class="empty">Nothing here yet. Fill in the shoot day and add scenes or cast.</div>';
      return;
    }
    const head = `
      <div class="sheet-head">
        <p class="title">${esc(d.title || 'Call Sheet')}</p>
        <div class="meta">${esc(C.formatDate(d.date))}${d.date && d.location ? ' · ' : ''}${esc(d.location)}</div>
        ${C.normalizeTime(d.callTime) ? `<div class="general">General call ${esc(C.formatTime(d.callTime))}</div>` : ''}
      </div>
      ${d.notes ? `<div class="notes">${esc(d.notes)}</div>` : ''}`;
    const rows = items
      .filter((it) => it.kind !== 'general') // general call is already in the header
      .map((it) => `
        <div class="item">
          <div class="time ${it.time ? '' : 'none'}">${it.time ? esc(C.formatTime(it.time)) : 'TBC'}</div>
          <div><span class="tag ${it.kind}">${it.kind}</span><strong>${esc(it.title)}</strong>
            ${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ''}</div>
        </div>`).join('');
    $('#sheet').innerHTML = head + (rows || '<div class="empty">Add scenes or cast to see the schedule.</div>');
  }

  function showView(v) {
    const sheet = v === 'sheet';
    $('#editor').classList.toggle('hidden', sheet);
    $('#sheetView').classList.toggle('hidden', !sheet);
    $('#tab-edit').classList.toggle('active', !sheet);
    $('#tab-sheet').classList.toggle('active', sheet);
    if (sheet) renderSheet();
  }

  // ---------- events ----------
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.day) state.day[t.dataset.day] = t.value;
    else if (t.dataset.list) {
      const item = state[t.dataset.list].find((i) => i.id === t.dataset.id);
      if (item) item[t.dataset.key] = t.value;
    } else return;
    save();
  });

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'view-edit') showView('edit');
    else if (a === 'view-sheet') showView('sheet');
    else if (a === 'add-scene') { state.scenes.push({ id: uid(), number: '', desc: '', time: '' }); save(); renderRows(); }
    else if (a === 'add-cast') { state.cast.push({ id: uid(), name: '', character: '', time: '' }); save(); renderRows(); }
    else if (a === 'del') { state[b.dataset.list] = state[b.dataset.list].filter((i) => i.id !== b.dataset.id); save(); renderRows(); }
    else if (a === 'import') {
      const found = C.parseSceneText($('#pasteBox').value);
      if (!found.length) return toast('No scenes found in that text');
      found.forEach((s) => state.scenes.push(Object.assign({ id: uid() }, s)));
      $('#pasteBox').value = ''; save(); renderRows(); toast(found.length + ' scene(s) added');
    }
    else if (a === 'clear') {
      if (confirm('Delete everything on this call sheet?')) { state = blank(); save(); renderDayFields(); renderRows(); renderSheet(); }
    }
    else if (a === 'print') window.print();
    else if (a === 'share') {
      const url = location.href.split('#')[0] + '#s=' + C.encodeShare({ day: state.day, scenes: state.scenes, cast: state.cast });
      const title = state.day.title || 'Call Sheet';
      try {
        if (navigator.share) await navigator.share({ title, url });
        else { await navigator.clipboard.writeText(url); toast('Link copied'); }
      } catch (err) {
        if (err && err.name !== 'AbortError') toast('Could not share. Copy the address bar link instead.');
      }
    }
    else if (a === 'edit-copy') {
      isShared = false; save();
      history.replaceState(null, '', location.pathname);
      location.reload();
    }
  });

  // ---------- init ----------
  renderDayFields();
  renderRows();
  if (isShared) {
    $('#sharedBanner').classList.remove('hidden');
    $('#tabs').classList.add('hidden');
    showView('sheet');
  } else {
    showView('edit');
  }
})();
