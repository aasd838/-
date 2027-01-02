'use strict';
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'),output=process.env.HABITS_QA_OUTPUT||path.join(process.cwd(),'qa-output');
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const K='habitsProductionV2.v3', F='habitsProductionV2.flex', D='2026-12-24', Y='2026-12-23', U='2026-12-22', Z='2026-11-30';
const now=new Date(D+'T13:00:00+02:00'), created=Date.parse('2026-11-16T08:30:00+02:00');
const habit=(id,name,extra={})=>({id,name,hType:'normal',createdAt:created,schedule:{type:'daily'},...extra});
const make=(habits)=>({schemaVersion:6,habits,moods:{},reviews:{},unlockedAchievements:[]});
const core=make([
 habit('a','قراءة Reading مطوّل للتجربة',{items:[{id:'a1',name:'تمرين Mixed A'},{id:'a2',name:'تدوين خطوط طويلة باللغتين Journal Test'},{id:'a3',name:'غير مؤشّر'}],preserveItemHistory:true,checks:{[D]:['a1'],[Y]:['a1','a1','orphan'],[Z]:['a2'],'2026-12-25':['a3'],'2026-11-31':['a1']},completions:{[U]:'completed'}}),
 habit('b','مشروع Project آخر',{items:[{id:'b1',name:'تمرين Mixed A'},{id:'b2',name:'متابعة QA'}],checks:{[Y]:['b1']},pauses:[[D,null]]}),
 habit('plain','مشي بلا بنود',{completions:{[U]:'completed'}}),
 habit('rest','راحة مثبتة'),
 habit('aggregate','سجل قديم فقط',{items:[{id:'old1',name:'بند لن نتخيّل له تأشيرًا'}],completions:{[Y]:'completed'}}),
 habit('no-evidence-id','معرّف متكرر',{items:[{id:'dup',name:'الأول'},{id:'dup',name:'الثاني'}],checks:{[Y]:['dup']}}),
 habit('q','عادة كمية',{hType:'quant',target:10,qMode:'atMost',unit:'أكواب',completions:{[D]:0}}),
]);
const flex={periods:[{kind:'vacation',effective:D,end:D,scope:'selected',habits:['rest']}],rows:{plain:{freezes:{[Y]:{source:'manual',at:+now}}},rest:{freezes:{[Y]:{source:'auto',at:+now}}}}};
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const worker=()=>new Promise(resolve=>{const w=navigator.serviceWorker.controller;if(!w)return resolve(null);const ch=new MessageChannel(),t=setTimeout(()=>resolve(null),300);ch.port1.onmessage=e=>{clearTimeout(t);resolve(e.data);};w.postMessage('habits-production-build',[ch.port2]);});
const percent=n=>n[Math.ceil(n.length*.95)-1];
fs.mkdirSync(output,{recursive:true});
async function verify(engine,label){
 let down=false,rejected=0;const network=[],faults=[];
 const srv=http.createServer((q,r)=>{if(down){rejected++;return q.socket.destroy();}const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(!/^[a-zA-Z0-9_.-]+$/.test(file))return r.writeHead(404).end();if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(file)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const browser=await engine.launch();
 try{
 const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:900}});
 cx.on('request',req=>network.push(req.url()));await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await cx.addInitScript(()=>{window.gardenWitness=[];for(const method of ['setItem','removeItem','clear']){const original=Storage.prototype[method];Storage.prototype[method]=function(...args){window.gardenWitness.push([method,args[0]]);return original.apply(this,args);};}
  const original=fetch;window.fetch=function(u,...rest){window.gardenWitness.push(['fetch',String(u)]);return original.call(this,u,...rest);};
  const open=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u,...rest){window.gardenWitness.push(['xhr',String(u)]);return open.call(this,m,u,...rest);};
  const beacon=navigator.sendBeacon;navigator.sendBeacon=function(u,...rest){window.gardenWitness.push(['beacon',String(u)]);return beacon.call(this,u,...rest);};});
 const p=await cx.newPage();p.on('pageerror',e=>faults.push(e.message));p.setDefaultTimeout(8000);await p.clock.setFixedTime(now);
 const log=s=>console.log(`${label} ${browser.version()} PASS ${s}`);
 const boot=async page=>{await page.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);for(let i=0;i<30;i++){if(await page.evaluate(worker)===build)break;await page.waitForTimeout(100);}assert.equal(await page.evaluate(worker),build);await page.evaluate(()=>document.fonts.ready);};
 const seed=async payload=>{await p.goto(url+'fixture');await p.evaluate(({K,F,payload,flex})=>{localStorage.setItem(K,JSON.stringify(payload));localStorage.setItem(F,JSON.stringify(flex));localStorage.setItem('loopHabitTracker.sync',JSON.stringify({key:'synthetic_garden_not_transmitted'}));}, {K,F,payload,flex});await p.goto(url);await boot(p);await p.waitForTimeout(350);};
 const nav=page=>page.locator('.nav-item[data-view="garden"]');
 const get=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
 const writes=()=>p.evaluate(()=>gardenWitness.splice(0));
 let ids=core.habits.map(h=>h.id);
 const bed=i=>p.locator(`.garden-bed[data-garden-habit="${ids[i]}"]`), tree=(i,j)=>bed(i).locator('[data-garden-tree]').nth(Math.max(j,0));
 const open=async i=>{if(!await bed(i).evaluate(n=>n.open))await bed(i).locator('summary').click();await bed(i).locator('.garden-tree').first().waitFor();};
 const count=async(i,j)=>Number(await tree(i,j).locator('[data-garden-count]').getAttribute('data-garden-count'));
 const text=async loc=>(await loc.innerText()).replace(/\s+/g,' ').trim();
 const screenshot=async filename=>{if(label==='Chromium')await p.screenshot({path:path.join(output,filename+'.png'),animations:'disabled'});};
 const editorHistory=p.locator('#gardenHistory');
 const layout=async()=>p.evaluate(()=>({fits:document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('#gardenView').scrollWidth<=document.querySelector('#gardenView').clientWidth+1,rtl:getComputedStyle(document.getElementById('gardenView')).direction==='rtl',targets:[...document.querySelectorAll('#gardenView :is(button,summary,input):not(:disabled),#gardenHistory[open] :is(button,select)')].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible').flatMap(n=>{const r=n.getBoundingClientRect();return r.width>=43.99&&r.height>=43.99&&r.left>=0&&r.right<=innerWidth+1?[]:[[n.id||n.className,r.width,r.height]];})}));
 await seed(core);
 // Boot's pre-existing normalization can repair duplicate IDs; exercise a still-raw ambiguous row after boot too.
 await p.evaluate(({K,raw,Y,U,Z})=>{const data=JSON.parse(localStorage.getItem(K));data.habits[data.habits.findIndex(h=>h.id===raw.id)]=raw;
  data.habits.find(h=>h.id==='plain').logs={[U]:[-1,null,'2026-12-22',0,Date.parse(U+'T06:00:00+02:00'),Date.parse(U+'T07:00:00+02:00'),Date.parse('2027-01-01')],[Y]:[-1,-1,null,{}],[Z]:[-1]};
  localStorage.setItem(K,JSON.stringify(data));},{K,raw:core.habits[5],Y,U,Z});
 const originals=await get();await writes();const initialRequests=network.length;
 await nav(p).click();assert.equal(await p.locator('#gardenView .garden-bed').count(),core.habits.length);assert.equal(await p.locator('#gardenView .garden-sprite').count(),1);assert.equal(await p.locator('#gardenView symbol').count(),20);assert.equal(await p.locator('#gardenView .garden-tree').first().locator('svg use').count(),1);
 assert.equal(await p.locator('#gardenView .garden-tree').count(),3);assert.deepEqual(await bed(0).locator('.garden-tree-label').allTextContents(),core.habits[0].items.map(i=>i.name));
 assert.deepEqual([await count(0,0),await count(0,1),await count(0,2)],[2,1,0]);assert.match(await text(tree(0,0)),/تم اليوم/);assert.match(await text(tree(0,2)),/ما في تأشير محفوظ للبند/);assert.match(await text(bed(0).locator('.garden-coverage')),/ما قدرنا ننسبها/);
 assert.equal(await bed(0).locator('.garden-tree').count(),3);assert.equal(await bed(1).locator('.garden-tree').count(),0);
 const alert=p.locator('#toastContainer .toast-close').first();if(await alert.isVisible()){await alert.click();await alert.waitFor({state:'hidden'});}await p.evaluate(()=>window.scrollTo(0,0));await screenshot('garden-390');
 const ax=await p.locator('#gardenView').ariaSnapshot();assert.match(ax,/region "حديقة عاداتك"/);assert.match(ax,/searchbox "ابحث باسم الحوض أو البند"/);assert.match(ax,/button "سجل تمرين Mixed A"/);
 fs.writeFileSync(path.join(output,`${label}-garden-aria.txt`),ax);
 const first=tree(0,0);await first.focus();const scroll=await p.evaluate(()=>document.scrollingElement.scrollTop);
 await p.keyboard.press('Enter');await editorHistory.waitFor();assert.equal(await p.locator('#gardenHistoryBack').evaluate(n=>n===document.activeElement),true);
 assert.equal(await p.locator('#gardenHistoryRows time').count(),3);assert.deepEqual(await p.locator('#gardenHistoryRows time').evaluateAll(n=>n.map(x=>x.dateTime)),[D,Y,U]);assert.match(await text(p.locator('#gardenHistoryRows li').nth(1)),/تأشير محفوظ للبند.*ما قدرنا ننسبه/);assert.match(await text(p.locator('#gardenHistoryRows li').nth(2)),/ما في تأشير محفوظ للبند/);
 assert.equal(await editorHistory.locator('input,textarea,[contenteditable],button:not(#gardenHistoryBack)').count(),0);
 const axd=await editorHistory.ariaSnapshot();assert.match(axd,/dialog "السجل تمرين Mixed A/);assert.match(axd,/button "رجوع للحديقة"/);fs.writeFileSync(path.join(output,`${label}-garden-history-aria.txt`),axd);
 await screenshot('garden-390-history');await p.keyboard.press('Escape');await editorHistory.waitFor({state:'hidden'});await p.waitForFunction(()=>document.activeElement.dataset.gardenItem==='a1');assert.equal(await p.evaluate(()=>document.scrollingElement.scrollTop),scroll);
 await tree(0,1).click();const month=p.locator('#gardenHistoryMonth select');await month.selectOption('2026-11');assert.deepEqual(await p.locator('#gardenHistoryRows time').evaluateAll(n=>n.map(x=>x.dateTime)),[Z]);await p.locator('#gardenHistoryBack').click();
 await open(1);assert.equal(await count(1,1),0);assert.match(await text(tree(1,1)),/ما في تأشير محفوظ للبند/);
 await open(4);assert.equal(await count(4,0),0);assert.match(await text(tree(4,0)),/ما في تأشير محفوظ للبند/);await screenshot('garden-390-zero-unattributed');await tree(4,0).click();assert.match(await text(p.locator('#gardenHistoryRows')),/ما في تأشير محفوظ للبند/);await p.locator('#gardenHistoryBack').click();assert.equal(await tree(4,0).evaluate(n=>n===document.activeElement),true);
 await bed(5).locator('summary').click();await bed(5).locator('.garden-coverage').first().waitFor();assert.equal(await bed(5).locator('[data-garden-tree]').count(),0);assert.match(await text(bed(5)),/معرّف محفوظ واضح/);assert.match(await text(bed(5)),/ما قدرنا ننسبها/);
 assert.match(await text(bed(1).locator('summary')),/توقّف محفوظ/);assert.match(await text(bed(3).locator('summary')),/راحة مخططة/);
 await open(2);assert.equal(await bed(2).locator('.garden-tree').count(),1);const strength=await p.evaluate(()=>HabitsApp.Habits.calculateStrength(HabitsApp.Habits.getById('plain')));assert.match(await text(tree(2,-1)),new RegExp(`قوة ${String(strength).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])}٪`));
 const remoteScroll=await p.evaluate(()=>document.scrollingElement.scrollTop);await tree(2,-1).click();assert.match(await text(p.locator('#gardenHistoryRows')),/تجميد محفوظ/);assert.match(await text(p.locator('#gardenHistoryRows')),/إكمال مسجّل/);
 assert.match(await text(p.locator(`#gardenHistoryRows li:has(time[datetime="${U}"])`)),/تسجيلات بوقت محفوظ: ٢/);
 assert.doesNotMatch(await text(p.locator(`#gardenHistoryRows li:has(time[datetime="${Y}"])`)),/تسجيلات بوقت محفوظ/);
 assert.equal(await p.locator('#gardenHistoryMonth select option[value="2026-11"]').count(),0);
 log('itemless history counts only finite positive saved recording times; placeholders, invalid/future values and placeholder-only dates never add a recording');
 await p.locator('#gardenHistoryBack').click();await p.waitForFunction(()=>document.activeElement.matches('[data-garden-tree][data-garden-habit="plain"][data-garden-item=""]'));assert.ok(await p.evaluate(()=>document.scrollingElement.scrollTop)>=remoteScroll);
 await open(6);assert.match(await text(tree(6,-1)),/تم اليوم/);await tree(6,-1).click();assert.match(await text(p.locator('#gardenHistoryRows')),/القيمة المسجّلة: ٠.*وحدة التسجيل وقتها غير مؤكّدة/);assert.doesNotMatch(await text(p.locator('#gardenHistoryRows')),/أكواب/);await p.locator('#gardenHistoryBack').click();
 const search=p.locator('#gardenSearch');await search.fill('تمرين mixed');assert.match(await text(p.locator('#gardenResultCount')),/٢ من الأحواض، ٢ من البنود/);const results=p.locator('#gardenMatches [data-garden-go]');assert.equal(await results.count(),4);assert.match(await text(results.nth(1)),/حوض قراءة/);assert.match(await text(results.nth(3)),/حوض مشروع/);assert.match(await text(results.nth(3)),/يوم واحد/);
 await screenshot('garden-390-search');await results.nth(3).click();assert.equal(await tree(1,0).evaluate(n=>n===document.activeElement),true);await search.fill('project');assert.match(await text(p.locator('#gardenMatches')),/مشروع Project آخر/);await search.fill('غير موجود XYZ');assert.match(await text(p.locator('#gardenResultCount')),/ما في نتيجة/);await p.locator('#gardenClear').click();assert.equal(await search.inputValue(),'');assert.equal(await p.locator('#gardenMatches').isVisible(),false);assert.equal(await search.evaluate(n=>n===document.activeElement),true);
 await bed(1).locator('summary').focus();await p.keyboard.press('Space');await p.waitForFunction(()=>!document.querySelector('.garden-bed[data-garden-habit="b"]').querySelector('.garden-tree'));await p.keyboard.press('Enter');await tree(1,0).waitFor();
 assert.deepEqual(await layout(),{fits:true,rtl:true,targets:[]});
 const firstRow=await bed(0).locator('.garden-tree').evaluateAll(a=>a.slice(0,2).map(n=>n.getBoundingClientRect().left));assert.ok(firstRow[0]>firstRow[1]);
 assert.equal(await p.locator('#gardenView').getByText(/ذبل|نضارة|نمو|شجرة مثمرة/).count(),0);
 assert.equal(await get(),originals);assert.deepEqual(await writes(),[]);assert.deepEqual(network.slice(initialRequests).filter(x=>!x.endsWith('/sw.js')),[]);
 log('raw distinct item-days, duplicate+orphan, legacy aggregate, duplicate identity, direct zero at-most, retained strength, confirmed today, pause/rest/freeze, read-only history, native focus/scroll restore, bilingual search, lazy collapse, zero storage/API calls during garden interactions; no network except independent worker checks');
 // Reflow at full viewport sizes and an independent 200% root-font (text zoom) check.
 await p.setViewportSize({width:1920,height:1080});await p.evaluate(()=>window.scrollTo(0,0));assert.deepEqual(await layout(),{fits:true,rtl:true,targets:[]});await screenshot('garden-1920');
 await p.setViewportSize({width:320,height:780});await p.evaluate(()=>window.scrollTo(0,0));assert.deepEqual(await layout(),{fits:true,rtl:true,targets:[]});await screenshot('garden-320');
 await p.evaluate(()=>{document.documentElement.style.fontSize='200%';});assert.deepEqual(await layout(),{fits:true,rtl:true,targets:[]});await screenshot('garden-320-text-zoom');await bed(0).locator('.garden-grid').evaluate(n=>n.scrollIntoView({block:'center'}));await screenshot('garden-320-text-zoom-grid');
 await p.locator('#gardenLayout').click();assert.equal(await p.locator('#gardenLayout').getAttribute('aria-pressed'),'true');assert.deepEqual(await layout(),{fits:true,rtl:true,targets:[]});await p.evaluate(()=>window.scrollTo(0,0));await screenshot('garden-320-text-zoom-list');
 await p.evaluate(()=>{document.documentElement.style.fontSize='';});await p.setViewportSize({width:390,height:900});await p.locator('#gardenLayout').click();
 log('RTL 1920/390/320, mixed long names, native keyboard, >=44px controls and 200% root-font reflow in two-column and list layouts');
 // Existing editor reorders a checked list and can rename the habit without reassigning the evidence.
 await p.locator('.nav-item[data-view="home"]').click();
 // This fixture deliberately rewrites raw storage outside the tab's app State.
 if(await p.locator('#gardenReload').isVisible()){await Promise.all([p.waitForEvent('load'),p.locator('#gardenReload').click()]);await boot(p);}
 await p.locator('.habit-card .habit-card-header[data-action="open-detail"][data-habit-id="a"]').click();assert.match(await text(p.locator('#statStrength').locator('..')),/قوة العادة/);
 await p.locator('#detailEdit').click();await p.locator('#habitNameInput').fill('قراءة جديدة Reading');await p.locator('#checklistOptions > summary').click();
 await p.locator('#checklistInput').fill([core.habits[0].items[1].name,core.habits[0].items[0].name,core.habits[0].items[2].name].join('\n'));await p.locator('#editorSave').click();await p.locator('#editorOverlay').waitFor({state:'hidden'});
 await p.waitForFunction(K=>JSON.parse(localStorage.getItem(K)).habits.find(h=>h.id==='a').items[0].id==='a2',K);await nav(p).click();assert.deepEqual(await bed(0).locator('.garden-tree-label').allTextContents(),[core.habits[0].items[1].name,core.habits[0].items[0].name,core.habits[0].items[2].name]);assert.deepEqual([await count(0,0),await count(0,1)],[1,2]);
 await p.locator('.nav-item[data-view="home"]').click();const toggle=p.locator('.habit-card [data-action="check-item"][data-habit-id="a"][data-item-id="a1"]');assert.equal(await toggle.getAttribute('aria-pressed'),'true');await toggle.click();
 await p.waitForFunction(({K,D})=>!(JSON.parse(localStorage.getItem(K)).habits.find(x=>x.id==='a').checks[D]||[]).includes('a1'),{K,D});await nav(p).click();assert.equal(await count(0,1),1);assert.doesNotMatch(await text(tree(0,1)),/تم اليوم/);
 const patched=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);patched.habits.find(h=>h.id==='a').items.find(i=>i.id==='a1').name='اسم جديد للبند نفسه';await seed(patched);await nav(p).click();assert.match(await text(tree(0,1)),/اسم جديد للبند نفسه/);assert.equal(await count(0,1),1);
 log('existing Home undo lowers count and today label; editor reorder/habit rename and a fixture item rename retaining its ID keep the same known counts');
 down=true;const off=await cx.newPage();off.on('pageerror',e=>faults.push(e.message));await off.clock.setFixedTime(now);await off.goto(url);await boot(off);
 assert.equal(await off.evaluate(async()=>{try{await fetch('./uncached-garden-probe');return false;}catch{return true;}}),true);assert.ok(rejected>0);
 const offBefore=await off.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));await off.evaluate(()=>gardenWitness.splice(0));await nav(off).click();await off.locator('[data-garden-tree][data-garden-item="a1"]').click();assert.match(await off.locator('#gardenHistoryName').textContent(),/اسم جديد للبند نفسه/);await off.locator('#gardenHistoryBack').click();assert.deepEqual(await off.evaluate(()=>gardenWitness),[]);assert.equal(await off.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),offBefore);await off.close();down=false;
 log('cold worker-controlled offline garden and history from an already installed app; storage and API calls unchanged');
 for(const total of [60,100]){
  const seeded=make(Array.from({length:10},(_,i)=>habit(`perf-${i}`,`حوض طويل جدًا رقم ${i} Mixed Arabic and English Bed`,{items:Array.from({length:total/10},(_,j)=>({id:`p${i}-${j}`,name:`مرحلة طويلة English Mixed Test ${i}.${j} end`})),checks:Object.fromEntries(Array.from({length:24},(_,k)=>[`2026-12-${String(k+1).padStart(2,'0')}`,[`p${i}-${k%(total/10)}`]]))})));
  ids=seeded.habits.map(h=>h.id);await seed(seeded);const cdp=label==='Chromium'?await cx.newCDPSession(p):null;if(cdp)await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  for(const width of [390,1920]){
   await p.setViewportSize({width,height:900});await nav(p).click();assert.equal(await p.locator('#gardenView .garden-tree').count(),total/10);
   const render=await p.evaluate(()=>Array.from({length:24},()=>{const t=performance.now();HabitsApp.UI.renderGardenView();void document.getElementById('gardenView').offsetHeight;return performance.now()-t;}).sort((a,b)=>a-b));
   const timings=[];
   for(let i=0;i<5;i++){
    const start=performance.now(),key=`9.${total/10-1} end`;await p.locator('#gardenSearch').fill(key);await p.locator(`#gardenMatches [data-garden-go="match-item"][data-garden-item="p9-${total/10-1}"]`).click();assert.equal(await p.evaluate(()=>document.activeElement.dataset.gardenItem),`p9-${total/10-1}`);timings.push(performance.now()-start);await p.locator('#gardenClear').click();await bed(9).locator('summary').click();await p.waitForFunction(()=>!document.querySelector('.garden-bed[data-garden-habit="perf-9"]').querySelector('.garden-tree'));
   }
   assert.ok(percent(timings.sort((a,b)=>a-b))<5000,'automated find workflow exceeds target');
   for(let i=1;i<10;i++)await bed(i).locator('summary').click();
   await p.waitForFunction(n=>document.querySelectorAll('#gardenView .garden-tree').length===n,total);
   const expanded=await p.evaluate(()=>Array.from({length:16},()=>{const t=performance.now();HabitsApp.UI.renderGardenView();void document.getElementById('gardenView').offsetHeight;return performance.now()-t;}).sort((a,b)=>a-b));
   for(let i=1;i<10;i++)await bed(i).locator('summary').click();
   await p.waitForFunction(n=>document.querySelectorAll('#gardenView .garden-tree').length===n,total/10);
   assert.ok(percent(render)<1000&&percent(expanded)<1000,'projection/render plus layout exceeds 1s CI guard');
   if (width===390 && total===100) {await p.locator('#gardenSearch').fill('9.9 end');await screenshot('garden-390-stress-search');await p.locator('#gardenClear').click();}
   log(`${total} logical trees, ${total/10} DOM trees with one bed expanded, ${width}px${cdp?', Chromium 4x CPU':' (native CPU)'}: projection + render + layout P95 ${percent(render).toFixed(1)} ms/24 one open, ${percent(expanded).toFixed(1)} ms/16 all open; automated search/select/focus P95 ${percent(timings).toFixed(1)} ms/5 (not a human typing or finding claim)`);
  }
  if(cdp){await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await cdp.detach();}
 }
 // Both pages remain open on one origin. A's DOM responds to B's actual editor saves without touching A's stale app State.
 const cross=make([
  habit('tab-order','حوض تبديل order',{createdAt:Date.parse('2026-12-18T08:00:00+02:00'),items:[{id:'tab-A',name:'عنصر Keep A'},{id:'tab-B',name:'عنصر Keep B'}],preserveItemHistory:true,checks:{[Y]:['tab-A']}}),
  habit('tab-items','حوض تعديل edits',{createdAt:Date.parse('2026-12-18T08:00:00+02:00'),items:[{id:'tab-rename',name:'اسم قديم للعنصر'},{id:'tab-keep',name:'باق كما هو'},{id:'tab-delete',name:'سيحذف البند'}]}),
  habit('tab-quant','قياس قديم',{hType:'quant',unit:'أكواب',target:3,completions:{[U]:3}}),
 ]);
 ids=cross.habits.map(h=>h.id);await seed(cross);const b=await cx.newPage();b.setDefaultTimeout(8000);b.on('pageerror',e=>faults.push(e.message));await b.clock.setFixedTime(now);await b.goto(url);await boot(b);await b.waitForTimeout(350);
 const bEdit=async(id,text,field)=>{await b.locator(`.habit-card .habit-card-header[data-action="open-detail"][data-habit-id="${id}"]`).click();await b.locator('#detailEdit').click();if(field==='checklistInput')await b.locator('#checklistOptions > summary').click();await b.locator('#'+field).fill(text);await b.locator('#editorSave').click();await b.locator('#editorOverlay').waitFor({state:'hidden'});await b.waitForFunction(({K,id})=>{const target=JSON.parse(localStorage.getItem(K)).habits.find(h=>h.id===id);return !!target&&JSON.stringify(target)===JSON.stringify(HabitsApp.Habits.getById(id));},{K,id});};
 const raw=()=>b.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);
 const aRawIds=()=>p.evaluate(()=>HabitsApp.Habits.getById('tab-order').items.map(x=>x.id));
 const aViewIds=i=>bed(i).locator('[data-garden-tree]').evaluateAll(a=>a.map(x=>x.dataset.gardenItem));
 const aFocus=()=>p.evaluate(()=>({item:document.activeElement.dataset.gardenItem, role:document.activeElement.dataset.gardenGo, tree:document.activeElement.hasAttribute('data-garden-tree')}));
 const byItem=id=>p.locator(`#gardenMatches [data-garden-go="match-item"][data-garden-item="${id}"]`);
 await nav(p).click();await p.locator('#gardenSearch').fill('keep');await byItem('tab-A').click();assert.equal((await aFocus()).item,'tab-A');
 await p.keyboard.press('Enter');await editorHistory.waitFor();await p.evaluate(()=>{window.gardenDidNotReload=1;});await writes();
 await bEdit('tab-order','عنصر Keep B\nعنصر Keep A','checklistInput');assert.deepEqual((await raw()).habits[0].items.map(x=>x.id),['tab-B','tab-A']);
 await p.waitForFunction(()=>document.querySelector('.garden-bed[data-garden-habit="tab-order"] [data-garden-tree]').dataset.gardenItem==='tab-B');
 assert.match(await text(p.locator('#gardenHistoryName')),/Keep A/);assert.match(await text(p.locator('#gardenHistoryRows')),/تأشير محفوظ للبند/);assert.deepEqual(await aRawIds(),['tab-A','tab-B']);
 await p.locator('#gardenHistoryBack').click();await p.waitForFunction(()=>document.activeElement.dataset.gardenItem==='tab-A');assert.deepEqual(await aFocus(),{item:'tab-A',role:undefined,tree:true});assert.deepEqual(await aViewIds(0),['tab-B','tab-A']);
 await byItem('tab-A').focus();await bEdit('tab-order','عنصر Keep A\nعنصر Keep B','checklistInput');await p.waitForFunction(()=>document.querySelector('.garden-bed[data-garden-habit="tab-order"] [data-garden-tree]').dataset.gardenItem==='tab-A');assert.deepEqual(await aFocus(),{item:'tab-A',role:'match-item',tree:false});
 await open(1);await bEdit('tab-items','اسم جديد للعنصر\nباق كما هو\nبند مضاف','checklistInput');const changed=(await raw()).habits.find(h=>h.id==='tab-items').items;
 await p.waitForFunction(ids=>{const actual=[...document.querySelectorAll('.garden-bed[data-garden-habit="tab-items"] [data-garden-tree]')].map(n=>n.dataset.gardenItem);return JSON.stringify(actual)===JSON.stringify(ids);},changed.map(x=>x.id));
 assert.equal(await p.evaluate(()=>window.gardenDidNotReload),1);assert.equal(changed[1].id,'tab-keep');assert.ok(changed.every(x=>!['tab-rename','tab-delete'].includes(x.id)));assert.deepEqual(await bed(1).locator('.garden-tree-label').allTextContents(),changed.map(x=>x.name));
 await bEdit('tab-quant','دقائق','unitInput');assert.equal((await raw()).habits.find(h=>h.id==='tab-quant').unit,'دقائق');await open(2);await tree(2,-1).click();assert.match(await text(p.locator('#gardenHistoryRows')),/القيمة المسجّلة: ٣.*وحدة التسجيل وقتها غير مؤكّدة/);assert.doesNotMatch(await text(p.locator('#gardenHistoryRows')),/أكواب|دقائق/);await p.locator('#gardenHistoryBack').click();
 assert.deepEqual(await writes(),[]);
 log('other live tab actual editor saves reorder, rename, add/delete and change unit: A stays open and reads one persisted snapshot without changing A State; focus keys match both stable IDs after reorder, including search results; no writes or API calls by A during the foreground witness');
 const changedSaved=await raw();delete changedSaved.schemaVersion;changedSaved.habits[0].checks[Y]=['tab-A','tab-B'];
 const writeB=payload=>b.evaluate(({K,payload})=>localStorage.setItem(K,JSON.stringify(payload)),{K,payload});
 await writeB({...changedSaved,schemaVersion:999});await p.getByText('السجل المحفوظ غير متاح للعرض.',{exact:true}).waitFor();assert.equal(await p.locator('.garden-tree').count(),0);
 await writeB(changedSaved);await p.locator('.garden-bed[data-garden-habit="tab-order"] summary').waitFor();await open(0);assert.deepEqual([await count(0,0),await count(0,1)],[1,1]);
 await open(2);await tree(2,-1).click();assert.match(await text(p.locator('#gardenHistoryName')),/قياس قديم/);
 const malformed=structuredClone(changedSaved);malformed.habits.find(h=>h.id==='tab-quant').createdAt={toString:null,valueOf:null};
 await writeB(malformed);await p.getByText('في بيانات عادة محفوظة ما قدرنا نعرضها.',{exact:true}).waitFor();assert.equal(await bed(2).count(),0);
 assert.equal(await bed(0).count(),1);assert.equal(await bed(1).count(),1);assert.match(await text(p.locator('#gardenHistoryName')),/السجل غير متاح/);assert.equal(await p.locator('#gardenHistoryRows li').count(),0);
 await p.locator('#gardenHistoryBack').click();await writeB(changedSaved);await bed(2).waitFor();await open(2);await tree(2,-1).click();assert.match(await text(p.locator('#gardenHistoryRows')),/القيمة المسجّلة: ٣/);await p.locator('#gardenHistoryBack').click();
 log('valid → malformed → valid snapshot: malformed projected row is isolated; both valid neighbors stay visible, and stale tree/history/actions vanish until the record is valid again');
 await p.evaluate(()=>{HabitsApp.Storage._locked=true;HabitsApp.UI.renderGardenView();});assert.equal(await p.locator('.garden-tree').count(),0);await p.getByText('السجل المحفوظ غير متاح للعرض.',{exact:true}).waitFor();assert.deepEqual(await writes(),[]);
 log('missing schemaVersion keeps valid saved marks; newer-version or explicitly locked storage stays unavailable without any writes');
 assert.deepEqual(faults,[]);
 }finally{await browser.close();await new Promise(ok=>srv.close(ok));}
}
(async()=>{const arg=process.argv[2];for(const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']])if(!arg||arg===label)await verify(engine,label);})().catch(e=>{console.error(e);process.exitCode=1;});
