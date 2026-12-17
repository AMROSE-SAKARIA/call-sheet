(function () {
  const C = window.CallSheet;
  const KEY = 'callsheet.v1';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 8);
  const blank = () => ({ day: { title: '', date: '', location: '', callTime: '', notes: '' }, scenes: [], cast: [] });
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  const EXAMPLE = [
    'Title: Monsoon Letters – Day 3',
    'Date: 18/12/2026',
    'Location: Fort Kochi Beach',
    'General call: 6:00am',
    '',
    'Scenes',
    'Sc 1 - EXT. BEACH - Sunrise walk - 6:30am',
    'Sc 4 - INT. CAFE - First meeting - 10:00',
    'Sc 7 - EXT. JETTY - Goodbye - 4:30pm',
    '',
    'Cast',
    'Asha Nair as Meera - 6:15am',
    'Ravi Menon as Arjun - 9:30am',
  ].join('\n');

  let isShared = false;
  let filter = 'all';
  let state = load();
  let toastTimer;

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
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      $('#saveState').textContent = 'Saved in this browser';
    } catch (e) {
      $('#saveState').textContent = 'Could not save (storage blocked)';
    }
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function setStatus(msg, ok) {
    const el = $('#aiStatus');
    el.textContent = msg || '';
    el.classList.toggle('ok', !!ok);
  }

  // ---------- rendering ----------
  function renderDayFields() {
    $$('[data-day]').forEach((el) => { el.value = state.day[el.dataset.day] || ''; });
  }

  function renderRows() {
    $('#sceneRows').innerHTML = state.scenes.map((s) => `
      <div class="row">
        <input aria-label="Scene number" placeholder="Sc" value="${esc(s.number)}" data-list="scenes" data-id="${s.id}" data-key="number">
        <input aria-label="Scene description" placeholder="Short description" value="${esc(s.desc)}" data-list="scenes" data-id="${s.id}" data-key="desc">
        <input aria-label="Scene time" type="time" value="${esc(C.normalizeTime(s.time) || '')}" data-list="scenes" data-id="${s.id}" data-key="time">
        <button class="icon-btn" aria-label="Delete scene" title="Delete" data-action="del" data-list="scenes" data-id="${s.id}">✕</button>
      </div>`).join('') || '<p class="hint">No scenes yet. Add one, or use Quick fill above.</p>';

    $('#castRows').innerHTML = state.cast.map((c) => `
      <div class="row cast">
        <input aria-label="Actor name" placeholder="Name" value="${esc(c.name)}" data-list="cast" data-id="${c.id}" data-key="name">
        <input aria-label="Character" placeholder="Character" value="${esc(c.character)}" data-list="cast" data-id="${c.id}" data-key="character">
        <input aria-label="Cast call time" type="time" value="${esc(C.normalizeTime(c.time) || '')}" data-list="cast" data-id="${c.id}" data-key="time">
        <button class="icon-btn" aria-label="Delete cast member" title="Delete" data-action="del" data-list="cast" data-id="${c.id}">✕</button>
      </div>`).join('') || '<p class="hint">No cast yet.</p>';

    $('#sceneCount').textContent = state.scenes.length;
    $('#castCount').textContent = state.cast.length;
  }

  function renderSheet() {
    const d = state.day;
    const all = C.buildSchedule(state).filter((it) => it.kind !== 'general');
    const nScene = all.filter((i) => i.kind === 'scene').length;
    const nCast = all.filter((i) => i.kind === 'cast').length;

    $$('#filters button').forEach((b) => {
      const on = b.dataset.filter === filter;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    const hasHead = d.title || d.date || d.location || C.normalizeTime(d.callTime);
    if (!hasHead && !all.length) {
      $('#sheet').innerHTML = `
        <div class="empty">
          <div class="empty-ico">🎬</div>
          <p>Nothing here yet. Fill in the shoot day or paste a scene list.</p>
          <button class="btn primary no-print" data-action="example">Try an example</button>
        </div>`;
      return;
    }

    const chips = [];
    if (d.date) chips.push(`<span class="chip">📅 ${esc(C.formatDate(d.date))}</span>`);
    if (d.location) chips.push(`<span class="chip">📍 ${esc(d.location)}</span>`);

    const head = `
      <div class="sheet-head">
        <div class="eyebrow">Call sheet</div>
        <div class="title">${esc(d.title || 'Untitled shoot')}</div>
        ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
        ${C.normalizeTime(d.callTime) ? `<div class="general"><small>General call</small><span>${esc(C.formatTime(d.callTime))}</span></div>` : ''}
      </div>
      <div class="stats"><span><b>${plural(nScene, 'scene')}</b></span><span><b>${nCast}</b> cast</span></div>
      ${d.notes ? `<div class="notes">${esc(d.notes)}</div>` : ''}`;

    const shown = filter === 'all' ? all : all.filter((i) => i.kind === filter);
    const rows = shown.map((it, i) => `
      <div class="item ${it.kind}" style="--i:${i}">
        <div class="time ${it.time ? '' : 'none'}">${it.time ? esc(C.formatTime(it.time)) : 'TBC'}</div>
        <div><span class="tag">${it.kind}</span><strong>${esc(it.title)}</strong>
          ${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ''}</div>
      </div>`).join('');
    $('#sheet').innerHTML = head + (rows || '<div class="empty"><p>Nothing to show for this filter yet.</p></div>');
  }

  function showView(v) {
    const sheet = v === 'sheet';
    $('#editor').classList.toggle('hidden', sheet);
    $('#sheetView').classList.toggle('hidden', !sheet);
    $('#tab-edit').classList.toggle('active', !sheet);
    $('#tab-sheet').classList.toggle('active', sheet);
    if (sheet) renderSheet();
    window.scrollTo({ top: 0 });
  }

  // ---------- AI / text fill ----------
  // Optional AI: calls Gemini straight from the browser using the user's own key (kept in localStorage).
  const AI_KEY = 'callsheet.geminikey';
  const AI_MODEL = 'callsheet.geminimodel';
  const store = {
    get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  const localISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const DEFAULT_MODEL = 'gemini-flash-latest'; // change here if Google retires this name
  const aiKeyNow = () => store.get(AI_KEY);

  async function askAI(text) {
    const key = aiKeyNow();
    if (!key) throw new Error('no key');
    const model = store.get(AI_MODEL) || DEFAULT_MODEL;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(C.buildGeminiRequest(text, localISO())),
        signal: ctl.signal,
      });
      if (!r.ok) throw new Error('status ' + r.status);
      const parsed = C.parseGeminiResponse(await r.json());
      if (!parsed) throw new Error('unreadable');
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  }

  function aiReason(e) {
    const m = String((e && e.message) || '');
    if (m === 'no key') return 'no Gemini key added';
    if (/status (400|401|403)/.test(m)) return 'Google rejected the key or its restrictions';
    if (m === 'status 404') return 'Gemini model name not found';
    if (m === 'status 429') return 'quota reached';
    if (/status 5/.test(m)) return 'Google had a server error';
    if (m === 'unreadable') return 'the reply could not be read';
    if (e && e.name === 'AbortError') return 'timed out';
    return 'request blocked or offline';
  }

  const isEmptyParse = (p) => !p.scenes.length && !p.cast.length && !Object.keys(p.day).length;

  function applyParsed(p) {
    Object.keys(p.day).forEach((k) => {
      if (!p.day[k]) return;
      if (k === 'notes' && state.day.notes && !state.day.notes.includes(p.day.notes)) state.day.notes += '\n\n' + p.day.notes;
      else state.day[k] = p.day[k];
    });
    p.scenes.forEach((s) => state.scenes.push(Object.assign({ id: uid() }, s)));
    p.cast.forEach((c) => state.cast.push(Object.assign({ id: uid() }, c)));
    save(); renderDayFields(); renderRows();
  }

  async function fillFromText() {
    const text = $('#pasteBox').value.trim();
    if (!text) { setStatus('Paste some text first'); return; }
    const btn = $('#fillBtn');
    btn.disabled = true; setStatus('Reading your text…');
    let parsed = null, via = 'ai', why = '';
    try { parsed = await askAI(text); } catch (e) { parsed = null; why = aiReason(e); console.warn('AI fill failed:', e); }
    const hadKey = !!aiKeyNow();
    if (parsed && isEmptyParse(parsed)) { parsed = null; why = 'the AI found nothing in the text'; }
    if (!parsed) { parsed = C.parseCallSheetText(text); via = 'local'; }
    btn.disabled = false;
    if (isEmptyParse(parsed)) { setStatus('Could not find any scenes or cast in that text'); return; }
    applyParsed(parsed);
    const summary = plural(parsed.scenes.length, 'scene') + ', ' + parsed.cast.length + ' cast' + (Object.keys(parsed.day).length ? ', shoot day details' : '');
    setStatus((via === 'ai' ? 'Filled with AI: ' : hadKey ? 'AI unavailable (' + why + '), used built-in reader: ' : 'Filled with the built-in reader (add a Gemini key for AI): ') + summary, true);
    toast('Sheet updated');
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

  $('#pasteBox').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fillFromText(); }
  });

  function addRow(list, blankItem, rowsSel) {
    state[list].push(Object.assign({ id: uid() }, blankItem));
    save(); renderRows();
    const rows = $$(rowsSel + ' .row');
    const last = rows[rows.length - 1];
    if (last) last.querySelector('input').focus();
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'view-edit') showView('edit');
    else if (a === 'view-sheet') showView('sheet');
    else if (a === 'filter') { filter = b.dataset.filter; renderSheet(); }
    else if (a === 'add-scene') addRow('scenes', { number: '', desc: '', time: '' }, '#sceneRows');
    else if (a === 'add-cast') addRow('cast', { name: '', character: '', time: '' }, '#castRows');
    else if (a === 'del') { state[b.dataset.list] = state[b.dataset.list].filter((i) => i.id !== b.dataset.id); save(); renderRows(); }
    else if (a === 'import') fillFromText();
    else if (a === 'example') {
      showView('edit');
      $('#pasteBox').value = EXAMPLE;
      setStatus('Example loaded. Tap Fill my sheet.');
      $('#pasteBox').focus();
    }
    else if (a === 'clear') {
      if (confirm('Delete everything on this call sheet?')) { state = blank(); save(); renderDayFields(); renderRows(); renderSheet(); setStatus(''); }
    }
    else if (a === 'print') { showView('sheet'); window.print(); }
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

  $('#aiHint').textContent = 'Without a key, a built-in reader fills the sheet. For messier text, paste your own free Gemini API key from Google AI Studio to switch on AI. It is stored only in this browser and sent only to Google.';
  if (!store.get(AI_KEY)) $('.aikey').open = true;
  $('#aiKey').value = store.get(AI_KEY);
  $('#aiKey').addEventListener('change', (e) => {
    store.set(AI_KEY, e.target.value.trim());
    toast(e.target.value.trim() ? 'AI key saved in this browser' : 'AI key removed');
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
