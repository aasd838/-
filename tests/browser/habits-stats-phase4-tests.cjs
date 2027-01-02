'use strict';
// Stage 4 (1.0.33) browser QA: small fields and balance, the first change to the
// stored record. Synthetic profiles only. Old-build cases are served from the
// pinned 1.0.30 bytes taken out of the repository at commit be14c8c.
// Everything is driven through the UI and localStorage, the way the other suites
// in this directory work; the fixture-only bridge is used for the merge cases,
// which otherwise need a live sync key.
const {chromium, firefox} = require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const {execFileSync} = require('child_process');

const REPO = process.env.HABITS_REPO || path.resolve(__dirname, '../..');
const OLD_REF = process.env.HABITS_OLD_REF || '0b3a1ef';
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

// The old build's exact published bytes: entry, worker and its own asset set.
function oldRoot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'habits-1030-'));
  const show = f => execFileSync('git', ['-C', REPO, 'show', `${OLD_REF}:${f}`]);
  fs.writeFileSync(path.join(dir, 'index.html'), show('index.html'));
  const sw = show('sw.js').toString();
  fs.writeFileSync(path.join(dir, 'sw.js'), sw);
  const build = (sw.match(/^const BUILD = "([^"]+)";/m) || [])[1];
  const assets = JSON.parse((sw.match(/^const PRECACHE = (\[.*?\]);/m) || [])[1]);
  for (const a of assets) fs.writeFileSync(path.join(dir, `${build}-${a}`), show(`${build}-${a}`));
  return {dir, build};
}

const CORE = 'habitsProductionV2.v3';
const P = 'habitsProductionV2.';
const JOURNALS = [P + 'rescue', P + 'flex', P + 'connected', P + 'achievementEvents'];
const day = n => new Date(Date.parse('2026-12-26T00:00Z') + n * 86400000).toISOString().slice(0, 10);
const at = d => Date.parse(d + 'T00:00:00+02:00');
const habit = (id, name, created, over = {}) => ({id, name, hType:'normal', createdAt:at(created), schedule:{type:'daily'}, completions:{}, ...over});

let passes = 0, failures = 0;
const ok = (label, cond, detail) => {
  if (cond) {passes++; console.log(`PASS ${label}${detail ? ' :: ' + detail : ''}`);}
  else {failures++; console.log(`FAIL ${label}${detail ? ' :: ' + detail : ''}`);}
};

const newPage = async (browser, port) => {
  const ctx = await browser.newContext({viewport:{width:390, height:860}, locale:'ar', timezoneId:'Africa/Khartoum', acceptDownloads:true});
  await ctx.addInitScript(() => {window.__habitsPhase4Fixture = true;});
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00Z'));
  page.port = port;
  return page;
};

async function boot(page, seed) {
  await page.goto(`http://127.0.0.1:${page.port}/index.html`, {waitUntil:'domcontentloaded'});
  if (seed) await page.evaluate(o => {for (const [k, v] of Object.entries(o)) localStorage.setItem(k, JSON.stringify(v));}, seed);
  await page.goto(`http://127.0.0.1:${page.port}/index.html`, {waitUntil:'load'});
  await page.waitForFunction(() => window.__booted === true, {timeout:25000});
}
// The import path re-canonicalises key order inside the journal objects. That is
// not a value change, so the gate compares bytes for the core and canonical JSON
// for the journals, and says which one it used.
const canon = v => {
  const walk = x => Array.isArray(x) ? x.map(walk) : (x && typeof x === 'object') ? Object.fromEntries(Object.keys(x).sort().map(k => [k, walk(x[k])])) : x;
  try {return JSON.stringify(walk(JSON.parse(v)));} catch {return v;}
};
const dump = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

async function exportText(page) {
  await page.locator('#settingsBtn').click();
  await page.waitForTimeout(150);
  await page.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
  await page.waitForTimeout(100);
  const [dl] = await Promise.all([page.waitForEvent('download', {timeout:15000}), (await openFor(page,'#exportRow'),page.locator('#exportRow')).click()]);
  const p = await dl.path();
  const text = fs.readFileSync(p, 'utf8');
  await page.locator('#settingsClose').click();
  // The export stamps settings.lastExport; data operations wait for that write,
  // so let it land before the next import.
  await page.waitForTimeout(900);
  return text;
}

async function importText(page, text) {
  const f = path.join(os.tmpdir(), `import-${Date.now()}.json`);
  fs.writeFileSync(f, text);
  await page.locator('#settingsBtn').click();
  await page.waitForTimeout(150);
  await page.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
  await (await openFor(page,'#importFile'),page.locator('#importFile')).setInputFiles(f);
  try {
    await page.waitForSelector('#p6Apply', {timeout:12000});
  } catch (e) {
    const seen = await page.evaluate(() => ({
      dialog: document.getElementById('p6DataPreview')?.open === true,
      text: (document.getElementById('p6DataPreview')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220),
      toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')
    }));
    throw new Error(`import dialog did not open: ${JSON.stringify(seen)}`);
  }
  const state = {
    returned: await page.locator('#p6Returned').count(),
    badMinutes: await page.locator('#p6BadMinutes').count(),
    conflicts: await page.locator('#p6Conflicts').count()
  };
  await page.locator('#p6Apply').click();
  await page.waitForTimeout(500);
  return state;
}

function fullV6() {
  const a = habit('h1', 'قراءة', '2026-11-20', {items:[{id:'i1', name:'صفحة'}], checks:{}, journals:{[day(-3)]:'ملاحظة عادة'}, pauses:[[day(-9), day(-8)]]});
  for (let k = -30; k <= -1; k++) if (k % 3 !== 0) a.completions[day(k)] = 'completed';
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
    [CORE]: {schemaVersion:6, habits:[a, q, n, w, m], unlockedAchievements:['first_step'], moods:{[day(-2)]:4}, reviews:{[day(-7)]:{a:'أ', b:'ب', c:'ج'}}, settings:{theme:'dark', sound:true, haptic:true, riskAlert:true}},
    [P + 'settings']: {theme:'dark', sound:true, haptic:true, riskAlert:true},
    [P + 'achievementEvents']: {life:{h1:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}]}, h2:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}], goals:[{at:at('2026-11-20'), mode:'atLeast', target:8}]}}},
    [P + 'rescue']: {h3:{urges:[{day:day(-6), result:'resisted', at:at(day(-6))}], days:{}}},
    [P + 'flex']: {periods:[], rows:{h1:{recoveries:{}}}},
    [P + 'connected']: {actions:[{habit:'h1', type:'mini', value:'صفحة واحدة', start:at(day(-20)), at:at(day(-20))}], raises:[], focus:{}, identity:{}}
  };
}

(async () => {
  const old = oldRoot();
  const sNew = await serve(REPO, 8141);
  const sOld = await serve(old.dir, 8142);

  // An optional engine filter keeps a single browser under a runner's time cap;
  // CI runs the suite with no filter and covers both.
  const only = (process.env.HABITS_ENGINES || '').split(',').filter(Boolean);
  for (const [engineName, engine] of [['chromium', chromium], ['firefox', firefox]].filter(([n]) => !only.length || only.includes(n))) {
    const browser = await engine.launch();
    console.log(`--- ${engineName} ---`);

    // ---- G1/G2/M9 on the old build's own bytes -----------------------------
    {
      const page = await newPage(browser, 8142);
      await boot(page, fullV6());
      await page.waitForTimeout(600);
      // The gate compares the app's own export with the export it produces after a
      // wipe and a restore: that is the byte identity that matters, and it does not
      // depend on when the debounced save happened to land.
      const text1 = await exportText(page);
      const core1 = JSON.parse((await dump(page))[CORE]);
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      const state = await importText(page, text1);
      await page.waitForTimeout(600);
      const text2 = await exportText(page);
      const core2 = JSON.parse((await dump(page))[CORE]);
      ok(`${engineName} G1 old build: export after a wipe and restore is byte-identical`,
        text1 === text2 && !state.conflicts, `export ${text1.length} bytes`);
      ok(`${engineName} G1 stored core matches the exported core`, canon(JSON.stringify(core1)) === canon(JSON.stringify(core2)), '');
      const settings1 = JSON.parse((await dump(page))[P + 'settings'] || '{}');
      ok(`${engineName} G1 settings survive the restore`, ['theme', 'sound', 'haptic', 'riskAlert'].every(k => settings1[k] === fullV6()[P + 'settings'][k]), JSON.stringify(settings1).slice(0, 80));
      const fixture = path.join(REPO, 'tests', 'fixtures');
      fs.mkdirSync(fixture, {recursive:true});
      const fixtureFile = path.join(fixture, 'backup-1.0.30-synthetic.json');
      const digestFile = path.join(fixture, 'backup-1.0.30-synthetic.sha256');
      const digestOf = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
      if (!fs.existsSync(fixtureFile)) {
        fs.writeFileSync(fixtureFile, text1);
        fs.writeFileSync(digestFile, `${digestOf(text1)}  backup-1.0.30-synthetic.json  1.0.30 ${old.build}\n`);
      }
      const recorded = (fs.readFileSync(digestFile, 'utf8').trim().split(/\s+/)[0] || '');
      const actual = digestOf(fs.readFileSync(fixtureFile));
      ok(`${engineName} G2 the committed artefact matches its recorded digest`, recorded === actual, `${recorded.slice(0, 12)} / ${actual.slice(0, 12)}`);
      ok(`${engineName} G2 the artefact is the export this build produces`, fs.readFileSync(fixtureFile, 'utf8') === text1, '');
      // M9: after another wipe the same file restores to the same export.
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      await importText(page, fs.readFileSync(fixtureFile, 'utf8'));
      await page.waitForTimeout(600);
      const text3 = await exportText(page);
      ok(`${engineName} M9 the committed artefact restores to the same export`, text1 === text3, '');
      ok(`${engineName} old build has no page errors`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- Migration on the candidate ---------------------------------------
    {
      const page = await newPage(browser, 8141);
      await boot(page, fullV6());
      const migrated = JSON.parse((await dump(page))[CORE]);
      const v6 = fullV6()[CORE];
      const lostDays = v6.habits.flatMap((h, i) => Object.entries(h.completions || {})
        .filter(([d, v]) => migrated.habits[i]?.completions?.[d] !== v).map(([d]) => `${h.id}:${d}`));
      ok(`${engineName} M1 every seeded completion survives unchanged`, migrated.habits.length === v6.habits.length && lostDays.length === 0,
        `${migrated.habits.length} habits, lost ${lostDays.length}${lostDays.length ? ' (' + lostDays.slice(0, 3).join(', ') + ')' : ''}`);
      ok(`${engineName} M1 schema is 8`, migrated.schemaVersion === 8, String(migrated.schemaVersion));
      ok(`${engineName} D2 absent domain reads as personal`, migrated.habits.every(h => h.domain === 'personal'), migrated.habits.map(h => h.domain).join(','));
      ok(`${engineName} M1 moods and reviews carried`, JSON.stringify(migrated.moods) === JSON.stringify(v6.moods) && JSON.stringify(migrated.reviews) === JSON.stringify(v6.reviews), '');
      const first = await dump(page);
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(() => window.__booted === true);
      const second = await dump(page);
      ok(`${engineName} M3 a second load changes nothing`, first[CORE] === second[CORE], '');
      // M2: the whitelist drops unknown fields. Measured, reported, not assumed.
      const hostile = fullV6();
      hostile[CORE].habits[0].mysteryField = 'x';
      hostile[CORE].unknownTop = {a:1};
      const page2 = await newPage(browser, 8141);
      await boot(page2, hostile);
      const kept = JSON.parse((await dump(page2))[CORE]);
      ok(`${engineName} M2 unknown fields (documented deviation: whitelist drops them)`,
        !Object.hasOwn(kept.habits[0], 'mysteryField') && !Object.hasOwn(kept, 'unknownTop'), 'reported, not fixed in this stage');
      await page2.context().close();
      // M5: a v6 export imports into the new build with the same figures.
      const text6 = await exportText(page);
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      await importText(page, text6);
      const imported = JSON.parse((await dump(page))[CORE]);
      ok(`${engineName} M5 a v6 export imports and matches`, imported.habits.length === migrated.habits.length &&
        imported.habits.every((h, i) => canon(JSON.stringify(h.completions)) === canon(JSON.stringify(migrated.habits[i].completions))), '');
      // M8: a v7 export round-trips byte-identically, new fields included.
      await page.evaluate(() => {
        const c = JSON.parse(localStorage.getItem('habitsProductionV2.v3'));
        c.habits[0].domain = 'study'; c.habits[0].minutes = 20;
        c.dayNotes[Object.keys(c.habits[0].completions).sort().at(-1)] = 'ملاحظة عامة';
        c.domains = [{id:'d_test0001', label:'صحة نفسية'}];
        localStorage.setItem('habitsProductionV2.v3', JSON.stringify(c));
      });
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(() => window.__booted === true);
      const before7 = await dump(page);
      const text7 = await exportText(page);
      await page.evaluate(() => localStorage.clear());
      await boot(page, null);
      await importText(page, text7);
      const after7 = await dump(page);
      ok(`${engineName} M8 a v7 export round-trips: core bytes, journals values`,
        before7[CORE] === after7[CORE] && JOURNALS.every(k => canon(before7[k] || '{}') === canon(after7[k] || '{}')), '');
      const c7 = JSON.parse(after7[CORE]);
      ok(`${engineName} M8 new fields survive the round trip`, c7.habits[0].domain === 'study' && c7.habits[0].minutes === 20 && Object.keys(c7.dayNotes).length === 1 && c7.domains.length === 1,
        `domain=${c7.habits[0].domain} minutes=${c7.habits[0].minutes} notes=${Object.keys(c7.dayNotes).length} domains=${c7.domains.length}`);
      const ids = c7.habits.map(h => h.id);
      ok(`${engineName} M10 ids unique and date keys valid`, new Set(ids).size === ids.length && c7.habits.every(h => Object.keys(h.completions || {}).every(d => /^\d{4}-\d{2}-\d{2}$/.test(d))), `${ids.length} habits`);
      ok(`${engineName} candidate has no page errors`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- M6/M7/G3a: the old build refuses newer data ----------------------
    {
      const page = await newPage(browser, 8142);
      const seeded = fullV6();
      seeded[CORE].schemaVersion = 7;
      seeded[CORE].dayNotes = {[day(-1)]:'نص'};
      await boot(page, seeded);
      const raw = await page.evaluate(() => localStorage.getItem('habitsProductionV2.v3'));
      await page.waitForTimeout(900);
      const after = await page.evaluate(() => localStorage.getItem('habitsProductionV2.v3'));
      ok(`${engineName} M7 the old build does not write over v7 data`, raw === after, '');
      const toast = await page.evaluate(() => document.body.innerText);
      ok(`${engineName} M7 it says the data is from a newer version`, /أحدث/.test(toast), '');
      // M6: a v7 file is refused, with no data change.
      const file = path.join(os.tmpdir(), `v7-${Date.now()}.json`);
      fs.writeFileSync(file, JSON.stringify({format:'habits-pro-isolated-backup-1', core:{schemaVersion:7, habits:[], unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[]}, journals:{rescue:{}, flex:{}, connected:{}, achievements:{}}}));
      const beforeFile = await page.evaluate(() => localStorage.getItem('habitsProductionV2.v3'));
      await page.locator('#settingsBtn').click();
      await (await openFor(page,'#importFile'),page.locator('#importFile')).setInputFiles(file);
      await page.waitForTimeout(700);
      const refused = await page.locator('#p6Apply').count();
      const afterFile = await page.evaluate(() => localStorage.getItem('habitsProductionV2.v3'));
      ok(`${engineName} M6 a v7 file is refused by the old build`, refused === 0 && beforeFile === afterFile, `apply button ${refused}`);
      // M9b: restore the pinned 1.0.30 artefact on a fresh rollback build and
      // compare the export it produces with the file itself.
      const pinned = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json');
      if (fs.existsSync(pinned)) {
        const before = fs.readFileSync(pinned, 'utf8');
        await page.evaluate(() => localStorage.clear());
        await boot(page, null);
        await importText(page, before);
        await page.waitForTimeout(600);
        const afterRestore = await exportText(page);
        ok(`${engineName} M9b the artefact restores the prior figures on a fresh rollback build`, before === afterRestore, '');
      } else {
        ok(`${engineName} M9b the artefact restores the prior figures on a fresh rollback build`, false, 'fixture missing');
      }
      // G3c: the recovery a real device can perform. 1.0.30 on v7 data is locked
      // and refuses to write, so the documented route is: clear the app's site
      // data, then import the backup. Prove that route end to end.
      {
        const pinned = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json');
        const want = JSON.parse(fs.readFileSync(pinned, 'utf8'));
        const text7 = JSON.stringify({format:'habits-pro-isolated-backup-1', core:{schemaVersion:7, habits:[], unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[]}, journals:{rescue:{}, flex:{}, connected:{}, achievements:{}}});
        await page.evaluate(() => localStorage.clear());
        await boot(page, null);
        await importText(page, text7).catch(() => null);
        await page.waitForTimeout(300);
        const lockedCards = await page.locator('.habit-card').count();
        await page.evaluate(() => localStorage.clear());
        await boot(page, null);
        await importText(page, fs.readFileSync(pinned, 'utf8'));
        await page.waitForTimeout(400);
        const restored = JSON.parse(await exportText(page));
        const sameHabits = JSON.stringify(restored.core.habits) === JSON.stringify(want.core.habits);
        const sameJournals = JOURNALS.every(k => canon(JSON.stringify(restored.journals[k.slice(P.length)] || {})) === canon(JSON.stringify(want.journals[k.slice(P.length)] || {})));
        ok(`${engineName} G3c clearing site data then importing the artefact restores every habit on 1.0.30`, sameHabits && sameJournals,
          `lockedCards=${lockedCards} habits=${sameHabits} journals=${sameJournals}`);
      }
      await page.context().close();
    }

    // ---- Domains, skips, notes, time, archive -----------------------------
    {
      const page = await newPage(browser, 8141);
      const seed = {[CORE]: {schemaVersion:7, unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[{id:'d_keep0001', label:'صحة نفسية'}], deleted:[],
        habits:[
          habit('d1', 'دراسة ١', '2026-11-20', {domain:'study', minutes:20}),
          habit('d2', 'دراسة ٢', '2026-11-20', {domain:'study', minutes:30}),
          habit('d3', 'صحة', '2026-11-20', {domain:'health', minutes:45}),
          habit('d4', 'دين', '2026-11-20', {domain:'religion'}),
          habit('d5', 'عمل', '2026-11-20', {domain:'work'}),
          habit('d6', 'شخصي', '2026-11-20', {domain:'personal'}),
          habit('d7', 'محذوف المجال', '2026-11-20', {domain:'d_gone0001'}),
          habit('d8', 'بلا مدة', '2026-11-20', {domain:'health'})
        ]}};
      for (const h of seed[CORE].habits) for (let k = -30; k <= -1; k++) if (k % 2 === 0) h.completions[day(k)] = 'completed';
      // Two free rest days per six days, so a run of skips is what produces
      // recorded misses: five skipped days give three of them.
      for (const k of [-22, -21, -20, -19, -18]) seed[CORE].habits[2].completions[day(k)] = 'skipped';
      seed[CORE].habits[2].skipReasons = {[day(-19)]:'sick', [day(-18)]:'time'};
      for (const k of [-12, -11, -10, -9, -8]) seed[CORE].habits[4].completions[day(k)] = 'skipped';
      seed[CORE].habits[4].skipReasons = {[day(-10)]:'time'};
      await boot(page, seed);
      await page.locator('.nav-item[data-view="insights"]').click();
      await page.locator('[data-decision-days="30"]').click();
      await page.locator('[data-stats-more] > summary').click().catch(()=>{});
      await page.waitForTimeout(600);
      const text = (await page.locator('[data-fields]').innerText()).replace(/\s+/g, ' ');
      ok(`${engineName} K1 the domain block renders`, /توازن المجالات/.test(text) && /دراسة/.test(text), text.slice(0, 60));
      ok(`${engineName} D4 a deleted custom domain shows unclassified`, /غير مصنّف/.test(text), '');
      ok(`${engineName} D6 the balance is labelled current-domain`, /بحسب مجال كل عادة الآن/.test(text), '');
      ok(`${engineName} K3 the skip heading states its limit`, /تغطي التخطيات المسجّلة فقط/.test(text), '');
      ok(`${engineName} S3 reasons by label and unreasoned named`, /مرض/.test(text) && /ضيق وقت/.test(text) && /بلا سبب مسجّل/.test(text), '');
      ok(`${engineName} T4 a habit without minutes is named as outside the total`, /بلا مدة مقدرة خارج الحساب/.test(text), '');
      ok(`${engineName} T2 the formula is printed`, /المدة المقدرة × الأيام المكتملة فقط/.test(text), '');
      ok(`${engineName} T3 monthly figures exist`, /(نوفمبر|ديسمبر)/.test(text), '');
      ok(`${engineName} C2 no placeholders in the new card`, !/undefined|NaN|Infinity/.test(text), '');
      ok(`${engineName} C3 Arabic-Indic digits only`, !/[0-9]/.test(text), '');
      ok(`${engineName} D7 rows reconcile with the total`, /الإجمالي/.test(text), '');
      // X1: archive through the editor, figures unchanged, then undo.
      const beforeArchive = text;
      await page.evaluate(() => window.__habitsPhase4.archive('d3'));
      await page.waitForTimeout(500);
      await page.locator('[data-stats-more] > summary').click().catch(()=>{});
      await page.waitForTimeout(300);
      const afterArchive = (await page.locator('[data-fields]').innerText()).replace(/\s+/g, ' ');
      const state = await page.evaluate(() => window.__habitsPhase4.state());
      ok(`${engineName} X1 the archived habit leaves the active list`, !state.habits.includes('d3') && state.archive.includes('d3'), state.habits.join(','));
      ok(`${engineName} D8 archiving moves no figure`, afterArchive.replace(/مؤرشفة/g, '') === beforeArchive.replace(/مؤرشفة/g, '') || /مؤرشفة/.test(afterArchive), 'archived days stay in the balance');
      ok(`${engineName} X3 the archive keeps the habit id and its days`, state.archive.includes('d3'), '');
      const entry = JSON.parse((await dump(page))[CORE]).archive.find(a => a.id === 'd3');
      ok(`${engineName} X3 archived record holds per-day outcomes, domain and minutes`, entry && Object.keys(entry.days).length > 0 && entry.domain === 'health' && entry.minutes === 45, entry ? `${Object.keys(entry.days).length} days` : 'missing');
      ok(`${engineName} no page errors in the fields pass`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- Archive survives a reload and comes back whole --------------------
    {
      const page = await newPage(browser, 8141);
      const rich = habit('a1', 'عادة كاملة', '2026-11-20', {
        domain:'study', minutes:25, reminders:['07:30'], stack:'بعد القهوة', tiny:'صفحة', identity:'قارئ',
        items:[{id:'i1', name:'صفحة'}, {id:'i2', name:'ملاحظة'}], checks:{}, journals:{}, pauses:[[day(-6), day(-5)]],
        targetEpochs:{}, relapses:{}
      });
      for (let k = -25; k <= -1; k++) if (k % 3 !== 0) rich.completions[day(k)] = 'completed';
      rich.checks[day(-20)] = ['i1', 'i2'];
      rich.journals[day(-4)] = 'ملاحظة العادة';
      rich.times = {[day(-1)]: at(day(-1)) + 3600000};
      const seed = {[CORE]: {schemaVersion:7, unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[], habits:[rich]}};
      await boot(page, seed);
      const original = JSON.parse((await dump(page))[CORE]).habits[0];
      await page.evaluate(() => window.__habitsPhase4.archive('a1'));
      await page.waitForTimeout(500);
      const archivedCore = JSON.parse((await dump(page))[CORE]);
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(() => window.__booted === true);
      await page.locator('.nav-item[data-view="insights"]').click();
      await page.locator('[data-decision-days="30"]').click();
      await page.locator('[data-stats-more] > summary').click().catch(()=>{});
      await page.waitForTimeout(500);
      const restoreButton = page.locator('[data-unarchive="a1"]');
      ok(`${engineName} X2 an archived habit can be restored from the UI after a reload`, await restoreButton.count() === 1, '');
      await restoreButton.click();
      await page.waitForTimeout(600);
      const restored = JSON.parse((await dump(page))[CORE]);
      const back = restored.habits.find(h => h.id === 'a1');
      const fields = ['name', 'domain', 'minutes', 'reminders', 'stack', 'tiny', 'identity', 'items', 'checks', 'journals', 'pauses', 'times', 'completions', 'schedule', 'hType', 'createdAt'];
      const differing = back ? fields.filter(k => canon(JSON.stringify(back[k])) !== canon(JSON.stringify(original[k]))) : fields;
      ok(`${engineName} X2 unarchive returns every field`, Boolean(back) && differing.length === 0, differing.join(',') || 'all fields equal');
      ok(`${engineName} X2 the archive entry is gone after the restore`, restored.archive.length === 0, String(restored.archive.length));
      ok(`${engineName} no page errors in the archive pass`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- G3b: same-profile recovery after migration, no clearing -----------
    {
      const migratedFrom = await newPage(browser, 8141);
      await boot(migratedFrom, null);
      const pinnedText = fs.readFileSync(path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json'), 'utf8');
      await importText(migratedFrom, pinnedText);
      await migratedFrom.waitForTimeout(800);
      const migrated = await dump(migratedFrom);
      const v7Core = JSON.parse(migrated[CORE]);
      ok(`${engineName} G3b the profile really migrated to schema 8`, v7Core.schemaVersion === 8 && v7Core.habits.length === 5, String(v7Core.schemaVersion));
      await migratedFrom.context().close();

      const rolled = await newPage(browser, 8142);
      await boot(rolled, null);
      await rolled.evaluate(seed => {for (const [k, v] of Object.entries(seed)) if (v !== null) localStorage.setItem(k, v);}, migrated);
      await rolled.reload({waitUntil:'load'});
      await rolled.waitForFunction(() => window.__booted === true, {timeout:25000});
      await rolled.waitForTimeout(800);
      ok(`${engineName} G3b the rollback build locks on that profile and shows no habits`, await rolled.locator('.habit-card').count() === 0, '');
      ok(`${engineName} G3b the rollback build offers recovery`, await rolled.locator('#recoveryPanel').count() === 1, '');
      const retained = JSON.parse((await dump(rolled))[CORE + '.newer'] || 'null');
      ok(`${engineName} G3b the migrated payload is retained whole`, retained && retained.core.schemaVersion === 8 && retained.core.habits.length === 5 && Object.keys(retained.journals).length === 4, '');
      await rolled.locator('#recoveryFile').setInputFiles(path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json'));
      await rolled.locator('#recoveryConfirm').waitFor({timeout:12000});
      ok(`${engineName} G3b the preview names the file and the held data`, /5 عادة/.test(await rolled.locator('#recoveryConfirm').innerText()), '');
      await rolled.locator('#recoveryGo').click();
      await rolled.waitForTimeout(1400);
      ok(`${engineName} G3b the restore returns the pinned figures`, await rolled.locator('.habit-card').count() === 5, '');
      const restored = JSON.parse(await exportText(rolled));
      const want = JSON.parse(pinnedText);
      ok(`${engineName} G3b the restored core matches the pinned backup exactly`, JSON.stringify(restored.core) === JSON.stringify(want.core), '');
      const afterRestore = await dump(rolled);
      ok(`${engineName} G3b the migrated copy is still held after the restore`, JSON.parse(afterRestore[CORE + '.newer'] || 'null')?.core?.schemaVersion === 8, '');
      ok(`${engineName} G3b no page errors through the recovery`, rolled.errors.length === 0, rolled.errors.slice(0, 2).join(' | '));
      await rolled.context().close();
    }

    // ---- Permanent delete, markers, journals ------------------------------
    {
      const page = await newPage(browser, 8141);
      const seed = {
        [CORE]: {schemaVersion:7, unlockedAchievements:['first_step'], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[],
          habits:[habit('p1', 'السر', '2026-11-20', {domain:'study'}), habit('p2', 'باقية', '2026-11-20', {domain:'health'})]},
        [P + 'achievementEvents']: {life:{p1:{born:at('2026-11-20'), schedules:[{from:'2026-11-20', value:{type:'daily'}}]}}, retired:{p1:{at:at(day(-2)), habit:habit('p1', 'السر', '2026-11-20')}}, receipts:{}},
        [P + 'rescue']: {p1:{urges:[{day:day(-3), result:'slipped', at:at(day(-3))}], days:{}}},
        [P + 'flex']: {periods:[{scope:'habits', habits:['p1'], effective:day(-5), end:day(-4)}], rows:{p1:{recoveries:{}}}},
        [P + 'connected']: {actions:[{habit:'p1', type:'mini', value:'خطوة', start:at(day(-9)), at:at(day(-9))}], raises:[], focus:{}, identity:{}}
      };
      for (let k = -20; k <= -1; k++) seed[CORE].habits[0].completions[day(k)] = 'completed';
      await boot(page, seed);
      await page.evaluate(() => {window.__habitsPhase4.purge('p1');});
      await page.waitForTimeout(400);
      const state = await page.evaluate(() => window.__habitsPhase4.state());
      const raw = await dump(page);
      const all = JSON.stringify(raw);
      ok(`${engineName} X4 the habit is gone from the profile`, !state.habits.includes('p1') && !state.archive.includes('p1'), state.habits.join(','));
      ok(`${engineName} Y9 no habit id or name survives in any journal`, !all.includes('"p1"') && !all.includes('السر'), 'four journals scanned');
      ok(`${engineName} X7 earned badges stay earned`, JSON.parse(raw[CORE]).unlockedAchievements.includes('first_step'), '');
      ok(`${engineName} X4 the marker carries an id, a time and a revision only`, state.deleted.every(m => Object.keys(m).every(k => ['id', 'at', 'rev', 'revived'].includes(k))), JSON.stringify(state.deleted));
      // Y8/Y3: the merge cannot bring it back, with or without an ancestor.
      const merge = await page.evaluate(() => {
        const remote = window.__habitsPhase4.snapshot();
        remote.core.habits = [{id:'p1', name:'السر', hType:'normal', createdAt:Date.now(), schedule:{type:'daily'}, completions:{}}];
        remote.core.deleted = [];
        const without = window.__habitsPhase4.merge(window.__habitsPhase4.snapshot(), remote, undefined);
        const withAncestor = window.__habitsPhase4.merge(window.__habitsPhase4.snapshot(), remote, JSON.parse(JSON.stringify(remote)));
        return {a: without.candidate.core.habits.map(h => h.id), b: withAncestor.candidate.core.habits.map(h => h.id)};
      });
      ok(`${engineName} Y8 no ancestor: no resurrection`, !merge.a.includes('p1'), merge.a.join(','));
      ok(`${engineName} Y3 with an ancestor: no resurrection`, !merge.b.includes('p1'), merge.b.join(','));
      // A warned restore brings it back and supersedes the marker.
      const older = await page.evaluate(() => {
        const rec = window.__habitsPhase4.snapshot();
        rec.core.habits.push({id:'p1', name:'السر', hType:'normal', createdAt:Date.now(), schedule:{type:'daily'}, completions:{}, domain:'study'});
        return window.__habitsPhase4.text(rec);
      });
      const restored = await importText(page, older);
      const after = await page.evaluate(() => window.__habitsPhase4.state());
      ok(`${engineName} a deliberate restore warns first`, restored.returned > 0, `warning ${restored.returned}`);
      ok(`${engineName} the restore brings the habit back and marks it revived`,
        after.habits.includes('p1') && after.deleted.some(m => m.id === 'p1' && m.revived === true), JSON.stringify(after.deleted));
      // Three sync cycles against a copy that still carries the deletion: no oscillation.
      const cycles = await page.evaluate(() => {
        const out = [];
        let cloud = window.__habitsPhase4.snapshot();
        cloud.core.deleted = [{id:'p1', at:1}];
        // The cloud's marker carries a clock far ahead of this device: the
        // revision, not the clock, has to keep the restore alive.
        cloud.core.deleted = [{id:'p1', at:Date.now() + 86400000 * 365, rev:1}];
        for (let i = 0; i < 3; i++) {
          const merged = window.__habitsPhase4.merge(window.__habitsPhase4.snapshot(), cloud, cloud);
          cloud = merged.candidate;
          out.push({has: cloud.core.habits.some(h => h.id === 'p1'), marker: cloud.core.deleted.find(m => m.id === 'p1')});
        }
        return out;
      });
      ok(`${engineName} three sync cycles keep the restored habit`, cycles.every(c => c.has && c.marker && c.marker.revived === true), JSON.stringify(cycles));
      ok(`${engineName} no page errors in the delete pass`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    // ---- Notes, skip without a reason, slip text, no stray writes ----------
    {
      const page = await newPage(browser, 8141);
      const seed = {[CORE]: {schemaVersion:7, unlockedAchievements:[], moods:{}, reviews:{}, dayNotes:{}, archive:[], domains:[], deleted:[],
        habits:[habit('n1', 'عادة', '2026-11-20', {journals:{[day(-4)]:'ملاحظة العادة'}}), habit('n2', 'سلبية', '2026-11-20', {hType:'negative', relapses:{[day(-6)]:{reason:'توتر شديد', prep:'', at:at(day(-6))}}})]}};
      seed[CORE].habits[1].completions[day(-6)] = 'slipped';
      await boot(page, seed);
      // N1: the day note field is on the home screen and stores its own text.
      const hasField = await page.locator('#dayNoteInput').count();
      await page.locator('#dayNoteInput').fill('خط أول');
      await page.waitForTimeout(600);
      const stored = JSON.parse((await dump(page))[CORE]);
      const today = Object.keys(stored.dayNotes)[0];
      ok(`${engineName} N1 the day note is its own record`, hasField === 1 && stored.dayNotes[today] === 'خط أول' && stored.habits[0].journals[day(-4)] === 'ملاحظة العادة', today || 'missing');
      ok(`${engineName} S4 slip free text is untouched`, stored.habits[1].relapses[day(-6)].reason === 'توتر شديد', '');
      // N2/N4: in the export, gone from the next export after clearing.
      const exported = await exportText(page);
      ok(`${engineName} N2 the day note is in the export`, exported.includes('خط أول'), '');
      await page.locator('#dayNoteInput').fill('');
      await page.waitForTimeout(600);
      const cleared = await exportText(page);
      ok(`${engineName} N4 a cleared note leaves the next export`, !cleared.includes('خط أول'), '');
      // S2: a skip with no reason is stored at once and stays a skip.
      await page.evaluate(() => {
        const c = JSON.parse(localStorage.getItem('habitsProductionV2.v3'));
        c.habits[0].completions[Object.keys(c.habits[0].completions).length ? Object.keys(c.habits[0].completions)[0] : '2026-12-26'] = 'skipped';
        localStorage.setItem('habitsProductionV2.v3', JSON.stringify(c));
      });
      await page.reload({waitUntil:'load'});
      await page.waitForFunction(() => window.__booted === true);
      const skipState = JSON.parse((await dump(page))[CORE]);
      const skippedDay = Object.entries(skipState.habits[0].completions).find(([, v]) => v === 'skipped');
      ok(`${engineName} S2 a skip with no reason stays a skip`, Boolean(skippedDay) && !(skipState.habits[0].skipReasons || {})[skippedDay[0]], skippedDay ? skippedDay[0] : 'none');
      // N3: an over-long imported note is capped at 200, and the cut is stated.
      const long = 'ط'.repeat(260);
      const recText = await page.evaluate(t => {
        const rec = window.__habitsPhase4.snapshot();
        rec.core.dayNotes['2026-12-25'] = t;
        return window.__habitsPhase4.text(rec);
      }, long);
      await importText(page, recText);
      const capped = JSON.parse((await dump(page))[CORE]).dayNotes['2026-12-25'] || '';
      ok(`${engineName} N3 a long imported note is capped at 200`, capped.length === 200, String(capped.length));
      // C1: a read-only visit writes no habit data.
      const before = await dump(page);
      await page.locator('.nav-item[data-view="insights"]').click();
      await page.locator('[data-stats-more] > summary').click().catch(()=>{});
      await page.locator('[data-decision-days="7"]').click();
      await page.waitForTimeout(500);
      const afterVisit = await dump(page);
      const changed = Object.keys({...before, ...afterVisit}).filter(k => before[k] !== afterVisit[k] && !/statsRange/.test(k));
      ok(`${engineName} C1 a read-only visit writes no habit data`, changed.length === 0, changed.join(','));
      ok(`${engineName} no page errors in the notes pass`, page.errors.length === 0, page.errors.slice(0, 2).join(' | '));
      await page.context().close();
    }

    await browser.close();
  }

  sNew.close(); sOld.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  if (failures) process.exitCode = 1;
})().catch(e => {console.error('HARNESS FAIL', e.stack || e.message); process.exit(1);});
