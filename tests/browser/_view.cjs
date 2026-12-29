'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=path.resolve(__dirname,'../..');
const {build}=require('../_pins/runtime-1.0.25-stats-phase1.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const daily={type:'daily'};
const created=Date.parse('2026-10-01T00:00:00+02:00');
const h1={id:'read',name:'قراءة',hType:'normal',createdAt:created,schedule:daily,completions:{}};
const h2={id:'walk',name:'مشي',hType:'normal',createdAt:created,schedule:daily,completions:{}};
for(let n=-30;n<=-1;n++){const d=day(n);if(d!=='2026-12-10'&&d!=='2026-12-20')h1.completions[d]='completed';}
for(let n=-25;n<=-11;n++)h2.completions[day(n)]='completed';
const life=r=>({born:r.createdAt,schedules:[{from:'2026-10-01',value:daily}]});
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
(async()=>{
 const srv=http.createServer((q,s)=>{const f=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(!/^[\w.-]+$/.test(f))return s.writeHead(404).end();const p=path.join(repo,f);if(!fs.existsSync(p))return s.writeHead(404).end();s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain'}).end(fs.readFileSync(p));});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:390,height:860},locale:'ar',timezoneId:'Africa/Khartoum'});
 await ctx.addInitScript(()=>{window.__habitsStatsFixture=true;});
 const page=await ctx.newPage();page.on('pageerror',e=>console.log('ERR',e.message));
 await page.clock.setFixedTime(new Date(now));
 await page.goto(url+'index.html');
 await page.evaluate(o=>Object.entries(o).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v))),{[coreKey]:{schemaVersion:6,habits:[h1,h2],unlockedAchievements:[],moods:{},reviews:{}},[pref+'achievementEvents']:{life:{read:life(h1),walk:life(h2)}}});
 await page.goto(url+'index.html');await page.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
 await page.locator('.nav-item[data-view="insights"]').click();await page.locator('[data-decision-days="30"]').click();await page.waitForTimeout(400);
 console.log(JSON.stringify(await page.evaluate(()=>{
   const q=s=>document.querySelector(s);
   const box=s=>{const e=q(s);return e?{y:Math.round(e.getBoundingClientRect().top+scrollY),h:Math.round(e.getBoundingClientRect().height)}:null;};
   return {scrollY,docH:document.documentElement.scrollHeight,bodyH:document.body.scrollHeight,otherH:q('#otherView')?.scrollHeight,
     summary:box('.decision-summary'),dist:box('.decision-dist'),legend:box('.decision-legend'),chart:box('.decision-chart'),weekly:box('.decision-weekly-slot'),detail:box('.decision-detail-card'),
     counts:[...document.querySelectorAll('[data-decision-count]')].map(e=>e.textContent),distText:q('.decision-dist-key')?.innerText.replace(/\n/g,' | ')};
 })));
 await page.locator('.decision-summary').screenshot({path:'/downloads/stage1/summary-390.png'});
 await page.locator('.decision-dist').screenshot({path:'/downloads/stage1/dist-390.png'});
 await page.evaluate(()=>window.scrollTo(0,1000));await page.waitForTimeout(200);
 await page.screenshot({path:'/downloads/stage1/view-mid-390.png'});
 await browser.close();srv.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
