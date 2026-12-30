// Stage 5: the derived daily table.
//
// A cache, not data. It lives in its own localStorage key, outside the core: it
// is never exported, imported, merged or synced, so two devices can never
// disagree about a derived number and no deletion has to travel. Every figure on
// the long-range screen is recomputed from the judged states StatsDecision
// already produces; this table only saves the cost of that recomputation.
//
// The stamp is the whole guarantee. It carries the build id, the schema version
// and a fingerprint over the exact bytes the table derives from (the stored core,
// the four journals and today). Any difference throws the table away and the next
// reader rebuilds it. There is no partial invalidation to get wrong, and no
// mutation has to remember to call anything.
//
// No storage writes happen on read paths other than this key, no clock is read
// except the `today` the caller passes in, and nothing here touches the DOM.
const StatsDaily = {
  KEY: DATA_PREFIX + '.daily',
  VERSION: 1,
  // A profile older than ten years is clamped: the same bound the per-habit year
  // vector already uses, and far more than any real history.
  MAX_DAYS: 3660,
  // One character per habit per day, in the table's own habit order. A dash means
  // the habit did not exist that day, so a habit added later never invents days.
  CODES: { complete: 'c', mini: 'm', partial: 'p', fail: 'f', none: 'n', unknown: 'u', rest: 'r', open: 'o' },
  NAMES: { c: 'complete', m: 'mini', p: 'partial', f: 'fail', n: 'none', u: 'unknown', r: 'rest', o: 'open' },

  _store() {
    try { return typeof localStorage === 'undefined' ? null : localStorage; } catch (_) { return null; }
  },
  // Two independent 32-bit FNV-1a passes over the same text, joined: wide enough
  // that a collision cannot be mistaken for an unchanged profile, and cheap
  // enough to run on every visit.
  hash(text) {
    let a = 0x811c9dc5, b = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a ^= c; a = Math.imul(a, 0x01000193);
      b = Math.imul(b ^ (c + i), 0x85ebca6b);
    }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  },
  // Canonical text for the journals: key order must never depend on insertion.
  canon(value) {
    if (Array.isArray(value)) return '[' + value.map(v => this.canon(v)).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + this.canon(value[k])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
  },
  buildId() {
    try { return String(self.APP_BUILD || ''); } catch (_) { return ''; }
  },
  // Everything the table derives from, and nothing else. The core is taken as its
  // stored bytes, so a field added later cannot be silently forgotten here.
  source(snapshot, today) {
    return [String(today), String(snapshot && snapshot.raw || ''), this.canon({
      tracks: snapshot && snapshot.tracks || null,
      flex: snapshot && snapshot.flex || null,
      connected: snapshot && snapshot.connected || null,
      rescue: snapshot && snapshot.rescue || null
    })].join('\n');
  },
  stamp(snapshot, today) {
    return { v: this.VERSION, build: this.buildId(), schema: SCHEMA_VERSION, fp: this.hash(this.source(snapshot, today)) };
  },
  valid(cache, stamp) {
    return !!(cache && cache.v === stamp.v && cache.build === stamp.build && cache.schema === stamp.schema && cache.fp === stamp.fp
      && Array.isArray(cache.h) && cache.d && typeof cache.d === 'object');
  },
  read() {
    const store = this._store();
    if (!store) return null;
    try {
      const raw = store.getItem(this.KEY);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch (_) { return null; }
  },
  write(cache) {
    const store = this._store();
    if (!store) return false;
    try { store.setItem(this.KEY, JSON.stringify(cache)); return true; } catch (_) { return false; }
  },
  clear() {
    const store = this._store();
    if (!store) return false;
    try { store.removeItem(this.KEY); return true; } catch (_) { return false; }
  },
  // The one place the table is derived. The model is built once for the whole
  // history (the same engine the short-range screen reads), then written down as
  // one character per habit per day.
  build(snapshot, today, stamp) {
    const subjects = Array.isArray(snapshot && snapshot.subjects) ? snapshot.subjects.filter(x => x && x.h && x.h.id) : [];
    const h = subjects.map(x => x.h.id);
    const meta = subjects.map(x => ({
      id: x.h.id,
      name: String(x.h.name || '').slice(0, 60),
      type: String(x.h.hType || 'normal'),
      born: DateUtils.format(new Date(Number(x.h.createdAt) || Date.now()))
    }));
    const empty = { v: this.VERSION, build: stamp.build, schema: stamp.schema, fp: stamp.fp, from: today, to: today, h, m: meta, d: {} };
    if (!subjects.length) return empty;
    const born = subjects.map(x => Number(x.h.createdAt) || 0).filter(n => n > 0);
    const firstDay = born.length ? DateUtils.format(new Date(Math.min(...born))) : today;
    const span = Math.round((DateUtils.parse(today) - DateUtils.parse(firstDay)) / 86400000);
    const days = Math.min(this.MAX_DAYS, Math.max(1, span));
    const model = StatsDecision.build({
      now: Date.now(), today, days, end: today, includeOpen: false, year: true,
      subjects, flex: snapshot.flex || {}, connected: snapshot.connected || {}, rescue: snapshot.rescue || {}
    });
    const rows = new Map();
    for (const { h: habit } of subjects) {
      const rec = model.byHabit.get(habit.id);
      if (!rec) continue;
      for (const [d, state] of rec.states) {
        const code = this.CODES[state];
        if (!code) continue;
        let row = rows.get(d);
        if (!row) { row = {}; rows.set(d, row); }
        row[habit.id] = code;
      }
    }
    const dates = [...rows.keys()].sort();
    const d = {};
    for (const date of dates) {
      const row = rows.get(date);
      d[date] = h.map(id => row[id] || '-').join('');
    }
    return { v: this.VERSION, build: stamp.build, schema: stamp.schema, fp: stamp.fp, from: dates[0] || today, to: dates.length ? dates[dates.length - 1] : today, h, m: meta, d };
  },
  // Read the table for this snapshot, rebuilding it only when the stamp moved.
  get(snapshot, today) {
    const stamp = this.stamp(snapshot, today);
    const cached = this.read();
    if (this.valid(cached, stamp)) return { cache: cached, rebuilt: false };
    const fresh = this.build(snapshot, today, stamp);
    this.write(fresh);
    return { cache: fresh, rebuilt: true };
  },
  // Bytes on disk, for the local size budget. This number never leaves the device
  // and has nothing to do with the sync payload.
  size() {
    const store = this._store();
    if (!store) return 0;
    try { return (store.getItem(this.KEY) || '').length; } catch (_) { return 0; }
  },
  // ---- readers ------------------------------------------------------------
  // The habit order is the table's own, so a caller never has to know it.
  code(cache, date, habitId) {
    if (!cache || !cache.d || !Array.isArray(cache.h)) return null;
    const row = cache.d[date];
    const at = cache.h.indexOf(habitId);
    if (typeof row !== 'string' || at < 0 || at >= row.length) return null;
    const ch = row[at];
    return this.NAMES[ch] || null;
  },
  // Counts per code across a closed range, and per habit inside it.
  counts(cache, from, to) {
    const out = { c: 0, m: 0, p: 0, f: 0, n: 0, u: 0, r: 0, o: 0, '-': 0, days: 0 };
    if (!cache || !cache.d) return out;
    for (const date of Object.keys(cache.d)) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      out.days++;
      const row = cache.d[date];
      for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch in out) out[ch]++; }
    }
    return out;
  },
  habitCounts(cache, habitId, from, to) {
    const out = { c: 0, m: 0, p: 0, f: 0, n: 0, u: 0, r: 0, o: 0, '-': 0, days: 0 };
    if (!cache || !cache.d || !Array.isArray(cache.h)) return out;
    const at = cache.h.indexOf(habitId);
    if (at < 0) return out;
    for (const date of Object.keys(cache.d)) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      out.days++;
      const ch = cache.d[date][at];
      if (ch in out) out[ch]++;
    }
    return out;
  },
  // The series a chart reads: one entry per day in the range, oldest first.
  series(cache, from, to) {
    const out = [];
    if (!cache || !cache.d) return out;
    for (const date of Object.keys(cache.d).sort()) {
      if (from && date < from) continue;
      if (to && date > to) continue;
      const row = cache.d[date];
      let done = 0, mini = 0, scheduled = 0;
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === 'c') { done++; scheduled++; }
        else if (ch === 'm') { mini++; scheduled++; }
        else if (ch === 'p' || ch === 'f' || ch === 'n') scheduled++;
      }
      out.push({ d: date, done, mini, scheduled });
    }
    return out;
  }
};
