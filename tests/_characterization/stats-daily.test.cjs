'use strict';
// Stage 5, section 1: the derived daily table as a cache.
// The witness runs the assembled module bytes with a stub engine: it proves the
// cache mechanics (stamp, rebuild, storage isolation, readers, size) without
// re-testing StatsDecision. Equality against a real recomputation is proven in
// the browser suite, where the real engine and a three-year synthetic profile
// exist.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const root = process.env.HABITS_REPO || resolve(__dirname, '../..');
const { build } = JSON.parse(readFileSync(resolve(root, 'tests/_pins/runtime-1.0.34-phase5-daily.json'), 'utf8'));
const runtime = readFileSync(resolve(root, `${build}-app.js`), 'utf8');
const start = runtime.indexOf('\nconst StatsDaily = {') + 1;
const end = runtime.indexOf('\nconst ', start);
assert.ok(start > 0 && end > start, 'the derived daily table must be inlined in the assembled app');
const source = runtime.slice(start, end);

const store = () => {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    keys: () => [...map.keys()],
    raw: map
  };
};
// Date helpers with the same contract as the app's: local midnight, ISO day text.
const DateUtils = {
  format(d) { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; },
  parse(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); },
  addDays(d, n) { const c = new Date(d); c.setDate(c.getDate() + n); return c; }
};
// A stub engine: one habit, one completed day, one rest day, so the table's
// shape and readers can be checked without the real model.
const makeEngine = days => ({
  build() {
    const states = new Map();
    for (const d of days) states.set(d, 'rest');
    if (days.length) states.set(days[days.length - 1], 'complete');
    if (days.length > 1) states.set(days[days.length - 2], 'fail');
    return { byHabit: new Map([['h1', { states }]]) };
  }
});
const load = (localStorage, engine, appBuild = 'release-test') => {
  const context = {
    DATA_PREFIX: 'habitsProductionV2',
    SCHEMA_VERSION: 8,
    DateUtils,
    StatsDecision: engine,
    localStorage,
    self: { APP_BUILD: appBuild }
  };
  return vm.runInNewContext(source + '\nStatsDaily;', context, { timeout: 1000, codeGeneration: { strings: false, wasm: false } });
};
const dayList = (from, count) => {
  const out = [];
  let d = DateUtils.parse(from);
  for (let i = 0; i < count; i++) { out.push(DateUtils.format(d)); d = DateUtils.addDays(d, 1); }
  return out;
};
const snapshot = (raw, extra = {}) => ({
  raw, tracks: {}, flex: {}, connected: {}, rescue: {},
  subjects: [{ h: { id: 'h1', name: 'عادة', hType: 'normal', createdAt: DateUtils.parse('2026-01-01').getTime() } }],
  ...extra
});

test('the table is one character per habit per day and a dash before the habit existed', () => {
  const days = dayList('2026-01-01', 4);
  const table = load(store(), makeEngine(days));
  const { cache, rebuilt } = table.get(snapshot('core-1'), '2026-01-04');
  assert.equal(rebuilt, true);
  assert.equal(cache.h.join(','), 'h1');
  assert.equal(Object.keys(cache.d).join(','), days.join(','));
  assert.equal(cache.d['2026-01-01'], 'r');
  assert.equal(cache.d['2026-01-03'], 'f');
  assert.equal(cache.d['2026-01-04'], 'c');
  assert.equal(table.code(cache, '2026-01-04', 'h1'), 'complete');
  assert.equal(table.code(cache, '2026-01-04', 'nope'), null);
});

test('a second read with the same sources reuses the table, and any source change rebuilds it', () => {
  const days = dayList('2026-01-01', 3);
  const storage = store();
  const table = load(storage, makeEngine(days));
  assert.equal(table.get(snapshot('core-1'), '2026-01-03').rebuilt, true);
  assert.equal(table.get(snapshot('core-1'), '2026-01-03').rebuilt, false, 'an unchanged profile must not rebuild');
  assert.equal(table.get(snapshot('core-2'), '2026-01-03').rebuilt, true, 'a changed core must rebuild');
  assert.equal(table.get(snapshot('core-2', { flex: { periods: [{ id: 'p' }] } }), '2026-01-03').rebuilt, true, 'a changed journal must rebuild');
  assert.equal(table.get(snapshot('core-2', { flex: { periods: [{ id: 'p' }] } }), '2026-01-04').rebuilt, true, 'a new day must rebuild');
});

test('a corrupt or foreign cache is thrown away instead of trusted', () => {
  const days = dayList('2026-01-01', 2);
  const storage = store();
  const table = load(storage, makeEngine(days));
  storage.setItem(table.KEY, '{not json');
  assert.equal(table.get(snapshot('core-1'), '2026-01-02').rebuilt, true);
  const good = JSON.parse(storage.getItem(table.KEY));
  storage.setItem(table.KEY, JSON.stringify({ ...good, schema: 7 }));
  assert.equal(table.get(snapshot('core-1'), '2026-01-02').rebuilt, true, 'a schema move must rebuild');
  storage.setItem(table.KEY, JSON.stringify({ ...good, build: 'release-old' }));
  assert.equal(table.get(snapshot('core-1'), '2026-01-02').rebuilt, true, 'a new build must rebuild');
});

test('the table lives in its own key, outside the core and outside every data key', () => {
  const table = load(store(), makeEngine(dayList('2026-01-01', 2)));
  assert.equal(table.KEY, 'habitsProductionV2.daily');
  assert.notEqual(table.KEY, 'habitsProductionV2.v3');
  assert.ok(!table.KEY.startsWith('habitsProductionV2.v3'), 'the table must never sit under the core key');
  const storage = store();
  const scoped = load(storage, makeEngine(dayList('2026-01-01', 2)));
  scoped.get(snapshot('core-1'), '2026-01-02');
  assert.equal(storage.keys().join(','), 'habitsProductionV2.daily', 'writing the table must not touch any other key');
  assert.equal(scoped.clear(), true);
  assert.equal(storage.keys().length, 0);
});

test('readers count the range and the habit, and the series carries one entry per day', () => {
  const days = dayList('2026-01-01', 5);
  const table = load(store(), makeEngine(days));
  const { cache } = table.get(snapshot('core-1'), '2026-01-05');
  const all = table.counts(cache, '2026-01-01', '2026-01-05');
  assert.equal(all.days, 5);
  assert.equal(all.c, 1);
  assert.equal(all.f, 1);
  assert.equal(all.r, 3);
  const part = table.counts(cache, '2026-01-04', '2026-01-05');
  assert.equal(part.days, 2);
  assert.equal(part.c, 1);
  assert.equal(part.f, 1);
  const one = table.habitCounts(cache, 'h1', '2026-01-01', '2026-01-05');
  assert.equal(one.c, 1);
  const series = table.series(cache, '2026-01-01', '2026-01-05');
  assert.equal(series.map(x => x.d).join(','), days.join(','));
  assert.equal(series[4].done, 1);
  assert.equal(series[3].scheduled, 1);
  assert.equal(series[0].scheduled, 0);
});

test('three years of ten habits stay far inside the local budget', () => {
  const days = dayList('2024-01-01', 1095);
  const states = new Map(days.map((d, i) => [d, i % 3 ? 'complete' : 'fail']));
  const engine = { build: () => ({ byHabit: new Map(Array.from({ length: 10 }, (_, n) => [`h${n}`, { states }])) }) };
  const storage = store();
  const table = load(storage, engine);
  const subjects = Array.from({ length: 10 }, (_, n) => ({ h: { id: `h${n}`, name: `عادة ${n}`, hType: 'normal', createdAt: DateUtils.parse('2024-01-01').getTime() } }));
  const { cache } = table.get({ raw: 'core-3y', tracks: {}, flex: {}, connected: {}, rescue: {}, subjects }, '2026-12-29');
  assert.equal(Object.keys(cache.d).length, 1095);
  assert.equal(cache.d['2024-01-01'].length, 10);
  const bytes = table.size();
  assert.ok(bytes > 0 && bytes < 1024 * 1024, `the table must stay under the 1 MB local budget, measured ${bytes}`);
});
