// Rehearse exact 1.0.20 -> exact-serving 1.0.19 -> exact 1.0.20 on a private HTTP server.
const {chromium,firefox} = require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), cp=require('node:child_process'), http=require('node:http'), path=require('node:path');
const repo=process.env.HABITS_REPO||process.cwd();
const active='release-d02bd2629fece2dc3934', prior='release-d03acdc061eb004244f6';
const recovery=process.env.HABITS_RECOVERY_REF||'19859f78a600f4bc8cdd699d155468bda15aaf61';
const old=Object.fromEntries(['index.html','sw.js'].map(x=>[x,cp.execFileSync('git',['-C',repo,'show',recovery+':'+x])]));
const published=Object.fromEntries(['index.html','sw.js'].map(x=>[x,cp.execFileSync('git',['-C',repo,'show','19859f78a600f4bc8cdd699d155468bda15aaf61:'+x])]));
assert.deepEqual(old,published);
const date='2026-12-23', stamp=Date.parse(date+'T10:00:00Z');
const preserved={id:'conflicting-recovery',name:'اختبار تاريخ القائمة',createdAt:stamp-86400000*30,hType:'normal',preserveItemHistory:true,items:[{id:'a',name:'اختبار'},{id:'b',name:'اختبار 2'}],checks:{[date]:['a','orphan'],'2026-12-22':['a','b'],'2026-12-21':['older-orphan']},completions:{[date]:'completed','2026-12-20':'completed'},times:{[date]:stamp},journals:{[date]:'اختبار'},reminders:['09:15'],schedule:{type:'daily',anchor:'2026-11-23',days:[0,1,2,3,4,5,6],frequency:3,interval:2,monthDays:[1]}};
const local='habitsProductionV2.v3', sync='loopHabitTracker.sync';
const fixture={schemaVersion:6,habits:[preserved],unlockedAchievements:[],moods:{},reviews:{}};
const key='synthetic_recovery_keeps_same_saved_key';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const workerFn=()=>new Promise(resolve=>{const w=navigator.serviceWorker.controller;if(!w)return resolve(null);const m=new MessageChannel();const timeout=setTimeout(()=>resolve(null),300);m.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};w.postMessage('habits-production-build',[m.port2]);});
async function run(engine,name){
 let rollback=false,down=false;const errors=[];
 const srv=http.createServer((q,s)=>{
  if(down)return q.socket.destroy();
  const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';
  if(!/^[A-Za-z0-9_.-]+$/.test(file))return s.writeHead(404).end();
  const dest=path.join(repo,file);
  const bytes=file==='fixture.html'?Buffer.from('<!doctype html><title>Fixture</title>'):rollback&&old[file]?old[file]:fs.existsSync(dest)?fs.readFileSync(dest):null;
  return bytes?s.writeHead(200,{'content-type':types[path.extname(file)]||'text/plain','cache-control':'no-store'}).end(bytes):s.writeHead(404).end();
 });
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const b=await engine.launch();
 try{
  const c=await b.newContext({viewport:{width:390,height:844},locale:'ar',timezoneId:'Africa/Khartoum'});await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(new Date(stamp+2*3600000));
  const ctrl=async target=>{for(let i=0;i<40;i++){if(await p.evaluate(workerFn)===target)return;await p.waitForTimeout(130);}assert.equal(await p.evaluate(workerFn),target);};
  const boot=async(target,version)=>{await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,target);await ctrl(target);assert.equal(await p.evaluate(()=>APP_VERSION),version);};
  const kept=async()=>{
   const o=await p.evaluate(({local,sync,id})=>({written:window.HabitsApp.Storage.saveNow(),habit:JSON.parse(localStorage.getItem(local)).habits.find(x=>x.id===id),key:JSON.parse(localStorage.getItem(sync)).key}),{local,sync,id:preserved.id});
   assert.equal(o.written,true);assert.equal(o.key,key);for(const field of Object.keys(preserved))assert.deepEqual(o.habit[field],preserved[field],field);
   return p.evaluate(id=>{const H=window.HabitsApp.Habits,h=H.getById(id);return {strength:H.calculateStrength(h),streak:H.calculateStreak(h)};},preserved.id);
  };
  await p.goto(url+'fixture.html');await p.evaluate(({local,sync,fixture,key})=>{localStorage.setItem(local,JSON.stringify(fixture));localStorage.setItem(sync,JSON.stringify({key}));},{local,sync,fixture,key});
  await p.goto(url);await boot(active,'1.0.20');const baseline=await kept();
  rollback=true;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(prior);await p.reload();await boot(prior,'1.0.19');assert.deepEqual(await kept(),baseline);
  down=true;assert.equal(await p.evaluate(async()=>{try{await fetch('./offline-probe');return false;}catch{return true;}}),true);await p.goto(url);await boot(prior,'1.0.19');assert.deepEqual(await kept(),baseline);
  down=false;rollback=false;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(active);await p.reload();await boot(active,'1.0.20');assert.deepEqual(await kept(),baseline);assert.deepEqual(errors,[]);
  console.log(`${name} PASS exact 1.0.20 -> exact active 1.0.19 online -> same build offline -> 1.0.20; original marks including unknown IDs, explicit completions, timestamps, notes, reminders, synthetic sync key, streak and strength all unchanged; no console page errors`);
 }finally{await b.close();await new Promise(ok=>srv.close(ok));}
}
(async()=>{for(const [ename,t] of [['Chrome',chromium],['Firefox',firefox]])await run(t,ename);})().catch(e=>{console.error(e);process.exitCode=1;});
