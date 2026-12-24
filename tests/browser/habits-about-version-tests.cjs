'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {chromium, firefox} = require('playwright');
const before = require('./runtime-1.0.24.json');
const after = require('../_pins/runtime-1.0.24-garden-stage.json');
const overlap = require('../_pins/overlap-retirement.json');
const repo = process.env.HABITS_REPO || path.resolve(__dirname, '../..');
const output = path.join(process.env.HABITS_QA_OUTPUT || os.tmpdir(), 'about-version');
const r5 = 'c738aed32082c02a0d7724d68fc42eae4d31b15e';
const dig = data => createHash('sha256').update(data).digest('hex');
const r5Assets = Object.keys(before.sha256).filter(file => file.startsWith(`${before.build}-`));
assert.equal(r5Assets.length,18);
assert.ok(['retired','restored'].includes(overlap.availability));
const exactR5 = Object.fromEntries(Object.entries(before.sha256).map(([file,hash]) => {
  const bytes = execFileSync('git', ['-C', repo, 'show', `${r5}:${file}`]);
  assert.equal(dig(bytes),hash,`pinned historical R5 blob: ${file}`);
  if(r5Assets.includes(file)) {
    assert.equal(overlap.paths[file]?.sha256,hash,`independent retirement record: ${file}`);
    assert.equal(overlap.paths[file]?.ref,r5,`independent retirement locator: ${file}`);
  }
  return [file,bytes];
}));
const brokenPath = `${after.build}-version.js`;
const coreKey = 'habitsProductionV2.v3';
const fixture = {schemaVersion:6,habits:[{id:'about-offline-fixture',name:'قراءة اختبار',hType:'normal',createdAt:Date.parse('2026-12-18T12:00Z'),items:[{id:'a',name:'بند'}],checks:{'2026-12-23':['a']},completions:{'2026-12-23':'completed'},schedule:{type:'daily'}}],unlockedAchievements:[],moods:{},reviews:{}};
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const workerId = () => new Promise(resolve => {
  const w = navigator.serviceWorker.controller;
  if (!w) return resolve(null);
  const m = new MessageChannel();
  const timer = setTimeout(() => {m.port1.close(); resolve(null);}, 300);
  m.port1.onmessage = event => {clearTimeout(timer); m.port1.close(); resolve(event.data);};
  w.postMessage('habits-production-build', [m.port2]);
});
async function browserTest(name, engine) {
  let phase = 'prior', interruption = 0;
  const server = http.createServer((req,res) => {
    if (phase === 'offline') return req.socket.destroy();
    const m = /^\/-\/([\w.\-]*)$/.exec(new URL(req.url, 'http://127.0.0.1').pathname);
    if (!m || req.method !== 'GET') return res.writeHead(404).end();
    const file = m[1] || 'index.html';
    if (phase === 'interrupted' && file === brokenPath) {interruption++; return req.socket.destroy();}
    const disk = path.join(repo, file);
    const prior = phase === 'prior' || phase === 'rollback';
    if (phase === 'prior' && file.startsWith(`${after.build}-`)) return res.writeHead(404).end();
    const bytes = file === 'fixture.html' ? Buffer.from('<!doctype html><title>Isolated fixture</title>') :
      prior ? (Object.hasOwn(exactR5,file) && exactR5[file]) : (existsSync(disk) && readFileSync(disk));
    if (!bytes) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'text/plain', 'Cache-Control': 'no-store'}).end(bytes);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}/-/`;
  const profile = mkdtempSync(path.join(os.tmpdir(), 'habits-about-profile-'));
  let context;
  const pageErrors = [];
  const events = [];
  const openProfile = async () => {
    context = await engine.launchPersistentContext(profile,{viewport:{width:390,height:844},locale:'ar',timezoneId:'Africa/Khartoum'});
    await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  };
  const newPage = async () => {
    const p = await context.newPage();
    await p.clock.setFixedTime(new Date('2026-12-23T15:00:00Z'));
    p.on('pageerror',error=>pageErrors.push(error.message));
    return p;
  };
  const active = async (p, build) => {
    for (let i=0;i<100;i++) {
      if (await p.evaluate(workerId) === build) return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.equal(await p.evaluate(workerId),build,'active controller build');
  };
  const about = async (p, pins, text, screenshot) => {
    await p.waitForFunction(build=>window.__booted && window.APP_BUILD===build,pins.build);
    await p.locator('#settingsBtn').click();
    const advanced = p.locator('#settingsAdvanced');
    if (!await advanced.evaluate(n=>n.open)) await advanced.locator('summary').click();
    const label = p.locator('#aboutBuild');
    await label.waitFor({state:'visible'});
    await label.scrollIntoViewIfNeeded();
    assert.equal(await label.textContent(),text);
    assert.equal(await p.evaluate(()=>self.APP_VERSION),pins.version);
    if (screenshot) await label.locator('..').screenshot({path:path.join(output,`${name}-${screenshot}.png`)});
  };
  const localState = p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
  const fetchDigest = async (p,file) => dig(Buffer.from(await p.evaluate(async f=>{
    const r=await fetch(f,{cache:'no-store'});if(!r.ok)throw Error(String(r.status));return Array.from(new Uint8Array(await r.arrayBuffer()));
  },file)));
  const update = p=>p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
  try {
    await openProfile();
    const p = await newPage();
    await p.goto(origin+'fixture.html');
    await p.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:coreKey,value:fixture});
    const online = await p.goto(origin);
    assert.equal(dig(await online.body()), before.sha256['index.html']);
    const candidateAsset=await context.request.get(origin+brokenPath);
    assert.equal(candidateAsset.status(),404,'historical prior endpoint must not serve candidate assets');
    await candidateAsset.dispose();
    await about(p,before,'1.0.20','prior');
    await active(p,before.build);
    const state = await localState(p);
    assert.ok(JSON.parse(JSON.parse(state).find(([key])=>key===coreKey)[1]).habits.some(h=>h.id===fixture.habits[0].id));
    events.push('Exact R5 root installed; stale 1.0.20 label reproduced with metadata 1.0.24');

    phase = 'interrupted';
    await p.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration();
      window.__aboutInterruptedWorker = new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('No failed install observed')),12000);
        reg.addEventListener('updatefound',()=>{
          const worker=reg.installing;
          const check=()=>{if(worker.state==='redundant'){clearTimeout(timer);resolve(true);}};
          worker.addEventListener('statechange',check);check();
        },{once:true});
      });
      window.__aboutInterruptedWorker.catch(()=>{});
      await reg.update().catch(()=>{});
    });
    assert.equal(await p.evaluate(()=>window.__aboutInterruptedWorker),true);
    assert.ok(interruption>0,'candidate version.js precache request was not interrupted');
    await active(p,before.build);
    phase='offline';
    const reverted = await newPage();
    const retained = await reverted.goto(origin);
    assert.ok(retained.fromServiceWorker());
    assert.equal(dig(await retained.body()), before.sha256[`${before.build}-shell.html`]);
    await about(reverted,before,'1.0.20');
    assert.equal(await localState(reverted),state);
    events.push('Interrupted candidate precache did not replace R5; exact R5 shell reopened offline');
    await reverted.close();

    phase='candidate';
    const marker=await p.evaluate(()=>window.__aboutSameDocument='installed-document-stayed-in-place');
    await update(p);
    await active(p,after.build);
    assert.equal(await p.evaluate(()=>window.__aboutSameDocument),marker);
    assert.equal(await p.locator('#aboutBuild').textContent(),'1.0.20','old open document must not silently relabel itself');
    phase='offline';
    assert.equal(await fetchDigest(p,`${before.build}-version.js`),before.sha256[`${before.build}-version.js`]);
    await context.close(); context=null;
    await openProfile();
    const offline = await newPage();
    const served = await offline.goto(origin);
    assert.ok(served.fromServiceWorker());
    assert.equal(dig(await served.body()),after.sha256[`${after.build}-shell.html`]);
    await about(offline,after,'1.0.24','offline-shell');
    assert.equal(await localState(offline),state);
    for (const [file,hash] of Object.entries(after.sha256)) if (file.startsWith(after.build)) assert.equal(await fetchDigest(offline,file),hash,file);
    events.push('In-place takeover preserved open document and prior asset cache; cold profile reopen offline served exact candidate shell and 18/18 pinned cache assets, label 1.0.24');

    phase='rollback';
    await update(offline);
    await active(offline,before.build);
    phase='offline';
    const recovery = await offline.reload();
    assert.ok(recovery.fromServiceWorker());
    assert.equal(dig(await recovery.body()),before.sha256[`${before.build}-shell.html`]);
    await about(offline,before,'1.0.20');
    assert.equal(await localState(offline),state);
    events.push('Exact R5 entry rollback, offline shell and storage all verified (old label reproduced)');

    phase='candidate';
    await update(offline);
    await active(offline,after.build);
    phase='offline';
    await offline.reload();
    await about(offline,after,'1.0.24');
    assert.equal(await localState(offline),state);
    events.push('Re-upgrade passed with candidate label and byte-identical fixture storage');

    phase='candidate';
    const clean = await engine.launch();
    try {
      const fresh = await clean.newContext({serviceWorkers:'block',viewport:{width:390,height:844},locale:'ar'});
      await fresh.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
      // Raw candidate-network checks never consult the historical seed or an installed cache.
      const expectedR5Status=overlap.availability==='retired'?404:200;
      for(const file of r5Assets) {
        const response=await fresh.request.get(origin+file);
        assert.equal(response.status(),expectedR5Status,`R5 candidate-network response: ${file}`);
        if(expectedR5Status===200)assert.equal(dig(await response.body()),before.sha256[file],`restored R5 public blob: ${file}`);
        await response.dispose();
      }
      events.push(`Historical R5 seed is isolated from the candidate; all 18 R5 network paths returned ${expectedR5Status} as expected`);
      const rootPage=await fresh.newPage();
      rootPage.on('pageerror',error=>pageErrors.push(error.message));
      const rootDocument=await rootPage.goto(origin);
      assert.ok(!rootDocument.fromServiceWorker());
      assert.equal(dig(await rootDocument.body()),after.sha256['index.html']);
      await about(rootPage,after,'1.0.24','network-root');
      const metadata = readFileSync(path.join(repo,`${after.build}-version.js`),'utf8');
      assert.ok(metadata.includes('self.APP_VERSION = "1.0.24";'));
      await fresh.route(`**/${after.build}-version.js`,r=>r.fulfill({contentType:'text/javascript',body:metadata.replace('self.APP_VERSION = "1.0.24";', 'self.APP_VERSION = "9.8.7";')}));
      await rootPage.reload();
      await about(rootPage,{...after,version:'9.8.7'},'9.8.7');
      events.push('Exact uncached network root and offline shell agree on 1.0.24; a test-only version.js change alone changes the label');
    } finally {await clean.close();}
    assert.deepEqual(pageErrors,[]);
    writeFileSync(path.join(output,`${name}-results.json`),JSON.stringify({before:before.build,after:after.build,events},null,2)+'\n');
    for (const event of events) console.log(`${name} PASS ${event}`);
  } finally {
    if(context) await context.close();
    await new Promise(resolve=>server.close(resolve));
    rmSync(profile,{recursive:true,force:true});
  }
}
(async()=>{
  mkdirSync(output,{recursive:true});
  assert.equal(after.sha256['index.html'],after.sha256[`${after.build}-shell.html`]);
  assert.equal(Object.keys(exactR5).length,20);
  await browserTest('Chromium',chromium);await browserTest('Firefox',firefox);
})().catch(error=>{console.error(error);process.exitCode=1;});
