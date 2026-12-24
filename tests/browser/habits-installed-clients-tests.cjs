'use strict';
const {chromium, firefox} = require('playwright');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {existsSync, readFileSync} = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const args=process.argv.slice(2);
assert.ok(args.length<=1 && args.every(s=>['Chrome','Firefox'].includes(s)),'unexpected arguments');
const browserName=args[0];
const repo = process.env.HABITS_REPO || path.resolve(__dirname, '../..');
const v41 = 'b5d5ce431b44c3a5835badb3047a07e065babf80';
const v22 = '6dce208ab92132a36c1cd3e78dd87dd6d9af826f';
const {build:latest} = require('../_pins/runtime-1.0.24-garden-stage.json');
const previousPins = require('./runtime-1.0.22.json');
const {build:previous} = previousPins;
const gardenPins = require('./runtime-1.0.23.json');
const overlap=require('../_pins/overlap-retirement.json');
const currentTrace=require('../_pins/overlap-retirement-installed.cjs');
const v23 = '9e5b1772a0e2fa143c11fcdbfc09c611aaae918d';
const {build:garden} = gardenPins;
const entry = ref => Object.fromEntries(['index.html','sw.js'].map(f => [f,execFileSync('git',['-C',repo,'show',`${ref}:${f}`])]));
const historyPins = (ref,pins) => Object.fromEntries(Object.entries(pins.sha256).map(([f,h])=>{
  const data=execFileSync('git',['-C',repo,'show',`${ref}:${f}`]);
  assert.equal(dig(data),h,`archived fixture changed: ${ref}:${f}`);return [f,data];
}));
const dig = x => createHash('sha256').update(x).digest('hex');
const ctype = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const fixture = {schemaVersion:6,habits:[{id:'offline-history-fixture',name:'قراءة اختبار',hType:'normal',createdAt:Date.parse('2026-12-18T12:00Z'),items:[{id:'a',name:'بند'}],checks:{'2026-12-23':['a']},completions:{'2026-12-23':'completed'},schedule:{type:'daily'}}],unlockedAchievements:[],moods:{},reviews:{}};
const legacyKey = 'loopHabitTracker.v3';
const currentKey = 'habitsProductionV2.v3';
const workerID = () => new Promise(resolve => {
  const w = navigator.serviceWorker.controller; if(!w) return resolve(null);
  const m=new MessageChannel(); const timer=setTimeout(()=>resolve(null),350);
  m.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);}; w.postMessage('habits-production-build',[m.port2]);
});
async function install(page, expected) {
  for(let i=0;i<45;i++){if(await page.evaluate(workerID)===expected) return; await page.waitForTimeout(110);}
  assert.equal(await page.evaluate(workerID),expected);
}
async function boot(page, expected) {
  await page.waitForFunction(build=>window.__booted && window.APP_BUILD===build,expected);
}
async function snapshot(page, key){return page.evaluate(k=>localStorage.getItem(k),key);}
async function test(engine,label,replayHistoricalNetwork=false) {
  const v22Exact=historyPins(v22,previousPins), v23Exact=historyPins(v23,gardenPins);
  // A separate localhost origin preserves the old positive network witness.
  // Candidate mode can furnish these files from its checkout/cache only, never this map.
  const replayBytes=replayHistoricalNetwork?Object.fromEntries(Object.entries({...v22Exact,...v23Exact}).filter(([f])=>f.startsWith('release-'))):Object.create(null);
  const legacyAssets = ['app.js','boot.js','icon-180.png','icon-192.png','icon-512.png','icon.svg','manifest.webmanifest','push.js','qr.js','styles.css','sync.js','version.js'];
  const historical = Object.assign(entry(v41),Object.fromEntries(legacyAssets.map(f=>[f,execFileSync('git',['-C',repo,'show',`${v41}:${f}`])])));
  const retiredProbe = 'release-d287d7acf35afdebf6cc-plex-arabic-700.woff2';
  const exactRetired = readFileSync(path.join(__dirname,'retired-fallback-urls.txt'),'utf8').trimEnd().split('\n');
  assert.ok(exactRetired.includes(retiredProbe),'404 probe must be one of the exact retired fallback paths');
  assert.ok(!existsSync(path.join(repo,retiredProbe)),'retired 404 probe was restored');
  let selected=historical, offline=false;
  const requests=[], errors=[];
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://127.0.0.1').pathname;
    if(req.method!=='GET' || !pathname.startsWith('/-/')) return res.writeHead(404).end();
    const f=pathname.slice(3)||'index.html';
    requests.push(f);
    if(offline) return req.socket.destroy();
    if(!/^[\w.-]+$/.test(f)) return res.writeHead(404).end();
    const p=path.join(repo,f);
    const bytes=f==='fixture.html'?Buffer.from('<!doctype html><title>Synthetic fixture</title>'):selected[f]||replayBytes[f]||(existsSync(p)?readFileSync(p):null);
    if(!bytes) return res.writeHead(404).end();
    res.writeHead(200,{'content-type':(ctype[path.extname(f)]||'text/plain')+'; charset=utf-8','cache-control':'no-store'}).end(bytes);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const site=`http://127.0.0.1:${server.address().port}/-/`;
  const browser=await engine.launch();
  const open=async()=>{
    const ctx=await browser.newContext({viewport:{width:410,height:850},locale:'ar',timezoneId:'Africa/Khartoum'});
    await ctx.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
    return ctx;
  };
  const pageOf=async ctx=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(new Date('2026-12-23T15:00:00Z'));return p;};
  try {
    selected={};
    const fresh=await open();const freshPage=await pageOf(fresh);
    const start=requests.length;
    await freshPage.goto(site);await boot(freshPage,latest);await install(freshPage,latest);
    assert.ok(!requests.slice(start).some(x=>x.startsWith('release-')&&!x.startsWith(latest)), 'cold install requested an old release');
    const probe=async page=>page.evaluate(async f=>(await fetch(`./${f}`,{cache:'no-store'})).status,retiredProbe);
    assert.equal(await probe(freshPage),404);
    assert.equal(await freshPage.evaluate(()=>window.__booted),true);
    console.log(`${label} PASS exact 1.0.24 cold install uses only current immutable URLs; forced older bridge returns 404 without affecting boot`);
    await fresh.close();

    selected=historical;
    const old=await open(); const p=await pageOf(old);
    await p.goto(site+'fixture.html');
    await p.evaluate(({k,data})=>localStorage.setItem(k,JSON.stringify(data)),{k:legacyKey,data:fixture});
    await p.goto(site); await boot(p,'v41');
    await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const cache=await p.evaluate(async()=> (await (await caches.open('habits-pro-v41')).keys()).map(x=>new URL(x.url).pathname));
    for(const f of ['app.js','version.js','icon-192.png','manifest.webmanifest','sync.js']) assert.ok(cache.includes('/-/'+f),f);
    const before=await snapshot(p,legacyKey);
    offline=true; await p.reload(); await boot(p,'v41'); assert.equal(await snapshot(p,legacyKey),before);
    offline=false; selected={};
    await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();}); await install(p,latest);
    await p.reload(); await boot(p,latest); assert.equal(await snapshot(p,legacyKey),before);
    await p.locator('#releaseV41Home button').click(); await p.locator('#p6Apply').waitFor();
    assert.equal(await snapshot(p,legacyKey),before);
    assert.ok(!(JSON.parse(await snapshot(p,currentKey)||'{}').habits||[]).some(h=>h.id===fixture.habits[0].id));
    await p.locator('#p6Apply').click();
    await p.waitForFunction(({k,id})=>JSON.parse(localStorage.getItem(k)||'{}').habits?.some(h=>h.id===id),{k:currentKey,id:fixture.habits[0].id});
    assert.equal(await snapshot(p,legacyKey),before);
    const migrated=JSON.parse(await snapshot(p,currentKey)).habits.find(h=>h.id===fixture.habits[0].id);
    assert.deepEqual(migrated.completions,fixture.habits[0].completions);
    console.log(`${label} PASS deployed v41 worker precaches legacy URLs, starts offline, then hands off to 1.0.24; explicit local import preserves original bytes and history`);
    await old.close();

    selected=v22Exact;
    const ctx=await open(); const stale=await pageOf(ctx);
    await stale.goto(site+'fixture.html');
    await stale.evaluate(({k,data})=>localStorage.setItem(k,JSON.stringify(data)),{k:currentKey,data:fixture});
    await stale.goto(site); await boot(stale,previous); await install(stale,previous);
    assert.equal(await probe(stale),404);
    assert.equal(await stale.evaluate(()=>window.__booted),true);
    const retained=`${previous}-icon.svg`, missing=`${previous}-plex-arabic-700.woff2`;
    const exactOldAssets=Object.keys(v22Exact).filter(f=>f.startsWith('release-')).sort();
    const precached=await stale.evaluate(async b=>(await (await caches.open(`habits-pro-production-release:/-/:${b}`)).keys()).map(r=>new URL(r.url).pathname.slice(3)).sort(),previous);
    assert.deepEqual(precached,exactOldAssets,'full old cache must contain all 18 exact paths before eviction');
    const fullyCachedData=await snapshot(stale,currentKey);
    offline=true;await stale.reload();await boot(stale,previous);await install(stale,previous);
    assert.equal(await snapshot(stale,currentKey),fullyCachedData);
    offline=false;
    assert.equal(await stale.evaluate(async ({b,f})=>(await caches.open(`habits-pro-production-release:/-/:${b}`)).delete(new URL(f,location.href)),{b:previous,f:missing}),true);
    const marker=await stale.evaluate(()=>window.__cleanupTestDocument='same-before-upgrade');
    selected={}; await stale.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();}); await install(stale,latest);
    assert.equal(await stale.evaluate(()=>window.__cleanupTestDocument),marker);
    assert.equal(await stale.evaluate(()=>APP_BUILD),previous);
    assert.equal(await probe(stale),404);
    assert.equal(await stale.evaluate(()=>window.__booted),true);
    const get=async f=>Buffer.from(await stale.evaluate(async file=>{const r=await fetch(`./${file}`,{cache:'no-store'});if(!r.ok)throw Error(String(r.status));return Array.from(new Uint8Array(await r.arrayBuffer()));},f));
    const oldIconChecks=requests.filter(x=>x===retained).length;
    assert.equal(dig(await get(retained)),dig(v22Exact[retained]));
    assert.equal(requests.filter(x=>x===retained).length,oldIconChecks);
    const oldFontChecks=requests.filter(x=>x===missing).length;
    if(replayHistoricalNetwork || overlap.availability==='restored') {
      assert.equal(dig(await get(missing)),dig(v22Exact[missing]));
      console.log(`${label} PASS already-open 1.0.22 tab survives; full cache provides old icon, evicted old font comes back exact over HTTP from ${replayHistoricalNetwork?'the isolated historical origin':'the restored fixture'}`);
    } else {
      assert.equal(await stale.evaluate(async f=>(await fetch(`./${f}`,{cache:'no-store'})).status,missing),404);
      assert.ok(!existsSync(path.join(repo,missing)));
      console.log(`${label} PASS already-open 1.0.22 tab survives with cached icon; exact evicted font is absent and returns 404 on the retirement-shaped origin`);
    }
    assert.equal(requests.filter(x=>x===missing).length,oldFontChecks+1);
    assert.equal(JSON.parse(await snapshot(stale,currentKey)).habits[0].id,fixture.habits[0].id);
    offline=true;
    const next=await pageOf(ctx); await next.goto(site); await boot(next,latest); await install(next,latest);
    assert.deepEqual(JSON.parse(await snapshot(next,currentKey)).habits[0].completions,fixture.habits[0].completions);
    assert.deepEqual(errors,[]);
    console.log(`${label} PASS new tab boots 1.0.24 offline after migration with fixture history present and no page errors`);
    await ctx.close();
    offline=false;
    selected=v23Exact;
    const current=await open(), baseline=await pageOf(current);
    await baseline.goto(site+'fixture.html');
    await baseline.evaluate(({k,data})=>localStorage.setItem(k,JSON.stringify(data)),{k:currentKey,data:fixture});
    await baseline.goto(site);await boot(baseline,garden);await install(baseline,garden);
    const exactBefore=await baseline.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    selected={};await baseline.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await install(baseline,latest);
    assert.equal(await baseline.evaluate(()=>APP_BUILD),garden);
    assert.equal(await probe(baseline),404);
    offline=true;
    const cold=await pageOf(current);await cold.goto(site);await boot(cold,latest);await install(cold,latest);
    assert.equal(await cold.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),exactBefore);
    await cold.locator('.nav-item[data-view="garden"]').click();
    assert.equal(await cold.locator('[data-garden-count]').getAttribute('data-garden-count'),'1');
    assert.deepEqual(errors,[]);
    console.log(`${label} PASS exact live 1.0.23 -> 1.0.24 worker takeover -> cold 1.0.24 offline; full persisted bytes and item mark unchanged`);
    await current.close();
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
}
(async()=>{for(const [name,engine] of [['Chrome',chromium],['Firefox',firefox]]) if(!browserName||browserName===name) {await test(engine,name);await test(engine,name+' historical replay',true);await currentTrace(engine,name,repo,fixture,currentKey);}})().catch(e=>{console.error(e);process.exitCode=1;});
