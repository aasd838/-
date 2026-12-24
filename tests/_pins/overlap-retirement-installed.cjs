'use strict';
// Same-origin synthetic trace, not physical iPhone or GitHub edge evidence.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {existsSync,readFileSync} = require('node:fs');
const {createServer} = require('node:http');
const path = require('node:path');
const active=require('../_pins/runtime-1.0.24-garden-stage.json');
const about=require('../browser/runtime-1.0.24-about.json');
const overlap=require('../_pins/overlap-retirement.json');
const liveRef='7969302dc62c35100755caa707ff8f3a5a857f77'; // replace if exact live predecessor changes
const aboutRef='dd6b1e5cfc96551a8a6df09f34df93dda59bc36f';
const dig=b=>createHash('sha256').update(b).digest('hex');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const workerID=()=>new Promise(resolve=>{
  const w=navigator.serviceWorker.controller;if(!w)return resolve(null);
  const m=new MessageChannel(),t=setTimeout(()=>resolve(null),600);
  m.port1.onmessage=e=>{clearTimeout(t);resolve(e.data);};w.postMessage('habits-production-build',[m.port2]);
});
module.exports=async function trace(engine,label,repo,fixture,currentKey){
  const fromGit=(ref,f)=>execFileSync('git',['-C',repo,'show',`${ref}:${f}`]);
  const files=(ref,pins)=>Object.fromEntries(Object.entries(pins).map(([f,h])=>{
    const b=fromGit(ref,f);assert.equal(dig(b),h,`${ref}:${f}`);return [f,b];
  }));
  const preRecovery=overlap.availability==='restored';
  const baselineRef=preRecovery?execFileSync('git',['-C',repo,'rev-parse','HEAD^']).toString().trim():liveRef;
  if(preRecovery){
    const previousAvailability=JSON.parse(fromGit(baselineRef,'tests/_pins/overlap-retirement.json'));
    assert.equal(previousAvailability.availability,'retired');assert.deepEqual(previousAvailability.paths,overlap.paths);
    const previousFiles=new Set(execFileSync('git',['-C',repo,'ls-tree','-z','--name-only',baselineRef]).toString().split('\0'));
    assert.ok(Object.keys(overlap.paths).every(f=>!previousFiles.has(f)));
  }
  const oldPaths=preRecovery?{}:Object.fromEntries(Object.entries(overlap.paths).map(([f,r])=>[f,r.sha256]));
  const live=files(baselineRef,{...active.sha256,...Object.fromEntries(Object.entries(about.sha256).filter(([f])=>f.startsWith('release-'))),...oldPaths});
  const aboutEntries=Object.fromEntries(Object.entries(files(aboutRef,about.sha256)).filter(([f])=>f==='sw.js'||f==='index.html'));
  const oldProbe=Object.keys(overlap.paths).find(f=>f.endsWith('-plex-arabic-700.woff2'));
  const aboutProbe=about.build+'-plex-arabic-700.woff2';
  assert.ok(oldProbe);
  const reqs=[], errors=[];let phase='live-parent', offline=false;
  const s=createServer((q,r)=>{
    if(offline){q.socket.destroy();return;}
    const p=new URL(q.url,'http://localhost').pathname;
    if(q.method!=='GET'||!p.startsWith('/-/'))return r.writeHead(404).end();
    const file=p.slice(3)||'index.html';
    if(!/^[\w.-]+$/.test(file))return r.writeHead(404).end();
    const dest=path.join(repo,file);
    let data=null;
    if(file==='seed.html')data=Buffer.from('<!doctype html><title>Local synthetic seed</title>');
    else if(phase==='live-parent')data=Object.hasOwn(live,file)?live[file]:null;
    else if(phase==='about-recovery' && Object.hasOwn(aboutEntries,file))data=aboutEntries[file];
    else if(existsSync(dest))data=readFileSync(dest);
    reqs.push({phase,file,status:data?200:404});
    return data?r.writeHead(200,{'content-type':types[path.extname(file)]||'text/plain','cache-control':'no-store'}).end(data):r.writeHead(404).end();
  });
  await new Promise(ok=>s.listen(0,'127.0.0.1',ok));
  const url=`http://127.0.0.1:${s.address().port}/-/`;
  const browser=await engine.launch();
  try{
    const c=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:844}});
    await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
    await p.clock.setFixedTime(new Date('2026-12-23T15:00:00Z'));
    const ctrl=async expected=>{for(let i=0;i<44;i++){if(await p.evaluate(workerID)===expected)return;await p.waitForTimeout(125);}assert.equal(await p.evaluate(workerID),expected);};
    const boot=async expected=>{await p.waitForFunction(b=>window.__booted&&window.APP_BUILD===b,expected);await ctrl(expected);};
    const snap=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    const update=()=>p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
    const asset=async f=>{
      const w=await p.evaluate(async file=>{const r=await fetch('./'+file,{cache:'no-store'});return [r.status,r.ok?Array.from(new Uint8Array(await r.arrayBuffer())):null];},f);
      return {status:w[0],hash:w[1]?dig(Buffer.from(w[1])):null};
    };
    await p.goto(url+'seed.html');
    await p.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key:currentKey,fixture});
    await p.goto(url);await boot(active.build);
    const saved=await snap();
    assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).habits.length,currentKey),fixture.habits.length);
    const initial=preRecovery?404:200;
    assert.deepEqual(await asset(oldProbe),{status:initial,hash:initial===200?overlap.paths[oldProbe].sha256:null});
    assert.ok(reqs.some(q=>q.phase==='live-parent'&&q.file===oldProbe&&q.status===initial));
    phase='candidate';await update();await ctrl(active.build);assert.equal(await snap(),saved);
    const want=overlap.availability==='restored'?200:404;
    assert.deepEqual(await asset(oldProbe),{status:want,hash:want===200?overlap.paths[oldProbe].sha256:null});
    assert.ok(reqs.some(q=>q.phase==='candidate'&&q.file===oldProbe&&q.status===want));
    assert.deepEqual(await asset(aboutProbe),{status:200,hash:about.sha256[aboutProbe]});
    await p.reload();await boot(active.build);assert.equal(await snap(),saved);
    offline=true;await p.goto(url);await boot(active.build);assert.equal(await snap(),saved);offline=false;
    phase='about-recovery';await update();await ctrl(about.build);await p.reload();await boot(about.build);assert.equal(await snap(),saved);
    offline=true;await p.goto(url);await boot(about.build);assert.equal(await snap(),saved);offline=false;
    phase='candidate';await update();await ctrl(active.build);await p.reload();await boot(active.build);assert.equal(await snap(),saved);
    assert.deepEqual(errors,[]);
    console.log(`${label} PASS exact live-parent bytes -> ${overlap.availability} fixture with unchanged worker, old network ${initial} -> ${want}, previous About hash intact, current and About boot offline, rollback/re-upgrade preserve exact synthetic localStorage`);
    await c.close();
  }finally{await browser.close();await new Promise(ok=>s.close(ok));}
};
