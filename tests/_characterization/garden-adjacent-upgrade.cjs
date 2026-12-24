'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {mkdtempSync, readFileSync, rmSync} = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {chromium, firefox} = require('../browser/node_modules/playwright');
const before = require('../browser/runtime-1.0.24-about.json');
const after = require('../_pins/runtime-1.0.24-garden-stage.json');
const repo = process.env.HABITS_REPO || path.resolve(__dirname, '../..');
const baseline = 'fdb37bf7a4e5832ad981ef29e29347b9574c6a1f';
const dig = bytes => createHash('sha256').update(bytes).digest('hex');
const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const fixture = {schemaVersion:6,habits:[{id:'adjacent-upgrade',name:'اختبار الحديقة',hType:'normal',createdAt:Date.parse('2026-12-10T07:00Z'),items:[{id:'item',name:'اختبار النبتة'}],checks:Object.fromEntries(Array.from({length:7},(_,i)=>[`2026-12-${16+i}`,['item']])),schedule:{type:'daily'}}],unlockedAchievements:[],moods:{},reviews:{}};
const workerId = () => new Promise(resolve=>{
  const worker=navigator.serviceWorker.controller;
  if(!worker)return resolve(null);
  const channel=new MessageChannel();
  const finish=id=>{clearTimeout(timer);channel.port1.close();resolve(id);};
  const timer=setTimeout(()=>finish(null),500);
  channel.port1.onmessage=event=>finish(event.data);
  worker.postMessage('habits-production-build',[channel.port2]);
});
const state = page => page.evaluate(()=>Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b)));
const garden = async page => {
  await page.locator('.nav-item[data-view="garden"]').click();
  const summary=page.locator('.garden-bed[data-garden-habit="adjacent-upgrade"] summary');
  if(!(await summary.evaluate(el=>el.parentElement.open)))await summary.click();
  const tree=page.locator('button[data-garden-habit="adjacent-upgrade"][data-garden-item="item"]');
  await tree.waitFor({state:'visible'});
  const result={stage:await tree.locator('svg').getAttribute('data-garden-stage'),count:await tree.locator('[data-garden-count]').getAttribute('data-garden-count'),label:await tree.locator('.garden-stage-name').textContent(),sprite:await tree.locator('use').getAttribute('href')};
  assert.equal(result.stage,'2');
  assert.equal(result.count,'7');
  assert.equal(result.label,'شتلة');
  assert.match(result.sprite,/^#garden/);
  assert.equal(await page.locator('#gardenView .garden-game-note').count(),0);
  return result;
};
async function test(engine, name){
  const archived = Object.fromEntries(Object.entries(before.sha256).map(([file,hash])=>{
    const bytes = execFileSync('git',['-C',repo,'show',`${baseline}:${file}`]);
    assert.equal(dig(bytes),hash,`archived R3/About ${file}`);
    return [file,bytes];
  }));
  const candidate = Object.fromEntries(Object.entries(after.sha256).map(([file,hash])=>{
    const bytes=readFileSync(path.join(process.env.HABITS_SITE || repo,file));
    assert.equal(dig(bytes),hash,`candidate ${file}`);
    return [file,bytes];
  }));
  let phase='baseline';
  const requests=[], errors=[], foreign=[];
  const server=http.createServer((req,res)=>{
    if(phase==='offline')return req.socket.destroy();
    const match=/^\/-\/([\w.-]*)$/.exec(new URL(req.url,'http://127.0.0.1').pathname);
    if(!match || req.method!=='GET')return res.writeHead(404).end();
    const file=match[1]||'index.html';requests.push(file);
    const bytes=file==='fixture.html'?Buffer.from('<!doctype html><title>Synthetic upgrade fixture</title>'):
      (phase==='baseline'?archived[file]:(candidate[file]||archived[file]));
    if(!bytes)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain','Cache-Control':'no-store'}).end(bytes);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}/-/`;
  const profile=mkdtempSync(path.join(os.tmpdir(),'habits-adjacent-'));
  let ctx;
  async function open(){
    ctx=await engine.launchPersistentContext(profile,{locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:844}});
    await ctx.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin))return route.continue();foreign.push(url);return route.abort();});
    const page=await ctx.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'));
    return page;
  }
  async function active(page, id){
    await assert.doesNotReject(async()=>{
      for(let i=0;i<60;i++){if(await page.evaluate(workerId)===id)return;await new Promise(resolve=>setTimeout(resolve,100));}
      throw new Error(`controller wanted ${id}, got ${await page.evaluate(workerId)}`);
    });
  }
  async function boot(page,id){
    await page.waitForFunction(build=>window.__booted && window.APP_BUILD===build,id);
    await active(page,id);
  }
  async function hashFromPage(page,file){
    const bytes=await page.evaluate(async file=>{
      const res=await fetch(file,{cache:'no-store'});
      if(!res.ok)throw new Error(`HTTP ${res.status} ${file}`);
      return Array.from(new Uint8Array(await res.arrayBuffer()));
    },file);
    return dig(Buffer.from(bytes));
  }
  try{
    const old=await open();
    await old.goto(origin+'fixture.html');
    await old.evaluate(value=>localStorage.setItem('habitsProductionV2.v3',JSON.stringify(value)),fixture);
    const response=await old.goto(origin);
    assert.equal(dig(await response.body()),before.sha256['index.html']);
    await boot(old,before.build);
    const raw=await state(old);
    assert.ok(raw.some(([k,v])=>k==='habitsProductionV2.v3'&&JSON.parse(v).habits.some(h=>h.id==='adjacent-upgrade')));
    const originalGarden=await garden(old);
    assert.deepEqual(await state(old),raw,'opening Garden on baseline does not alter stored bytes');
    const cacheKey=`habits-pro-production-release:/-/:${before.build}`;
    const cached=`${before.build}-icon.svg`, evicted=`${before.build}-plex-arabic-700.woff2`;
    assert.equal(await old.evaluate(async ({cacheKey,evicted})=>(await caches.open(cacheKey)).delete(new URL(evicted,location.href)),{cacheKey,evicted}),true);
    const marker=await old.evaluate(()=>window.__adjacentOpenDocument='same installed document');
    phase='candidate';
    await old.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
    await active(old,after.build);
    assert.equal(await old.evaluate(()=>window.__adjacentOpenDocument),marker);
    assert.equal(await old.evaluate(()=>window.APP_BUILD),before.build);
    const count=file=>requests.filter(value=>value===file).length;
    const oldCached=count(cached),oldEvicted=count(evicted);
    assert.equal(await hashFromPage(old,cached),before.sha256[cached]);
    assert.equal(count(cached),oldCached,'predecessor cache hit must not fall through to network');
    assert.equal(await hashFromPage(old,evicted),before.sha256[evicted]);
    assert.equal(count(evicted),oldEvicted+1,'evicted immutable predecessor path must be served from network');
    assert.deepEqual(await state(old),raw);
    await ctx.close();ctx=null;
    phase='offline';
    const cold=await open();
    const offline=await cold.goto(origin);
    assert.ok(offline.fromServiceWorker());
    assert.equal(dig(await offline.body()),after.sha256[`${after.build}-shell.html`]);
    await boot(cold,after.build);
    assert.deepEqual(await garden(cold),originalGarden);
    assert.deepEqual(await state(cold),raw,'cold offline candidate and Garden preserve every stored value byte-for-byte');
    for(const [file,hash] of Object.entries(after.sha256))if(file.startsWith(after.build+'-'))assert.equal(await hashFromPage(cold,file),hash);
    assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
    console.log(`${name} PASS exact R3/About ${before.build} -> ${after.build}: controller takeover, open document, cached and evicted previous URLs, cold offline pinned shell and 18/18 assets, unchanged raw storage and Garden stage/count/label/art`);
  }finally{
    if(ctx)await ctx.close();
    await new Promise(resolve=>server.close(resolve));
    rmSync(profile,{recursive:true,force:true});
  }
}
(async()=>{await test(chromium,'Chromium');await test(firefox,'Firefox');})().catch(error=>{console.error(error);process.exitCode=1;});
