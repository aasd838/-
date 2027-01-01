const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const repo='/tmp/fresh',contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const {build}=require('/tmp/fresh/tests/_pins/runtime-1.0.36-paper.json');
const day=n=>new Date(Date.parse('2027-01-01T00:00:00Z')+n*86400000).toISOString().slice(0,10);
(async()=>{
 const srv=http.createServer((q,s)=>{const f=new URL(q.url,'http://x').pathname.replace(/^\/-\/?/,'')||'index.html';const p=path.join(repo,f);if(!fs.existsSync(p))return s.writeHead(404).end();s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p));});
 await new Promise(k=>srv.listen(0,'127.0.0.1',k));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:2600},locale:'ar',timezoneId:'Africa/Khartoum',deviceScaleFactor:1});
 const p=await ctx.newPage();await p.addInitScript(()=>{setInterval(()=>{document.querySelectorAll('.toast-close').forEach(b=>b.click());},600);});
 await p.clock.setFixedTime(new Date('2027-01-01T09:00:00Z'));
 await p.goto(url+'index.html');
 const mk=(id,name,sched,born)=>({id,name,hType:'normal',createdAt:Date.parse(born),schedule:sched,completions:{}});
 const habits=[mk('h0','قراءة',{type:'daily'},'2026-10-20T09:00:00+02:00'),
               mk('h1','رياضة',{type:'daily'},'2026-10-20T09:00:00+02:00'),
               mk('h2','ماء',{type:'daily'},'2026-10-20T09:00:00+02:00'),
               mk('h3','مراجعة',{type:'weekly',days:[5]},'2026-10-20T09:00:00+02:00'),
               mk('h4','جديد',{type:'daily'},'2026-12-27T09:00:00+02:00'),
               mk('h5','قديم',{type:'daily'},'2026-10-20T09:00:00+02:00')];
 for(let k=-40;k<=-1;k++){const d=new Date(Date.parse('2027-01-01T00:00:00Z')+k*86400000);const wd=d.getUTCDay();
   if(k%2===0) habits[0].completions[day(k)]='completed';
   if(k%3!==0) habits[1].completions[day(k)]='completed';
   if(wd===5) habits[3].completions[day(k)]='completed';
 }
 habits[0].identity='أقرأ كل يوم';
 habits[0].stack='٢٠ صفحة بعد الفجر';
 habits[0].tiny='صفحة واحدة';
 habits[0].reminders=['06:30'];
 habits[0].items=[{id:'i1',name:'ورد القرآن'},{id:'i2',name:'قراءة ٢٠ صفحة'},{id:'i3',name:'ملاحظة الفوائد'}];
 habits[0].checks={};habits[0].checks[day(-1)]=['i1','i2'];habits[0].checks[day(-2)]=['i1','i2','i3'];
 const life={};habits.forEach((h,i)=>{ if(i===5) return; life[h.id]={born:h.createdAt,schedules:[{from:'2026-10-20',value:h.schedule}]}; });
 await p.evaluate(([core,life])=>{localStorage.setItem('habitsProductionV2.v3',JSON.stringify(core));localStorage.setItem('habitsProductionV2.achievementEvents',JSON.stringify({life}));},[{schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}},life]);
 await p.goto(url);await p.waitForFunction(x=>window.__booted&&APP_BUILD===x,build);await p.waitForTimeout(900);
 await p.evaluate(()=>document.querySelectorAll('.toast-close').forEach(b=>b.click()));
 await p.locator('.habit-card-header').first().click();
 await p.waitForTimeout(800);
 await p.evaluate(()=>document.querySelectorAll('.toast-close').forEach(b=>b.click()));
 await p.waitForTimeout(200);
 await p.screenshot({path:'/downloads/daftar-detail.png',animations:'disabled'});
 const rows=await p.locator('#detailHistoryRows .recent-day-row').count();
 await p.locator('#detailHistoryRows .recent-day-row').nth(1).click();
 await p.waitForTimeout(300);
 const sel=await p.evaluate(()=>({label:document.querySelector('#detailDayLabel').textContent,state:document.querySelector('#detailDayState').textContent,back:!document.querySelector('#detailBackToday').hidden,ticks:[...document.querySelectorAll('#detailItems .check-item')].map(b=>b.getAttribute('aria-pressed')),note:document.querySelector('#journalInput').hidden,ro:document.querySelector('#detailNoteRead').hidden}));
 console.log('selected',JSON.stringify(sel),'rows',rows);
 await p.screenshot({path:'/downloads/daftar-pastday.png',animations:'disabled'});
 await p.locator('#detailBackToday').click(); await p.waitForTimeout(250);
 const back=await p.evaluate(()=>({label:document.querySelector('#detailDayLabel').textContent,noteVisible:!document.querySelector('#journalInput').hidden}));
 console.log('back',JSON.stringify(back));
 const m=await p.evaluate(()=>{const el=document.querySelector('#detailOverlay .modal');const cs=el?getComputedStyle(el):null;const t=document.querySelector('.modal-title');const h=document.querySelector('#heatmap');return {open:!!el, bg:cs&&cs.backgroundColor, titleFont:t&&getComputedStyle(t).fontFamily.slice(0,24), titleSize:t&&getComputedStyle(t).fontSize, cells:h?h.children.length:0};});
 console.log('detail',JSON.stringify(m));
 await b.close();srv.close();})();
