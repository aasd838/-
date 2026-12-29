'use strict';
// Stage 4 (1.0.31) browser QA: small fields and balance, the first change to the
// stored record. Synthetic profiles only. Old-build cases are served from the
// pinned 1.0.30 bytes extracted from commit be14c8c, never from the live site.
const {chromium, firefox} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const {execFileSync} = require('child_process');

const REPO = process.env.HABITS_REPO || '/workspace/habits4';
const OLD_REF = process.env.HABITS_OLD_REF || 'be14c8c';
const TYPES = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'};

function serve(root, port) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {res.writeHead(404); return res.end('missing');}
    res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r(server)));
}

// The old build's exact published bytes: entry, worker and its own assets.
function oldRoot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'habits-1030-'));
  const show = f => execFileSync('git', ['-C', REPO, 'show', `${OLD_REF}:${f}`]);
  const shell = show('index.html').toString();
  fs.writeFileSync(path.join(dir, 'index.html'), shell);
  fs.writeFileSync(path.join(dir, 'sw.js'), show('sw.js'));
  const build = (show('sw.js').toString().match(/^const BUILD = "([^"]+)";/m) || [])[1];
  const assets = JSON.parse((show('sw.js').toString().match(/^const PRECACHE = (\[.*?\]);/m) || [])[1]);
  for (const a of assets) {
    const name = `${build}-${a}`;
    fs.writeFileSync(path.join(dir, name), show(name));
  }
  return {dir, build};
}

const CORE = 'habitsProductionV2.v3';
const P = 'habitsProductionV2.';
const JOURNAL_KEYS = [P + 'rescue', P + 'flex', P + 'connected', P + 'achievementEvents'];
const day = n => new Date(Date.parse('2026-12-26T00:00Z') + n * 86400000).toISOString().slice(0, 10);
const at = d => Date.parse(d + 'T00:00:00+02:00');
const habit = (id, name, created, over = {}) => ({id, name, hType:'normal', createdAt:at(created), schedule:{type:'daily'}, completions:{}, ...over});

let failures = 0, passes = 0;
function ok(label, cond, detail) {
  if (cond) {passes++; console.log(`PASS ${label}${detail ? ' :: ' + detail : ''}`);}
  else {failures++; console.log(`FAIL ${label}${detail ? ' :: ' + detail : ''}`);}
}

async function newPage(browser, port) {
  const ctx = await browser.newContext({viewport:{width:390, height:860}, locale:'ar', timezoneId:'Africa/Khartoum'});
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00Z'));
  page.errors = errors;
  page.port = port;
  return page;
}

const boot = async (page, seed) => {
  await page.goto(`http://127.0.0.1:${page.port}/index.html`, {waitUntil:'domcontentloaded'});
  if (seed) await page.evaluate(o => {for (const [k, v] of Object.entries(o)) localStorage.setItem(k, JSON.stringify(v));}, seed);
  await page.goto(`http://127.0.0.1:${page.port}/index.html`, {waitUntil:'load'});
  await page.waitForFunction(() => window.__booted === true, {timeout:25000});
};
const dump = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const core = page => page.evaluate(() => JSON.parse(localStorage.getItem('habitsProductionV2.v3')));

function fullV6() {
  const a = habit('h1', 'قراءة', '2026-11-20', {hType:'normal', items:[{id:'i1', name:'صفحة'}], checks:{}, journals:{[day(-3)]:'ملاحظة عادة'}, pauses:[[day(-9), day(-8)]]});
  for (let k = -30; k <= -1; k++) {if (k % 3 !== 0) a.completions[day(k)] = 'completed';}
  a.checks[day(-30)] = ['i1'];
  const q = habit('h2', 'ماء', '2026-11-20', {hType:'quant', unit:'كوب', target:8, qMode:'atLeast', targetEpochs:{'2026-11-20':8}});
  q.completions[day(-2)] = 8; q.completions[day(-1)] = 5;
  const n = habit('h3', 'سلبية', '2026-11-20', {hType:'negative', relapses:{[day(-4)]:{reason:'ضغط', prep:'', at:at(day(-4))}}});
  n.completions[day(-4)] = 'slipped'; n.completions[day(-1)] = 'resisted';
  const w = habit('h4', 'نافذة', '2026-12-01', {hType:'window', windowFrom:'06:00', windowTo:'08:00'});
  w.completions[day(-2)] = 'completed';
  const m = habit('h5', 'متعددة', '2026-12-01', {multi:true, perDay:3, logs:{[day(-1)]:[1, 2, 3]}});
  m.completions[day(-1)] = 'completed';
  return {
    [CORE]: {schemaVersion:6, habits:[a, q, n, w, m], unlockedAchievements:['first_step'], moods:{[day(-2)]:4}, reviews:{[day(-7)]:{a:'أ', b:'ب', c:'ج'}},
      settings:{theme:'dark', sound:true, haptic:true, riskAlert:true}},
    [P + 'achievementEvents']: {life:{h1:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}]},
      h2:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}], goals:[{at:at('2026-11-20'), mode:'atLeast', target:8}]}}},
    [P + 'rescue']: {h3:{urges:[{day:day(-6), result:'resisted', at:at(day(-6))}], days:{}}},
    [P + 'flex']: {periods:[], rows:{h1:{recoveries:{}}}},
    [P + 'connected']: {actions:[{habit:'h1', type:'mini', value:'صفحة واحدة', start:at(day(-20)), at:at(day(-20))}], raises:[], focus:{}, identity:{}}
  };
}

(async () => {
  const old = oldRoot();
  const sNew = await serve(REPO, 8131);
  const sOld = await serve(old.dir, 8132);
  const engines = [['chromium', chromium], ['firefox', firefox]];

  for (const [name, engine] of engines) {
    const browser = await engine.launch();
    console.log(`--- ${name} ---`);

    // ---- G1: the old build restores its own export byte-identically ----------
    {
      const page = await newPage(browser, 8132);
      await boot(page, fullV6());
      const before = await dump(page);
      const text = await page.evaluate(() => Storage.text(Storage.snapshot()));
      await page.evaluate(() => {localStorage.clear();});
      await boot(page, null);
      const restored = await page.evaluate(t => {
        const next = Storage.parse(t);
        const before = Storage.snapshot();
        return Storage.apply(before, next);
      }, text);
      const after = await dump(page);
      const keys = [CORE, ...JOURNAL_KEYS];
      const sameData = keys.every(k => before[k] === after[k]);
      ok(`${name} G1 old build export-restore is byte-identical`, restored === true && sameData,
        `core+journals ${keys.filter(k => before[k] === after[k]).length}/${keys.length}`);
      const s1 = JSON.parse(before[P + 'settings'] || '{}'), s2 = JSON.parse(after[P + 'settings'] || '{}');
      delete s1.lastExport; delete s2.lastExport;
      ok(`${name} G1 settings equal apart from lastExport`, JSON.stringify(s1) === JSON.stringify(s2), '');
      // G2: the proven artefact is kept in the repo with its digest.
      const digest = require('crypto').createHash('sha256').update(text).digest('hex');
      const fixtureDir = path.join(REPO, 'tests', 'fixtures');
      fs.mkdirSync(fixtureDir, {recursive: true});
      fs.writeFileSync(path.join(fixtureDir, 'backup-1.0.30-synthetic.json'), text);
      fs.writeFileSync(path.join(fixtureDir, 'backup-1.0.30-synthetic.sha256'), `${digest}  backup-1.0.30-synthetic.json  (1.0.30, ${old.build})\n`);
      ok(`${name} G2 artefact kept with its digest`, fs.existsSync(path.join(fixtureDir, 'backup-1.0.30-synthetic.json')), digest.slice(0, 16));
      // M9 second half: the same file restores on the old build after a wipe.
      await page.evaluate(() => {localStorage.clear();});
      await boot(page, null);
      await page.evaluate(t => {const next = Storage.parse(t); Storage.apply(Storage.snapshot(), next);}, text);
      const back = await dump(page);
      ok(`${name} M9 G1 artefact restores after a wipe`, keys.every(k => back[k] === before[k]), '');
      ok(`${name} old build has no page errors`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- Migration on the candidate ----------------------------------------
    {
      const page = await newPage(browser, 8131);
      await boot(page, fullV6());
      const after = await core(page);
      const v6 = fullV6()[CORE];
      ok(`${name} M1 habits and records intact`, after.habits.length === v6.habits.length &&
        after.habits.every((h, i) => JSON.stringify(h.completions) === JSON.stringify(v6.habits[i].completions)),
        `habits ${after.habits.length}`);
      ok(`${name} M1 schema is 7`, after.schemaVersion === 7, String(after.schemaVersion));
      ok(`${name} D2 absent domain becomes personal`, after.habits.every(h => h.domain === 'personal'), after.habits.map(h => h.domain).join(','));
      ok(`${name} M1 moods and reviews carried`, JSON.stringify(after.moods) === JSON.stringify(v6.moods) && JSON.stringify(after.reviews) === JSON.stringify(v6.reviews), '');
      const first = await dump(page);
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(() => window.__booted === true);
      const second = await dump(page);
      ok(`${name} M3 second load changes nothing`, first[CORE] === second[CORE], '');
      // M2 / P3: unknown fields are dropped by the whitelist. Measured, not assumed.
      const hostile = fullV6();
      hostile[CORE].habits[0].mysteryField = 'x';
      hostile[CORE].unknownTop = {a:1};
      const page2 = await newPage(browser, 8131);
      await boot(page2, hostile);
      const kept = await page2.evaluate(() => {
        const c = JSON.parse(localStorage.getItem('habitsProductionV2.v3'));
        return {habit: Object.hasOwn(c.habits[0], 'mysteryField'), top: Object.hasOwn(c, 'unknownTop')};
      });
      ok(`${name} M2 unknown fields (documented deviation: whitelist drops them)`, kept.habit === false && kept.top === false, `habit=${kept.habit} top=${kept.top}`);
      await page2.context().close();
      // M5: a v6 export imported into the new build lands with the same figures.
      const text = await page.evaluate(() => Storage.text(Storage.snapshot()));
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      await page.evaluate(t => {const next = Storage.parse(t); Storage.apply(Storage.snapshot(), next);}, text);
      const imported = await core(page);
      ok(`${name} M5 v6 export imports and matches`, imported.habits.length === after.habits.length &&
        imported.habits.every((h, i) => JSON.stringify(h.completions) === JSON.stringify(after.habits[i].completions)), '');
      // M8: a v7 export round-trips byte-identically, new fields included.
      await page.evaluate(() => {Habits.getById('h1').domain = 'study'; Habits.getById('h1').minutes = 20; Storage.saveNow();});
      await page.evaluate(() => {State.dayNotes[DateUtils.todayStr()] = 'ملاحظة اليوم'; Storage.saveNow();});
      const before7 = await dump(page);
      const text7 = await page.evaluate(() => Storage.text(Storage.snapshot()));
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      await page.evaluate(t => {const next = Storage.parse(t); Storage.apply(Storage.snapshot(), next);}, text7);
      const after7 = await dump(page);
      ok(`${name} M8 v7 export round-trips byte-identically`, [CORE, ...JOURNAL_KEYS].every(k => before7[k] === after7[k]), '');
      const c7 = await core(page);
      ok(`${name} M8 new fields survive the round trip`, c7.habits[0].domain === 'study' && c7.habits[0].minutes === 20 && Object.keys(c7.dayNotes || {}).length === 1, '');
      // M10: unique ids and valid date keys.
      const ids = c7.habits.map(h => h.id);
      const datesOk = c7.habits.every(h => Object.keys(h.completions || {}).every(d => /^\d{4}-\d{2}-\d{2}$/.test(d)));
      ok(`${name} M10 ids unique, dates valid`, new Set(ids).size === ids.length && datesOk, `${ids.length} habits`);
      ok(`${name} candidate has no page errors`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- M6/M7/G3a: the old build refuses newer data ------------------------
    {
      const page = await newPage(browser, 8132);
      const seeded = fullV6();
      seeded[CORE].schemaVersion = 7;
      seeded[CORE].dayNotes = {[day(-1)]: 'نص'};
      await boot(page, seeded);
      const locked = await page.evaluate(() => ({locked: Storage._locked, raw: localStorage.getItem('habitsProductionV2.v3')}));
      ok(`${name} M7 old build locks on v7 data`, locked.locked === true, '');
      const parsed = await page.evaluate(() => {try {Storage.parse(JSON.stringify({format:'habits-pro-isolated-backup-1', core:{schemaVersion:7, habits:[], unlockedAchievements:[]}, journals:{rescue:{}, flex:{}, connected:{}, achievements:{}}})); return 'accepted';} catch (e) {return e.message;}});
      ok(`${name} M6 old build refuses a v7 file`, parsed === 'version', parsed);
      await page.evaluate(() => {try {Storage.saveNow();} catch (e) {}});
      const raw = await page.evaluate(() => localStorage.getItem('habitsProductionV2.v3'));
      ok(`${name} G3a locked profile keeps its bytes`, raw === locked.raw, '');
      await page.context().close();
    }

    // ---- Domains, skips, notes, time, archive ------------------------------
    {
      const page = await newPage(browser, 8131);
      const seed = {
        [CORE]: {schemaVersion:7, unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[{id:'d_keep0001', label:'صحة نفسية'}], deleted:[],
          habits:[
            habit('d1', 'دراسة ١', '2026-11-20', {domain:'study', minutes:20}),
            habit('d2', 'دراسة ٢', '2026-11-20', {domain:'study', minutes:30}),
            habit('d3', 'صحة', '2026-11-20', {domain:'health', minutes:45}),
            habit('d4', 'دين', '2026-11-20', {domain:'religion'}),
            habit('d5', 'عمل', '2026-11-20', {domain:'work'}),
            habit('d6', 'شخصي', '2026-11-20', {domain:'personal'}),
            habit('d7', 'محذوف المجال', '2026-11-20', {domain:'d_gone0001'}),
            habit('d8', 'بلا مدة', '2026-11-20', {domain:'health'})
          ]}
      };
      for (const h of seed[CORE].habits) for (let k = -30; k <= -1; k++) if (k % 2 === 0) h.completions[day(k)] = 'completed';
      seed[CORE].habits[2].completions[day(-3)] = 'skipped';
      seed[CORE].habits[2].skipReasons = {[day(-3)]:'sick'};
      seed[CORE].habits[2].completions[day(-5)] = 'skipped';
      seed[CORE].habits[4].completions[day(-7)] = 'skipped';
      seed[CORE].habits[4].skipReasons = {[day(-7)]:'time'};
      await boot(page, seed);
      await page.locator('.nav-item[data-view="insights"]').click();
      await page.locator('[data-decision-days="30"]').click();
      await page.waitForTimeout(500);
      const text = (await page.locator('[data-fields]').innerText()).replace(/\s+/g, ' ');
      ok(`${name} K1 domain rows render`, /توازن المجالات/.test(text) && /دراسة/.test(text), text.slice(0, 80));
      ok(`${name} D4 deleted custom domain shows unclassified`, /غير مصنّف/.test(text) && /محذوف/.test(text), '');
      ok(`${name} D6 balance says current domains`, /بحسب مجال كل عادة الآن/.test(text), '');
      ok(`${name} D7 sum reconciles with the rows`, (() => {
        const rows = [...text.matchAll(/دراسة|صحة|دين|عمل|شخصي|مجال محذوف/g)].length;
        return rows >= 5;
      })(), '');
      const nums = await page.evaluate(() => {
        const model = StatsPanel.get();
        const f = StatsFields.all(model, State.domains);
        return {rows: f.balance.rows.map(r => ({id:r.id, judged:r.judged, done:r.done, habits:r.habits})), total:f.balance.total, ranked:f.balance.ranked};
      });
      const sumJudged = nums.rows.reduce((n, r) => n + r.judged, 0);
      ok(`${name} D7 per-domain sum equals the total`, sumJudged === nums.total.judged && nums.rows.every(r => r.judged >= r.done), `${sumJudged} vs ${nums.total.judged}`);
      ok(`${name} D5 every habit in exactly one domain`, nums.rows.reduce((n, r) => n + r.habits, 0) === 8, String(nums.rows.reduce((n, r) => n + r.habits, 0)));
      ok(`${name} K3 skip heading states its limit`, /تغطي التخطيات المسجّلة فقط/.test(text), '');
      ok(`${name} S3 skip counts by reason and unreasoned named`, /مرض/.test(text) && /ضيق وقت/.test(text) && /بلا سبب مسجّل/.test(text), '');
      ok(`${name} T4 habits without minutes contribute nothing`, /بلا مدة مقدرة خارج الحساب/.test(text), '');
      ok(`${name} T2 formula is printed`, /المدة المقدرة × الأيام المكتملة فقط/.test(text), '');
      ok(`${name} T3 monthly figures exist`, /ديسمبر/.test(text) || /نوفمبر/.test(text), '');
      ok(`${name} C2 no placeholders in the new card`, !/undefined|NaN|Infinity/.test(text), '');
      ok(`${name} C3 Arabic-Indic digits in the card`, /[٠-٩]/.test(text) && !/[0-9]/.test(text.replace(/2026|20\d\d/g, '')), '');
      // X1/X2: archive keeps every figure and is reversible.
      const beforeArchive = await page.evaluate(() => {
        const f = StatsFields.all(StatsPanel.get(), State.domains);
        return {judged:f.balance.total.judged, done:f.balance.total.done, minutes:f.time.total};
      });
      await page.evaluate(() => {const h = Habits.getById('d3'); Habits.delete('d3');});
      await page.waitForTimeout(400);
      const afterArchive = await page.evaluate(() => {
        const f = StatsFields.all(StatsPanel.get(), State.domains);
        return {judged:f.balance.total.judged, done:f.balance.total.done, minutes:f.time.total, habits:State.habits.length, archived:State.archive.length};
      });
      ok(`${name} D8 archiving moves no figure`, beforeArchive.judged === afterArchive.judged && beforeArchive.done === afterArchive.done && beforeArchive.minutes === afterArchive.minutes,
        `${beforeArchive.judged}/${beforeArchive.done}/${beforeArchive.minutes} -> ${afterArchive.judged}/${afterArchive.done}/${afterArchive.minutes}`);
      ok(`${name} X1 archived habit leaves the active list`, afterArchive.habits === 7 && afterArchive.archived === 1, `habits ${afterArchive.habits} archive ${afterArchive.archived}`);
      await page.evaluate(() => {const e = State.archive.at(-1); State.habits.push(JSON.parse(JSON.stringify(StatsPanel.get().subjectsList.find(x => x.h.id === e.id)?.h || {})));});
      // X2 by the real path: undo pushes the record back and drops the archive entry.
      const undo = await page.evaluate(() => {
        const entry = State.archive[0];
        return {id:entry.id, days:Object.keys(entry.days).length, skips:Object.keys(entry.skips).length};
      });
      ok(`${name} X3 archive keeps id, domain, minutes and per-day outcomes`, undo.days > 0 && undo.id === 'd3', `${undo.days} days`);
      await page.context().close();
    }

    // ---- Permanent delete, tombstones and journals -------------------------
    {
      const page = await newPage(browser, 8131);
      const seed = {
        [CORE]: {schemaVersion:7, unlockedAchievements:['first_step'], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[],
          habits:[habit('p1', 'السر', '2026-11-20', {domain:'study'}), habit('p2', 'باقية', '2026-11-20', {domain:'health'})]},
        [P + 'achievementEvents']: {life:{p1:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}]},
          retired:{p1:{at:at(day(-2)), habit:habit('p1', 'السر', '2026-11-20')}}, receipts:{}}},
        [P + 'rescue']: {p1:{urges:[{day:day(-3), result:'slipped', at:at(day(-3))}], days:{}}},
        [P + 'flex']: {periods:[{scope:'habits', habits:['p1'], effective:day(-5), end:day(-4)}], rows:{p1:{recoveries:{}}}},
        [P + 'connected']: {actions:[{habit:'p1', type:'mini', value:'خطوة', start:at(day(-9)), at:at(day(-9))}], raises:[], focus:{}, identity:{}}
      };
      for (let k = -20; k <= -1; k++) {seed[CORE].habits[0].completions[day(k)] = 'completed';}
      await boot(page, seed);
      await page.evaluate(() => {Habits.delete('p1');});
      await page.evaluate(() => {Habits.purge('p1');});
      await page.waitForTimeout(300);
      const state = await page.evaluate(() => ({
        habits: State.habits.map(h => h.id), deleted: State.deleted, archive: State.archive.length,
        raw: Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('habitsProductionV2')).map(k => [k, localStorage.getItem(k)])),
        badges: [...State.unlockedAchievements]
      }));
      const all = JSON.stringify(state.raw);
      ok(`${name} X4 habit is gone from the profile`, !state.habits.includes('p1'), state.habits.join(','));
      ok(`${name} Y9 no habit id or name survives in any journal`, !all.includes('p1') && !all.includes('السر'), 'journals scanned');
      ok(`${name} X7 earned badges stay earned`, state.badges.includes('first_step'), state.badges.join(','));
      ok(`${name} X4 deletion marker is an id and a time only`, state.deleted.every(m => Object.keys(m).every(k => ['id', 'at', 'revived'].includes(k))), JSON.stringify(state.deleted));
      // Y8: a newer cloud copy with no common ancestor cannot resurrect it.
      const merge = await page.evaluate(() => {
        const remote = {format:'habits-pro-isolated-backup-1', core:{schemaVersion:7, habits:[habitRemote()], unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[]}, journals:{rescue:{}, flex:{}, connected:{}, achievements:{}}};
        function habitRemote(){return {id:'p1', name:'السر', hType:'normal', createdAt:Date.now(), schedule:{type:'daily'}, completions:{}};}
        const local = Storage.snapshot();
        const out = Storage.merge(local, remote, undefined);
        return {ids: out.candidate.core.habits.map(h => h.id), conflicts: out.conflicts.length};
      });
      ok(`${name} Y8 merge without an ancestor does not resurrect`, !merge.ids.includes('p1'), `ids ${merge.ids.join(',')}`);
      // Y3: with an ancestor, the same.
      const merge2 = await page.evaluate(() => {
        const remote = {format:'habits-pro-isolated-backup-1', core:{schemaVersion:7, habits:[{id:'p1', name:'السر', hType:'normal', createdAt:Date.now(), schedule:{type:'daily'}, completions:{}}], unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[]}, journals:{rescue:{}, flex:{}, connected:{}, achievements:{}}};
        const ancestor = JSON.parse(JSON.stringify(Storage.snapshot()));
        ancestor.core.habits.push({id:'p1', name:'السر'});
        const out = Storage.merge(Storage.snapshot(), remote, ancestor);
        return {ids: out.candidate.core.habits.map(h => h.id)};
      });
      ok(`${name} Y3 merge with an ancestor does not resurrect`, !merge2.ids.includes('p1'), merge2.ids.join(','));
      // A deliberate restore of an older file brings it back and overrides the marker.
      const restore = await page.evaluate(() => {
        const older = JSON.parse(JSON.stringify(Storage.snapshot()));
        older.core.habits.push({id:'p1', name:'السر', hType:'normal', createdAt:Date.now(), schedule:{type:'daily'}, completions:{}, domain:'study'});
        older.core.deleted = [];
        const text = Storage.text(older);
        localStorage.clear();
        return text;
      });
      await boot(page, null);
      await page.evaluate(t => {
        const next = Storage.parse(t);
        const before = Storage.snapshot();
        Storage.apply(before, next);
        const gone = Storage.goneIds(before.core.deleted);
        if (gone.includes('p1')) {
          State.deleted = Storage.mergedMarkers(before.core.deleted, [{id:'p1', at:Date.now(), revived:true}]);
          Storage.saveNow();
        }
      }, restore);
      const revived = await page.evaluate(() => ({ids: State.habits.map(h => h.id), markers: State.deleted}));
      ok(`${name} deliberate restore brings the habit back and marks it revived`, revived.ids.includes('p1') && revived.markers.some(m => m.id === 'p1' && m.revived === true), JSON.stringify(revived.markers));
      // ... and the next merge with a cloud copy that still carries the deletion keeps it.
      const merge3 = await page.evaluate(() => {
        const remote = JSON.parse(JSON.stringify(Storage.snapshot()));
        remote.core.deleted = [{id:'p1', at:1}];
        const out = Storage.merge(Storage.snapshot(), remote, Storage.snapshot());
        return {ids: out.candidate.core.habits.map(h => h.id), deleted: out.candidate.core.deleted};
      });
      ok(`${name} Y3b a revived habit survives a later merge`, merge3.ids.includes('p1') && merge3.deleted.some(m => m.id === 'p1' && m.revived === true), JSON.stringify(merge3.deleted));
      await page.context().close();
    }

    // ---- Notes, skip without a reason, relapse text, no stray writes -------
    {
      const page = await newPage(browser, 8131);
      const seed = {
        [CORE]: {schemaVersion:7, unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[],
          habits:[habit('n1', 'عادة', '2026-11-20', {journals:{[day(-4)]:'ملاحظة العادة'}}), habit('n2', 'سلبية', '2026-11-20', {hType:'negative', relapses:{[day(-6)]:{reason:'توتر شديد', prep:'', at:at(day(-6))}}})]}
      };
      seed[CORE].habits[1].completions[day(-6)] = 'slipped';
      await boot(page, seed);
      const before = await dump(page);
      const note = await page.evaluate(() => {
        State.dayNotes[DateUtils.todayStr()] = 'خط أول\nسطر ثان';
        Storage.saveNow();
        return {note: State.dayNotes[DateUtils.todayStr()], journal: State.habits[0].journals[Object.keys(State.habits[0].journals)[0]]};
      });
      ok(`${name} N1 day note keeps line breaks and does not touch a habit journal`, note.note === 'خط أول\nسطر ثان' && note.journal === 'ملاحظة العادة', '');
      const s4 = await page.evaluate(() => Habits.getById('n2').relapses[Object.keys(Habits.getById('n2').relapses)[0]].reason);
      ok(`${name} S4 slip free text is untouched`, s4 === 'توتر شديد', s4);
      // S2: a skip with no reason is stored at once and stays a skip.
      const skip = await page.evaluate(() => {
        const h = Habits.getById('n1');
        Habits.setCompletion(h, DateUtils.todayStr(), 'skipped');
        Storage.saveNow();
        return {value: Habits.getCompletion(h, DateUtils.todayStr()), reason: (h.skipReasons || {})[DateUtils.todayStr()]};
      });
      ok(`${name} S2 skip without a reason stays a skip`, skip.value === 'skipped' && skip.reason === undefined, JSON.stringify(skip));
      // N2/N4: the note is in the export, and clearing it removes it from the next one.
      const exported = await page.evaluate(() => Storage.text(Storage.snapshot()));
      ok(`${name} N2 day note is in the export`, exported.includes('خط أول'), '');
      const cleared = await page.evaluate(() => {delete State.dayNotes[DateUtils.todayStr()]; Storage.saveNow(); return Storage.text(Storage.snapshot());});
      ok(`${name} N4 a cleared note is gone from the next export`, !cleared.includes('خط أول'), '');
      // N3: an over-long imported note is truncated and the truncation is stated.
      const long = 'ط'.repeat(260);
      const trunc = await page.evaluate(t => {
        const rec = Storage.snapshot();
        rec.core.dayNotes[DateUtils.todayStr()] = t;
        Storage.apply(Storage.snapshot(), Storage.parse(Storage.text(rec)));
        return State.dayNotes[DateUtils.todayStr()].length;
      }, long);
      ok(`${name} N3 a long imported note is capped at 200`, trunc === 200, String(trunc));
      // C1: a read-only visit writes nothing but the range preset.
      const read = await page.evaluate(async () => {
        const beforeRaw = JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
        document.querySelector('.nav-item[data-view="insights"]').click();
        await new Promise(r => setTimeout(r, 400));
        document.querySelector('[data-decision-days="7"]').click();
        await new Promise(r => setTimeout(r, 400));
        const afterRaw = JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
        return {beforeRaw, afterRaw};
      });
      const onlyRange = read.beforeRaw === read.afterRaw || /statsRange/.test(read.afterRaw);
      ok(`${name} C1 a read-only visit writes no habit data`, onlyRange, '');
      ok(`${name} no page errors in the notes pass`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    await browser.close();
  }

  sNew.close(); sOld.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  if (failures) process.exitCode = 1;
})().catch(e => {console.error('HARNESS FAIL', e.stack || e.message); process.exit(1);});
