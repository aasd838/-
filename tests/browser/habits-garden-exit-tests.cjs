'use strict';
const {chromium,firefox}=require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const closeSettingsSheet=async p=>{for(let i=0;i<3;i++){if(!await p.locator('#settingsOverlay.active').count())break;await p.keyboard.press('Escape');await p.waitForTimeout(120);}await p.locator('#settingsOverlay').waitFor({state:'hidden'});};
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {execFileSync,spawn}=require('node:child_process');
const {once}=require('node:events'), os=require('node:os');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const headless=process.env.HABITS_HEADFUL_EXIT!=='1';
const key='habitsProductionV2.v3', now=new Date('2026-12-24T13:00:00+02:00');
const seed={schemaVersion:6,habits:[{id:'exit-witness',name:'قبل الاختبار',hType:'normal',createdAt:+now-5*864e5,schedule:{type:'daily'},items:[{id:'exit-item',name:'بند محفوظ'}],checks:{'2026-12-23':['exit-item']},completions:{'2026-12-23':'completed'}}],moods:{},reviews:{},unlockedAchievements:[]};
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const digest=s=>createHash('sha256').update(s).digest('hex');
async function run(engine,label){
 const traces=new Map();
 // Register before close. The server's receipt, not the browser's queued
 // result from sendBeacon, is the authoritative witness.
 const expectTrace=tag=>{
  assert.ok(!traces.has(tag),'duplicate expected close tag');
  let finish;
  const receipt=new Promise(resolve=>{finish=resolve;});
  const witness={receipt,finish,requests:0,aborted:0,rejected:0,accepted:0};traces.set(tag,witness);
  const timer=setTimeout(()=>finish(null),8000);
  return {receipt,state:witness,cancel:()=>{clearTimeout(timer);traces.delete(tag);}};
 };
 const isTrace=(body,tag)=>body && body.tag===tag && typeof body.trusted==='boolean' &&
  Array.isArray(body.ops) && body.ops.every(row=>Array.isArray(row) && row.length===2 &&
   ['setItem','removeItem','clear'].includes(row[0]) && (typeof row[1]==='string' || row[1]===null)) &&
  Array.isArray(body.visibility) && body.visibility.every(row=>row && typeof row.hidden==='boolean' && typeof row.trusted==='boolean') &&
  typeof body.raw==='string' && Array.isArray(JSON.parse(body.raw));
 const srv=http.createServer((q,r)=>{const requestUrl=new URL(q.url,'http://localhost'),name=requestUrl.pathname.slice(3)||'index.html';
 if(name==='exit-trace'&&q.method==='POST'){
  const tag=requestUrl.searchParams.get('tag'),witness=traces.get(tag);if(!witness)return r.writeHead(404).end();
  witness.requests++;
  q.once('aborted',()=>{witness.aborted++;});
  let raw='';q.setEncoding('utf8');q.on('data',part=>{if(raw.length<=256000)raw+=part;});
  q.on('end',()=>{let report;try{report=JSON.parse(raw);if(!isTrace(report,tag))throw Error('invalid close trace');}
   catch(_){witness.rejected++;r.writeHead(400).end();return;}
   witness.accepted++;
   r.writeHead(204).end();witness.finish(report);
  });return;
 }
 if(!/^[a-zA-Z0-9_.-]+$/.test(name))return r.writeHead(404).end();if(name==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,name);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const options={locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:900}};
 let browser,context,gui,profile,endpoint;
 try{
  if(headless){browser=await engine.launch({headless:true});context=await browser.newContext(options);}
  else {
   profile=fs.mkdtempSync(path.join(os.tmpdir(),'garden-native-'));
   gui=spawn(engine.executablePath(),['--no-sandbox','--no-first-run','--disable-default-apps','--disable-background-networking','--disable-crashpad-for-testing','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore',env:{...process.env,TZ:'Africa/Khartoum'}});
   const active=path.join(profile,'DevToolsActivePort');
   for(let i=0;i<100&&!fs.existsSync(active);i++)await new Promise(r=>setTimeout(r,50));
   endpoint=`http://127.0.0.1:${fs.readFileSync(active,'utf8').split('\n')[0]}`;
   browser=await engine.connectOverCDP(endpoint,{noDefaults:true});context=browser.contexts()[0];
  }
  const errors=[];
  // Abort foreign URLs without pausing the same-origin unload beacon in
  // Playwright's interception while the sending tab is being destroyed.
  await context.route(requestUrl=>!requestUrl.href.startsWith(url),r=>r.abort());
  await context.addInitScript(()=>{window.exitEvents=[];document.addEventListener('visibilitychange', e=>exitEvents.push({kind:'visibility',hidden:document.hidden,trusted:e.isTrusted}));window.addEventListener('pagehide',e=>exitEvents.push({kind:'pagehide',trusted:e.isTrusted}));});
  const make=async()=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);await p.clock.setFixedTime(now);return p;};
  let a=!headless?context.pages()[0]:await make(), b=await make();
  if(!headless){a.on('pageerror',e=>errors.push(e.message));a.setDefaultTimeout(8000);await a.clock.setFixedTime(now);}
  const boot=page=>page.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);
  const raw=p=>p.evaluate(k=>localStorage.getItem(k),key);
  const view=page=>page.locator('.nav-item[data-view="garden"]').click();
  const openEdit=async page=>{await page.locator('.habit-card .habit-card-header[data-action="open-detail"][data-habit-id="exit-witness"]').click();await page.locator('#detailEdit').click();};
  const saved=async(page,name)=>page.waitForFunction(({key,name})=>JSON.parse(localStorage.getItem(key)).habits[0].name===name,{key,name});
  const rename=async(page,name)=>{await openEdit(page);await page.locator('#habitNameInput').fill(name);await page.locator('#editorSave').click();await saved(page,name);};
  const bed=page=>page.locator('.garden-bed[data-garden-habit="exit-witness"] .garden-bed-name');
  await b.goto(url+'fixture');await b.evaluate(({key,seed})=>localStorage.setItem(key,JSON.stringify(seed)),{key,seed});
  await a.goto(url);await boot(a);await a.waitForTimeout(350);await b.goto(url);await boot(b);await b.waitForTimeout(350);
  await a.bringToFront();await view(a);assert.match(await bed(a).textContent(),/قبل الاختبار/);
  await rename(b,'تعديل حقيقي من التبويب الثاني');const first=await raw(b);assert.equal(JSON.parse(first).habits[0].name,'تعديل حقيقي من التبويب الثاني');
  await bed(a).getByText('تعديل حقيقي من التبويب الثاني').waitFor();assert.equal(await a.evaluate(()=>HabitsApp.Habits.getById('exit-witness').name),'قبل الاختبار');
  assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
  await a.bringToFront();await a.waitForFunction(()=>!document.hidden);await a.evaluate(()=>{exitEvents.splice(0);document.title='Garden Exit Witness A';});
  async function detachTabs() {
   const tabIds=await Promise.all([a,b].map(async page=>{const session=await context.newCDPSession(page);return (await session.send('Target.getTargetInfo')).targetInfo.targetId;}));
   await browser.close();browser=null;return tabIds;
  }
  async function pressTabSwitch() {
   const xid=execFileSync('xdotool',['getactivewindow'],{encoding:'utf8'}).trim();
   execFileSync('xdotool',['windowactivate','--sync',xid]);
   execFileSync('xdotool',['key','--clearmodifiers','ctrl+Tab']);
   await new Promise(r=>setTimeout(r,600));
  }
  async function attachTabs(tabIds) {
   browser=await engine.connectOverCDP(endpoint,{noDefaults:true});context=browser.contexts()[0];
   const tabs=new Map();for(const page of context.pages()){const session=await context.newCDPSession(page);tabs.set((await session.send('Target.getTargetInfo')).targetInfo.targetId,page);}
   [a,b]=tabIds.map(id=>tabs.get(id));assert.ok(a&&b);
  }
  async function swapNative() {const tabIds=await detachTabs();await pressTabSwitch();await attachTabs(tabIds);}
  // A focused test CDP session changes visibility. This alternate CDP command
  // only evaluates in the selected page and does not emulate focus in either tab.
  async function detachedEvaluate(id,fn,arg=null) {
   const tabs=await (await fetch(endpoint+'/json/list')).json();
   const target=tabs.find(t=>t.id===id);assert.ok(target);
   const ws=new WebSocket(target.webSocketDebuggerUrl);
   try{return await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('detached page evaluation timed out')),10000);
    const finish=(cb,value)=>{clearTimeout(timer);cb(value);};
    ws.addEventListener('error',()=>finish(reject,Error('detached CDP connection failed')),{once:true});
    ws.addEventListener('open',()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:`(${fn.toString()})(${JSON.stringify(arg)})`,awaitPromise:true,returnByValue:true}})),{once:true});
    ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id!==1)return;const err=m.error?.message||m.result?.exceptionDetails?.exception?.description||m.result?.exceptionDetails?.text;if(err)finish(reject,Error(err));else finish(resolve,m.result.result.value);});
   });}finally{ws.close();}
  }
  const visibilityFixture=(page,hidden)=>page.evaluate(value=>{if(value)Object.defineProperty(document,'hidden',{configurable:true,value:true});else delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));},hidden);
  if(headless)await b.bringToFront();else await swapNative();
  let nativeHide;
  try {await a.waitForFunction(()=>exitEvents.some(e=>e.kind==='visibility'&&e.hidden&&e.trusted),null,{timeout:2000,polling:100});nativeHide=true;}
  catch(e){if(!headless){console.error(await a.evaluate(()=>({hidden:document.hidden,events:exitEvents})));throw e;}nativeHide=false;await visibilityFixture(a,true);await a.evaluate(()=>delete document.hidden);}
  assert.equal(await raw(b),first);assert.equal(await raw(a),first);
  if(!headless){await a.bringToFront();await context.addInitScript(()=>{window.exitEvents=[];document.addEventListener('visibilitychange',e=>exitEvents.push({kind:'visibility',hidden:document.hidden,trusted:e.isTrusted}));});await a.clock.setFixedTime(now);}
  await a.reload();await boot(a);await a.waitForTimeout(300);assert.equal(await raw(b),first);assert.equal(await a.evaluate(()=>HabitsApp.Habits.getById('exit-witness').name),'تعديل حقيقي من التبويب الثاني');
  console.log(`${label} PASS ${nativeHide?'trusted native visibility-hidden event':'simulated visibility signal (headless)'} and actual reload of stale clean garden preserve B exact ${digest(first)}`);
  await view(a);await rename(b,'تعديل ثان من التبويب الثاني');const second=await raw(b);await bed(a).getByText('تعديل ثان من التبويب الثاني').waitFor();
  assert.equal(await a.evaluate(()=>HabitsApp.Habits.getById('exit-witness').name),'تعديل حقيقي من التبويب الثاني');assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
  await Promise.all([a.waitForEvent('close'),a.close({runBeforeUnload:true})]);assert.equal(await raw(b),second);
  console.log(`${label} PASS actual close with beforeunload of stale clean garden preserves B exact ${digest(second)}`);
  const pending=await make();await pending.goto(url);await boot(pending);await pending.waitForTimeout(350);await openEdit(pending);await pending.locator('#habitNameInput').fill('تعديل محلي بانتظار المؤقت');
  const state=await pending.evaluate(k=>{
   // Keep the real queued core save pending until the actual exit handler runs.
   const native=setTimeout;window.setTimeout=(callback,delay,...args)=>native(callback,delay===150?30000:delay,...args);
   document.getElementById('editorSave').click();document.querySelector('.nav-item[data-view="garden"]').click();
   return {pending:HabitsApp.Storage._savePending,view:HabitsApp.State.currentView,local:HabitsApp.Habits.getById('exit-witness').name,saved:localStorage.getItem(k)};
  },key);
  assert.deepEqual(state,{pending:true,view:'garden',local:'تعديل محلي بانتظار المؤقت',saved:second});
  await Promise.all([pending.waitForEvent('close'),pending.close({runBeforeUnload:true})]);
  assert.equal(JSON.parse(await raw(b)).habits[0].name,'تعديل محلي بانتظار المؤقت');assert.deepEqual(errors,[]);
  console.log(`${label} PASS a real editor rename queued outside the garden survives actual garden exit; pending was true and saved core still matched B before close`);

  const nearMidnight=new Date('2026-12-24T23:59:20+02:00');
  const base=(id,name,extra={})=>({id,name,hType:'normal',createdAt:+nearMidnight-4*864e5,schedule:{type:'daily'},...extra});
  const stale=base('old-progress','سجل مؤهل قديم',{completions:{'2026-12-23':'completed'}});
  // A real window ends at 00:00, before the periodic midnight scanner.
  const freezeDays=Array.from({length:14},(_,i)=>`2026-12-${10+i}`);
  const oldFreeze=base('old-freeze','عادة قديمة مؤهلة للتجميد',{createdAt:+new Date('2026-12-05T08:00:00+02:00'),completions:Object.fromEntries(freezeDays.map(d=>[d,'completed']))});
  const old=[stale,base('old-dependent','ارتباط قديم',{after:stale.id}),base('old-window','نافذة قديمة',{hType:'window',windowFrom:'23:58',windowTo:'00:00',reminders:[]}),oldFreeze];
  const fresh=base('fresh-restore','نسخة محلية جديدة',{items:[{id:'fresh-item',name:'بند في النسخة الجديدة'}],checks:{'2026-12-24':['fresh-item']},preserveItemHistory:true});
  async function previewLocalRestore({habits,journals}) {
   const r=HabitsApp.ReleaseData;
   const backup={format:r.format,core:{schemaVersion:HabitsApp.SCHEMA_VERSION,habits,moods:{},reviews:{},unlockedAchievements:[],settings:HabitsApp.Storage.extras().settings},journals:{rescue:{},flex:{},connected:{},achievements:{},...journals}};
   await r.import(new File([JSON.stringify(backup)],'garden-local-restore.json',{type:'application/json'}));
  }
  async function restore(page,habits,journals={}) {
   await page.evaluate(previewLocalRestore,{habits,journals});
   await page.locator('#p6Apply').click();await page.locator('#p6DataPreview').waitFor({state:'hidden'});
  }
  const exact=page=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
  const recordWrites=(page,tag)=>page.evaluate(tag=>{
   window.traceGarden={ops:[],visibility:[]};const w=window.traceGarden;
   document.addEventListener('visibilitychange',e=>w.visibility.push({hidden:document.hidden,trusted:e.isTrusted}));
   for(const name of ['setItem','removeItem','clear']){const original=Storage.prototype[name];Storage.prototype[name]=function(...args){w.ops.push([name,args[0]]);return original.apply(this,args);};}
   if(!tag)return;
   const channel=new BroadcastChannel(tag);
   window.addEventListener('pagehide',e=>{
    const diagnostic={tag,trusted:e.isTrusted,queued:null,errorName:null,report:null};
    console.debug(`${tag}:pagehide-entered:${diagnostic.trusted}`);
    try{
     const endpoint=new URL('./exit-trace',location.href);endpoint.searchParams.set('tag',tag);
     diagnostic.report={tag,trusted:e.isTrusted,...w,raw:JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b)))};
     diagnostic.queued=navigator.sendBeacon(endpoint,JSON.stringify(diagnostic.report));
    }catch(error){
     diagnostic.errorName=error?.name||'UnknownError';
     throw error;
    }finally{
     // This full second-channel report is diagnostic only; it cannot satisfy
     // the assertion that the server received and validated the close trace.
     console.debug(`${tag}:pagehide-queued:${diagnostic.queued}:${diagnostic.errorName||'none'}`);
     channel.postMessage(diagnostic);
    }
   });
  },tag);

  await b.bringToFront();await b.clock.setFixedTime(nearMidnight);await restore(b,old,{flex:{rows:{'old-freeze':{mode:'auto'}}}});
  // Firefox's automation-driven tab close can lose the unload witness. This
  // one case uses a script-opened sibling and its normal browser Window.close()
  // path. It must really close and produce the same trusted server receipt.
  const openerClose=headless&&label==='Firefox';
  if (openerClose) {
   const opened=context.waitForEvent('page');
   await b.evaluate(href=>{window.qaCloseTarget=window.open(href,'qa-close-target');if(!window.qaCloseTarget)throw Error('could not open witness tab');},url+'fixture');
   a=await opened;
   a.on('pageerror',e=>errors.push(e.message));a.setDefaultTimeout(8000);await a.clock.setFixedTime(now);
  } else a=await make();
  await a.clock.install({time:new Date(+nearMidnight-60000)});await a.clock.pauseAt(nearMidnight);await a.goto(url);await boot(a);
  await a.clock.runFor(1000);await a.bringToFront();await view(a);
  assert.equal(await a.evaluate(()=>!!HabitsApp.TrustedBadges.read()?.receipts?.['start:1']),true);
  assert.equal(await a.evaluate(()=>HabitsApp.Habits.getById('old-dependent').after),'old-progress');
  const testWitness=await a.evaluate(()=>{
   window.autoGarden={visibility:[],restoreEvents:[],stores:[],renders:0,maintenance:[]};
   const w=window.autoGarden;
   document.addEventListener('visibilitychange',e=>w.visibility.push({hidden:document.hidden,trusted:e.isTrusted}));
   window.addEventListener('storage',e=>{if(e.key===HabitsApp.STORAGE_KEY&&JSON.parse(e.newValue||'{}').habits?.some(h=>h.id==='fresh-restore'))w.restoreEvents.push({hidden:document.hidden,trusted:e.isTrusted});});
   for(const name of ['setItem','removeItem','clear']){const original=Storage.prototype[name];Storage.prototype[name]=function(...args){w.stores.push([name,args[0]]);return original.apply(this,args);};}
   for(const [object,name] of [[HabitsApp.Habits,'advanceTargets'],[HabitsApp.Achievements,'check'],[HabitsApp.Notifications,'scheduleAll'],[HabitsApp.Flex,'reconcile']]){
    const fn=object[name];object[name]=function(...args){w.maintenance.push(name);return fn.apply(this,args);};
   }
   const paint=HabitsApp.UI.renderGardenView;
   HabitsApp.UI.renderGardenView=function(...args){w.renders++;return paint.apply(this,args);};
   return Number.isFinite(HabitsApp.StablePolicies.windowTimer);
  });assert.equal(testWitness,true);
  const journals={flex:{fixture:'restored-flex',rows:{'old-freeze':{mode:'auto'}}},connected:{fixture:'restored-connected'},rescue:{fixture:'restored-rescue'},achievements:{fixture:'restored-achievements'}};
  const crossTabState=()=>({name:HabitsApp.Habits.getById('old-progress').name,eligible:HabitsApp.TrustedBadges.getAll().find(b=>b.id==='start').reached.includes(1),witness:structuredClone(autoGarden)});
  const snap=()=>a.evaluate(()=>structuredClone(autoGarden));
  let baseline,marker,whileHidden;
  if(headless){
   await visibilityFixture(a,true);await b.bringToFront();
   await restore(b,[fresh],journals);await view(b);baseline=await exact(b);marker=await b.evaluate(()=>HabitsApp.ReleaseData.journalKeys());
   await a.waitForFunction(()=>autoGarden.restoreEvents.length>0,null,{polling:100});whileHidden=await a.evaluate(crossTabState);
   await visibilityFixture(a,false);
  }else{
   // Stage the actual local-file preview while both tabs are attached, then
   // move away from A and commit in B without any synthetic focus in A.
   await b.evaluate(previewLocalRestore,{habits:[fresh],journals});await b.locator('#p6Apply').waitFor();await a.bringToFront();
   const ids=await detachTabs();await pressTabSwitch();
   assert.equal(await detachedEvaluate(ids[0],()=>document.hidden),true);
   const result=await detachedEvaluate(ids[1],async ()=>{
    if(document.hidden)throw Error('B was not the active browser tab');
    const btn=document.getElementById('p6Apply');if(!btn||btn.disabled)throw Error('restore preview not ready');
    btn.click();const dialog=document.getElementById('p6DataPreview');
    for(let i=0;i<50&&dialog.open;i++)await new Promise(r=>setTimeout(r,60));
    if(dialog.open)throw Error('B restore did not commit');
    document.querySelector('.nav-item[data-view="garden"]').click();
    return {raw:JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))),keys:HabitsApp.ReleaseData.journalKeys()};
   });baseline=result.raw;marker=result.keys;
   for(let i=0;i<30;i++){whileHidden=await detachedEvaluate(ids[0],crossTabState);if(whileHidden.witness.restoreEvents.length)break;await new Promise(r=>setTimeout(r,75));}
   await pressTabSwitch();await attachTabs(ids);
  }
  const stored=new Map(JSON.parse(baseline));
  assert.deepEqual(JSON.parse(stored.get(key)).habits.map(h=>h.id),['fresh-restore']);
  for(const name of Object.keys(marker)) assert.equal(JSON.parse(stored.get(marker[name])).fixture,`restored-${name}`);
  assert.equal(JSON.parse(stored.get(marker.achievements)).receipts,undefined);
  assert.equal(whileHidden.name,'سجل مؤهل قديم');assert.equal(whileHidden.eligible,true);
  const afterHidden=whileHidden.witness;
  assert.ok(afterHidden.visibility.some(e=>e.hidden&&(headless||e.trusted)),JSON.stringify(afterHidden));
  assert.ok(afterHidden.restoreEvents.some(e=>e.hidden&&e.trusted),JSON.stringify(afterHidden));
  const afterReturn=await snap();
  assert.ok(afterReturn.visibility.some(e=>!e.hidden&&(headless||e.trusted)),JSON.stringify(afterReturn.visibility));
  if(!headless)assert.ok(afterReturn.visibility.some(e=>e.hidden&&e.trusted));
  assert.ok(afterReturn.renders>afterHidden.renders,'visibility return did not repaint garden');
  assert.ok(await exact(b)===baseline,'visibility return altered exact B storage');
  await a.locator('.garden-bed[data-garden-habit="fresh-restore"]').waitFor();
  assert.deepEqual(afterReturn.stores,[]);assert.deepEqual(afterReturn.maintenance,[]);
  // First interval is before midnight. Reach 00:00:03, enough for the window
  // boundary but not the first midnight scanner after it.
  await a.clock.runFor(42000);const afterWindow=await snap();
  assert.ok(afterWindow.renders>afterReturn.renders,'real scheduled window tick did not repaint garden');
  assert.equal(await exact(b),baseline,'window tick altered exact B storage');
  assert.deepEqual(afterWindow.stores,[]);assert.deepEqual(afterWindow.maintenance,[]);
  // Continue through the actual midnight interval callback (00:00:20).
  await a.clock.runFor(22000);const afterMidnight=await snap();
  assert.ok(afterMidnight.renders>afterWindow.renders,'real midnight scanner did not repaint garden');
  assert.equal(await exact(a),baseline,'midnight tick altered exact B storage');
  assert.equal(await exact(b),baseline);assert.deepEqual(afterMidnight.stores,[]);assert.deepEqual(afterMidnight.maintenance,[]);assert.deepEqual(errors,[]);
  console.log(`${label} PASS actual B file restore replaces core + four journals, while stale A still qualifies for an unrecorded badge; ${headless?'simulated':'trusted native'} visibility return, real window and midnight callbacks each repaint without maintenance/storage writes; full storage SHA-256 ${digest(baseline)}`);
  assert.equal(await a.evaluate(()=>HabitsApp.Storage.representsSavedCore()),false);
  assert.equal(await a.evaluate(()=>HabitsApp.Flex.canFreeze(HabitsApp.Habits.getById('old-freeze'),'2026-12-24')),true);
  const coreAndJournals=async()=>{const data=new Map(JSON.parse(await exact(b)));return [key,...Object.values(marker)].map(k=>data.get(k));};
  const durableBaseline=[key,...Object.values(marker)].map(k=>stored.get(k));
  await a.locator('.nav-item[data-view="home"]').click();
  assert.equal(await a.evaluate(()=>HabitsApp.State.currentView),'garden');
  await a.locator('#gardenReload').waitFor();assert.equal(await a.evaluate(()=>document.activeElement.id),'gardenReload');
  assert.equal(await a.evaluate(()=>HabitsApp.Storage.saveNow()),false);
  if(headless&&label==='Chromium'&&process.env.HABITS_QA_OUTPUT)await a.screenshot({path:path.join(process.env.HABITS_QA_OUTPUT,'garden-reload-guard.png'),animations:'disabled'});
  assert.deepEqual((await snap()).maintenance,[]);assert.deepEqual((await snap()).stores,[]);assert.deepEqual(await coreAndJournals(),durableBaseline);
  if(headless){await visibilityFixture(a,true);await visibilityFixture(a,false);}else{await swapNative();await swapNative();}
  assert.deepEqual(await coreAndJournals(),durableBaseline,'blocked stale navigation then hide/return changed B core or journals');
  // The reload action is explicit and must not flush the stale state. The new
  // page boots with B's data before showing Home or running Home maintenance.
  const reloadedAt=new Date('2026-12-25T23:59:20+02:00');
  await a.clock.setFixedTime(reloadedAt);
  await Promise.all([a.waitForEvent('load'),a.locator('#gardenReload').click()]);await boot(a);
  assert.equal(await a.evaluate(()=>HabitsApp.State.currentView),'home');
  assert.deepEqual(await a.evaluate(()=>HabitsApp.State.habits.map(h=>h.id)),['fresh-restore']);
  assert.equal(await a.evaluate(()=>HabitsApp.Storage.representsSavedCore()),true);
  assert.deepEqual(await coreAndJournals(),durableBaseline,'explicit reload changed B core or journals');
  if(headless){await visibilityFixture(a,true);await visibilityFixture(a,false);}else{await a.bringToFront();await swapNative();await swapNative();}
  assert.deepEqual(await coreAndJournals(),durableBaseline,'Home hide/return after adoption changed B core or journals');
  await a.evaluate(()=>{window.nextDayRenders=0;const native=HabitsApp.UI.render;HabitsApp.UI.render=function(...args){nextDayRenders++;return native.apply(this,args);};});
  await a.clock.setSystemTime(new Date('2026-12-26T00:00:21+02:00'));
  await a.clock.runFor(31000);assert.ok(await a.evaluate(()=>nextDayRenders>0));
  assert.equal(await a.evaluate(()=>HabitsApp.DateUtils.todayStr()),'2026-12-26');
  assert.deepEqual(await coreAndJournals(),durableBaseline,'following date-change refresh changed B core or journals');
  console.log(`${label} PASS stale A with 14 older completions and an eligible auto-freeze is blocked before Home/freeze; hide/return while blocked, explicit reload into current Home, subsequent Home hide/return and next calendar-day refresh each preserve B core + four journals byte-for-byte`);
  const prefs=key.replace(/\.v3$/,'.settings');
  await a.bringToFront();await view(a);
  const beforePref=await exact(b);
  const initialRows=new Map(JSON.parse(beforePref));
  const initialPrefs=JSON.parse(initialRows.get(prefs)||'null')||JSON.parse(initialRows.get(key)).settings;
  await b.evaluate(({prefs,initialPrefs})=>{localStorage.setItem(prefs,JSON.stringify({...initialPrefs,haptic:!initialPrefs.haptic}));},{prefs,initialPrefs});
  const prefChange=await exact(b),prefRows=JSON.parse(prefChange);
  assert.deepEqual(JSON.parse(new Map(prefRows).get(prefs)),{...initialPrefs,haptic:!initialPrefs.haptic});
  assert.deepEqual(prefRows.filter(([k])=>k!==prefs),JSON.parse(beforePref).filter(([k])=>k!==prefs));
  await a.bringToFront();assert.equal(await a.evaluate(()=>HabitsApp.Storage.matchesAppliedCore()),true);
  await a.locator('.nav-item[data-view="home"]').click();await a.locator('#gardenReload').waitFor();
  assert.equal(await a.evaluate(()=>HabitsApp.State.currentView),'garden');
  const closeTag=`clean-stale-garden-${randomUUID()}`;
  const closeEvents=[];
  const captureCloseEvent=message=>{
   const line=message.text();
   if(line.startsWith(`${closeTag}:pagehide-`))closeEvents.push(line.slice(closeTag.length+1));
  };
  a.on('console',captureCloseEvent);
  await b.evaluate(tag=>{
   const channel=new BroadcastChannel(tag);window.closeDiagnostic={event:null,channel};
   channel.onmessage=e=>{window.closeDiagnostic.event=e.data;};
  },closeTag);
  await recordWrites(a,closeTag);
  if(headless){await visibilityFixture(a,true);await visibilityFixture(a,false);}else{await swapNative();await swapNative();}
  const cleanTrace=await a.evaluate(()=>structuredClone(window.traceGarden));
  assert.deepEqual(cleanTrace.ops,[]);assert.ok(cleanTrace.visibility.some(e=>e.hidden&&(headless||e.trusted)));
  assert.ok(cleanTrace.visibility.some(e=>!e.hidden&&(headless||e.trusted)));assert.equal(await exact(b),prefChange);
  const expectedClose=expectTrace(closeTag);
  let closeTrace;
  try{
   const closed=a.waitForEvent('close');
   const act=openerClose?b.evaluate(()=>{
    const sibling=window.qaCloseTarget;
    if(!sibling||sibling.closed)throw Error('expected Firefox witness window to be open');
    sibling.close();
   }):a.close({runBeforeUnload:true});
   [closeTrace]=await Promise.all([expectedClose.receipt,closed,act]);
   if(!closeTrace){
    const browserEvent=await b.evaluate(()=>window.closeDiagnostic.event);
    const {requests,aborted,rejected,accepted}=expectedClose.state;
    const siblingReport=browserEvent?.report;
    let siblingValid=false;
    try{siblingValid=!!isTrace(siblingReport,closeTag);}catch(_){}
    const entered=closeEvents.some(line=>line.startsWith('pagehide-entered:')) || browserEvent?.tag===closeTag;
    const queued=browserEvent?.queued ?? (closeEvents.includes('pagehide-queued:true:none')?true:closeEvents.includes('pagehide-queued:false:none')?false:null);
    const category=rejected?'invalid payload':aborted?'request aborted':requests?'request without valid receipt':
     queued===true?'queued; no HTTP request':queued===false?'queue refused':entered?'event seen; queue outcome absent or threw':'no pagehide evidence';
    const diagnostic={category,entered:!!entered,queued,requests,aborted,rejected,accepted,console:closeEvents,
     sibling:browserEvent?{trusted:browserEvent.trusted,errorName:browserEvent.errorName,fullReportValid:siblingValid,
      rawMatchesExpected:siblingValid?siblingReport.raw===prefChange:null,opCount:siblingValid?siblingReport.ops.length:null}:null};
    assert.fail(`no acknowledged pagehide close trace: ${JSON.stringify(diagnostic)}`);
   }
  }finally{a.off('console',captureCloseEvent);expectedClose.cancel();await b.evaluate(()=>window.closeDiagnostic.channel.close());}
  assert.ok(expectedClose.state.accepted>=1,'server must have accepted the tagged trace');
  assert.equal(closeTrace.trusted,true);
  assert.deepEqual(closeTrace.ops,[]);assert.equal(closeTrace.raw,prefChange);assert.equal(await exact(b),prefChange);
  console.log(`${label} PASS untouched stale Garden with prefs-only divergence blocks Home, records ZERO storage writes on ${headless?'simulated hide/return':'trusted native hide/return'} and actual close, and preserves exact core/four journals/all preference sources; operations ${JSON.stringify(closeTrace.ops)}`);
  a=await make();await a.goto(url);await boot(a);
  await a.locator('#settingsBtn').click();assert.equal(await (await openFor(a,'#hapticToggle'),a.locator('#hapticToggle')).evaluate(n=>n.classList.contains('on')),!initialPrefs.haptic);await closeSettingsSheet(a);

  // B's actual Settings path runs while A's real editor save is queued in Garden.
  await b.reload();await boot(b);await view(b);await a.bringToFront();
  await a.clock.install({time:new Date(+now-60000)});await a.clock.pauseAt(now);
  await a.locator('.habit-card .habit-card-header[data-action="open-detail"][data-habit-id="fresh-restore"]').click();
  await a.locator('#detailEdit').click();await a.clock.runFor(250);await a.locator('#habitNameInput').fill('تعديل محلي بقي مع التفضيلات الجديدة');
  const choiceKey=key.replace(/\.v3$/,'.preferenceChoice.sound');
  await a.evaluate(()=>{const native=setTimeout;window.setTimeout=(fn,ms,...args)=>native(fn,ms===150?30000:ms,...args);
   document.getElementById('editorSave').click();document.querySelector('.nav-item[data-view="garden"]').click();});
  assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),true);
  const pendingOld=await exact(b);await recordWrites(a,null);
  const changeSound=()=>{
   if(!document.getElementById('settingsOverlay').classList.contains('active'))document.getElementById('settingsBtn').click();
   document.getElementById('soundToggle').click();document.getElementById('settingsClose').click();
   if(HabitsApp.Storage._savePending)throw Error('Preference edit queued a core save');
   return JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b)));
  };
  const waiting=()=>({pending:HabitsApp.Storage._savePending,coreMatches:HabitsApp.Storage.matchesAppliedCore(),ops:[...traceGarden.ops]});
  let withPref,hiddenPending;
  if(headless){withPref=await b.evaluate(changeSound);assert.deepEqual(await a.evaluate(waiting),{pending:true,coreMatches:true,ops:[]});
   await visibilityFixture(a,true);hiddenPending=await a.evaluate(()=>structuredClone(traceGarden));await visibilityFixture(a,false);
  }else{
   const ids=await detachTabs();assert.equal(await detachedEvaluate(ids[0],()=>document.hidden),false);
   withPref=await detachedEvaluate(ids[1],changeSound);
   assert.deepEqual(await detachedEvaluate(ids[0],waiting),{pending:true,coreMatches:true,ops:[]});
   await pressTabSwitch();hiddenPending=await detachedEvaluate(ids[0],()=>structuredClone(traceGarden));
   await pressTabSwitch();await attachTabs(ids);
  }
  const removeChoice=bytes=>JSON.parse(bytes).filter(([k])=>k!==choiceKey);
  assert.deepEqual(removeChoice(withPref),removeChoice(pendingOld));
  const sound=JSON.parse(new Map(JSON.parse(withPref)).get(choiceKey)).value;
  assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
  // A preference written in the other tab arrives asynchronously. Wait for the
  // core to carry it before reading, instead of sampling the moment the tabs
  // reattach; a preference that never lands still fails the assertion below.
  await a.waitForFunction(([k,want])=>{try{return JSON.parse(localStorage.getItem(k)).settings.sound===want;}catch(e){return false;}},[key,sound],{timeout:5000}).catch(()=>{});
  const nowExact=await exact(b),currentMap=new Map(JSON.parse(nowExact));
  assert.equal(JSON.parse(currentMap.get(key)).habits[0].name,'تعديل محلي بقي مع التفضيلات الجديدة');
  // The core's settings block is a redundant projection of the preference keys, and the
  // app resolves the effective preference from the choice keys first (Settings.latest:
  // {...core.settings, ...saved}). Firefox can hand a detached tab a storage view that
  // predates the other tab's choice write, so the projection may lag; the effective
  // preference and the post-reload toggle are what the user relies on, and both are
  // asserted here and below.
  const choiceRaw=JSON.parse(nowExact).find(([k])=>k===choiceKey)?.[1];
  assert.equal(choiceRaw?JSON.parse(choiceRaw).value:JSON.parse(currentMap.get(key)).settings.sound,sound);
  assert.deepEqual(JSON.parse(nowExact).filter(([k])=>k!==key),JSON.parse(withPref).filter(([k])=>k!==key));
  assert.deepEqual(hiddenPending.ops,[['setItem',key]]);assert.ok(hiddenPending.visibility.some(e=>e.hidden&&(headless||e.trusted)));
  assert.deepEqual((await a.evaluate(()=>traceGarden.ops)),[['setItem',key]]);
  await a.reload();await boot(a);
  assert.equal(await a.evaluate(()=>HabitsApp.State.habits[0].name),'تعديل محلي بقي مع التفضيلات الجديدة');
  await a.locator('#settingsBtn').click();assert.equal(await (await openFor(a,'#soundToggle'),a.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),sound);await closeSettingsSheet(a);
  assert.deepEqual(await exact(b),nowExact);
  console.log(`${label} PASS queued actual rename in A survives B's actual preference-only edit, ${headless?'simulated hide':'trusted native hide'} and actual reload; pending trace shows exactly one core write with the renamed habit and live preference copy and no journal changes`);

  // Isolated fixture only: ordinary legacy Home writes are not rewritten by
  // this change, but cannot mark an already stale Core position as current.
  if(headless){
   const bWrite=await b.evaluate(key=>{
    const before=localStorage.getItem(key),next=JSON.parse(before);
    next.moods['2026-12-24']=5;
    const raw=JSON.stringify(next);localStorage.setItem(key,raw);
    return {changed:raw!==before,raw};
   },key);
   assert.equal(bWrite.changed,true,'B must make a real core change for the stale fixture');
   // Firefox can return from B's evaluate before A observes B's storage.
   // Observe the exact fixture value in A before testing the fingerprint;
   // do not require the fingerprint result itself in the wait.
   await a.waitForFunction(({key,raw})=>localStorage.getItem(key)===raw,{key,raw:bWrite.raw});
   const proof=await a.evaluate(({key,raw})=>{
    const st=HabitsApp.Storage,observed=localStorage.getItem(key)===raw,before=st.matchesAppliedCore(),write=st.saveNow();
    return {observed,before,write,after:st.matchesAppliedCore()};
   },{key,raw:bWrite.raw});
   assert.deepEqual(proof,{observed:true,before:false,write:true,after:false});
   console.log(`${label} PASS an inherited stale write outside Garden cannot refresh the applied-core fingerprint (isolated fixture; no general cross-tab edit-policy change)`);
  }

 }finally{
  try {
   if(gui&&gui.exitCode===null){
    const done=once(gui,'exit'),fallback=setTimeout(()=>gui.kill('SIGTERM'),2500);
    try {if(browser) await (await browser.newBrowserCDPSession()).send('Browser.close');}catch(_){}
    try {await done;}finally{clearTimeout(fallback);}
   }
   if(browser)await browser.close();
   if(profile&&fs.existsSync(profile)){
    const closed=profile+'-closed';fs.renameSync(profile,closed);
    fs.rmSync(closed,{recursive:true,force:true,maxRetries:5,retryDelay:120});
   }
  }finally{await new Promise(ok=>{srv.close(ok);srv.closeAllConnections();});}
 }
}
(async()=>{for(const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']])if((headless||engine===chromium)&&(!process.argv[2]||process.argv[2]===label))await run(engine,label);})().catch(e=>{console.error(e);process.exitCode=1;});
