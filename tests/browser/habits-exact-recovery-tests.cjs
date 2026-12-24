// Historical-only 1.0.24 -> archived exact 1.0.22 -> current re-upgrade, never a supported public rollback after retirement.
const {chromium,firefox} = require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), cp=require('node:child_process'), http=require('node:http'), path=require('node:path');
const repo=process.env.HABITS_REPO||process.cwd();
const {build:active}=require('../_pins/runtime-1.0.24-garden-stage.json'), originalPins=require('./runtime-1.0.22.json');
const {build:prior}=originalPins;
const {createHash}=require('node:crypto');
const recovery=process.env.HABITS_RECOVERY_REF||'6dce208ab92132a36c1cd3e78dd87dd6d9af826f';
const old=Object.fromEntries(Object.entries(originalPins.sha256).map(([p,h])=>{
 const data=cp.execFileSync('git',['-C',repo,'show',recovery+':'+p]);
 const published=cp.execFileSync('git',['-C',repo,'show','6dce208ab92132a36c1cd3e78dd87dd6d9af826f:'+p]);
 assert.deepEqual(data,published);assert.equal(createHash('sha256').update(data).digest('hex'),h);
 return [p,data];
}));
const date='2026-12-23', stamp=Date.parse(date+'T10:00:00Z');
const preserved={id:'conflicting-recovery',name:'اختبار تاريخ القائمة',createdAt:stamp-86400000*30,hType:'normal',preserveItemHistory:true,items:[{id:'a',name:'اختبار'},{id:'b',name:'اختبار 2'}],checks:{[date]:['a','orphan'],'2026-12-22':['a','b'],'2026-12-21':['older-orphan']},completions:{[date]:'completed','2026-12-20':'completed'},times:{[date]:stamp},journals:{[date]:'اختبار'},reminders:['09:15'],schedule:{type:'daily',anchor:'2026-11-23',days:[0,1,2,3,4,5,6],frequency:3,interval:2,monthDays:[1]}};
const local='habitsProductionV2.v3', sync='loopHabitTracker.sync',prefs=local.replace(/\.v3$/,'.settings'),pending=local.replace(/\.v3$/,'.restorePending'),mirror=local.replace(/\.v3$/,'.settingsMirrorPending'),choice=local.replace(/\.v3$/,'.preferenceChoice.haptic');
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
  const canonical=['06:30','12:45','21:00'], unsorted=['21:00','06:30','12:45'];
  const state=()=>p.evaluate(()=>HabitsApp.ReleaseData.snapshot());
  const haptic=()=>p.locator('#hapticToggle').evaluate(n=>n.classList.contains('on'));
  const prefsOnDisk=()=>p.evaluate(prefs=>JSON.parse(localStorage.getItem(prefs)),prefs);
  const choiceOnDisk=()=>p.evaluate(choice=>localStorage.getItem(choice),choice);
  const confirmHaptic=async value=>{await p.locator('#settingsBtn').click();assert.equal(await haptic(),value);await p.keyboard.press('Escape');await p.locator('#settingsOverlay').waitFor({state:'hidden'});};
  const garden=()=>p.locator('.nav-item[data-view="garden"]').click();
  const switchTo=async oldBuild=>{rollback=oldBuild;const target=oldBuild?prior:active;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(target);await p.reload();await boot(target,oldBuild?'1.0.22':'1.0.24');};

  const raw=()=>p.evaluate(({local,id})=>JSON.parse(localStorage.getItem(local)).habits.find(h=>h.id===id).reminders,{local,id:preserved.id});
  const kept=async()=>{
   const o=await p.evaluate(({local,sync,id})=>({written:window.HabitsApp.Storage.saveNow(),habit:JSON.parse(localStorage.getItem(local)).habits.find(x=>x.id===id),key:JSON.parse(localStorage.getItem(sync)).key}),{local,sync,id:preserved.id});
   assert.equal(o.written,true);assert.equal(o.key,key);for(const field of Object.keys(preserved))assert.deepEqual(o.habit[field],field==='reminders'?canonical:preserved[field],field);
   return p.evaluate(id=>{const H=window.HabitsApp.Habits,h=H.getById(id);return {strength:H.calculateStrength(h),streak:H.calculateStreak(h)};},preserved.id);
  };
  await p.goto(url+'fixture.html');await p.evaluate(({local,sync,fixture,key})=>{localStorage.setItem(local,JSON.stringify(fixture));localStorage.setItem(sync,JSON.stringify({key}));},{local,sync,fixture,key});
  await p.goto(url);await boot(active,'1.0.24');
  await p.locator(`[data-action="open-detail"][data-habit-id="${preserved.id}"]`).first().click();await p.locator('#detailEdit').click();await p.locator('#reminderOptions > summary').click();
  for(const [i,t] of unsorted.entries()){
   if(i)await p.locator('#reminderAdd').click();await p.locator(`.reminder-time[data-idx="${i}"]`).fill(t);
  }
  await p.locator('#editorSave').click();await p.waitForFunction(({local,id})=>JSON.parse(localStorage.getItem(local)).habits.find(h=>h.id===id).reminders.length===3,{local,id:preserved.id});
  assert.deepEqual(await raw(),canonical);const baseline=await kept();
  await garden();await p.locator('#settingsBtn').click();assert.equal(await haptic(),true);await p.locator('#hapticToggle').click();assert.equal(await haptic(),false);
  await p.keyboard.press('Escape');await p.locator('#settingsOverlay').waitFor({state:'hidden'});
  const savedPreference=await choiceOnDisk();assert.equal(JSON.parse(savedPreference).value,false);
  assert.equal(await p.evaluate(local=>JSON.parse(localStorage.getItem(local)).settings.haptic,local),true);
  const snapshot=await state();assert.equal(snapshot.core.settings.haptic,false);
  await switchTo(true);await confirmHaptic(true);assert.equal(await choiceOnDisk(),savedPreference);assert.deepEqual(await kept(),baseline);
  // Real unrelated old-client preference edit; the genuine old save path is retained between versions.
  await p.locator('#settingsBtn').click();await p.locator('.theme-option[data-theme="light"]').click();await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>HabitsApp.Storage.saveNow()),true);assert.equal((await prefsOnDisk()).theme,'light');
  snapshot.core.settings.theme='light';const oldSnapshot=structuredClone(snapshot);oldSnapshot.core.settings.haptic=true;
  assert.deepEqual(await state(),oldSnapshot);
  down=true;assert.equal(await p.evaluate(async()=>{try{await fetch('./offline-probe');return false;}catch{return true;}}),true);await p.goto(url);await boot(prior,'1.0.22');await confirmHaptic(true);assert.deepEqual(await kept(),baseline);assert.deepEqual(await state(),oldSnapshot);assert.equal(await choiceOnDisk(),savedPreference);
  down=false;await switchTo(false);await confirmHaptic(false);assert.equal(await choiceOnDisk(),savedPreference);assert.deepEqual(await kept(),baseline);assert.deepEqual(await state(),snapshot);assert.deepEqual(errors,[]);
  console.log(`${name} PASS actual R11 Garden vibration choice is untouched by archived live 1.0.22 boot/save/offline; 1.0.22 temporarily shows its old value, R11 re-upgrade restores the confirmed choice and preserves the unrelated real 1.0.22 theme edit and core/journals`);
  console.log(`${name} PASS unsorted three-time explicit editor input persists canonical list; exact 1.0.24 -> exact active 1.0.22 online/save -> same build offline/save -> 1.0.24/save retains all reminder times, IDs, raw marks, timestamps, journals, synthetic sync key, streak and strength`);
  await p.goto(url+'fixture.html');await p.evaluate(({local,id,unsorted})=>{const core=JSON.parse(localStorage.getItem(local));core.habits.find(h=>h.id===id).reminders=unsorted;localStorage.setItem(local,JSON.stringify(core));},{local,id:preserved.id,unsorted});
  await p.goto(url);await boot(active,'1.0.24');assert.deepEqual(await raw(),unsorted);await p.evaluate(()=>HabitsApp.Storage.saveNow());assert.deepEqual(await raw(),unsorted);
  rollback=true;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(prior);await p.reload();await boot(prior,'1.0.22');
  assert.deepEqual(await raw(),unsorted);await p.evaluate(()=>HabitsApp.Storage.saveNow());assert.deepEqual(await raw(),unsorted);
  rollback=false;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(active);await p.reload();await boot(active,'1.0.24');assert.deepEqual(await raw(),unsorted);snapshot.core.habits.find(h=>h.id===preserved.id).reminders=unsorted;assert.deepEqual(await state(),snapshot);assert.deepEqual(errors,[]);
  console.log(`${name} PASS separately seeded raw-unsorted fixture: 1.0.24 save preserves raw order; exact 1.0.22 read/save preserves it; re-upgrade stable with journals unchanged`);

  // Record the actual production checkpoint immediately before commit. Reopen it under the exact old app
  // without letting the new app's error handler run first. No live production calls or rollback.
  await garden();
  await p.evaluate(async({pending,mirror})=>{
   const r=HabitsApp.ReleaseData,prior=r.snapshot(),next=structuredClone(prior);
   next.core.settings.haptic=true;next.core.settings.theme='dark';next.core.habits[0].name='نسخة غير مكتملة';
   for(const [name,value] of Object.entries(next.journals)){value.interrupted=name;}
   const remove=Storage.prototype.removeItem;
   Storage.prototype.removeItem=function(key){
    if(key===pending&&localStorage.getItem(pending)!==null&&localStorage.getItem(mirror)!==null)window.recoveryCut=Object.fromEntries(Object.entries(localStorage));
    return remove.apply(this,arguments);
   };
   await r.import(new File([JSON.stringify(next)],'interrupted-settings-fixture.json',{type:'application/json'}));
  },{pending,mirror});
  await p.locator('#p6Apply').click();await p.locator('#p6DataPreview').waitFor({state:'hidden'});
  const cut=await p.evaluate(()=>window.recoveryCut);assert.ok(cut);
  const previous=JSON.parse(cut[pending]),projection=JSON.parse(cut[mirror]);
  const journalKeys=await p.evaluate(()=>Object.values(HabitsApp.ReleaseData.journalKeys()));
  assert.deepEqual(Object.keys(previous).sort(),[local,...journalKeys].sort());assert.equal(Object.keys(previous).length,5);
  assert.equal(JSON.parse(previous[local]).settings.haptic,false);assert.equal(JSON.parse(cut[prefs]).haptic,true);assert.equal(cut[choice],savedPreference);
  assert.deepEqual(projection.expected,{haptic:true,theme:'dark'});assert.equal(Object.hasOwn(JSON.parse(cut[local]),'settingsMirror'),false);
  const rows=keys=>p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),keys);
  const committed=await state();assert.equal(committed.core.settings.haptic,true);assert.equal(committed.core.settings.theme,'dark');
  const committedJournals=await rows(journalKeys);
  await switchTo(true);await confirmHaptic(true);assert.equal(await p.evaluate(()=>HabitsApp.Storage.saveNow()),true);assert.equal(await choiceOnDisk(),savedPreference);assert.deepEqual(await state(),committed);
  await switchTo(false);await confirmHaptic(true);assert.equal(await choiceOnDisk(),savedPreference);assert.deepEqual(await state(),committed);assert.deepEqual(await rows(journalKeys),committedJournals);
  console.log(`${name} PASS committed explicit restore of vibration supersedes the earlier independent choice without deleting it; journals and restored prefs survive exact 1.0.22 boot/save and re-upgrade`);
  await p.goto(url+'fixture.html');
  await p.evaluate(cut=>{localStorage.clear();for(const [key,value] of Object.entries(cut))localStorage.setItem(key,value);},cut);
  rollback=true;await p.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});await ctrl(prior);
  await p.goto(url);await boot(prior,'1.0.22');
  assert.equal(await p.evaluate(()=>HabitsApp.Storage._locked),false);
  assert.equal(await p.evaluate(pending=>localStorage.getItem(pending),pending),null);
  assert.deepEqual(await rows(Object.keys(previous)),previous);await confirmHaptic(false);assert.equal((await prefsOnDisk()).haptic,false);assert.equal(await choiceOnDisk(),savedPreference);
  await switchTo(false);assert.equal(await p.evaluate(()=>HabitsApp.Storage._locked),false);
  assert.deepEqual(await rows(journalKeys),Object.fromEntries(journalKeys.map(k=>[k,previous[k]])));
  assert.deepEqual(await rows([pending,mirror]),{[pending]:null,[mirror]:null});
  await confirmHaptic(false);assert.equal((await prefsOnDisk()).haptic,false);assert.equal(await choiceOnDisk(),savedPreference);assert.deepEqual(await state(),snapshot);assert.deepEqual(errors,[]);
  console.log(`${name} PASS an actual candidate restore checkpoint has an unchanged five-key rollback record; archived live 1.0.22 starts unlocked and rolls back core/four journals/preferences, then exact candidate starts unlocked with the same old settings and journals`);

 }finally{await b.close();await new Promise(ok=>srv.close(ok));}
}
(async()=>{for(const [ename,t] of [['Chrome',chromium],['Firefox',firefox]])await run(t,ename);})().catch(e=>{console.error(e);process.exitCode=1;});
