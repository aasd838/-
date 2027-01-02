'use strict';
const {chromium,firefox}=require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const K='habitsProductionV2.v3', S=K.replace(/\.v3$/,'.suggestions'), F=K.replace(/\.v3$/,'.flex');
const D='2026-12-24';
const dateAt=(d,time)=>Date.parse(`${d}T${time}:00+02:00`);
const habit=(id,name,extra={})=>({id,name,hType:'normal',createdAt:dateAt('2026-12-19','08:00'),schedule:{type:'daily'},...extra});
const core=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{},settings:{riskAlert:false}});
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const exact=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
const nav=(p,view)=>p.locator(`.nav-item[data-view="${view}"]`).click();
async function witness(p){await p.evaluate(()=>{
 window.homeWitness=[];
 for(const name of ['setItem','removeItem','clear']){const native=Storage.prototype[name];Storage.prototype[name]=function(...args){homeWitness.push([name,args[0]]);return native.apply(this,args);};}
});}
async function run(engine,label){
 const server=http.createServer((q,r)=>{const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(!/^[a-zA-Z0-9_.-]+$/.test(file))return r.writeHead(404).end();if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/-/`;
 const browser=await engine.launch();const errors=[];
 const screenshot=async(page,name)=>{if(label==='Chromium'&&process.env.HABITS_QA_OUTPUT)await page.screenshot({path:path.join(process.env.HABITS_QA_OUTPUT,`garden-suggestion-${name}.png`),animations:'disabled'});};
 const context=async()=>{const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:900}});await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());return cx;};
 const setup=async(cx,clock,payload,extras)=>{const p=await cx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);await p.clock.install({time:new Date(+clock-60000)});await p.clock.pauseAt(clock);await p.goto(url+'fixture');await p.evaluate(({K,payload,extras})=>{localStorage.setItem(K,JSON.stringify(payload));for(const [k,v] of Object.entries(extras))localStorage.setItem(k,JSON.stringify(v));},{K,payload,extras});await p.goto(url);await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.clock.runFor(2500);return p;};
 try{
  // A historical window has an eligible streak at 23:59, then an actual miss
  // at its half-open end. Its streak and strength must both change at midnight.
  const now=new Date(dateAt(D,'23:59')+20000);
  const windowed=habit('window-carry','نافذة منتصف الليل',{hType:'window',windowFrom:'23:58',windowTo:'00:00',windowReminder:false,completions:{'2026-12-22':'completed','2026-12-23':'completed'}});
  const reminded=habit('local-reminder','تذكير صباحي',{reminders:['06:30'],completions:{[D]:'completed'}});
  for(const [mode,advance] of [['after scanner',64000],['before next scanner',42000]]){
   const cx=await context();
   const p=await setup(cx,now,core([windowed,reminded]),{[F]:{rows:{'window-carry':{mode:'manual'},'local-reminder':{mode:'manual'}}}});
   const before=await p.evaluate(()=>{
    // Model permission only. The production local-reminder scheduler and its real timers are exercised.
    Object.defineProperty(Notification,'permission',{configurable:true,value:'granted'});
    window.timerTrace={active:'',reminders:[],windows:[]};
    const trace=timerTrace, native=setTimeout;
    window.setTimeout=(fn,delay,...args)=>{const id=native(fn,delay,...args);if(trace.active)trace[trace.active].push({at:Date.now()+delay,id});return id;};
    const wrap=(obj,name,key)=>{const method=obj[name];obj[name]=function(...args){trace.active=key;try{return method.apply(this,args);}finally{trace.active='';}};};
    wrap(HabitsApp.Notifications,'scheduleAll','reminders');wrap(HabitsApp.StablePolicies,'armWindowClock','windows');
    HabitsApp.Notifications.scheduleAll();
    const h=HabitsApp.Habits.getById('window-carry');
    return {now:HabitsApp.DateUtils.todayStr(),streak:HabitsApp.Habits.calculateStreak(h).current,strength:HabitsApp.Habits.calculateStrength(h),window:HabitsApp.StablePolicies.windowTimer,initial:trace.reminders.map(t=>t.at),notifications:Notification.permission};
   });
   assert.equal(before.now,D);assert.equal(before.notifications,'granted');assert.equal(before.streak,2);assert.ok(before.strength>0);assert.equal(before.initial.length,6);assert.equal(before.initial.at(-1),dateAt('2026-12-30','06:30'));
   const initial=await exact(p);await witness(p);await nav(p,'garden');await p.clock.runFor(advance);
   assert.equal(await p.evaluate(()=>HabitsApp.DateUtils.todayStr()),'2026-12-25');
   assert.equal(await p.evaluate(()=>timerTrace.reminders.length),before.initial.length+(mode==='after scanner'?7:0));
   assert.equal(await exact(p),initial,'midnight garden rewrote storage');
   await nav(p,'home');
   const after=await p.evaluate(()=>{
    const {Habits,State,StablePolicies,Notifications}=HabitsApp,h=Habits.getById('window-carry'),card=document.querySelector('.habit-card[data-habit-id="window-carry"]');
    return {view:State.currentView,streak:Habits.calculateStreak(h).current,strength:Habits.calculateStrength(h),streakText:card.querySelector('.streak-badge bdi').textContent,meta:card.querySelector('.habit-meta').textContent,reminders:timerTrace.reminders.slice(-7),windows:timerTrace.windows,timer:StablePolicies.windowTimer,activeReminders:Notifications._timers,writes:homeWitness};
   });
   assert.equal(after.view,'home');assert.equal(after.streak,0);assert.equal(after.streakText,'٠');assert.ok(after.strength<before.strength,JSON.stringify({before,after}));assert.ok(after.meta.includes(`قوة ${String(after.strength).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])}٪`));
   assert.deepEqual(after.reminders.map(x=>x.at),Array.from({length:7},(_,i)=>dateAt(`2026-12-${25+i}`,'06:30')));
   assert.equal(await p.evaluate(()=>timerTrace.reminders.length),before.initial.length+7);
   assert.deepEqual(after.activeReminders,after.reminders.map(x=>x.id));assert.equal(after.windows.length,1);assert.equal(after.windows[0].at,dateAt('2026-12-25','23:58'));assert.equal(after.timer,after.windows[0].id);assert.notEqual(after.timer,before.window);
   assert.deepEqual(after.writes,[]);assert.equal(await exact(p),initial,'Home resume changed local data bytes');
   console.log(`${label} PASS single-tab Home → Garden → Home ${mode}: 2 → 0 streak, ${before.strength}% → ${after.strength}% strength, seven real app reminder timers through Dec 31, next window at Dec 25 23:58, no storage mutations`);
   await cx.close();
  }
  const cx=await context();const noon=new Date(dateAt(D,'13:00'));
  const dates=['2026-12-20','2026-12-21','2026-12-22','2026-12-23'];
  const subject=habit('visible-suggestion','عادة اقتراح ظاهر',{completions:Object.fromEntries(dates.map(d=>[d,'completed']))});
  const policy={start:dates[0],scanned:D,done:{[subject.id]:Object.fromEntries(dates.map(d=>[d,dateAt(d,'12:00')]))},negative:{},policy:{},last:''};
  const p=await setup(cx,noon,core([subject]),{[S]:policy});
  await p.locator('.vi-today-check[data-habit-id="visible-suggestion"]').click();await p.clock.runFor(400);
  const prompt=p.locator('#phase1Suggestion');await prompt.waitFor({state:'visible'});
  const initialTitle=await p.locator('#suggestionTitle').textContent();assert.match(initialTitle,/عادة اقتراح ظاهر/);
  await screenshot(p,'before');const baseline=await exact(p);await witness(p);await nav(p,'garden');
  await prompt.waitFor({state:'hidden'});assert.equal(await prompt.evaluate(n=>n.inert),true);
  assert.equal(await p.getByRole('button',{name:'فتح الإعداد',exact:true}).count(),0);
  const focusResult=await p.evaluate(()=>{const buttons=['suggestionDismiss','suggestionNever','suggestionOpen'],seen=[];for(const id of buttons){const b=document.getElementById(id);b.focus();seen.push(document.activeElement===b);b.dispatchEvent(new MouseEvent('click',{bubbles:true}));}return seen;});assert.deepEqual(focusResult,[false,false,false]);
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.closest('#phase1Suggestion')===null),true);
  assert.equal(await p.locator('#editorOverlay.active').count(),0);assert.equal(await exact(p),baseline);await screenshot(p,'garden');
  await nav(p,'home');await prompt.waitFor({state:'visible'});assert.equal(await prompt.evaluate(n=>n.inert),false);
  assert.equal(await p.locator('#suggestionTitle').textContent(),initialTitle);assert.equal(await exact(p),baseline);
  assert.deepEqual(await p.evaluate(()=>homeWitness),[]);await screenshot(p,'restored');
  const peer=await cx.newPage();await peer.clock.setFixedTime(noon);await peer.goto(url+'fixture');
  assert.equal(await p.evaluate(()=>HabitsApp.DateUtils.todayStr()),D);
  assert.equal(await peer.evaluate(()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Khartoum'})),D);
  const listenPolicy=page=>page.evaluate(S=>{window.observedPolicy=null;window.addEventListener('storage',function observed(e){if(e.key===S){window.observedPolicy=e.newValue;window.removeEventListener('storage',observed);}});},S);
  await listenPolicy(p);
  await peer.evaluate(S=>{const policy=JSON.parse(localStorage.getItem(S));policy.policy['mini|unrelated']={shows:1,never:true,lastEvent:'2026-12-22'};localStorage.setItem(S,JSON.stringify(policy));},S);
  const incoming=await p.evaluate(S=>localStorage.getItem(S),S);
  await p.waitForFunction(raw=>window.observedPolicy===raw,incoming,{polling:50});
  await prompt.waitFor({state:'visible'});assert.equal(await prompt.evaluate(n=>n.inert),false);assert.equal(await p.locator('#suggestionTitle').textContent(),initialTitle);
  assert.equal(await p.evaluate(S=>localStorage.getItem(S),S),incoming);
  await p.locator('#suggestionDismiss').click();await prompt.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(S=>JSON.parse(localStorage.getItem(S)).policy['mini|visible-suggestion'].shows,S),1);
  assert.equal(await p.evaluate(S=>JSON.parse(localStorage.getItem(S)).policy['mini|unrelated'].never,S),true);
  console.log(`${label} PASS unrelated suggestion-policy edit keeps the same visible suggestion interactive, without adding an impression or overwriting the unrelated policy`);
  assert.ok(JSON.parse(new Map(JSON.parse(await exact(p))).get(S)).policy['mini|visible-suggestion'].snooze);
  console.log(`${label} PASS a real pre-existing suggestion is suspended and inert in Garden; its three direct action handlers do nothing there; Home restores the same prompt without policy writes, and normal Home Dismiss still works`);
  await cx.close();

  const concurrent=await context(),sameDay=await setup(concurrent,noon,core([subject]),{[S]:policy});
  await sameDay.locator('.vi-today-check[data-habit-id="visible-suggestion"]').click();await sameDay.clock.runFor(400);
  const disposed=sameDay.locator('#phase1Suggestion');await disposed.waitFor({state:'visible'});
  const actor=await concurrent.newPage();await actor.clock.setFixedTime(noon);await actor.goto(url+'fixture');
  assert.equal(await sameDay.evaluate(()=>HabitsApp.DateUtils.todayStr()),D);
  assert.equal(await actor.evaluate(()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Khartoum'})),D);
  await listenPolicy(sameDay);
  await actor.evaluate(S=>{const record=JSON.parse(localStorage.getItem(S));record.policy['mini|visible-suggestion'].never=true;localStorage.setItem(S,JSON.stringify(record));},S);
  const disposedJournal=await actor.evaluate(S=>localStorage.getItem(S),S);
  await sameDay.waitForFunction(raw=>window.observedPolicy===raw,disposedJournal,{polling:50});
  await disposed.waitFor({state:'hidden'});
  await sameDay.evaluate(()=>{for(const id of ['suggestionOpen','suggestionDismiss','suggestionNever'])document.getElementById(id).click();});
  assert.equal(await sameDay.locator('#editorOverlay.active').count(),0);
  assert.equal(await sameDay.evaluate(S=>localStorage.getItem(S),S),disposedJournal);
  console.log(`${label} PASS same-day disposition of the active prompt is observed across tabs, clears stale controls, and direct stale actions cannot open the editor or alter policy bytes`);
  await concurrent.close();

  for(const external of [false,true]){
   const replacement=habit('replacement-suggestion','عادة اقتراح بديلة',{completions:Object.fromEntries([...dates,D].map(d=>[d,'completed']))});
   const blockedSubject=habit('never-suggestion','عادة اختار لها لا تقترح');
   const seeded={...policy,done:{...policy.done,[replacement.id]:Object.fromEntries(dates.map(d=>[d,dateAt(d,'12:00')]))}};
   const ctx=await context(),a=await setup(ctx,noon,core([subject,replacement,blockedSubject]),{[S]:seeded});
   await a.locator('.vi-today-check[data-habit-id="visible-suggestion"]').click();await a.clock.runFor(400);
   const box=a.locator('#phase1Suggestion');await box.waitFor({state:'visible'});
   await a.locator('.habit-card .habit-card-header[data-action="open-detail"][data-habit-id="visible-suggestion"]').click();
   await a.locator('#detailEdit').click();await a.clock.runFor(250);await a.locator('#habitNameInput').fill('اسم جديد بعد الحفظ');
   // Save an actual editor change and enter Garden before its 150 ms commit.
   await a.evaluate(()=>{document.getElementById('editorSave').click();document.querySelector('.nav-item[data-view="garden"]').click();});
   assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),true);
   assert.equal(await a.evaluate(()=>HabitsApp.Storage.matchesAppliedCore()),true);
   let other;
   if(external){
    other=await ctx.newPage();const nextNoon=new Date(dateAt('2026-12-25','13:00'));
    await other.clock.install({time:new Date(+nextNoon-60000)});await other.clock.pauseAt(nextNoon);await other.goto(url);
    await other.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await other.clock.runFor(600);
    await other.locator('#phase1Suggestion').waitFor({state:'visible'});
    assert.match(await other.locator('#suggestionTitle').textContent(),/عادة اختار لها لا تقترح/);
    await other.locator('#suggestionNever').click();
    assert.equal(await other.evaluate(S=>JSON.parse(localStorage.getItem(S)).policy['mini|never-suggestion'].never,S),true);
    await other.close();other=null;await a.bringToFront();
    await a.waitForFunction(()=>!document.hidden,null,{polling:50});
   }
   const journal=await a.evaluate(S=>localStorage.getItem(S),S);
   const stillPending=await a.evaluate(()=>HabitsApp.Storage._savePending);await nav(a,'home');if(stillPending&&await a.evaluate(()=>HabitsApp.Storage._savePending)){assert.equal(await box.evaluate(n=>n.hidden),true);assert.equal(await box.evaluate(n=>n.inert),true);}
   await a.clock.runFor(400);
   assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
   assert.equal(await a.evaluate(()=>HabitsApp.Storage.representsSavedCore()),true);
   assert.equal(await a.evaluate(K=>JSON.parse(localStorage.getItem(K)).habits[0].name,K),'اسم جديد بعد الحفظ');
   if(external){
    const active=await box.evaluate(n=>!n.hidden);
    if(active) {assert.doesNotMatch(await a.locator('#suggestionTitle').textContent(),/عادة اختار لها لا تقترح/);}
    else {await a.evaluate(()=>document.getElementById('suggestionOpen').click());assert.equal(await a.locator('#editorOverlay.active').count(),0);}
   }else{await box.waitFor({state:'visible'});assert.match(await a.locator('#suggestionTitle').textContent(),/اسم جديد بعد الحفظ/);}
   assert.equal(await a.evaluate(S=>localStorage.getItem(S),S),journal);
   console.log(`${label} PASS a Garden-suspended suggestion ${external?'never revives the suggestion B actually dismissed forever':'returns after its genuine pending save settles, with the saved habit name'}; the independent policy bytes stay exact during resume`);
   if(external){
    await a.clock.setSystemTime(new Date(dateAt('2026-12-26','13:00')));await a.clock.runFor(31000);
    await a.locator('.vi-today-check[data-habit-id="never-suggestion"]').click();await a.clock.runFor(300);
    if(await box.evaluate(n=>n.hidden)){await a.locator('.vi-today-check[data-habit-id="replacement-suggestion"]').click();await a.clock.runFor(300);}
    else assert.doesNotMatch(await a.locator('#suggestionTitle').textContent(),/عادة اختار لها لا تقترح/);
    await box.waitFor({state:'visible'});assert.equal(await box.evaluate(n=>n.inert),false);
    assert.match(await a.locator('#suggestionTitle').textContent(),/عادة اقتراح بديلة/);
    assert.equal(await a.evaluate(S=>JSON.parse(localStorage.getItem(S)).policy['mini|never-suggestion'].never,S),true);
    console.log(`${label} PASS A adopts B's actual Never read-only, respects it on the next eligible record, and shows a different eligible suggestion without reload or dead controls`);
   }
   if(other)await other.close();await ctx.close();
  }

  // Use separate real app tabs and the real Notification constructor path; replace only OS delivery sinks.
  const riskField=K.replace(/\.v3$/,'.preferenceChoice.riskAlert'),hapticField=K.replace(/\.v3$/,'.preferenceChoice.haptic');
  for(const [mode,initial] of [['storage disable',true],['armed callback with missed event',true],['storage enable',false],['focus enable with missed event',false],['day rollover with missed event',false]]){
   const riskCx=await context(),rollover=mode.startsWith('day rollover');
   const date=new Date(dateAt(D,rollover?'23:59':'20:29')+48000),at=dateAt(rollover?'2026-12-25':D,'20:30');
   const days=['2026-12-21','2026-12-22','2026-12-23',...(rollover?[D]:[])];
   const data=core([habit('risk-witness','سلسلة التنبيه التجريبية',{completions:Object.fromEntries(days.map(d=>[d,'completed'])),reminders:['20:30']})]);
   data.settings={riskAlert:initial,haptic:true};
   const riskA=await setup(riskCx,date,data,{[S]:{start:D,scanned:rollover?'2026-12-25':D,done:{},negative:{},policy:{},last:''}}),riskB=await riskCx.newPage();
   riskB.setDefaultTimeout(9000);await riskB.clock.install({time:new Date(+date-60000)});await riskB.clock.pauseAt(date);await riskB.goto(url);
   await riskB.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);
   await riskA.evaluate(()=>{
    window.osDeliveries=[];window.osVibrations=[];
    window.Notification=class {static permission='granted';constructor(title,options){osDeliveries.push({title,body:options.body,at:Date.now()});}};
    Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{osVibrations.push({pattern,at:Date.now()});return true;}});
    HabitsApp.Notifications.scheduleAll();
   });
   await nav(riskA,'garden');await witness(riskA);
   await riskA.evaluate(({riskField,intercept})=>{
    window.riskEvent=null;window.riskObserverEnabled=!intercept;
    if(intercept){const real=HabitsApp.Notifications.syncRisk;HabitsApp.Notifications.syncRisk=function(){if(window.riskObserverEnabled)return real.call(this);};}
    window.addEventListener('storage',e=>{if(e.key===riskField)window.riskEvent={raw:e.newValue,trusted:e.isTrusted};},true);
   },{riskField,intercept:mode.includes('missed event')});
   await riskB.locator('#settingsBtn').click();
   const durable=await exact(riskA),readIds=()=>riskA.evaluate(()=>({ordinary:[...HabitsApp.Notifications._timers],risk:[...HabitsApp.Notifications._riskTimers]}));
   const armed=await readIds();assert.equal(armed.risk.length,initial?7:0);
   assert.equal(await (await openFor(riskB,'#riskToggle'),riskB.locator('#riskToggle')).evaluate(n=>n.classList.contains('on')),initial);
   await (await openFor(riskB,'#riskToggle'),riskB.locator('#riskToggle')).click();
   const changed=await riskB.evaluate(k=>localStorage.getItem(k),riskField);
   assert.equal(JSON.parse(changed).value,!initial);
   await riskA.waitForFunction(raw=>window.riskEvent?.raw===raw&&window.riskEvent.trusted,changed,{polling:20});
   const persisted=await exact(riskA);
   assert.equal(JSON.stringify(JSON.parse(persisted).filter(([k])=>k!==riskField)),durable);
   assert.equal(await riskB.evaluate(()=>HabitsApp.Storage._savePending),false);
   assert.deepEqual((await readIds()).ordinary,armed.ordinary);
   if(mode==='storage disable')assert.deepEqual((await readIds()).risk,[]);
   if(mode==='armed callback with missed event')assert.deepEqual((await readIds()).risk,armed.risk);
   if(mode==='storage enable') {
    assert.equal((await readIds()).risk.length,7);
    await (await openFor(riskB,'#hapticToggle'),riskB.locator('#hapticToggle')).click();
    assert.equal(await riskA.evaluate(k=>JSON.parse(localStorage.getItem(k)).value,hapticField),false);
   }
   if(mode==='focus enable with missed event'){
    assert.deepEqual((await readIds()).risk,[]);
    await riskA.evaluate(()=>{window.riskObserverEnabled=true;window.dispatchEvent(new Event('focus'));});assert.equal((await readIds()).risk.length,7);
   }
   if(rollover){
    assert.deepEqual((await readIds()).risk,[]);await riskA.evaluate(()=>{window.riskObserverEnabled=true;});await riskA.clock.runFor(35000);
    assert.equal(await riskA.evaluate(()=>HabitsApp.DateUtils.todayStr()),'2026-12-25');assert.equal((await readIds()).risk.length,7);
   }
   const remain=at-(await riskA.evaluate(()=>Date.now()))-500;
   if(rollover)await riskA.clock.fastForward(remain);else await riskA.clock.runFor(remain);
   await riskA.clock.runFor(1100);
   const sent=await riskA.evaluate(()=>({notifications:window.osDeliveries,vibrations:window.osVibrations,writes:window.homeWitness,view:HabitsApp.State.currentView}));
   assert.equal(sent.view,'garden');assert.deepEqual(sent.writes,[]);
   const ordinary=sent.notifications.filter(x=>x.title.includes('🔔')),risk=sent.notifications.filter(x=>x.title.includes('🔥'));
   assert.deepEqual(ordinary.map(x=>x.at),[at]);assert.match(ordinary[0].body,/حان وقت: سلسلة التنبيه التجريبية/);
   assert.deepEqual(risk.map(x=>x.at),initial?[]:[at]);if(risk.length)assert.match(risk[0].body,/سلسلتك معرّضة للانقطاع/);
   assert.equal(sent.vibrations.length,initial||mode==='storage enable'?1:2);
   const expectedChanges=[riskField,...(mode==='storage enable'?[hapticField]:[])];
   assert.equal(JSON.stringify(JSON.parse(await exact(riskA)).filter(([k])=>!expectedChanges.includes(k))),durable);
   console.log(`${label} PASS current risk preference ${mode}: real tab B writes only its choice, Garden A ${initial?'does not send risk or risk vibration':'arms and sends the actual risk timer'}, ordinary reminder stays separate, and A issues zero storage writes`);
   await riskCx.close();
  }

  const long=await context(), start=new Date(dateAt(D,'00:05'));
  const stay=await setup(long,start,core([habit('day-eight','تذكير اليوم الثامن',{reminders:['06:30'],completions:{'2026-12-23':'completed'}})]),{});
  await stay.evaluate(()=>{
   Object.defineProperty(Notification,'permission',{configurable:true,value:'granted'});
   window.delivered=[];
   // Only the external notification sink is replaced; scheduleAll and every timer callback are real.
   HabitsApp.Notifications.show=(title,body)=>delivered.push({at:Date.now(),title,body});
   HabitsApp.Notifications.scheduleAll();
  });
  await witness(stay);const stayBytes=await exact(stay);await nav(stay,'garden');
  for(let i=0;i<7;i++)await stay.clock.fastForward(86400000);
  assert.equal(await stay.evaluate(()=>HabitsApp.DateUtils.todayStr()),'2026-12-31');
  await stay.clock.fastForward(dateAt('2026-12-31','06:30')-(await stay.evaluate(()=>Date.now()))-700);
  const beforeDelivery=await stay.evaluate(()=>delivered.length);
  await stay.clock.runFor(900);
  const sent=await stay.evaluate(from=>delivered.slice(from),beforeDelivery);
  assert.deepEqual(sent.map(x=>x.at),[dateAt('2026-12-31','06:30')]);assert.match(sent[0].body,/تذكير اليوم الثامن/);
  assert.equal(await stay.evaluate(()=>HabitsApp.State.currentView),'garden');assert.equal(await exact(stay),stayBytes);assert.deepEqual(await stay.evaluate(()=>homeWitness),[]);
  console.log(`${label} PASS real local timer delivers on day eight, Dec 31 at 06:30, without leaving Garden; notification delivery was recorded at the mocked OS sink, and storage bytes are unchanged`);
  await long.close();assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(ok=>server.close(ok));}
}
(async()=>{for(const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']])if(!process.argv[2]||process.argv[2]===label)await run(engine,label);})().catch(e=>{console.error(e);process.exitCode=1;});
