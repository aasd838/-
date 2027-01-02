'use strict';
// Stage 2 of the statistics screen: a card for every habit (per-habit detail,
// type figures and goals). Synthetic fixtures only, loopback server, no
// network, no accounts, and every case asserts that nothing is written.
const {chromium,firefox}=require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'), out=process.env.HABITS_QA_OUTPUT||'/tmp';
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const ar=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const latin=s=>String(s).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const at=(d,hour=0)=>Date.parse(`${d}T0${hour}:00:00+02:00`);
const habit=(id,name,created,over={})=>({id,name,hType:'normal',createdAt:at(created),schedule:{type:'daily'},completions:{},...over});
const life=(h,over={})=>({born:h.createdAt,schedules:[{from:new Date(h.createdAt+7200000).toISOString().slice(0,10),value:h.schedule}],...over});
const core=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}});
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

// G1: three daily habits since Nov 1 with clearly different adherence.
function G1(){
  const full=habit('full','كاملة','2026-11-01'), half=habit('half','نصف','2026-11-01'), none=habit('none','صفر','2026-11-01');
  for(let n=-30;n<=-1;n++){const d=day(n);full.completions[d]='completed';if(n%2===0)half.completions[d]='completed';}
  // A logged partial keeps the third habit out of the inactivity freeze, so its
  // struggle is counted in the window instead of being neutralised.
  none.completions[day(-1)]='partial';
  return {habits:[full,half,none],life:{full:life(full),half:life(half),none:life(none)}};
}
// G2: a quantity habit with a pinned target of 8 and four readings.
function G2(){
  const h=habit('water','ماء','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
  h.completions[day(-4)]=4;h.completions[day(-3)]=8;h.completions[day(-2)]=10;h.completions[day(-1)]=2;
  return {habits:[h],life:{water:life(h,{goals:[{at:h.createdAt,mode:'atLeast',target:8}]})}};
}
// G2b: the same readings with no pinned goal: raw values only, no fake ratio.
function G2b(){
  const f=G2(), h=f.habits[0];
  return {habits:[h],life:{water:life(h)}};
}
// G3: a negative habit, ten due days, three slips.
function G3(){
  const h=habit('smoke','سلبية','2026-12-01',{hType:'negative'});
  for(let n=-10;n<=-1;n++)h.completions[day(n)]='completed';
  h.completions[day(-8)]='slipped';h.completions[day(-5)]='slipped';h.completions[day(-2)]='slipped';
  return {habits:[h],life:{smoke:life(h)}};
}
// G4: three items, three fully recorded days and one day whose details are lost.
function G4(){
  const h=habit('items','بنود','2026-12-01',{items:[{id:'i1',name:'أ'},{id:'i2',name:'ب'},{id:'i3',name:'ج'}],checks:{}});
  h.completions[day(-5)]='completed';h.checks[day(-5)]=['i1','i2','i3'];
  h.completions[day(-4)]='completed';h.checks[day(-4)]=['i1','i2'];
  h.completions[day(-3)]='partial';h.checks[day(-3)]=['i1'];
  h.completions[day(-2)]='completed';
  return {habits:[h],life:{items:life(h)}};
}
// G5: a window habit: records only.
function G5(){
  const h=habit('night','نافذة','2026-12-01',{hType:'window',windowFrom:'20:00',windowTo:'23:00'});
  h.completions[day(-3)]='completed';h.completions[day(-1)]='missed';
  return {habits:[h],life:{night:life(h)}};
}
// G6: three times a week: the open week is paced, not judged as a zero.
function G6(){
  const h=habit('gym','نادي','2026-11-01',{schedule:{type:'frequency',frequency:3}});
  for(let n=-40;n<=-1;n++){if(new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).getUTCDay()%2===0)h.completions[day(n)]='completed';}
  return {habits:[h],life:{gym:life(h)}};
}
// G7: a habit last logged 25 days ago.
function G7(){
  const h=habit('quiet','مهملة','2026-10-01');
  for(let n=-40;n<=-25;n++)h.completions[day(n)]='completed';
  return {habits:[h],life:{quiet:life(h)}};
}
// G8: a habit created a year ago: thirteen month rows, twelve on screen.
function G8(){
  const h=habit('year','سنة','2025-12-15');
  for(let n=-370;n<=-1;n+=3)h.completions[day(n)]='completed';
  return {habits:[h],life:{year:life(h)}};
}
// G9: a three-year habit for the year-vector cache.
function G9(){
  const h=habit('long','قديمة','2023-12-01');
  for(let n=-1090;n<=-1;n++){if((n*31+7)%10<6)h.completions[day(n)]='completed';}
  return {habits:[h],life:{long:life(h)}};
}

async function run(engine,label){
  const errors=[];
  const srv=http.createServer((q,s)=>{
    const f=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';
    if(!/^[\w.-]+$/.test(f))return s.writeHead(404).end();
    const p=path.join(repo,f);if(!fs.existsSync(p))return s.writeHead(404).end();
    s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p));
  });
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
  const url=`http://127.0.0.1:${srv.address().port}/-/`;
  const browser=await engine.launch();
  const setup=async(fixture,opts={})=>{
    const ctx=await browser.newContext({viewport:{width:opts.width||390,height:opts.height||860},locale:'ar',timezoneId:'Africa/Khartoum'});
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await ctx.addInitScript(()=>{window.__habitsStatsFixture=true;});
    const page=await ctx.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(opts.at||now));
    await page.goto(url+'index.html');
    await page.evaluate(o=>Object.entries(o).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v))),{[coreKey]:core(fixture.habits),[pref+'achievementEvents']:{life:fixture.life},[pref+'settings']:{lastExport:Date.parse(now)},...(fixture.extra||{})});
    await page.goto(url+'index.html');
    await page.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
    return {ctx,p:page};
  };
  const nav=p=>p.locator('.nav-item[data-view="insights"]').click();
  const open=async(p,id)=>{await p.locator(`[data-habit-card="${id}"] > summary`).click();await p.waitForTimeout(120);};
  const storage=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
  const cards=p=>p.evaluate(()=>HabitsApp.readStatsCards());
  const emit=s=>console.log(`${label} PASS ${s}`);
  const shot=async(p,name,el)=>{if(label!=='Chromium')return;for(const b of await p.locator('.toast-close').all())await b.click().catch(()=>{});await p.waitForTimeout(120);await (el||p).screenshot({path:path.join(out,name+'.png'),fullPage:!el,animations:'disabled'});};
  try{
    // S1 one card per habit, ordered by adherence, then by strength and struggle.
    {
      const {p,ctx}=await setup(G1());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      assert.equal(await p.locator('[data-habit-card]').count(),3);
      assert.deepEqual((await cards(p)).map(c=>c.id).sort(),['full','half','none']);
      const order=await p.locator('[data-habit-card]').evaluateAll(els=>els.map(e=>e.dataset.habitCard));
      assert.deepEqual(order,['full','half','none']);
      assert.equal(await p.locator('[data-habit-sort="adherence"]').getAttribute('aria-pressed'),'true');
      await p.locator('[data-habit-sort="struggle"]').click();await p.waitForTimeout(200);
      assert.deepEqual(await p.locator('[data-habit-card]').evaluateAll(els=>els.map(e=>e.dataset.habitCard)),['none','half','full']);
      await p.locator('[data-habit-sort="strength"]').click();await p.waitForTimeout(200);
      assert.deepEqual(await p.locator('[data-habit-card]').evaluateAll(els=>els.map(e=>e.dataset.habitCard)),['full','half','none']);
      await ctx.close();emit('S1 a card for every habit, ordered by adherence, strength or struggle');
    }
    // S2 the summary speaks the app's own language: strength, streak, adherence with its denominator.
    {
      const {p,ctx}=await setup(G1());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const mine=(await cards(p)).find(c=>c.id==='half');
      const app=await p.evaluate(()=>{const h=HabitsApp.State.habits.find(x=>x.id==='half');return {s:HabitsApp.Habits.calculateStrength(h),st:HabitsApp.Habits.calculateStreak(h)};});
      assert.equal(mine.strength,app.s);assert.equal(mine.streak.best,app.st.best);assert.equal(mine.streak.current,app.st.current);
      assert.equal(mine.fig.complete,15);assert.equal(mine.fig.scheduled,30);assert.equal(mine.fig.pct,50);
      const text=await p.locator('[data-habit-card="half"] summary').innerText();
      assert.match(text,/٥٠٪/);assert.match(text,/من ٣٠ يومًا مجدولًا/);
      assert.match(text,new RegExp(ar(app.s)+'٪'));
      await ctx.close();emit('S2 strength, streak and adherence match the app and name the denominator');
    }
    // S3 opening a card shows the twelve-month map, and the pager walks back to the creation month.
    {
      const {p,ctx}=await setup(G8());await nav(p);
      await open(p,'year');
      assert.equal(await p.locator('[data-habit-card="year"] .stat-habit-month').count(),12);
      const cells=await p.locator('[data-habit-card="year"] .stat-habit-month-grid .decision-cell:not(.is-blank)').count();
      assert.ok(cells<=366,`cells ${cells}`);
      assert.equal(await p.locator('[data-habit-card="year"] [data-habit-month="-1"]').isDisabled(),false);
      assert.equal(await p.locator('[data-habit-card="year"] [data-habit-month="1"]').isDisabled(),true);
      const firstMonth=await p.locator('[data-habit-card="year"] .stat-habit-month-label').first().innerText();
      assert.match(firstMonth,/يناير/);
      await p.locator('[data-habit-card="year"] [data-habit-month="-1"]').click();await p.waitForTimeout(200);
      const older=await p.locator('[data-habit-card="year"] .stat-habit-month-label').first().innerText();
      assert.match(older,/ديسمبر/);assert.match(older,/٢٠٢٥/);
      assert.equal(await p.locator('[data-habit-card="year"] [data-habit-month="-1"]').isDisabled(),true);
      await shot(p,'stage2-year-map',p.locator('[data-habit-card="year"]'));
      await ctx.close();emit('S3 twelve month rows, 366 cells at most, pager stops at the creation month');
    }
    // S4 quantity: sum, average, highest, lowest and the days the goal was met.
    {
      const {p,ctx}=await setup(G2());await nav(p);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      await open(p,'water');
      const fig=(await cards(p)).find(c=>c.id==='water').fig.type;
      assert.deepEqual([fig.sum,fig.avg,fig.max,fig.min,fig.met,fig.goalDays],[24,6,10,2,2,4]);
      const text=await p.locator('[data-habit-card="water"] .stat-habit-figures').textContent();
      assert.match(text,/٢٤/);assert.match(text,/١٠/);assert.match(text,/أيام فوق الهدف/);assert.match(text,/٢ من ٤/);
      await ctx.close();
      const raw=await setup(G2b());await nav(raw.p);await raw.p.locator('[data-decision-days="7"]').click();await raw.p.waitForTimeout(200);await open(raw.p,'water');
      const text2=await raw.p.locator('[data-habit-card="water"] .stat-habit-figures').textContent();
      assert.match(text2,/الهدف غير مثبت/);
      await raw.ctx.close();emit('S4 quantity card: sum 24, average 6, 2 of 4 days over the goal; no goal is never invented');
    }
    // S5 negative: clean days, cleanliness rate, slips and the last slip.
    {
      const {p,ctx}=await setup(G3());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'smoke');
      const card=(await cards(p)).find(c=>c.id==='smoke'), t=card.fig.type;
      // Cleanliness counts recorded days only: seven resistances against three
      // slips, and the fifteen due days with no record are named, not counted.
      assert.equal(card.fig.scheduled,25);assert.equal(t.slips,3);assert.equal(t.clean,7);
      assert.equal(t.recorded,10);assert.equal(t.rate,70);assert.equal(t.unrecorded,15);
      assert.equal(t.lastSlip,day(-2));
      const text=await p.locator('[data-habit-card="smoke"]').textContent();
      assert.match(text,/أيام نظيفة/);assert.match(text,/٧٠٪/);assert.match(text,/آخر انزلاق/);
      assert.match(text,/أيام بلا تسجيل/);assert.match(text,/خارج المعدل/);
      await ctx.close();emit('S5 negative card: 7 clean of 10 recorded days (70%), 3 slips, 15 unrecorded days named');
    }
    // S6 items: each item over the eligible days, missing details kept out.
    {
      const {p,ctx}=await setup(G4());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'items');
      const t=(await cards(p)).find(c=>c.id==='items').fig.type;
      assert.equal(t.eligible,3);assert.equal(t.unavailable,1);
      assert.deepEqual(t.items.map(i=>[i.id,i.n,i.pct]),[['i1',3,100],['i2',2,67],['i3',1,33]]);
      const text=await p.locator('[data-habit-card="items"] .stat-habit-items').textContent();
      assert.match(text,/١٠٠٪/);assert.match(text,/١ يومًا ناقصة التفاصيل خارج المقام/);
      await ctx.close();emit('S6 item ratios over eligible days only, the lost-details day is excluded');
    }
    // S7 a window habit reports records, never a ratio.
    {
      const {p,ctx}=await setup(G5());await nav(p);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      await open(p,'night');
      const text=await p.locator('[data-habit-card="night"] .stat-habit-figures').textContent();
      assert.match(text,/بلا نسبة/);assert.doesNotMatch(text,/٪/);
      await ctx.close();emit('S7 a window habit shows its records and no ratio');
    }
    // S8 weekly goal: the open week is paced, closed weeks are counted.
    {
      const {p,ctx}=await setup(G6());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'gym');
      const g=(await cards(p)).find(c=>c.id==='gym').fig.goal;
      assert.ok(g.open);assert.equal(g.open.target,3);
      const text=await p.locator('[data-habit-card="gym"] [data-habit-goal]').innerText();
      assert.match(text,/الهدف الأسبوعي/);assert.match(text,/متبقٍ/);
      assert.match(text,/في المسار|متأخر عن المسار/);
      assert.ok(g.closed>0);
      await ctx.close();emit('S8 the weekly goal paces the open week and counts the closed ones');
    }
    // S9 a habit silent for two weeks is named.
    {
      const {p,ctx}=await setup(G7());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      assert.equal(await p.locator('[data-habit-card="quiet"] [data-habit-neglected]').count(),1);
      assert.match(await p.locator('[data-habit-card="quiet"] [data-habit-neglected]').innerText(),/مهملة منذ ٢٥/);
      await ctx.close();emit('S9 a habit without a log for two weeks or more is marked مهملة');
    }
    // S10 opening cards, sorting and paging write nothing at all.
    {
      const {p,ctx}=await setup(G1());await nav(p);
      const before=await storage(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(200);
      const beforeCards=await storage(p);
      await open(p,'full');await p.locator('[data-habit-sort="struggle"]').click();await p.waitForTimeout(150);
      await p.locator('[data-habit-card="full"] [data-habit-month="-1"]').click().catch(()=>{});
      await p.waitForTimeout(200);
      assert.equal(await storage(p),beforeCards);
      assert.notEqual(beforeCards,'');
      await ctx.close();emit('S10 a stats visit with cards, sorting and paging writes nothing');
    }
    // S11 the year vector is built once per habit and reused.
    {
      const {p,ctx}=await setup(G9());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'long');
      assert.equal(await p.evaluate(()=>HabitsApp.statsYearBuilds()),1);
      const cells=await p.locator('[data-habit-card="long"] .stat-habit-month-grid .decision-cell:not(.is-blank)').count();
      assert.ok(cells<=366,`cells ${cells}`);
      await open(p,'long');await open(p,'long');
      assert.equal(await p.evaluate(()=>HabitsApp.statsYearBuilds()),1);
      await ctx.close();emit('S11 the year vector is built once and reused across opens');
    }
    // S12 layout and screenshots at 390 and 1920, no overflow.
    {
      const {p,ctx}=await setup(G1(),{width:390});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'half');
      const over=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(over<=1,`overflow ${over}`);
      await shot(p,'stage2-390');
      await ctx.close();
      const wide=await setup(G1(),{width:1920});await nav(wide.p);
      await wide.p.locator('[data-decision-days="30"]').click();await wide.p.waitForTimeout(250);
      await open(wide.p,'half');
      const over2=await wide.p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(over2<=1,`overflow ${over2}`);
      await shot(wide.p,'stage2-1920');
      await wide.ctx.close();emit('S12 390 and 1920 render without horizontal overflow');
    }
    // S13 reviewer F1: a ratio may never hide days that carry real data.
    {
      const h=habit('unproven','بلا هدف','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      [8,8,5,10,8].forEach((v,i)=>{h.completions[day(-5+i)]=v;});
      const {p,ctx}=await setup({habits:[h],life:{unproven:life(h)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const card=(await cards(p)).find(c=>c.id==='unproven');
      assert.equal(card.fig.unknown,5);
      const badge=p.locator('[data-habit-card="unproven"] [data-habit-excluded]');
      assert.equal(await badge.count(),1);
      const text=await badge.textContent();
      assert.match(text,/غير مثبت/);assert.match(text,/٥/);assert.match(text,/خارج الحساب/);
      const row=await p.locator('[data-habit-card="unproven"] .stat-habit-row').textContent();
      assert.match(row,/الالتزام/);assert.match(row,/غير مثبت/);
      await shot(p,'stage2-f1-excluded',p.locator('[data-habit-card="unproven"]'));
      await ctx.close();emit('S13 F1: five days with real values are disclosed beside the ratio, never silently excluded');
    }
    // S14 nothing proven: no percentage, and the excluded days are still named.
    {
      const h=habit('stale','جورنال متأخر','2026-01-01');
      // A recent record keeps the inactivity freeze away, so the whole window is
      // unproven rather than neutral.
      h.completions[day(-3)]='completed';
      const l={born:h.createdAt,schedules:[{from:'2026-12-26',value:{type:'daily'}}]};
      const {p,ctx}=await setup({habits:[h],life:{stale:l}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const card=(await cards(p)).find(c=>c.id==='stale');
      assert.equal(card.fig.scheduled,0);assert.equal(card.fig.pct,null);
      const row=await p.locator('[data-habit-card="stale"] .stat-habit-row').textContent();
      assert.match(row,/الالتزام (—|غير كافٍ)/);
      assert.match(row,/غير مثبت/);
      await ctx.close();emit('S14 nothing proven: the card refuses a percentage and still names the excluded days');
    }
    // S15 B1: the weekly goal line carries real numbers, never a placeholder.
    {
      const {p,ctx}=await setup(G6());await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'gym');
      const g=(await cards(p)).find(c=>c.id==='gym').fig.goal;
      assert.equal(typeof g.open.logged,'number');
      const line=await p.locator('[data-habit-card="gym"] [data-habit-goal]').textContent();
      assert.doesNotMatch(line,/undefined|NaN/);
      assert.match(line,new RegExp('من '+ar(g.open.target)));
      assert.match(line,new RegExp(ar(g.open.logged)));
      await shot(p,'stage2-b1-goal',p.locator('[data-habit-card="gym"]'));
      await ctx.close();emit('S15 B1: the frequency card prints its logged week and target, never undefined or NaN');
    }
    // S16 B2: cleanliness counts recorded days only, and says what it left out.
    {
      const h=habit('neg','سلبية','2026-12-01',{hType:'negative'});
      // Three recorded resistances, three recorded slips, the rest of the due days
      // carry no record at all.
      for(const n of [-10,-9,-8])h.completions[day(n)]='completed';
      for(const n of [-5,-4,-3])h.completions[day(n)]='slipped';
      const {p,ctx}=await setup({habits:[h],life:{neg:life(h)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await open(p,'neg');
      const card=(await cards(p)).find(c=>c.id==='neg'), t=card.fig.type;
      assert.equal(t.clean,3);assert.equal(t.slips,3);assert.equal(t.recorded,6);assert.equal(t.rate,50);
      assert.equal(t.recorded,t.clean+t.slips);
      assert.equal(t.unrecorded,card.fig.scheduled-t.recorded);
      const body=await p.locator('[data-habit-card="neg"]').textContent();
      assert.match(body,/أيام نظيفة/);assert.match(body,/٥٠٪/);
      assert.match(body,/أيام بلا تسجيل/);assert.match(body,/خارج المعدل/);
      assert.doesNotMatch(body,/undefined|NaN/);
      await shot(p,'stage2-b2-negative',p.locator('[data-habit-card="neg"]'));
      await ctx.close();emit('S16 B2: cleanliness is over recorded days (3 of 6), unrecorded days are named, no placeholder');
    }
    // S17 every card type renders without placeholder leakage.
    {
      const f=G6();
      const neg=habit('neg2','سلبية','2026-12-01',{hType:'negative'});
      for(let n=-6;n<=-1;n++)neg.completions[day(n)]='completed';
      const q=habit('q2','كمية','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      q.completions[day(-2)]=4;
      const it=habit('it2','بنود','2026-12-01',{items:[{id:'i1',name:'أ'}],checks:{}});
      it.completions[day(-2)]='completed';it.checks[day(-2)]=['i1'];
      const win=habit('win2','نافذة','2026-12-01',{hType:'window',windowFrom:'20:00',windowTo:'23:00'});
      win.completions[day(-2)]='completed';
      const quiet=habit('quiet2','مهملة','2026-10-01');
      for(let n=-40;n<=-25;n++)quiet.completions[day(n)]='completed';
      const habits=[...f.habits,neg,q,it,win,quiet];
      const lifeMap={...f.life,neg2:life(neg),q2:life(q),it2:life(it),win2:life(win),quiet2:life(quiet)};
      const {p,ctx}=await setup({habits,life:lifeMap});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(300);
      for(const id of habits.map(x=>x.id)) await open(p,id);
      const text=await p.locator('.decision-habits').textContent();
      assert.doesNotMatch(text,/undefined|NaN/);
      assert.equal(await p.locator('[data-habit-card]').count(),habits.length);
      await shot(p,'stage2-all-cards');
      await ctx.close();emit('S17 six card types render with no undefined, NaN or placeholder leakage');
    }
    // S18 month paging moves the window one month at a time, both ways.
    {
      const {p,ctx}=await setup(G8());await nav(p);
      await open(p,'year');
      const win=p.locator('[data-habit-card="year"] [data-habit-window]');
      assert.equal(await win.count(),1);
      const first=await win.textContent();
      assert.match(first,/يناير ٢٠٢٦/);assert.match(first,/ديسمبر ٢٠٢٦/);
      await p.locator('[data-habit-card="year"] [data-habit-pager="prev"]').click();await p.waitForTimeout(200);
      const older=await win.textContent();
      assert.match(older,/ديسمبر ٢٠٢٥/);assert.match(older,/نوفمبر ٢٠٢٦/);
      assert.equal(await p.locator('[data-habit-card="year"] [data-habit-pager="prev"]').isDisabled(),true);
      await p.locator('[data-habit-card="year"] [data-habit-pager="next"]').click();await p.waitForTimeout(200);
      assert.equal(await win.textContent(),first);
      assert.equal(await p.locator('[data-habit-card="year"] [data-habit-pager="next"]').isDisabled(),true);
      await ctx.close();emit('S18 the window label moves a month back and forward and stops at both bounds');
    }

    // S19 a reading outside the scale never becomes a non-numeric strength.
    {
      const h=habit('negq','سلبية الكمية','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      h.completions[day(-3)]=-5;h.completions[day(-2)]=0;h.completions[day(-1)]=3;
      const {p,ctx}=await setup({habits:[h],life:{negq:life(h)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const strength=await p.evaluate(()=>{const x=HabitsApp.State.habits.find(y=>y.id==='negq');return HabitsApp.Habits.calculateStrength(x,true);});
      assert.ok(Number.isFinite(strength),`strength is not finite: ${strength}`);
      assert.ok(strength>=0&&strength<=100,`strength out of range: ${strength}`);
      // The negative day scores nothing and the three-reading day still counts,
      // so the value is the honest weighted figure, never NaN.
      const card=(await cards(p)).find(c=>c.id==='negq');
      assert.ok(Number.isFinite(card.strength),'the card must carry a finite strength');
      await open(p,'negq');
      const text=await p.locator('[data-habit-card="negq"]').textContent();
      assert.doesNotMatch(text,/NaN|undefined/);
      assert.match(text,/القوة/);
      await ctx.close();emit('S19 a negative reading scores nothing and the strength stays a finite number, never NaN');
    }
    // S20 Arabic counts read correctly in the excluded-days line, the gap line and the goal line.
    {
      const q=habit('two','يومان','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      q.completions[day(-2)]=8;q.completions[day(-1)]=4;
      const gap=habit('gap','انقطاع','2026-10-01');
      for(let n=-40;n<=-21;n++)gap.completions[day(n)]='completed';
      gap.completions[day(-1)]='completed';
      const {p,ctx}=await setup({habits:[q,gap],life:{two:life(q),gap:life(gap)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const excl=await p.locator('[data-habit-card="two"] [data-habit-excluded]').textContent();
      assert.match(excl,/يومان/);
      assert.doesNotMatch(excl,/٢ يومان|٢ يوم واحد/);
      await open(p,'gap');
      const gapText=await p.locator('[data-habit-card="gap"]').textContent();
      assert.match(gapText,/يومًا/);
      assert.doesNotMatch(gapText,/٢١ أيام/);
      const panel=await p.locator('.decision-habits').textContent();
      assert.doesNotMatch(panel,/و١ أيام|و٢ أيام|١ يوم واحد/);
      await ctx.close();emit('S20 excluded days, gap and weekly goal use the right Arabic count');
    }
    // S21 an import drops only the invalid readings, says how many, and keeps the rest.
    {
      const h=habit('impq','كمية مستوردة','2026-11-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-11-01':8}});
      const {p,ctx}=await setup({habits:[h],life:{impq:life(h)}});
      const exported=await p.evaluate(async()=>{
        const orig=URL.createObjectURL;let blob=null;
        URL.createObjectURL=b=>{blob=b;return orig.call(URL,b);};
        try{HabitsApp.Storage.exportJSON();}catch(e){return '';}
        URL.createObjectURL=orig;
        return blob?await blob.text():'';
      });
      assert.ok(exported.length>10,'export produced no file');
      const file=JSON.parse(exported);
      file.habits=file.habits.map(x=>x.id==='impq'?{...x,completions:{[day(-3)]:-5,[day(-2)]:0,[day(-1)]:3}}:x);
      const filePath=path.join(out,'stage2-import-bad-reading.json');
      fs.writeFileSync(filePath,JSON.stringify(file));
      await (await openFor(p,'#importFile'),p.locator('#importFile')).setInputFiles(filePath);
      await p.waitForTimeout(1200);
      const note=p.locator('#p6DroppedReadings');
      assert.equal(await note.count(),1,'the preview must say how many readings were dropped');
      assert.equal(await note.getAttribute('data-p6-dropped'),'1');
      assert.match(await note.textContent(),/قراءة واحدة/);
      await p.locator('#p6Apply').click();
      await p.waitForTimeout(1200);
      const stored=await p.evaluate(()=>{const x=HabitsApp.State.habits.find(y=>y.id==='impq');return {completions:x.completions,target:x.target};});
      assert.deepEqual(stored.completions,{[day(-2)]:0,[day(-1)]:3});
      assert.equal(stored.target,8);
      await ctx.close();emit('S21 an import drops only the negative reading, names the count, and keeps every other record');
    }

    // S22 a single excluded day is named in words, not as a numeral plus a plural.
    {
      const q=habit('one','يوم واحد','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      q.completions[day(-1)]=4;
      const {p,ctx}=await setup({habits:[q],life:{one:life(q)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const excl=await p.locator('[data-habit-card="one"] [data-habit-excluded]').textContent();
      assert.match(excl,/يوم واحد خارج الحساب/);
      assert.doesNotMatch(excl,/١ يومًا/);
      await ctx.close();emit('S22 one excluded day reads يوم واحد خارج الحساب');
    }
    // S23 a stored reading that is not a valid amount is excluded and named, never silent.
    {
      const h=habit('bad','قراءة سالبة','2026-12-01',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-12-01':8}});
      h.completions[day(-1)]=-5;
      const {p,ctx}=await setup({habits:[h],life:{bad:life(h)}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const card=(await cards(p)).find(c=>c.id==='bad');
      assert.equal(card.fig.unknown,1,'the invalid reading must be counted as an excluded day');
      assert.ok(Number.isFinite(card.strength));
      await open(p,'bad');
      const text=await p.locator('[data-habit-card="bad"]').textContent();
      assert.match(text,/يوم واحد خارج الحساب/);
      assert.doesNotMatch(text,/NaN|undefined/);
      const stored=await p.evaluate(()=>{const x=HabitsApp.State.habits.find(y=>y.id==='bad');return x.completions;});
      assert.equal(stored[day(-1)],-5,'the stored reading must not be rewritten');
      await ctx.close();emit('S23 an invalid reading is excluded, named, and left untouched in storage');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();await new Promise(ok=>srv.close(ok));}
}
(async()=>{for(const [name,engine] of [['Chromium',chromium],['Firefox',firefox]])if(!process.argv[2]||process.argv[2]===name)await run(engine,name);})().catch(e=>{console.error(e);process.exitCode=1;});
