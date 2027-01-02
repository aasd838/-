// Recovery build 1.0.32: the phone is locked on a payload from a newer version.
// This suite proves the recovery the user is told to perform, on the same
// migrated profile, with no clearing of site data: locked, valid 1.0.30 file,
// preview, restore, figures back, the whole newer payload kept, put-back
// reachable, removal explicit, and nothing restored silently.
const {chromium, firefox} = require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const server = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const REPO = process.env.HABITS_REPO || process.cwd();
const CORE = 'habitsProductionV2.v3';
const NEWER = CORE + '.newer';
const JOURNALS = {'rescue': 'habitsProductionV2.rescue', 'flex': 'habitsProductionV2.flex', 'connected': 'habitsProductionV2.connected', 'achievements': 'habitsProductionV2.achievementEvents'};
const FIXTURE = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json');
const DIGEST = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.sha256');
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const build = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/data-release-build="([^"\n]+)/)[1];

let passed = 0, failed = 0;
const ok = (name, condition, note = '') => {
  if (condition) {passed++; console.log(`PASS ${name}`);}
  else {failed++; console.log(`FAIL ${name} :: ${note}`);}
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Key order is an accident of serialization, not data: compare canonically.
const canon = v => Array.isArray(v) ? v.map(canon)
  : (v && typeof v === 'object') ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])]))
  : v;
const deepSame = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

function serve() {
  const site = server.createServer((req, res) => {
    const part = new URL(req.url, 'http://local.test').pathname;
    if (!part.startsWith('/-/')) {res.writeHead(404).end(); return;}
    const name = part.slice(3) || 'index.html';
    if (!/^[0-9A-Za-z_.-]+$/.test(name)) {res.writeHead(404).end(); return;}
    const file = path.join(REPO, name);
    if (!fs.existsSync(file)) {res.writeHead(404).end(); return;}
    res.writeHead(200, {'content-type': MIME[path.extname(name)] || 'application/octet-stream'});
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => site.listen(0, () => resolve({site, port: site.address().port})));
}

async function open(browser, port) {
  const context = await browser.newContext({acceptDownloads: true});
  const z = await context.newPage();
  z.errors = [];
  z.on('pageerror', e => z.errors.push(e.message));
  z.on('dialog', d => d.accept());
  z.port = port;
  return z;
}

async function boot(z, seed) {
  await z.goto(`http://127.0.0.1:${z.port}/-/index.html`, {waitUntil: 'domcontentloaded'});
  if (seed) await z.evaluate(o => {for (const [k, v] of Object.entries(o)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));}, seed);
  await z.goto(`http://127.0.0.1:${z.port}/-/index.html`, {waitUntil: 'load'});
  await z.waitForFunction(() => window.__booted === true, {timeout: 25000});
  await z.waitForTimeout(900);
}

const dump = z => z.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

async function exportText(z) {
  await z.locator('#settingsBtn').click();
  await z.waitForTimeout(150);
  await z.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
  const [dl] = await Promise.all([z.waitForEvent('download', {timeout: 15000}), (await openFor(z,'#exportRow'),z.locator('#exportRow')).click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  await z.locator('#settingsClose').click();
  await z.waitForTimeout(900);
  return text;
}

// The migrated v7 payload: the pinned 1.0.30 file after the stage-4 migration,
// which is what the phone holds after using 1.0.31. Journals carry v7 entries.
function migratedV9() {
  const base = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  const core = structuredClone(base.core);
  core.schemaVersion = 9;
  core.dayNotes = {[new Date().toISOString().slice(0, 10)]: 'ملاحظة اليوم'};
  core.archive = [];
  core.domains = [];
  core.deleted = [];
  core.habits = core.habits.map(h => ({...h, domain: 'personal'}));
  const journals = structuredClone(base.journals);
  journals.rescue = {...journals.rescue, v7: {urges: 2}};
  journals.connected = {...journals.connected, v7: {actions: 1}};
  return {core: JSON.stringify(core), journals: Object.fromEntries(Object.entries(journals).map(([k, v]) => [k, JSON.stringify(v)]))};
}

async function run(browser, name) {
  const {site, port} = await serve();
  try {
    const z = await open(browser, port);
    const v7 = migratedV9();
    const pinned = fs.readFileSync(FIXTURE, 'utf8');
    const recorded = fs.readFileSync(DIGEST, 'utf8').trim().split(/\s+/)[0];
    const digest = require('node:crypto').createHash('sha256').update(pinned).digest('hex');
    const seed = {[CORE]: v7.core};
    for (const [k, key] of Object.entries(JOURNALS)) seed[key] = v7.journals[k];

    const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
    ok(`${name} R0 the worker keeps both the installed 1.0.30 and the 1.0.31 builds as previous caches`,
      new RegExp(build).test(sw) && (sw.match(/release-[0-9a-f]{20}/g) || []).length >= 3, '');
    ok(`${name} R0 the recovery build announces itself, not the current version`, /إصدار الاسترجاع/.test(fs.readFileSync(path.join(REPO, 'recovery', `${build}-app.js`), 'utf8')), '');
    ok(`${name} R0 the pinned 1.0.30 artefact matches its digest`, recorded === digest, `${recorded.slice(0, 12)}/${digest.slice(0, 12)}`);

    await boot(z, seed);
    const locked = await dump(z);
    ok(`${name} R1 newer data locks the app and shows nothing from it`, await z.locator('.habit-card').count() === 0, '');
    ok(`${name} R1 no live byte changes while locked`, locked[CORE] === v7.core && Object.entries(JOURNALS).every(([k, key]) => locked[key] === v7.journals[k]), '');
    const held = JSON.parse(locked[NEWER] || 'null');
    ok(`${name} R1 the retained copy holds the core and all four journals, byte for byte`,
      held && held.core.schemaVersion === 9 && deepSame(held.core, JSON.parse(v7.core)) &&
      Object.entries(JOURNALS).every(([k]) => deepSame(held.journals[k], JSON.parse(v7.journals[k]))), Object.keys(held?.journals || {}).join(','));
    const panel = z.locator('#recoveryPanel');
    ok(`${name} R2 the recovery panel explains the state`, await panel.count() === 1 && /إصدار أحدث/.test(await panel.innerText()), '');
    ok(`${name} R2 the panel names what is held`, /٥/.test(await z.locator('#recoveryHeld').innerText()), await z.locator('#recoveryHeld').innerText());

    const [newerDl] = await Promise.all([z.waitForEvent('download', {timeout: 15000}), z.locator('#recoveryExportNewer').click()]);
    const exported = JSON.parse(fs.readFileSync(await newerDl.path(), 'utf8'));
    ok(`${name} R3 the newer data exports unchanged, read-only, with its journals`,
      exported.format === 'habits-pro-isolated-backup-1' && same(exported.core, JSON.parse(v7.core)) &&
      Object.entries(JOURNALS).every(([k]) => same(exported.journals[k], JSON.parse(v7.journals[k]))), '');

    const newerFile = path.join(require('node:os').tmpdir(), `newer-${Date.now()}.json`);
    fs.writeFileSync(newerFile, v7.core);
    await z.locator('#recoveryFile').setInputFiles(newerFile);
    await z.waitForTimeout(700);
    ok(`${name} R4 a file from a newer version is refused`, /إصدار أحدث/.test(await z.locator('#recoveryStatus').innerText()) && await z.locator('#recoveryConfirm').count() === 0, await z.locator('#recoveryStatus').innerText());
    ok(`${name} R4 the refused file changes nothing`, (await dump(z))[CORE] === v7.core, '');

    await z.locator('#recoveryFile').setInputFiles(FIXTURE);
    const confirm = z.locator('#recoveryConfirm');
    await confirm.waitFor({timeout: 12000});
    const confirmText = await confirm.innerText();
    ok(`${name} R5 the restore preview names both sides`, /٥ عادة/.test(confirmText) && /يوم مسجّل/.test(confirmText), confirmText.replace(/\s+/g, ' ').slice(0, 120));
    ok(`${name} R5 the warning says the whole newer copy is kept`, /السجلات الأربعة/.test(confirmText) && /إرجاعها من الإعدادات/.test(confirmText), '');

    await z.locator('#recoveryGo').click();
    await z.waitForTimeout(1200);
    const after = await dump(z);
    ok(`${name} R6 the older backup is restored`, JSON.parse(after[CORE]).schemaVersion === 8 && await z.locator('.habit-card').count() === 5, String(JSON.parse(after[CORE]).schemaVersion));
    ok(`${name} R6 the panel is gone once the app is usable`, await z.locator('#recoveryPanel').count() === 0, '');
    const kept = JSON.parse(after[NEWER] || 'null');
    ok(`${name} R6 the whole newer payload survives the restore`,
      kept && deepSame(kept.core, JSON.parse(v7.core)) && Object.entries(JOURNALS).every(([k]) => deepSame(kept.journals[k], JSON.parse(v7.journals[k]))), '');
    const restored = JSON.parse(await exportText(z));
    const want = JSON.parse(pinned);
    const expectedCore = (() => {
      const c = JSON.parse(JSON.stringify(want.core));
      c.schemaVersion = 8;
      if (!('dayNotes' in c)) c.dayNotes = {};
      if (!('archive' in c)) c.archive = [];
      if (!('domains' in c)) c.domains = [];
      if (!('deleted' in c)) c.deleted = [];
      if (!('goal' in c)) c.goal = null;
      c.habits = c.habits.map(h => {
        const o = {...h};
        if (!('domain' in o)) o.domain = 'personal';
        if (!('minutes' in o)) o.minutes = null;
        if (!('skipReasons' in o)) o.skipReasons = {};
        o.schedule = {...(o.schedule || {})};
        if (!('type' in o.schedule)) o.schedule.type = 'daily';
        return o;
      });
      return c;
    })();
    ok(`${name} R7 every figure is back: the whole core matches the pinned file plus only the migration additions`, deepSame(restored.core, expectedCore), JSON.stringify(Object.keys(expectedCore).filter(k => !deepSame(expectedCore[k], restored.core[k]))));
    ok(`${name} R7 the migration changed only the schema version and the additions it documents`, restored.core.schemaVersion === 8 && want.core.schemaVersion === 6 && Object.keys(restored.core).sort().join(',') === ['archive','dayNotes','deleted','domains','goal','habits','moods','reviews','schemaVersion','settings','unlockedAchievements'].sort().join(','), `pinned schema ${want.core.schemaVersion}, restored ${restored.core.schemaVersion}`);
    const lost = Object.keys(want.journals).filter(k => k !== 'achievements' && !same(want.journals[k], restored.journals[k]));
    ok(`${name} R7 the pinned backup's journals are restored exactly`, lost.length === 0, lost.join(','));

    // Never restored silently: a readable live core wins, and a reload keeps it.
    await z.reload({waitUntil: 'load'});
    await z.waitForFunction(() => window.__booted === true);
    await z.waitForTimeout(700);
    ok(`${name} R8 a reload prefers the readable live core and does not bring the copy back`, await z.locator('#recoveryPanel').count() === 0 && await z.locator('.habit-card').count() === 5 && JSON.parse((await dump(z))[CORE]).schemaVersion === 8, '');

    // The put-back stays reachable while the copy exists.
    await z.locator('#settingsBtn').click();
    await z.waitForTimeout(200);
    await z.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
    ok(`${name} R9 put-back is reachable in Settings after the restore`, await z.locator('#recoveryBringBack').count() === 1, '');
    await z.locator('#recoveryBringBack').click();
    await z.waitForTimeout(1500);
    await z.waitForFunction(() => window.__booted === true);
    const back = await dump(z);
    ok(`${name} R9 put-back returns the newer core and all four journals`,
      back[CORE] === v7.core && Object.entries(JOURNALS).every(([k, key]) => back[key] === v7.journals[k]), '');
    ok(`${name} R9 put-back leaves the app locked, as before`, await z.locator('#recoveryPanel').count() === 1, '');

    // Restore again, then remove the copy deliberately.
    await z.locator('#recoveryFile').setInputFiles(FIXTURE);
    await z.locator('#recoveryConfirm').waitFor({timeout: 12000});
    await z.locator('#recoveryGo').click();
    await z.waitForTimeout(1200);
    await z.locator('#settingsBtn').click();
    await z.waitForTimeout(200);
    await z.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
    await z.locator('#recoveryForget').click();
    await z.locator('#recoveryForgetConfirm').waitFor({timeout: 8000});
    ok(`${name} R10 removal warns before deleting the copy`, /نهائيًا/.test(await z.locator('#recoveryForgetConfirm').innerText()), '');
    await z.locator('#recoveryForgetGo').click();
    await z.waitForTimeout(600);
    const forgotten = await dump(z);
    ok(`${name} R10 removal deletes the copy and its row`, forgotten[NEWER] === undefined && await z.locator('#recoveryHeldRow').count() === 0, String(forgotten[NEWER]));

    // Writes work again on the restored app.
    const firstHabit = JSON.parse(after[CORE]).habits[0];
    const beforeWrite = await dump(z);
    await z.evaluate(id => {
      const {Habits} = window.HabitsApp;
      const h = Habits.getById(id);
      const t = new Date();
      const key = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
      Habits.toggle(h, key);
    }, firstHabit.id);
    await z.waitForTimeout(900);
    ok(`${name} R11 the restored app saves changes again`, (await dump(z))[CORE] !== beforeWrite[CORE], '');
    ok(`${name} R12 no page errors`, z.errors.length === 0, z.errors.slice(0, 2).join(' | '));
    await z.context().close();
  } finally {
    await new Promise(resolve => site.close(resolve));
  }
}

(async () => {
  for (const [name, browser] of [['chromium', chromium], ['firefox', firefox]]) {
    const b = await browser.launch();
    try {await run(b, name);} catch (e) {failed++; console.log(`FAIL ${name} harness :: ${e.message}`);}
    finally {await b.close();}
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
