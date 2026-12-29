// Phase 4: small fields and balance. Pure reads over a built statistics model,
// the habit records it was built from, and the archive of deleted habits. No
// storage, no clock, no DOM. Every block either shows a figure it can defend or
// says what fell short, and the archive is summed with the same day codes the
// live model uses, so deleting a habit moves no earlier figure.
const StatsFields = {
  // Minimums: below them a block says so instead of printing a number that
  // looks like evidence.
  DOMAIN_MIN_DAYS: 7,
  SKIP_MIN: 3,
  TIME_MIN_MINUTES: 30,
  BAR_CAP: 12,

  // ---- domains -------------------------------------------------------------
  // A habit stores a domain id. Presets live in code; a custom id lives in the
  // profile. An id whose custom domain was deleted is shown as unclassified,
  // never reassigned.
  label(id, domains) {
    if (DOMAIN_LABELS[id]) return DOMAIN_LABELS[id];
    const custom = (domains || []).find(d => d.id === id);
    if (custom) return custom.label;
    return id ? 'مجال محذوف' : DOMAIN_LABELS[DEFAULT_DOMAIN];
  },
  // A judged habit-day is one that was scheduled for that domain and carries a
  // recorded complete or missed outcome. Unrecorded, unproven, rest, neutral,
  // mini and partial days are outside the denominator, so a percentage can only
  // stand on days that actually carry a verdict.
  balance(model, domains) {
    const groups = new Map();
    const row = id => {
      const key = id || DEFAULT_DOMAIN;
      if (!groups.has(key)) groups.set(key, {id:key, judged:0, done:0, mini:0, habits:0, archived:0, dates:new Set()});
      return groups.get(key);
    };
    for (const {h} of model.subjectsList || []) {
      const g = row(h.domain);
      g.habits++;
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      for (const [d, r] of rec.records) {
        if (r.state === 'mini') {g.mini++; continue;}
        if (r.state !== 'complete' && r.state !== 'fail') continue;
        g.judged++;
        g.dates.add(d);
        if (r.state === 'complete') g.done++;
      }
    }
    for (const e of State.archive) {
      const g = row(e.domain);
      let counted = 0;
      for (const [d, c] of Object.entries(e.days)) {
        if (d < model.from || d >= model.end) continue;
        if (c === 'm') {g.mini++; continue;}
        if (c !== 'c' && c !== 'f') continue;
        counted++; g.dates.add(d);
        if (c === 'c') g.done++;
      }
      if (counted) { g.judged += counted; g.archived++; }
    }
    const list = [...groups.values()].map(g => ({...g,
      label: this.label(g.id, domains),
      unclassified: !DOMAIN_LABELS[g.id] && !(domains || []).some(d => d.id === g.id),
      dateCount: g.dates.size,
      pct: g.judged ? Math.round(g.done / g.judged * 100) : null}));
    list.sort((a, b) => b.judged - a.judged || a.label.localeCompare(b.label, 'ar'));
    const total = list.reduce((t, g) => ({judged:t.judged + g.judged, done:t.done + g.done, mini:t.mini + g.mini, habits:t.habits + g.habits, archived:t.archived + g.archived}), {judged:0, done:0, mini:0, habits:0, archived:0});
    // A ranking needs two comparable domains, each with a week of distinct judged
    // dates. An unclassified group is never ranked, and ties are named as ties.
    const eligible = list.filter(g => !g.unclassified && g.dateCount >= this.DOMAIN_MIN_DAYS && g.pct !== null);
    const ranked = eligible.length >= 2;
    const top = ranked ? Math.max(...eligible.map(g => g.pct)) : null;
    const low = ranked ? Math.min(...eligible.map(g => g.pct)) : null;
    const names = pct => eligible.filter(g => g.pct === pct).map(g => g.label);
    return {rows:list, total, min:this.DOMAIN_MIN_DAYS, ranked, eligible:eligible.length,
      pct: total.judged ? Math.round(total.done / total.judged * 100) : null,
      best: ranked ? {pct:top, labels:names(top)} : null,
      worst: ranked ? {pct:low, labels:names(low)} : null,
      tied: ranked && top === low};
  },

  // ---- time invested -------------------------------------------------------
  // Estimated minutes are the user's own estimate per habit, so the total is
  // labelled as an estimate and only counts completed days.
  time(model) {
    const byHabit = new Map();
    for (const {h} of model.subjectsList || []) byHabit.set(h.id, h);
    const week = new Map(), month = new Map();
    let total = 0, days = 0, rated = 0, unratedDone = 0, miniDays = 0;
    const add = (d, minutes) => {
      total += minutes; days++;
      const w = DateUtils.format(Habits._weekStart(DateUtils.parse(d)));
      week.set(w, (week.get(w) || 0) + minutes);
      const m = d.slice(0, 7);
      month.set(m, (month.get(m) || 0) + minutes);
    };
    for (const {h} of model.subjectsList || []) {
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      const minutes = Number(h.minutes) > 0 ? Number(h.minutes) : 0;
      if (minutes) rated++;
      for (const [d, r] of rec.records) {
        if (r.state === 'mini') {miniDays++; continue;}
        if (r.state !== 'complete') continue;
        if (minutes) add(d, minutes); else unratedDone++;
      }
    }
    for (const e of State.archive) {
      const minutes = Number(e.minutes) > 0 ? Number(e.minutes) : 0;
      if (minutes) rated++;
      for (const [d, c] of Object.entries(e.days)) {
        if (d < model.from || d >= model.end) continue;
        if (c === 'm') {miniDays++; continue;}
        if (c !== 'c') continue;
        if (minutes) add(d, minutes); else unratedDone++;
      }
    }
    const weeks = [...week.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([from, minutes]) => ({from, minutes}));
    const months = [...month.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([key, minutes]) => ({key, minutes}));
    return {total, days, rated, unratedDone, miniDays, weeks:weeks.slice(-this.BAR_CAP), months,
      enough: rated > 0 && total >= this.TIME_MIN_MINUTES, min:this.TIME_MIN_MINUTES};
  },

  // ---- recorded skip reasons ----------------------------------------------
  // Counts only days the user actually marked as skipped and gave a reason for.
  // A skip without a reason is counted as a skip with no reason, never guessed.
  skips(model) {
    const counts = new Map();
    let total = 0, unreasoned = 0, fromArchive = 0;
    const add = (id) => {
      total++;
      if (!id || !Object.hasOwn(SKIP_LABELS, id)) {unreasoned++; return;}
      counts.set(id, (counts.get(id) || 0) + 1);
    };
    for (const {h} of model.subjectsList || []) {
      const rec = model.byHabit.get(h.id);
      if (!rec) continue;
      const reasons = h.skipReasons || {};
      for (const [d, r] of rec.records) {
        if (r.state !== 'fail') continue;
        if (h.completions?.[d] !== 'skipped') continue;
        add(reasons[d]);
      }
    }
    for (const e of State.archive) {
      for (const [d, id] of Object.entries(e.skips)) {
        if (d < model.from || d >= model.end) continue;
        add(id); fromArchive++;
      }
    }
    const byReason = [...counts.entries()].map(([id, n]) => ({id, label:SKIP_LABELS[id], n})).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'ar'));
    return {total, unreasoned, fromArchive, byReason, enough: total >= this.SKIP_MIN, min:this.SKIP_MIN};
  },

  all(model, domains) {
    return {balance:this.balance(model, domains), time:this.time(model), skips:this.skips(model)};
  }
};
