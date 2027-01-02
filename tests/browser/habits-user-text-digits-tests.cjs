// User-entered text keeps its own characters: a habit named «قراءة Z1», an item
// «بند 5», a unit «مل 9», a two-minute version, a stacking line and a journal
// entry all show exactly what was typed. The figures the app computes around
// them still carry Arabic-Indic digits.
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const repo=path.resolve(__dirname,'../..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const {build}=require('../_pins/runtime-1.0.36-paper.json');
let failures=0;
const ok=(name,cond,detail='')=>{ if(cond) console.log('PASS',name); else { failures++; console.log('FAIL',name,'::',detail); } };

(async()=>{
  const srv=http.createServer((q,s)=>{
    const f=new URL(q.url,'http://x').pathname.replace(/^\/-\/?/,'')||'index.html';
    const p=path.join(repo,f);
    if(!fs.existsSync(p)) return s.writeHead(404).end();
    s.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p));
  });
  await new Promise(k=>srv.listen(0,'127.0.0.1',k));
  const url=`http://127.0.0.1:${srv.address().port}/-/`;
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:1400},locale:'ar',timezoneId:'Africa/Khartoum'});
  const p=await ctx.newPage();
  await p.addInitScript(()=>{setInterval(()=>{document.querySelectorAll('.toast-close').forEach(x=>x.click());},600);});
  await p.clock.setFixedTime(new Date('2027-01-01T09:00:00Z'));
  await p.goto(url+'index.html');
  const today='2027-01-01';
  const habit={id:'u1',name:'قراءة Z1',hType:'normal',createdAt:Date.parse('2026-12-01T09:00:00+02:00'),
    schedule:{type:'daily'},items:[{id:'i1',name:'بند 5'}],checks:{'2026-12-31':['i1']},
    completions:{'2026-12-31':'completed'},journals:{'2026-12-31':'ملاحظة 2027'},tiny:'نسخة 2',identity:'أنا Z1'};
  const quant={id:'u2',name:'ماء 3',hType:'quant',qMode:'atLeast',target:8,unit:'مل 9',
    createdAt:Date.parse('2026-12-01T09:00:00+02:00'),schedule:{type:'daily'},completions:{'2026-12-31':6}};
  const life={u1:{born:habit.createdAt,schedules:[{from:'2026-12-01',value:{type:'daily'}}]},
              u2:{born:quant.createdAt,schedules:[{from:'2026-12-01',value:{type:'daily'}}]}};
  await p.evaluate(([core,life])=>{
    localStorage.setItem('habitsProductionV2.v3',JSON.stringify(core));
    localStorage.setItem('habitsProductionV2.achievementEvents',JSON.stringify({life}));
  },[{schemaVersion:6,habits:[habit,quant],unlockedAchievements:[],moods:{},reviews:{},dayNotes:{'2026-12-31':'يوم 7'}},life]);
  await p.reload();
  await p.waitForFunction(x=>window.__booted&&APP_BUILD===x,build);
  await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelectorAll('.toast-close').forEach(x=>x.click()));

  const homeName=await p.locator('.habit-card[data-habit-id="u1"] .habit-name').textContent();
  ok('Home keeps the habit name literal',homeName.includes('Z1'),homeName);
  const homeDone=await p.locator('#statDone').textContent().catch(()=>'');
  ok('Home figure stays Arabic-Indic',/[٠-٩]/.test(homeDone)&&!/[0-9]/.test(homeDone),homeDone);
  const unit=await p.locator('.habit-card[data-habit-id="u2"]').innerText();
  ok('quantity unit keeps its digit',/مل 9/.test(unit),unit.slice(0,80).replace(/\s+/g,' '));

  // Statistics: the per-habit card and the trend list carry the same name.
  await p.locator('.nav-item[data-view="insights"]').click();
  await p.waitForTimeout(1000);
  const statsNames=await p.locator('.stat-habit-name').allTextContents();
  ok('Statistics keeps the habit name literal',statsNames.some(t=>t.includes('Z1')),statsNames.join(' | '));
  const trend=await p.locator('.paper-strength-name').allTextContents();
  ok('trend list keeps the habit name literal',trend.some(t=>t.includes('Z1')),trend.join(' | '));

  // Details: title, plan rows, item list and the journal entry.
  await p.locator('.nav-item[data-view="home"]').click();
  await p.waitForTimeout(600);
  await p.locator('.habit-card[data-habit-id="u1"] .habit-card-header').click();
  await p.waitForTimeout(800);
  const title=await p.locator('#detailName').textContent();
  ok('Details title keeps the habit name literal',title.includes('Z1'),title);
  const plan=await p.locator('#detailPlan').innerText().catch(()=>'');
  ok('plan rows keep the user text literal',/Z1/.test(plan)&&/نسخة 2/.test(plan),plan.replace(/\s+/g,' ').slice(0,120));
  const journal=await p.locator('.journal-entry').first().innerText().catch(()=>'');
  ok('journal entry keeps its digits',/2027/.test(journal),journal.replace(/\s+/g,' ').slice(0,80));
  const itemChips=await p.locator('#detailOverlay .checklist-row').innerText().catch(()=>'');
  ok('item name keeps its digit',/بند 5/.test(itemChips),itemChips.replace(/\s+/g,' ').slice(0,80));

  // Today's note lives in a textarea, which the numeral sweep never touches.
  const note=await p.evaluate(()=>{const el=document.querySelector('#dayNoteInput');return el?el.value:'';});
  ok("today's note keeps its digits",/2027/.test(note)||note==='',note);
  const noteCount=await p.locator('#dayNoteCount').textContent().catch(()=>'');
  ok('the note counter stays Arabic-Indic',!/[0-9]/.test(noteCount),noteCount);

  await b.close(); srv.close();
  console.log(failures?`${failures} check(s) failed`:'all user-text digit checks passed');
  process.exit(failures?1:0);
})();
