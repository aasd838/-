'use strict';
const {chromium,firefox,webkit}=require('playwright');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const repo=process.env.HABITS_SITE||process.env.HABITS_REPO||path.resolve(__dirname,'../..'), output=process.env.HABITS_QA_OUTPUT||path.join(__dirname,'qa-output');
const {build}=require('../_pins/runtime-1.0.24-garden-stage.json');
const root='habitsProductionV2';
const K=`${root}.v3`, T=`${root}.achievementEvents`, F=`${root}.flex`, C=`${root}.connected`, R=`${root}.rescue`, txn=`${root}.restorePending`;
const A='2027-01-10', TZ='Africa/Khartoum', today='2027-01-17';
const utc=d=>Date.parse(d+'T10:00:00Z');
const date=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const stamp=(d,h=13)=>new Date(d+`T${String(h).padStart(2,'0')}:00:00+02:00`);
const day=n=>date(A,n);
const previous=n=>Array.from({length:n},(_,i)=>date(A,-i-1));
const stageCounts=[0,1,6,7,20,21,44,45,89,90,105];
const stageId=['0','1','1','2','2','3','3','4','4','5','5'];
const data=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}});
const checked=(days,id='main-item')=>Object.fromEntries(days.map(d=>[d,[id]]));
const row=(id,fields={})=>({id,name:'حوض مثال '+id,hType:'normal',createdAt:utc('2026-08-01'),schedule:{type:'daily'},items:[{id:'main-item',name:'تدوين Reading'}],checks:checked(previous(45)),completions:Object.fromEntries(previous(45).map(d=>[d,'completed'])),...fields});
const life=(h,rows)=>({born:h.createdAt,schedules:rows||[{from:'2026-08-01',value:h.schedule}]});
const ledger=habits=>({life:Object.fromEntries(habits.map(h=>[h.id,life(h)]))});
const style={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const worker=()=>new Promise(resolve=>{const w=navigator.serviceWorker.controller;if(!w)return resolve(null);const c=new MessageChannel(),t=setTimeout(()=>resolve(null),300);c.port1.onmessage=e=>{clearTimeout(t);resolve(e.data);};w.postMessage('habits-production-build',[c.port2]);});
const p95=a=>[...a].sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1];
fs.mkdirSync(output,{recursive:true});
async function verify(engine,label){
 const errors=[], foreign=[];
 let offline=false;
 const server=http.createServer((req,res)=>{
  if(offline)return req.socket.destroy();
  const file=new URL(req.url,'http://127.0.0.1').pathname.slice(3)||'index.html';
  if(file.startsWith('scene-') && fs.existsSync(path.join(output,'iphone-preview',file)))return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(fs.readFileSync(path.join(output,'iphone-preview',file)));
  if(file==='fixture.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Synthetic fixture</title>');
  if(!/^[a-z0-9.-]+$/i.test(file) || !fs.existsSync(path.join(repo,file)))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':style[path.extname(file)]||'text/plain','Cache-Control':'no-store'}).end(fs.readFileSync(path.join(repo,file)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${server.address().port}/-/`, browser=await engine.launch();
 const log=s=>console.log(`${label} ${browser.version()} PASS ${s}`);
 const context=await browser.newContext({timezoneId:TZ,locale:'ar',viewport:{width:390,height:844}});
 await context.route('**/*',r=>{if(r.request().url().startsWith(url))return r.continue();foreign.push(r.request().url());return r.abort();});
 await context.addInitScript(()=>{
  window.growthTrace=[];
  for(const m of ['setItem','removeItem','clear']){const f=Storage.prototype[m];Storage.prototype[m]=function(...args){growthTrace.push([m,args[0]]);return f.apply(this,args);};}
  for(const m of ['fetch']){const f=window[m];window[m]=function(...args){growthTrace.push([m,String(args[0])]);return f.apply(this,args);};}
  const x=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(...args){growthTrace.push(['xhr',args[1]]);return x.apply(this,args);};
  const b=navigator.sendBeacon;navigator.sendBeacon=function(...args){growthTrace.push(['beacon',args[0]]);return b.apply(this,args);};
 });
 try{
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);await p.clock.setFixedTime(stamp(today));
 const boot=async q=>{await q.waitForFunction(id=>window.__booted && APP_BUILD===id,build);for(let i=0;i<30&&await q.evaluate(worker)!==build;i++)await q.waitForTimeout(100);assert.equal(await q.evaluate(worker),build);await q.evaluate(()=>document.fonts.ready);};
 const snap=()=>p.evaluate(()=>Object.entries(localStorage).sort());
 const trace=()=>p.evaluate(()=>growthTrace.splice(0));
 const nav=q=>q.locator('.nav-item[data-view="garden"]');
 const screen=async(tag,q=p)=>{const toast=q.locator('#toastContainer .toast-close').first();if(await toast.isVisible())await toast.click();await q.evaluate(()=>window.scrollTo(0,0));await q.screenshot({path:path.join(output,`${label}-growth-${tag}.png`),animations:'disabled'});};
 const tree=(id='demo',q=p)=>q.locator(`.garden-tree[data-garden-habit="${id}"]`).first();
 const art=()=>tree().locator('svg');
 const view=(value,desc)=>p.waitForFunction(({value,desc})=>{const t=document.querySelector('.garden-tree[data-garden-habit="demo"]');return t?.querySelector('[data-garden-cycle]')?.dataset.gardenCycle===value && (!desc || t.textContent.includes(desc));},{value,desc});
 const change=async(habits,{tracks=ledger(habits),flex={},connected={},rescue={},src=p}={})=>{
  await src.evaluate(({fields})=>{for(const [k,v] of fields)localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));},{fields:[[K,data(habits)],[T,tracks],[F,flex],[C,connected],[R,rescue]]});
 };
 const render=()=>p.evaluate(()=>HabitsApp.UI.renderGardenView());
 const active=async(zone=TZ)=>{await p.evaluate(({day,zone})=>{window.__habitsGardenFixture=true;window.__habitsGardenPolicy={day,zone,announcedAt:Date.parse(day+'T00:00:00+02:00')-3600000};HabitsApp.UI.renderGardenView();},{day:A,zone});};
 const sample=async(h=row('demo'), opts)=>{await change([h],opts);await render();};
 // Seed on a same-origin test page, then boot exact deployed entry and worker.
 await p.goto(url+'fixture.html');
 const qaItems=stageCounts.map((n,i)=>({id:`stage-${i}`,name:`مرحلة ${n} Stage`}));
 const stageMarks={};for(const [i,n] of stageCounts.entries())for(const d of previous(n))(stageMarks[d] ||= []).push(qaItems[i].id,qaItems[i].id);
 stageMarks['2027-01-99']=['stage-0'];stageMarks['2028-01-01']=['stage-0'];stageMarks['2027-01-08'].push('retired');
 const stages=row('stages',{items:qaItems,checks:stageMarks});
 const plain=row('plain',{id:'plain',items:[],checks:{}});
 await change([stages,plain]);await p.goto(url);await boot(p);
 const before=await snap();await trace();await nav(p).click();
 assert.equal(await p.locator('#gardenView .garden-game-note').count(),0);
 const all=p.locator('button[data-garden-habit="stages"][data-garden-tree]');
 assert.deepEqual(await all.locator('svg').evaluateAll(nodes=>nodes.map(n=>n.dataset.gardenStage)),stageId);
 assert.deepEqual(await all.locator('[data-garden-count]').evaluateAll(nodes=>nodes.map(n=>+n.dataset.gardenCount)),stageCounts);
 assert.equal((await all.locator('svg use').count()),stageCounts.length);await screen('stages-grid');
 await p.locator('#gardenLayout').click();await screen('stages-list');await p.locator('#gardenLayout').click();
 await p.locator('.garden-bed[data-garden-habit="plain"] summary').click();await tree('plain').waitFor();
 assert.match(await tree('plain').innerText(),/قوة العادة/);assert.equal(await tree('plain').locator('use').getAttribute('href'),'#gardenLegacy');
 assert.deepEqual(await trace(),[]);assert.deepEqual(await snap(),before);
 log('production activation unset; exact 0,1,6,7,20,21,44,45,89,90,105 stage/count boundaries; duplicate, invalid, future and orphan marks; itemless art/strength; one use per card, raw full-storage call witness');
 await sample();await p.locator('.garden-bed[data-garden-habit="demo"] summary').click();await tree().waitFor();
 await p.clock.setFixedTime(stamp(day(0)));await active();await view('active','٤٥');assert.equal(await art().getAttribute('data-garden-loss'),'0');const species=await art().getAttribute('data-garden-species');await screen('45');
 // The date before activation cannot penalize even if no check survived it.
 const sparse=row('demo',{checks:checked(previous(46).filter(x=>x!==day(-1)))});await sample(sparse);assert.equal(await art().getAttribute('data-garden-loss'),'0');
 for(const n of [1,2,3,4,6]){await p.clock.setFixedTime(stamp(day(n)));await render();await view('active','٤٥');assert.equal(await art().getAttribute('data-garden-loss'),String(n));}
 await p.clock.setFixedTime(stamp(day(7),9));await render();await view('active','٤٥');await p.locator('[data-garden-pending]').waitFor();assert.equal(await art().getAttribute('data-garden-loss'),'6');assert.equal(await art().getAttribute('data-garden-ended'),null);
 await p.clock.setFixedTime(stamp(day(7)));await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await view('ended','٤٥');assert.match(await tree().locator('[data-garden-cycle]').innerText(),/الدورة[\s\n]+انتهت/);assert.match(await tree().locator('.garden-total').innerText(),/الإجمالي[\s\n]+٤٥/);assert.match(await tree().locator('.garden-history-cue').innerText(),/السجل/);await screen('ended-45');
 const ended=await snap();await trace();await tree().focus();await p.keyboard.press('Enter');await p.locator('#gardenHistory').waitFor();
 await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.matches('[data-garden-item="main-item"]'));assert.deepEqual(await trace(),[]);assert.deepEqual(await snap(),ended);
 const returnRow=()=>row('demo',{name:'حوض أعيدت تسميته',checks:checked([...previous(45),day(7)])});
 await sample(returnRow());await view('active','٤٦');assert.equal(await tree().locator('[data-garden-cycle]').getAttribute('data-garden-cycle-age'),'1');assert.equal(await art().getAttribute('data-garden-species'),species);assert.equal(await art().getAttribute('data-garden-stage'),'1');assert.match(await tree().locator('.garden-total').innerText(),/الإجمالي[\s\n]+٤٦/);assert.match(await tree().locator('[data-garden-cycle]').innerText(),/الدورة[\s\n]+١$/);assert.doesNotMatch(await tree().innerText(),/فرصة بلا تأشير محفوظ|الغرسة الحالية:/);await screen('return-46-and-1');
 await sample({...returnRow(),pauses:[[day(7),null]]});await view('active','٤٦');assert.equal(await tree().locator('[data-garden-cycle]').getAttribute('data-garden-cycle-age'),'1');assert.equal(await art().getAttribute('data-garden-stage'),'1');await p.locator('.garden-tree [data-garden-protection]').waitFor();
 await sample(returnRow());assert.equal(await art().getAttribute('data-garden-stage'),'1');
 await sample(row('demo',{pauses:[[day(7),null]]}));await view('ended','٤٥');assert.equal(await art().getAttribute('data-garden-ended'),'');await p.locator('.garden-tree [data-garden-protection]').waitFor();
 fs.writeFileSync(path.join(output,`${label}-growth-return-aria.txt`),await tree().ariaSnapshot());
 await sample();await view('ended','٤٥'); // Undo / restore snapshots are recalculated, not sticky.
 await sample(row('demo',{checks:checked([...previous(45),day(3)])}));await view('active','٤٦');assert.equal(await art().getAttribute('data-garden-loss'),'3');
 await p.clock.setFixedTime(stamp(day(3)));await sample(row('demo',{checks:checked([...previous(45),day(3)])}));await view('active','رجعت الغرسة');assert.equal(await art().getAttribute('data-garden-loss'),'1');
 await p.clock.setFixedTime(stamp(day(4)));await sample(row('demo',{checks:checked([...previous(45),day(3),day(4)])}));assert.equal(await art().getAttribute('data-garden-loss'),'0');
 await p.clock.setFixedTime(stamp(day(7)));await sample(row('demo',{pauses:[[day(6),null]]}));await view('active','٤٥');await p.locator('.garden-tree [data-garden-protection]').waitFor();assert.equal(await art().getAttribute('data-garden-loss'),'6');await screen('protected-45');
 await sample(row('demo',{completions:{...row('demo').completions,[day(3)]:'skipped'}}),{flex:{rows:{demo:{freezes:{[day(4)]:{source:'manual',at:+stamp(day(5),9)}}}}}});assert.equal(await art().getAttribute('data-garden-loss'),'5');
 await sample(row('demo',{completions:{...row('demo').completions,[day(3)]:'completed'}}));await view('unknown','٤٥');assert.equal(await art().getAttribute('data-garden-stage'),'4');assert.equal(await art().getAttribute('data-garden-ended'),null);await screen('unknown-45');
 await sample(undefined,{flex:{periods:[{scope:'?',kind:'bad'}]}});await view('unknown','٤٥');
 await sample(undefined,{tracks:{}});await view('unknown','٤٥');
 await sample(undefined,{tracks:{life:{demo:life(row('demo'),[{from:'2026-08-01',value:{type:'daily'}},{from:day(3),value:{type:'daily'}}])}}});await view('unknown','٤٥');
 await sample(row('demo',{schedule:{type:'frequency',frequency:3}}));await view('unknown','٤٥');
 const weekly=row('demo',{schedule:{type:'weekly',days:[0]}});await sample(weekly);assert.equal(await art().getAttribute('data-garden-loss'),'1');
 await sample(row('demo',{items:[{id:'new',name:'تدوين Reading'}]}));assert.equal(await art().getAttribute('data-garden-stage'),'0');assert.equal(await art().getAttribute('data-garden-ended'),null);
 await sample();await active('America/New_York');await view('unknown','٤٥');await active();await view('ended','٤٥');
 await p.evaluate(()=>{window.__habitsGardenPolicy.announcedAt=Date.parse(window.__habitsGardenPolicy.day+'T09:00:00+02:00');HabitsApp.UI.renderGardenView();});await view('unknown','٤٥');
 await active();await view('ended','٤٥');
 log('prospective boundary and six losses; noon grace, 45 -> ended -> 46/1; neutral vs unknown; undo, backfill, first/second return, schedule edits, unsupported quota, fixed weekly, replaced ID, timezone mismatch, zero Garden writes');
 const other=await context.newPage();await other.goto(url+'fixture.html');
 await other.evaluate(({F,day})=>localStorage.setItem(F,JSON.stringify({periods:[{kind:'sick',effective:day,end:day,scope:'all'}]})),{F,day:day(3)});
 await view('active','٤٥');assert.equal(await art().getAttribute('data-garden-loss'),'6');
 await other.evaluate(({txn,K,T,data})=>{localStorage.setItem(txn,'{}');localStorage.setItem(K,JSON.stringify(data));localStorage.setItem(T,'{}');},{txn,K,T,data:data([returnRow()])});
 await view('unknown','٤٥');assert.equal(await art().getAttribute('data-garden-ended'),null);
 await other.evaluate(({txn,T,tracks})=>{localStorage.setItem(T,JSON.stringify(tracks));localStorage.removeItem(txn);},{txn,T,tracks:ledger([returnRow()])});
 await view('active','٤٦');assert.equal(await art().getAttribute('data-garden-ended'),null);
 await other.close();
 offline=true;const restart=await context.newPage();await restart.clock.setFixedTime(stamp(today));await restart.goto(url);await boot(restart);
 await restart.evaluate(({day,zone})=>{window.__habitsGardenFixture=true;window.__habitsGardenPolicy={day,zone,announcedAt:Date.parse(day+'T00:00:00+02:00')-3600000};},{day:A,zone:TZ});
 await restart.evaluate(()=>growthTrace.splice(0));await nav(restart).click();assert.match(await tree('demo',restart).innerText(),/٤٦/);assert.deepEqual(await restart.evaluate(()=>growthTrace),[]);await restart.close();offline=false;
 log('relevant cross-tab protection update; pending five-key restore suppresses partial projection; cold worker-controlled offline growth with no writes or API calls');
 // Native app writers (not pretend key changes): hold the inherited save
 // debounce to observe journal-first windows in both the writer and reader.
 await p.clock.setFixedTime(stamp(day(6)));await sample();
 const writer=await context.newPage();writer.on('pageerror',e=>errors.push(e.message));await writer.clock.setFixedTime(stamp(day(6)));await writer.goto(url);await boot(writer);
 await writer.evaluate(({day,zone})=>{window.__habitsGardenFixture=true;window.__habitsGardenPolicy={day,zone,announcedAt:Date.parse(day+'T00:00:00+02:00')-3600000};},{day:A,zone:TZ});
 await nav(writer).click();await writer.evaluate(()=>{const s=setTimeout;window.setTimeout=(f,ms,...args)=>s(f,ms===150?30000:ms,...args);});
 for(const type of ['weekly','daily']) {
  const info=await writer.evaluate(type=>{
   const app=HabitsApp,h=app.Habits.getById('demo');const changed=app.Habits.update(h.id,{scheduleType:type,weeklyDays:type==='weekly'?[1,4]:[0,1,2,3,4,5,6]});
   app.UI.renderGardenView();
   return {changed,pending:app.Storage._savePending,saved:JSON.parse(localStorage.getItem(app.STORAGE_KEY)).habits[0].schedule.type,status:document.querySelector('[data-garden-cycle]').dataset.gardenCycle,count:document.querySelector('[data-garden-count]').dataset.gardenCount};
  },type);
  assert.deepEqual(info,{changed:true,pending:true,saved:'daily',status:'unknown',count:'45'});
  assert.equal(await art().getAttribute('data-garden-ended'),null);
 }
 assert.equal(await writer.evaluate(()=>HabitsApp.Storage.saveNow()),true);
 await view('active','٤٥');assert.equal(await art().getAttribute('data-garden-loss'),'6');
 await p.clock.setFixedTime(stamp(day(7)));await render();await view('unknown','٤٥');
 log('native same-tab/two-tab fast daily -> weekly -> daily journal-first edits with delayed core: exact saved total, no false end/replant, the unresolved edit day breaks inference after closure');
 const recovery={rows:{demo:{recoveries:{[day(6)]:{source:'morning-recovery',amount:'completed',at:+stamp(day(7),9)}}}}};
 await p.clock.setFixedTime(stamp(day(7),9));await sample(row('demo'),{flex:recovery});
 await writer.reload();await boot(writer);await writer.clock.setFixedTime(stamp(day(7),10));
 await writer.evaluate(({day,zone})=>{window.__habitsGardenFixture=true;window.__habitsGardenPolicy={day,zone,announcedAt:Date.parse(day+'T00:00:00+02:00')-3600000};const s=setTimeout;window.setTimeout=(f,ms,...args)=>s(f,ms===150?30000:ms,...args);},{day:A,zone:TZ});
 await nav(writer).click();
 await view('active','٤٥');assert.equal(await art().getAttribute('data-garden-loss'),'6');await p.locator('[data-garden-pending]').waitFor();
 const halfway=await writer.evaluate(d=>{
  const a=HabitsApp,h=a.Habits.getById('demo');const result=a.Habits.setChecked(h,d,['main-item']);a.UI.renderGardenView();
  return {changed:!!result, pending:a.Storage._savePending, flexSuperseded:Boolean(a.Flex.row(h).recoveries[d].superseded), saved:JSON.parse(localStorage.getItem(a.STORAGE_KEY)).habits[0].checks[d]??null,status:document.querySelector('[data-garden-cycle]').dataset.gardenCycle};
 },day(6));
 assert.deepEqual(halfway,{changed:true,pending:true,flexSuperseded:true,saved:null,status:'unknown'});
 await p.clock.setFixedTime(stamp(day(7)));await render();await view('unknown','٤٥');assert.equal(await art().getAttribute('data-garden-ended'),null);
 assert.equal(await writer.evaluate(()=>HabitsApp.Storage.saveNow()),true);
 await view('active','٤٦');assert.match(await tree().ariaSnapshot(),/رجعت الغرسة/);assert.equal(await art().getAttribute('data-garden-loss'),'1');await writer.close();
 log('native Flex supersede precedes delayed checklist write across noon: pending remains confirmed, intermediate closed date is unknown, real committed mark returns to the same cycle at 46');
 const virgin=await browser.newContext({timezoneId:TZ,locale:'ar',viewport:{width:390,height:844}});
 await virgin.route('**/*',r=>{if(r.request().url().startsWith(url))return r.continue();foreign.push(r.request().url());return r.abort();});
 const fresh=await virgin.newPage();await fresh.clock.setFixedTime(stamp(day(-1)));await fresh.goto(url);await boot(fresh);
 const born=await fresh.evaluate(({F,T,C,R})=>{
  const a=HabitsApp,h=a.Habits.create({name:'حوض يبدأ من الصفر',scheduleType:'daily',hType:'normal',items:[{id:'fresh-item',name:'قراءة'}]});
  const saved=a.Habits.setChecked(h,a.DateUtils.todayStr(),['fresh-item']);const committed=a.Storage.saveNow();
  return {id:h.id,done:saved?.done,committed,born:JSON.parse(localStorage.getItem(T)).life[h.id].born,optional:[F,C,R].map(k=>localStorage.getItem(k))};
 },{F,T,C,R});
 assert.deepEqual(born.optional,[null,null,null]);assert.ok(born.done && born.committed && born.born>0);
 await fresh.clock.setFixedTime(stamp(day(7)));await fresh.evaluate(({day,zone})=>{window.__habitsGardenFixture=true;window.__habitsGardenPolicy={day,zone,announcedAt:Date.parse(day+'T00:00:00+02:00')-3600000};},{day:A,zone:TZ});
 await nav(fresh).click();assert.equal(await tree(born.id,fresh).locator('[data-garden-cycle]').getAttribute('data-garden-cycle'),'ended');
 assert.equal(await tree(born.id,fresh).locator('[data-garden-count]').getAttribute('data-garden-count'),'1');
 assert.deepEqual(await fresh.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[F,C,R]),[null,null,null]);
 await fresh.evaluate(k=>{localStorage.setItem(k,'null');HabitsApp.UI.renderGardenView();},F);
 assert.equal(await tree(born.id,fresh).locator('[data-garden-cycle]').getAttribute('data-garden-cycle'),'unknown');
 await fresh.evaluate(({F,T,id})=>{localStorage.removeItem(F);const track=JSON.parse(localStorage.getItem(T));delete track.life[id].born;localStorage.setItem(T,JSON.stringify(track));HabitsApp.UI.renderGardenView();},{F,T,id:born.id});
 assert.equal(await tree(born.id,fresh).locator('[data-garden-cycle]').getAttribute('data-garden-cycle'),'unknown');await virgin.close();
 log('clean native habit creation and real saved check qualify seven closed dates with optional journals absent; Garden creates none; a malformed journal or absent native birth instead remains unknown');
 if(process.env.HABITS_PREVIEW_EXPORT==='1') {
  const folder=path.join(output,'iphone-preview');fs.mkdirSync(folder,{recursive:true});
  const commit=execFileSync('git',['-C',process.env.HABITS_REPO||repo,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const digest=v=>createHash('sha256').update(v).digest('hex');
  const assets=['styles.css','plex-arabic-400.woff2','plex-arabic-600.woff2','plex-arabic-700.woff2','plex-OFL.txt'].map(v=>`${build}-${v}`);
  for(const file of assets)fs.copyFileSync(path.join(repo,file),path.join(folder,file));
  const exportMeta={commit,build,productionActivation:null,engine:browser.version(),timezone:TZ,width:390,height:844,syntheticFirstFullDate:A,
   safety:'Static HTML/CSS/font files only. CSP disallows all scripts, network connect, workers and forms. Native details can expand/collapse. There are no app handlers, no profile, and no history dialog handlers.',
   normalization:'Serialize candidate header, visible main, navigation, root classes/inline dimensions, and closed or separately opened history. Remove scripts/iframes/inline event attributes and any navigation href except internal fragments and embedded SVG use. Normalize focus/highlight only; compare CSS geometry, text, per-card state/species, sprite, accessible region with an isolated context.'};
  const snapshot=q=>q.evaluate(()=>{
   const root=document.querySelector('#gardenView'), dialog=document.querySelector('#gardenHistory');
   let scroll=0;for(let el=root.parentElement;el;el=el.parentElement)scroll+=el.scrollTop;
   return {text:root.innerText,header:getComputedStyle(document.querySelector('.ui-day-hero')).display,heading:document.querySelector('.ui-section-heading').innerText,mainTop:root.getBoundingClientRect().y+scroll,svg:root.querySelector('.garden-sprite').outerHTML,items:[...root.querySelectorAll('.garden-tree')].map(n=>{
    const a=n.querySelector('svg'), b=n.getBoundingClientRect(), text=n.querySelector('.garden-tree-value'), status=n.querySelector('[data-garden-cycle]');
    return [a.dataset.gardenSpecies,a.dataset.gardenStage,a.dataset.gardenLoss,a.dataset.gardenEnded??null,a.querySelector('use').getAttribute('href'),text.textContent,status?.dataset.gardenCycle,b.width,b.height];
   }),history:dialog?.open?dialog.innerText:null};
  });
  const compare=await browser.newContext({timezoneId:TZ,locale:'ar',viewport:{width:390,height:844},javaScriptEnabled:true,serviceWorkers:'block'});
  const allowed=new Set();await compare.route('**/*',r=>{
    const f=r.request().url().slice(url.length);if(r.request().url().startsWith(url)&&(allowed.has(f)||assets.includes(f)))return r.continue();
    foreign.push(r.request().url());return r.abort();
  });
  const staticPage=await compare.newPage();const fixtures=[];
  const emit=async (tag, day,openHistory=false)=>{
   if(openHistory){await tree('type-0').click();await p.locator('#gardenHistory').waitFor();}
   await p.evaluate(()=>{document.activeElement?.blur();for(let el=document.querySelector('#gardenView');el;el=el.parentElement)el.scrollTop=0;window.scrollTo({left:0,top:0,behavior:'instant'});});
   const runtime=await snapshot(p), aria=await p.locator('#gardenView').ariaSnapshot();
   const exportDom=await p.evaluate(()=>{
    const copy=el=>{
     const c=el.cloneNode(true);c.querySelectorAll('script,iframe,object,embed,form,link').forEach(n=>n.remove());
     for(const n of [c,...c.querySelectorAll('*')])for(const {name,value} of [...n.attributes])if(/^on/i.test(name)||(/(?:^|:)href$/i.test(name)&&!value.startsWith('#')))n.removeAttribute(name);
     return c.outerHTML;
    };
    const doc=document.documentElement, root=['lang','dir','class','data-theme','style'].flatMap(k=>doc.hasAttribute(k)?[[k,doc.getAttribute(k)]]:[]);
    const body=[...document.body.attributes].filter(a=>a.name==='class'||a.name==='style'||a.name.startsWith('data-')).map(a=>[a.name,a.value]);
    return {root,body,svg:document.querySelector('.garden-sprite').outerHTML,html:[...document.querySelectorAll('.skip-link,header.header,main#main-content,nav.bottom-nav,#gardenHistory')].map(copy).join('\n')};
   });
   const attrs=list=>list.map(([k,v])=>`${k}="${v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}"`).join(' ');
   // Native open dialog is intentionally non-modal in this scriptless copy;
   // its body and wording stay exact. The live dialog is compared separately.
   const content=`<!doctype html><html ${attrs(exportDom.root)}><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'none'; worker-src 'none'; script-src 'none'; form-action 'none'; base-uri 'none'"><title>حديقة عاداتك</title><link rel="stylesheet" href="${build}-styles.css"></head><body ${attrs(exportDom.body)}>${exportDom.html}</body></html>`;
   const page=`scene-${tag}.html`;allowed.add(page);fs.writeFileSync(path.join(folder,page),content);
   await staticPage.goto(url+page);await staticPage.evaluate(()=>document.fonts.ready);
   const exported=await snapshot(staticPage);for(const key of Object.keys(runtime)){
    assert.equal(digest(JSON.stringify(exported[key])),digest(JSON.stringify(runtime[key])),`text/SVG/card geometry parity on ${tag}, ${key}`);
   }
   if(!openHistory)assert.equal(await staticPage.locator('#gardenView').ariaSnapshot(),aria,`accessible region parity on ${tag}`);
   if(openHistory)assert.match(exported.history,/تأشير محفوظ للبند/);
   if(!openHistory)for(const id of ['type-0','type-1','type-2','type-3']) {
    const bed=staticPage.locator(`.garden-bed[data-garden-habit="${id}"]`);await bed.scrollIntoViewIfNeeded();
    await staticPage.screenshot({path:path.join(output,`${label}-species-${id}-${tag}.png`),animations:'disabled'});
   }
   fixtures.push({page,date:day,bedIds:['type-0','type-1','type-2','type-3'],ariaSHA256:digest(aria),svgSHA256:digest(exportDom.svg),htmlSHA256:digest(content),parity:'text, exact inline symbol SVG, DOM card state and geometry, ARIA except non-modal history frame'});
   if(openHistory){await p.keyboard.press('Escape');await p.locator('#gardenHistory').waitFor({state:'hidden'});}
  };
  const base=Array.from({length:4},(_,i)=>row(`type-${i}`,{name:`تجربة الحديقة ${i+1}`}));
  const setScene=async(n, habits=base)=>{
    const when=day(n);await p.clock.setFixedTime(stamp(when));await change(habits);await render();
    for(const h of habits){const bed=p.locator(`.garden-bed[data-garden-habit="${h.id}"]`);if(!await bed.evaluate(e=>e.open))await bed.locator('summary').click();}
    await p.waitForFunction(n=>document.querySelectorAll('.garden-tree').length===n,habits.reduce((n,h)=>n+h.items.length,0));
  };
  for(const [tag,n] of [['01',0],['02',1],['03',2],['04',4],['05',6],['06',7]]){await setScene(n);await emit(tag,day(n));}
  assert.equal(new Set(await p.locator('.garden-tree svg').evaluateAll(a=>a.map(n=>n.dataset.gardenSpecies))).size,4);
  const comeback=base.map(h=>({...h,checks:checked([...previous(45),day(7)])}));await setScene(7,comeback);await emit('07',day(7));
  const protectedBase=base.map(h=>({...h,pauses:[[day(0),null]]}));await setScene(7,protectedBase);await emit('08',day(7));
  const stagesAll=base.map(h=>({...h,items:[{id:'main-item',name:'تدوين Reading'},{id:'second',name:'تمرين Stretch'}],checks:Object.fromEntries(previous(45).map((d,i)=>[d,i<7?['main-item','second']:['main-item']]))}));
  await setScene(0,stagesAll);await emit('09',day(0));await setScene(7,comeback);await emit('10',day(7),true);
  const zeroBase=base.map((h,i)=>({...h,items:[{id:'main-item',name:i===0?'بند جديد':'بند بلا تأشير منسوب'}],checks:i===0?{}:{[day(0)]:['orphan']},completions:i===0?{}:{[day(0)]:'completed'}}));
  await setScene(7,zeroBase);
  for(const id of ['type-0','type-1']){
    const card=p.locator(`.garden-tree[data-garden-habit="${id}"]`);assert.ok(await card.locator('.garden-stage-name').isVisible());assert.equal(await card.locator('.garden-stage-name').innerText(),'ما في تأشير محفوظ للبند');assert.equal(await card.locator('[data-garden-count]').getAttribute('data-garden-count'),'0');
  }
  await emit('11',day(7));

  fs.writeFileSync(path.join(folder,'index.html'),`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; connect-src 'none'; worker-src 'none'; form-action 'none'"><title>معاينة الحديقة</title><style>body{font:1.15rem system-ui;margin:1.25rem}ol{padding-inline-start:2rem}a{display:inline-flex;min-block-size:44px;align-items:center;padding-inline:.5rem}a:focus-visible{outline:2px solid}</style><h1>معاينة الحديقة</h1><ol>${fixtures.map(({page},i)=>`<li><a href="${page}" aria-label="مشهد ${i+1}">مشهد ${i+1}</a></li>`).join('')}</ol></html>`);
  fs.writeFileSync(path.join(output,`${label}-iphone-preview-manifest.json`),JSON.stringify({...exportMeta,fixtures,assets:Object.fromEntries(assets.map(f=>[f,digest(fs.readFileSync(path.join(folder,f)))]))},null,2)+'\n');
  await compare.close();log('all four species in exact 0/1/2/4/6/ended/recovered/protected/mixed-stage app scenes; scriptless Safari walkthrough HTML and exact font/CSS bytes exported; normalized structure/card geometry/sprite/ARIA compared');
 }
 // Candidate-only active performance, 731-day lookback and 100 visible cards.
 // The inherited phase-3 suite separately tests production-off cold P95/search.
 const longDay='2029-01-15';await p.clock.setFixedTime(stamp(longDay));
 const stress=Array.from({length:10},(_,i)=>row(`perf-${i}`,{
  items:Array.from({length:10},(_,j)=>({id:`p${i}-${j}`,name:`طويل English ${i}-${j}`})),
  checks:Object.fromEntries(Array.from({length:730},(_,k)=>[date(longDay,-k-1),Array.from({length:10},(_,j)=>`p${i}-${j}`).filter((_,j)=>(k+j)%10!==0)])),
  completions:Object.fromEntries(Array.from({length:730},(_,k)=>[date(longDay,-k-1),'completed']))
 }));
 await change(stress);await render();
 const cdp=label==='Chromium'?await context.newCDPSession(p):null;if(cdp)await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 try{
  for(const width of [390,1920]) {
   await p.setViewportSize({width,height:900});
   for(const mode of ['collapsed','expanded']) {
    for(const h of stress) {
     const bed=p.locator(`.garden-bed[data-garden-habit="${h.id}"]`);
     if((await bed.evaluate(e=>e.open))!==(mode==='expanded'))await bed.locator('summary').click();
    }
    await p.waitForFunction(n=>document.querySelectorAll('.garden-tree').length===n,mode==='expanded'?100:0);
    const times=await p.evaluate(()=>Array.from({length:20},()=>{const start=performance.now();HabitsApp.UI.renderGardenView();void document.getElementById('gardenView').offsetHeight;return performance.now()-start;}));
    assert.ok(p95(times)<1000,`active projection + layout at ${width}/${mode} P95 ${p95(times)}`);
    log(`active game 731-day lookback, 100 trees ${mode}, ${width}px: P95 ${p95(times).toFixed(1)} ms (${cdp?'4x CPU':'native CPU'})`);
   }
  }
 }finally{if(cdp){await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await cdp.detach();}}
 assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
 }finally{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
}
(async()=>{const engines=process.argv[2]==='WebKit'?[[webkit,'WebKit']]:[[chromium,'Chromium'],[firefox,'Firefox']];for(const [engine,label] of engines)if(!process.argv[2]||label===process.argv[2])await verify(engine,label);})().catch(e=>{console.error(e);process.exitCode=1;});
