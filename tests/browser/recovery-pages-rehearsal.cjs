// Rehearsal of the Pages update path, on a throwaway local target only:
// a phone installed on 1.0.30 (release-ca4bcf3c03250900e23b) holding a v7
// profile, then the site is swapped to the recovery build and the worker takes
// over. Nothing here touches production.
const {chromium, firefox} = require('playwright');
const server = require('node:http');
const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');

const REPO = process.env.HABITS_REPO || process.cwd();
const BASE = 'be14c8c0b709fa05ddfe39028dc19381a27ae561';
const OLD = 'release-ca4bcf3c03250900e23b';
const CORE = 'habitsProductionV2.v3';
const NEWER = CORE + '.newer';
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const newest = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/data-release-build="([^"\n]+)/)[1];
const git = file => cp.execFileSync('git', ['-C', REPO, 'show', `${BASE}:${file}`]);

let passed = 0, failed = 0;
const ok = (name, condition, note = '') => {
  if (condition) {passed++; console.log(`PASS ${name}`);}
  else {failed++; console.log(`FAIL ${name} :: ${note}`);}
};

function migratedV7() {
  const habits = [{id: 'h1', name: 'قراءة', hType: 'normal', createdAt: 1798000000000, items: [{id: 'i1', name: 'صفحة'}], checks: {'2026-12-20': ['i1']}, completions: {'2026-12-20': 'completed', '2026-12-21': 'completed'}, schedule: {type: 'daily'}, domain: 'study', minutes: 20}];
  return JSON.stringify({schemaVersion: 7, habits, unlockedAchievements: [], moods: {}, reviews: {}, dayNotes: {'2026-12-20': 'ملاحظة'}, archive: [], domains: [], deleted: []});
}

async function run(browser, name) {
  let phase = 'old';
  const site = server.createServer((req, res) => {
    const part = new URL(req.url, 'http://local.test').pathname;
    if (!part.startsWith('/-/')) {res.writeHead(404).end(); return;}
    const file = part.slice(3) || 'index.html';
    if (!/^[0-9A-Za-z_.-]+$/.test(file)) {res.writeHead(404).end(); return;}
    let body = null;
    if (phase === 'old') {
      if (file === 'index.html' || file === 'sw.js') body = git(file);
      else if (file.startsWith(OLD)) {try {body = git(file);} catch (_) {body = null;}}
    } else {
      const local = path.join(REPO, file);
      if (fs.existsSync(local)) body = fs.readFileSync(local);
      else if (file.startsWith(OLD)) {try {body = git(file);} catch (_) {body = null;}}
    }
    if (body === null) {res.writeHead(404).end(); return;}
    res.writeHead(200, {'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
    res.end(body);
  });
  await new Promise(r => site.listen(0, r));
  const port = site.address().port;
  const url = `http://127.0.0.1:${port}/-/`;
  const b = await browser.launch();
  try {
    const ctx = await b.newContext({viewport: {width: 410, height: 850}, locale: 'ar', timezoneId: 'Africa/Khartoum'});
    await ctx.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort());
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('dialog', d => d.accept());
    const workerBuild = () => p.evaluate(() => new Promise(resolve => {
      const w = navigator.serviceWorker.controller;
      if (!w) return resolve(null);
      const m = new MessageChannel();
      const t = setTimeout(() => resolve(null), 400);
      m.port1.onmessage = e => {clearTimeout(t); resolve(e.data);};
      w.postMessage('habits-production-build', [m.port2]);
    }));

    await p.goto(url);
    // First load installs the worker; the seeded profile is written before the
    // reload that the app boots on.
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null, {timeout: 20000}).catch(() => null);
    await p.evaluate(seed => localStorage.setItem('habitsProductionV2.v3', seed), migratedV7());
    await p.reload();
    await p.waitForFunction(() => window.__booted === true, {timeout: 25000});
    await p.waitForTimeout(1200);
    let installed = await workerBuild();
    for (let i = 0; i < 40 && installed !== OLD; i++) {await p.waitForTimeout(150); installed = await workerBuild();}
    ok(`${name} P1 the phone starts on the installed 1.0.30 worker`, installed === OLD, String(installed));
    const v7 = await p.evaluate(k => localStorage.getItem(k), CORE);
    ok(`${name} P2 1.0.30 locks on the v7 profile and offers nothing`, await p.locator('.habit-card').count() === 0 && await p.locator('#recoveryPanel').count() === 0, '');
    ok(`${name} P2 1.0.30 writes nothing to the v7 core`, await p.evaluate(k => localStorage.getItem(k), CORE) === v7, '');

    phase = 'new';
    await p.evaluate(async () => {const r = await navigator.serviceWorker.getRegistration(); await r.update();});
    for (let i = 0; i < 40; i++) {if (await workerBuild() === newest) break; await p.waitForTimeout(150);}
    ok(`${name} P3 the deployed recovery build takes the worker over`, await workerBuild() === newest, String(await workerBuild()));
    await p.reload();
    await p.waitForFunction(() => window.__booted === true, {timeout: 25000});
    await p.waitForTimeout(1000);
    ok(`${name} P4 the recovery panel is there after the update`, await p.locator('#recoveryPanel').count() === 1, '');
    ok(`${name} P4 the v7 core is still byte-identical`, await p.evaluate(k => localStorage.getItem(k), CORE) === v7, '');
    const held = await p.evaluate(k => localStorage.getItem(k), NEWER);
    ok(`${name} P4 the whole payload is retained before anything is written`, Boolean(held) && JSON.parse(held).core.schemaVersion === 7 && JSON.parse(held).core.habits.length === 1, '');
    ok(`${name} P4 the installed 1.0.30 assets still resolve through the new worker`, await p.evaluate(async asset => (await fetch(`./${asset}`, {cache: 'no-store'})).status, `${OLD}-styles.css`) === 200, '');
    ok(`${name} P5 no page errors through the update`, errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  } finally {
    await b.close();
    await new Promise(r => site.close(r));
  }
}

(async () => {
  for (const [name, browser] of [['chromium', chromium], ['firefox', firefox]]) {
    const b = browser;
    try {await run(b, name);} catch (e) {failed++; console.log(`FAIL ${name} harness :: ${e.message}`);}
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
