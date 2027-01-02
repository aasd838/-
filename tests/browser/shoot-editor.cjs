const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const repo='/tmp/fresh',types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const pin=JSON.parse(fs.readFileSync(repo+'/tests/_pins/runtime-1.0.36-paper.json','utf8'));const build=pin.build;
(async()=>{
 const srv=http.createServer((q,s)=>{const f=decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/^\/-\/?/,'')||'index.html';const p=path.join(repo,f);if(!fs.existsSync(p))return s.writeHead(404).end();s.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream','cache-control':'no-store'}).end(fs.readFileSync(p));});
 await new Promise(k=>srv.listen(0,'127.0.0.1',k));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:1600},locale:'ar',timezoneId:'Africa/Khartoum',deviceScaleFactor:1});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push((e.stack||e.message).slice(0,300)));p.on('console',m=>{if(m.type()==='error')errs.push('c:'+m.text().slice(0,100));});await p.addInitScript(()=>{setInterval(()=>{document.querySelectorAll('.toast-close').forEach(b=>b.click());},600);});
 await p.clock.setFixedTime(new Date('2027-01-01T09:00:00Z'));
 await p.goto(url+'index.html');
 const mk=(id,name,sched,born)=>({id,name,hType:'normal',createdAt:Date.parse(born),schedule:sched,completions:{}});
 const habits=[mk('h0','قراءة',{type:'daily'},'2026-10-20T09:00:00+02:00'),mk('h1','رياضة',{type:'daily'},'2026-10-20T09:00:00+02:00')];
 const life={};habits.forEach(h=>{life[h.id]={born:h.createdAt,schedules:[{from:'2026-10-20',value:h.schedule}]};});
 await p.evaluate(([core,life])=>{localStorage.setItem('habitsProductionV2.v3',JSON.stringify(core));localStorage.setItem('habitsProductionV2.achievementEvents',JSON.stringify({life}));},[{schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}},life]);
 await p.goto(url);await p.waitForFunction(x=>window.__booted&&APP_BUILD===x,build);await p.waitForTimeout(700);
 await p.evaluate(()=>document.querySelectorAll('.toast-close').forEach(b=>b.click()));
 // create form
 await p.evaluate(()=>HabitsApp.UI.openEditor(null));
 await p.waitForTimeout(600);
 await p.evaluate(()=>{const el=document.querySelector('#habitNameInput');el.value='قراءة ٢٠ دقيقة';el.dispatchEvent(new Event('input',{bubbles:true}));const m=document.querySelector('#habitMinutesInput');m.value='20';m.dispatchEvent(new Event('input',{bubbles:true}));});
 await p.locator('#scheduleSegmented [data-type="weekly"]').click();
 console.log('errs',JSON.stringify(errs.slice(0,3)));console.log('afterclick', JSON.stringify(await p.evaluate(()=>({type:HabitsApp.State.formDraft.scheduleType,grid:getComputedStyle(document.querySelector('#weeklyOptions')).display,open:document.querySelector('#frequencyDisclosure').open}))));
 await p.waitForSelector('#weeklyOptions',{state:'visible',timeout:5000});
 await p.waitForTimeout(400);
 for(const i of [0,2,4]){ await p.locator('#weekdayGrid button').nth(i).click({timeout:4000}).catch(e=>console.log('dayclick',i,e.message.slice(0,60))); }
 await p.waitForTimeout(500);
 const dbg=await p.evaluate(()=>({type:(document.querySelector('#scheduleSegmented .active')||{}).dataset?.type,days:document.querySelectorAll('#weekdayGrid .active').length,next:(document.querySelector('#editorNextDates')||{}).textContent}));
 console.log('weekly',JSON.stringify(dbg));
 await p.screenshot({path:'/downloads/editor-create-390.png',fullPage:true,animations:'disabled'});
 const m1=await p.evaluate(()=>({name:document.querySelector('#editorPreviewName').textContent,meta:document.querySelector('#editorPreviewMeta').textContent,fields:document.querySelectorAll('#editorOverlay .modal-section, #editorOverlay details').length,types:document.querySelectorAll('#habitTypeSegmented button').length}));
 console.log('create',JSON.stringify(m1));
 // edit form
 await p.evaluate(()=>HabitsApp.UI.closeEditor&&HabitsApp.UI.closeEditor());
 await p.waitForTimeout(300);
 await p.evaluate(()=>HabitsApp.UI.openEditor('h0'));
 await p.waitForTimeout(700);
 await p.screenshot({path:'/downloads/editor-edit-390.png',fullPage:true,animations:'disabled'});
 const m2=await p.evaluate(()=>({name:document.querySelector('#editorPreviewName').textContent,meta:document.querySelector('#editorPreviewMeta').textContent,del:!document.querySelector('#deleteSection').hidden&&getComputedStyle(document.querySelector('#deleteSection')).display!=='none'}));
 console.log('edit',JSON.stringify(m2));
 await b.close();srv.close();})();
