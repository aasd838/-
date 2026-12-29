// Recovery build 1.0.32: the phone is locked on a payload from a newer version.
// This suite proves the recovery the user is told to perform, on the same
// migrated profile, with no clearing of site data: locked, valid 1.0.30 file,
// preview, restore, figures back, newer copy kept.
const {chromium, firefox} = require('playwright');
const server = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const REPO = process.env.HABITS_REPO || process.cwd();
const CORE = 'habitsProductionV2.v3';
const NEWER = CORE + '.newer';
const FIXTURE = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.json');
const DIGEST = path.join(REPO, 'tests', 'fixtures', 'backup-1.0.30-synthetic.sha256');
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const build = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/data-release-build="([^"\n]+)/)[1];

let passed = 0, failed = 0;
const ok = (name, condition, note = '') => {
  if (condition) {passed++; console.log(`PASS ${name}`);}
  else {failed++; console.log(`FAIL ${name} :: ${note}`);}
};

function serve() {
  const site = server.createServer((req, res) => {
    const part = new URL(req.url, 'http://local.test').pathname;
    if (!part.startsWith('/-/')) {res.writeHead(404).end(); return;}
    const name = part.slice(3) || 'index.html';
    if (!/^[0-9A-Za-z_.-]+$/.test(name)) {res.writeHead(404).end(); return;}
    let file = path.join(REPO, name);
    if (!fs.existsSync(file)) {res.writeHead(404).end(); return;}
    res.writeHead(200, {'content-type': MIME[path.extname(name)] || 'application/octet-stream'});
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => site.listen(0, () => resolve({site, port: site.address().port})));
}

async function page(browser, port) {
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

const subset = (want, got) => {
  if (want === null || typeof want !== 'object') return want === got;
  if (Array.isArray(want)) return Array.isArray(got) && want.every((v, i) => subset(v, got[i]));
  return got !== null && typeof got === 'object' && Object.entries(want).every(([k, v]) => subset(v, got[k]));
};
const firstDiff = (a, b) => {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return `${i}: ${JSON.stringify(a.slice(Math.max(0, i - 40), i + 40))} != ${JSON.stringify(b.slice(Math.max(0, i - 40), i + 40))}`;
  return `length ${a.length} != ${b.length}`;
};
const dump = z => z.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

async function exportText(z) {
  await z.locator('#settingsBtn').click();
  await z.waitForTimeout(150);
  await z.evaluate(() => {const d = document.getElementById('settingsBackup'); if (d) d.open = true;});
  const [dl] = await Promise.all([z.waitForEvent('download', {timeout: 15000}), z.locator('#exportRow').click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  await z.locator('#settingsClose').click();
  await z.waitForTimeout(900);
  return text;
}

// A migrated v7 payload: the pinned 1.0.30 file after the stage-4 migration,
// which is what the phone holds after using 1.0.31.
function migratedV7() {
  const base = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  const core = structuredClone(base.core);
  core.schemaVersion = 7;
  core.dayNotes = {[new Date().toISOString().slice(0, 10)]: 'ملاحظة اليوم'};
  core.archive = [];
  core.domains = [];
  core.deleted = [];
  core.habits = core.habits.map(h => ({...h, domain: 'personal'}));
  return JSON.stringify(core);
}

async function run(browser, name) {
  const {site, port} = await serve();
  try {
    const z = await page(browser, port);
    const v7 = migratedV7();
    const pinned = fs.readFileSync(FIXTURE, 'utf8');
    const recorded = fs.readFileSync(DIGEST, 'utf8').trim().split(/\s+/)[0];
    const digest = require('node:crypto').createHash('sha256').update(pinned).digest('hex');

    ok(`${name} R0 the build under test is the recovery build`, build === 'release-92b873fd049c0a73c7b5', build);
    const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
    ok(`${name} R0 the worker keeps the 1.0.31 build as a previous cache so an in-flight request still resolves`, /release-75c417d0d3c08b4d428a/.test(sw), '');
    ok(`${name} R0 the recovery build announces itself, not the current version`, /إصدار استرجاع/.test(fs.readFileSync(path.join(REPO, `${build}-version.js`), 'utf8')), '');
    ok(`${name} R0 the pinned 1.0.30 artefact matches its digest`, recorded === digest, `${recorded.slice(0, 12)}/${digest.slice(0, 12)}`);

    await boot(z, {[CORE]: v7});
    const locked = await dump(z);
    ok(`${name} R1 newer data locks the app and shows nothing from it`, await z.locator('.habit-card').count() === 0, '');
    ok(`${name} R1 the newer payload is kept in its own key, byte for byte`, locked[NEWER] === v7, '');
    const panel = z.locator('#recoveryPanel');
    ok(`${name} R2 the recovery panel explains the state`, await panel.count() === 1 && /إصدار أحدث/.test(await panel.innerText()), '');
    ok(`${name} R2 the panel names what is held`, /5/.test(await z.locator('#recoveryHeld').innerText()), await z.locator('#recoveryHeld').innerText());

    const [newerDl] = await Promise.all([z.waitForEvent('download', {timeout: 15000}), z.locator('#recoveryExportNewer').click()]);
    ok(`${name} R3 the newer data exports unchanged, read-only`, fs.readFileSync(await newerDl.path(), 'utf8') === v7, '');

    const newerFile = path.join(require('node:os').tmpdir(), `newer-${Date.now()}.json`);
    fs.writeFileSync(newerFile, v7);
    await z.locator('#recoveryFile').setInputFiles(newerFile);
    await z.waitForTimeout(700);
    ok(`${name} R4 a file from a newer version is refused`, /إصدار أحدث/.test(await z.locator('#recoveryStatus').innerText()) && await z.locator('#recoveryConfirm').count() === 0, await z.locator('#recoveryStatus').innerText());
    ok(`${name} R4 the refused file changes nothing`, (await dump(z))[CORE] === v7, '');

    await z.locator('#recoveryFile').setInputFiles(FIXTURE);
    const confirm = z.locator('#recoveryConfirm');
    await confirm.waitFor({timeout: 12000});
    const confirmText = await confirm.innerText();
    ok(`${name} R4 the restore preview names both sides`, /5 عادة/.test(confirmText) && /5 عادة/.test(confirmText) && /يوم مسجّل/.test(confirmText), confirmText.replace(/\s+/g, ' ').slice(0, 120));
    ok(`${name} R4 the warning says the newer copy is kept`, /سنحفظ نسخة كاملة/.test(confirmText), '');

    await z.locator('#recoveryGo').click();
    await z.waitForTimeout(1200);
    const after = await dump(z);
    ok(`${name} R5 the older backup is restored`, JSON.parse(after[CORE]).schemaVersion === 6 && await z.locator('.habit-card').count() === 5, String(JSON.parse(after[CORE]).schemaVersion));
    ok(`${name} R5 the newer copy is preserved after the restore`, after[NEWER] === v7, '');
    ok(`${name} R5 the panel is gone once the app is usable`, await z.locator('#recoveryPanel').count() === 0, '');
    const restored = JSON.parse(await exportText(z));
    const want = JSON.parse(pinned);
    ok(`${name} R5 every figure is back: the core matches the pinned file exactly`, JSON.stringify(restored.core) === JSON.stringify(want.core), firstDiff(JSON.stringify(restored.core), JSON.stringify(want.core)));
    const lost = Object.keys(want.journals).filter(k => !subset(want.journals[k], restored.journals[k]));
    ok(`${name} R5 no journal entry is lost in the restore`, lost.length === 0, lost.join(','));
    const stats = await z.evaluate(() => {
      const {Habits} = window.HabitsApp;
      const core = JSON.parse(localStorage.getItem('habitsProductionV2.v3'));
      return core.habits.map(h => ({id: h.id, streak: Habits.calculateStreak(h), strength: Habits.calculateStrength(h)}));
    });
    ok(`${name} R6 the app computes figures for every restored habit`, stats.length === 5 && stats.every(s => Number.isFinite(s.streak?.current) && Number.isFinite(s.streak?.best) && Number.isFinite(s.strength)), JSON.stringify(stats));

    // The app writes normally again after the restore.
    const beforeWrite = await dump(z);
    const firstHabit = JSON.parse(after[CORE]).habits[0];
    await z.evaluate(id => {
      const {Habits} = window.HabitsApp;
      const h = Habits.getById(id);
      const today = new Date();
      const key = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
      Habits.toggle(h, key);
    }, firstHabit.id);
    await z.waitForTimeout(900);
    const written = await dump(z);
    ok(`${name} R7 the restored app saves changes again`, written[CORE] !== beforeWrite[CORE], '');
    ok(`${name} R7 the newer copy is still untouched by ordinary writes`, written[NEWER] === v7, '');

    ok(`${name} R9 no page errors`, z.errors.length === 0, z.errors.slice(0, 2).join(' | '));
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
