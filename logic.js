/* Pure logic for the call sheet app. Works in the browser (window.CallSheet) and Node (require). */
(function () {
  const TIME_RE = /(\d{1,2})[:.](\d{2})\s*(am|pm)?|\b(\d{1,2})\s*(am|pm)\b/i;

  const pad = (n) => String(n).padStart(2, '0');

  // Accepts "9:30", "09.30", "9:30am", "2pm", "1430". Returns "HH:MM" (24h) or null.
  function normalizeTime(input) {
    if (!input) return null;
    const s = String(input).trim().toLowerCase();
    let h, m, ap;
    let match = s.match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/);
    if (match) {
      h = +match[1]; m = +match[2]; ap = match[3];
    } else if ((match = s.match(/^(\d{1,2})\s*(am|pm)$/))) {
      h = +match[1]; m = 0; ap = match[2];
    } else if ((match = s.match(/^(\d{2})(\d{2})$/))) {
      h = +match[1]; m = +match[2];
    } else {
      return null;
    }
    if (m > 59) return null;
    if (ap) {
      if (h < 1 || h > 12) return null;
      if (ap === 'pm' && h !== 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
    } else if (h > 23) {
      return null;
    }
    return pad(h) + ':' + pad(m);
  }

  function toMinutes(t) {
    const n = normalizeTime(t);
    if (!n) return null;
    const [h, m] = n.split(':').map(Number);
    return h * 60 + m;
  }

  // "14:30" -> "2:30 PM"
  function formatTime(t) {
    const n = normalizeTime(t);
    if (!n) return '';
    let [h, m] = n.split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + pad(m) + ' ' + ap;
  }

  // "2026-12-18" -> "Friday, 18 December 2026"
  function formatDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!match) return '';
    const d = new Date(+match[1], +match[2] - 1, +match[3]);
    return d.toLocaleDateString(undefined, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
  }

  // Merge general call + scenes + cast into one list sorted by time.
  // Items without a valid time go last. Empty rows are skipped.
  function buildSchedule(state) {
    const items = [];
    const day = state.day || {};
    const gc = normalizeTime(day.callTime);
    if (gc) items.push({ time: gc, kind: 'general', title: 'General call', detail: day.location || '' });

    (state.scenes || []).forEach((s) => {
      const number = (s.number || '').trim();
      const desc = (s.desc || '').trim();
      if (!number && !desc && !normalizeTime(s.time)) return;
      items.push({
        time: normalizeTime(s.time), kind: 'scene',
        title: number ? 'Scene ' + number : 'Scene', detail: desc,
      });
    });

    (state.cast || []).forEach((c) => {
      const name = (c.name || '').trim();
      const character = (c.character || '').trim();
      if (!name && !character && !normalizeTime(c.time)) return;
      items.push({
        time: normalizeTime(c.time), kind: 'cast',
        title: name || 'Unnamed cast', detail: character ? 'as ' + character : '',
      });
    });

    const rank = { general: 0, cast: 1, scene: 2 };
    return items
      .map((it, i) => ({ it, i }))
      .sort((a, b) => {
        const ta = toMinutes(a.it.time), tb = toMinutes(b.it.time);
        if (ta === null && tb !== null) return 1;
        if (tb === null && ta !== null) return -1;
        if (ta !== tb) return ta - tb;
        if (rank[a.it.kind] !== rank[b.it.kind]) return rank[a.it.kind] - rank[b.it.kind];
        return a.i - b.i;
      })
      .map((x) => x.it);
  }

  // Turn pasted plain text into scenes. One scene per line, e.g.
  //   "Sc 12 - INT. KITCHEN - Maya argues with dad - 9:30am"
  //   "14, Rooftop chase, 14:00"
  function parseSceneText(text) {
    const scenes = [];
    String(text || '').split(/\r?\n/).forEach((raw) => {
      let line = raw.trim();
      if (!line) return;

      let time = '';
      const tm = line.match(TIME_RE);
      if (tm) {
        const t = normalizeTime(tm[0].trim());
        if (t) {
          time = t;
          line = line.replace(tm[0], ' ');
        }
      }

      let number = '';
      const nm = line.match(/^\s*(?:sc(?:ene)?\.?\s*#?\s*)?(\d+[A-Za-z]?)(?=[\s,.:\-–—)|]|$)/i);
      if (nm) {
        number = nm[1].toUpperCase();
        line = line.slice(nm[0].length);
      }

      const desc = line
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+(at|@)\s*$/i, '')
        .replace(/^[\s,.:\-–—|@)]+|[\s,.:\-–—|@]+$/g, '');

      if (!number && !desc && !time) return;
      scenes.push({ number, desc, time });
    });
    return scenes;
  }

  // Share links: whole sheet encoded into the URL hash, no server needed.
  function encodeShare(state) {
    const json = JSON.stringify(state);
    const bin = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p) => String.fromCharCode(parseInt(p, 16)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeShare(str) {
    try {
      const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
      const json = decodeURIComponent(
        bin.split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
      );
      const data = JSON.parse(json);
      if (!data || typeof data !== 'object') return null;
      return {
        day: Object.assign({ title: '', date: '', location: '', callTime: '', notes: '' }, data.day),
        scenes: Array.isArray(data.scenes) ? data.scenes : [],
        cast: Array.isArray(data.cast) ? data.cast : [],
      };
    } catch (e) {
      return null;
    }
  }

  const api = { normalizeTime, toMinutes, formatTime, formatDate, buildSchedule, parseSceneText, encodeShare, decodeShare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CallSheet = api;
})();
