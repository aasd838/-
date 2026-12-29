/* Phase 1 editor policy and isolated-only suggestion state. No network or schema change. */
'use strict';
window.Phase1 = (() => {
  const copy = v => JSON.parse(JSON.stringify(v));
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const text = v => String(v ?? '').trim();
  const dates = (arr,lo,hi) => [...new Set((arr || []).map(Number).filter(v => Number.isInteger(v) && v>=lo && v<=hi))].sort((a,b) => a-b);
  const lines = v => [...new Set(String(v || '').split('\n').map(text).filter(Boolean))];
  const canonical = v => ({
    ...v, name:text(v.name), unit:text(v.unit), stack:text(v.stack), tiny:text(v.tiny), identity:text(v.identity),
    trigger:text(v.trigger), alternative:text(v.alternative), energy:Number(v.energy), ramp:Math.max(0,Math.min(999,Math.trunc(Number(v.ramp) || 0))),
    taper: /^[0-7]$/.test(v.taper) ? Number(v.taper) : null, itemsText:lines(v.itemsText),
    domain: text(v.domain) || 'personal', minutes: /^\d{1,3}$/.test(text(v.minutes)) ? Number(text(v.minutes)) : null,
    weeklyDays:dates(v.weeklyDays,0,6), monthDays:dates(v.monthDays,1,32),
    reminders:[...new Set(v.reminders.filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort()
  });
  const tinyEligible = h => h.hType === 'normal' || (h.hType === 'quant' && h.qMode === 'atLeast');
  function editable(f) {
    return ['name','color','hType','scheduleType','startDate','stack','after','identity','domain','minutes',
      ...({weekly:['weeklyDays'],monthdays:['monthDays'],interval:['intervalDays'],frequency:['frequency']}[f.scheduleType] || []),
      ...(f.hType === 'window' ? [] : ['reminders']), ...(tinyEligible(f) ? ['tiny'] : []),
      ...({normal:['energy','multi','perDay'],quant:['qMode','target','unit', ...(f.qMode === 'atLeast' ? ['timer','ramp'] : [])],
        negative:['trigger','alternative','taper'],window:['windowFrom','windowTo','windowReminder']}[f.hType] || [])];
  }
  function wouldCycle(habits, target, anchor) {
    const seen = new Set();
    while (anchor) {
      if (anchor === target || seen.has(anchor)) return true;
      seen.add(anchor);
      anchor = habits.find(h => h.id === anchor)?.after;
    }
    return false;
  }
  function start(app) {
    const { State, Habits, DateUtils, UI } = app;
    const key = app.STORAGE_KEY.replace(/\.v3$/,'.suggestions');
    const today = () => DateUtils.todayStr();
    const shift = (d,n) => DateUtils.format(DateUtils.addDays(DateUtils.parse(d),n));
    const date = d => DateUtils.parse(d);
    const root = document.getElementById('phase1Suggestion');
    let state = { start:today(), scanned:today(), done:{}, negative:{}, policy:{}, last:'' };
    let appliedPolicyRaw, suspended=false;
    try { appliedPolicyRaw=localStorage.getItem(key);const raw=JSON.parse(appliedPolicyRaw || 'null');if (raw?.start) state=raw; } catch (_) {appliedPolicyRaw=undefined;}
    const policyCurrent=()=>{try{return appliedPolicyRaw===localStorage.getItem(key);}catch(_){return false;}};
    const save=()=>{try {if (!policyCurrent()) return;const raw=JSON.stringify(state);localStorage.setItem(key,raw);appliedPolicyRaw=raw;} catch (_) {}};
    save();
    const pending = new Map();
    let current = null, timer;
    const miniKey = id => `mini|${id}`;
    const stackKey = (anchor, id) => `stack|${anchor}|${id}`;
    const full = (h,d) => Habits.isScheduled(h,date(d)) && Habits.dayState(h,d) === 'done';
    const tracking = () => !app.Storage._locked && adoptPolicy() && State.habits.length > 0;
    function valid(c) {
      const h = Habits.getById(c.id);
      if (!h || Habits.isPaused(h)) return false;
      if (c.kind === 'mini') return tinyEligible(h) && !String(h.tiny || '').trim() && (
        (c.reason === 'first-negative' && state.negative[h.id] && !full(h,state.negative[h.id])) ||
        Object.keys(state.done[h.id] || {}).filter(d => full(h,d)).length >= 5);
      const a = Habits.getById(c.anchor);
      return a && !h.after && !Habits.isPaused(a) && !wouldCycle(State.habits,h.id,a.id) && ordered(a,h).length >= 3;
    }
    function ordered(a,h) {
      const x = state.done[a.id] || {}, y = state.done[h.id] || {}, cutoff = shift(today(),-13);
      return Object.keys(y).filter(d => d >= cutoff && d <= today() && x[d] && x[d] < y[d] && full(a,d) && full(h,d));
    }
    function eligible(c) {
      const p = state.policy[c.key];
      return valid(c) && (!p || (!p.never && p.shows === 1 && p.snooze && today() >= p.snooze && c.day > p.lastEvent));
    }
    function hide() { current = null; root.hidden = true; }
    function tick() {
      clearTimeout(timer);
      if (State.currentView==='garden' || suspended || !tracking() || document.hidden || document.querySelector('.modal-overlay.active')) return;
      if (current && (state.last !== today() || !valid(current))) hide();
      if (current) return;
      if (state.last === today()) { pending.clear(); return; }
      const candidates = [...pending.values()].filter(eligible);
      pending.clear();
      candidates.sort((a,b) => Number(a.kind !== 'mini') - Number(b.kind !== 'mini') || a.key.localeCompare(b.key));
      if (!candidates.length) return;
      current = candidates[0]; state.last = today();
      const p = state.policy[current.key] || {};
      state.policy[current.key] = { ...p, shows:(p.shows || 0)+1, lastEvent:current.day };
      save();
      showCurrent();
    }
    function showCurrent() {
      const h = Habits.getById(current.id), a = Habits.getById(current.anchor);
      root.hidden = false;
      document.getElementById('suggestionTitle').textContent = current.kind === 'mini' ? `تريد ضبط نسخة الدقيقتين لـ«${h.name}»؟` : `تريد ربط «${h.name}» بعد «${a.name}»؟`;
    }
    function queue(c) { pending.set(c.key,c); clearTimeout(timer); timer = setTimeout(tick,0); }
    function mini(h, day, reason) { queue({key:miniKey(h.id), kind:'mini', id:h.id, day, reason}); }
    function negative(h, day) {
      if (state.negative[h.id]) return;
      state.negative[h.id] = day;
      mini(h,day,'first-negative');
    }
    function record(h,d) {
      if (!tracking() || d < state.start || d !== today()) return;
      const map = state.done[h.id] ||= {};
      if (full(h,d)) {
        if (map[d]) return;
        map[d] = h.recordAt[d] || Date.now();
        mini(h,d,'full');
        for (const a of State.habits) if (a.id !== h.id && state.done[a.id]?.[d] && state.done[a.id][d] < map[d]) {
          queue({key:stackKey(a.id,h.id),kind:'stack',anchor:a.id,id:h.id,day:d});
        }
      } else {
        delete map[d];
        if (h.completions[d] === 'skipped' && Habits.isScheduled(h,date(d))) {
          if (state.negative[h.id]) mini(h,d,'first-negative');
          else negative(h,d);
        }
      }
      save();
    }
    function scan() {
      resumeGarden();
      if (State.currentView==='garden' || suspended || !tracking() || document.hidden) return;
      const now = today();
      // Start of day is already seeded on the first load. Never mine pre-build history.
      // Increment by local calendar days rather than by 24-hour arithmetic.
      if (state.scanned >= now) { tick(); return; }
      for (let d = state.scanned; d < now; d = shift(d,1)) {
        for (const h of State.habits) {
          if (!tinyEligible(h) || !Habits.isScheduled(h,date(d)) || !Habits.existedOn(h,date(d))) continue;
          if (Habits.dayState(h,d) !== 'missed') continue;
          if (!state.negative[h.id]) negative(h,d);
          else mini(h,d,'first-negative');
        }
      }
      state.scanned = now; save(); tick();
    }
    function choose(which) {
      if (State.currentView==='garden' || suspended) return;
      const previous=current;
      if (!policyCurrent() && (!adoptPolicy() || current!==previous)) return;
      const c = current;
      if (!c) return;
      const p = state.policy[c.key];
      if (which === 'never' || which === 'open') p.never = true;
      if (which === 'dismiss' && p.shows < 2) p.snooze = shift(today(),7);
      save();
      if (which === 'open' && valid(c)) {
        const opener = document.activeElement;
        hide(); UI.openEditor(c.id, opener);
        document.getElementById('reinforceOptions').open = true;
        const field = document.getElementById(c.kind === 'mini' ? 'tinyInput' : 'afterSelect');
        if (c.kind === 'stack') field.value = c.anchor;
        field.focus();
        return;
      }
      hide(); document.getElementById('fabBtn')?.focus({preventScroll:true});
    }
    document.getElementById('suggestionOpen').addEventListener('click', () => choose('open'));
    document.getElementById('suggestionDismiss').addEventListener('click', () => choose('dismiss'));
    document.getElementById('suggestionNever').addEventListener('click', () => choose('never'));
    document.addEventListener('visibilitychange',scan);
    setInterval(scan,30000);
    scan();
    function setGarden(active) {
      if (active) {suspended=true;root.inert=true;root.hidden=true;return;}
      resumeGarden();
    }
    function resumeGarden() {
      if (!suspended || State.currentView==='garden' || !app.Storage.representsSavedCore() || !adoptPolicy()) return;
      suspended=false;root.inert=false;
      if (current && state.last===today() && valid(current)) showCurrent();
      else if (current) hide();
    }
    function adoptPolicy() {
      if (policyCurrent()) return true;
      const previous=current,impression=previous?state.policy[previous.key]:null;
      try {
        const raw=localStorage.getItem(key), next=JSON.parse(raw||'null');
        if (!next || typeof next!=='object' || Array.isArray(next) || !/^\d{4}-\d{2}-\d{2}$/.test(next.start) || !/^\d{4}-\d{2}-\d{2}$/.test(next.scanned) || typeof next.last!=='string' || ['done','negative','policy'].some(k=>!next[k]||typeof next[k]!=='object'||Array.isArray(next[k]))) {hide();return false;}
        state=next;appliedPolicyRaw=raw;
        for (const [k,c] of pending) if(!eligible(c))pending.delete(k);
        if (previous && (!impression || !same(impression,state.policy[previous.key]) || state.last!==today() || !valid(previous))) hide();
        return true;
      } catch (_) {hide();return false;}
    }
    window.addEventListener('storage',e=>{if((!e.key||e.key===key)&&!policyCurrent()){adoptPolicy();resumeGarden();}});
    return { record, scan, tick, setGarden, resumeGarden };
  }
  return { copy, same, canonical, editable, wouldCycle, start };
})();
