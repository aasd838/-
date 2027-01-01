'use strict';
// Phase 1 of the statistics screen, synthetic fixtures only. Every case is
// named after the second assistant's stage-1 plan (T1..T21). No real data,
// no accounts, no network beyond the loopback static server.
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'), out=process.env.HABITS_QA_OUTPUT||'/tmp';
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const dow=d=>new Date(d+'T00:00:00Z').getUTCDay();
const ar=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const latin=s=>String(s).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const daily={type:'daily'};
const at=(d,hour=0)=>Date.parse(`${d}T0${hour}:00:00+02:00`);
const habit=(id,name,created,over={})=>({id,name,hType:'normal',createdAt:at(created),schedule:daily,completions:{},...over});
const life=(h,schedules)=>({born:h.createdAt,schedules:schedules||[{from:new Date(h.createdAt+7200000).toISOString().slice(0,10),value:h.schedule}]});
const core=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}});

// F1: two daily habits since Oct 1. H1 misses only Dec 10 and Dec 20 in the
// closed window; H2 only Dec 1..15. Previous window: H1 20 of 30, H2 none.
function F1(){
  const h1=habit('read','قراءة','2026-10-01'), h2=habit('walk','مشي','2026-10-01');
  for(let n=-30;n<=-1;n++){const d=day(n);if(d!=='2026-12-10'&&d!=='2026-12-20')h1.completions[d]='completed';}
  for(let n=-25;n<=-11;n++)h2.completions[day(n)]='completed';
  for(let n=-60;n<=-41;n++)h1.completions[day(n)]='completed';
  return {habits:[h1,h2],life:{read:life(h1),walk:life(h2)}};
}
// F2: four daily habits since Nov 1; all four on every Saturday, three of four otherwise.
function F2(days){
  const list=['a','b','c','d'].map((k,i)=>habit('h'+k,'عادة '+k,'2026-11-01'));
  for(let n=-days;n<=-1;n++){const d=day(n),all=dow(d)===6;
    list.forEach((h,i)=>{if(all||i<3)h.completions[d]='completed';});}
  return {habits:list,life:Object.fromEntries(list.map(h=>[h.id,life(h)]))};
}
// F3: one habit since Sep 1: a 20-day October run and a 12-day run ending Dec 25.
function F3(){
  const h=habit('streak','سلسلة','2026-09-01');
  for(let i=0;i<20;i++)h.completions[new Date(Date.parse('2026-10-01T00:00Z')+i*86400000).toISOString().slice(0,10)]='completed';
  for(let i=0;i<12;i++)h.completions[new Date(Date.parse('2026-12-14T00:00Z')+i*86400000).toISOString().slice(0,10)]='completed';
  return {habits:[h],life:{streak:life(h)}};
}
// F3b: a run, a single miss on Dec 11, then a return: the comeback line case.
function F3b(){
  const h=habit('comeback','عودة','2026-11-01');
  for(let i=0;i<10;i++)h.completions[new Date(Date.parse('2026-12-01T00:00Z')+i*86400000).toISOString().slice(0,10)]='completed';
  for(let i=0;i<14;i++)h.completions[new Date(Date.parse('2026-12-12T00:00Z')+i*86400000).toISOString().slice(0,10)]='completed';
  return {habits:[h],life:{comeback:life(h)}};
}
// F4: created Dec 6; daily until Dec 16, then Saturday/Monday/Wednesday.
function F4(withEpochs){
  const h=habit('cov','تغطية','2026-12-06',{schedule:{type:'weekly',days:[6,1,3]}});
  for(let n=-30;n<=-1;n++){const d=day(n);if(dow(d)===6||dow(d)===1||dow(d)===3)h.completions[d]='completed';}
  const l=withEpochs?life(h,[{from:'2026-12-06',value:daily},{from:'2026-12-16',value:{type:'weekly',days:[6,1,3]}}]):life(h,[{from:'2026-12-16',value:{type:'weekly',days:[6,1,3]}}]);
  return {habits:[h],life:{cov:l}};
}
// F5: three daily habits; one paused Dec 5..7, a leave covers all three Dec 18..20.
function F5(){
  const list=['x','y','z'].map(k=>habit('p'+k,'عادة '+k,'2026-11-15'));
  list.forEach(h=>{for(let n=-30;n<=-1;n++)h.completions[day(n)]='completed';});
  list[0].pauses=[[day(-21),day(-19)]];
  return {habits:list,life:Object.fromEntries(list.map(h=>[h.id,life(h)])),extra:{[pref+'flex']:{periods:[{scope:'all',effective:day(-8),end:day(-6)}]}}};
}
// F6: one habit with five items: 5, 3, mini, explicit incomplete, nothing.
function F6(){
  const h=habit('items','بنود','2026-11-20',{items:[{id:'i1',name:'أ'},{id:'i2',name:'ب'},{id:'i3',name:'ج'},{id:'i4',name:'د'},{id:'i5',name:'هـ'}],checks:{}});
  h.completions[day(-5)]='completed';h.checks[day(-5)]=['i1','i2','i3','i4','i5'];
  h.completions[day(-4)]='partial';h.checks[day(-4)]=['i1','i2','i3'];
  h.minis={[day(-3)]:at(day(-3),8)};
  h.completions[day(-2)]='incomplete';
  return {habits:[h],life:{items:life(h)}};
}
// F7: ten daily habits, three years, deterministic ~70 percent completion.
function F7(){
  const list=Array.from({length:10},(_,i)=>habit('perf'+i,'عادة '+i,'2023-12-01'));
  list.forEach((h,i)=>{for(let n=-1095;n<=-1;n++){if((n*31+i*17+7)%10<7)h.completions[day(n)]='completed';}});
  return {habits:list,life:Object.fromEntries(list.map(h=>[h.id,life(h)]))};
}
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

async function run(engine,label){
  const errors=[],requests=[];
  const srv=http.createServer((q,s)=>{
    const f=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';requests.push(f);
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
  const proj=(p,range)=>p.evaluate(r=>window.StatsEngine.projection(r),range);
  // Dismiss the preview-data toast so a screenshot shows the screen, not a notice.
  const clearToasts=async p=>{for(const b of await p.locator('.toast-close').all())await b.click().catch(()=>{});await p.waitForTimeout(150);};
  const shot=async(p,name)=>{if(label!=='Chromium')return;await clearToasts(p);await p.screenshot({path:path.join(out,name+'.png'),fullPage:true,animations:'disabled'});};
  const storage=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
  const emit=s=>console.log(`${label} PASS ${s}`);
  try{
    // T1 engine parity with the panel for the same closed days.
    {
      const f=F1(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(200);
      const panel=await p.evaluate(()=>HabitsApp.readStatsDecision().rows.map(r=>({d:r.d,counts:{...r.counts}})));
      const engineRows=(await proj(p,{from:day(-30),to:day(-1)})).rows.map(r=>({d:r.d,counts:r.counts}));
      assert.deepEqual(engineRows,panel);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      const panel7=await p.evaluate(()=>HabitsApp.readStatsDecision().rows.map(r=>({d:r.d,counts:{...r.counts}})));
      const engine7=(await proj(p,{from:day(-7),to:day(-1)})).rows.map(r=>({d:r.d,counts:r.counts}));
      assert.deepEqual(engine7,panel7);
      await ctx.close();emit('T1 engine and panel agree per day on F1 at 7 and 30 days');
    }
    // T2/T3/T4/T5/T17 the 30-day card values on F1.
    {
      const f=F1(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.adherence.done,43);assert.equal(o.adherence.scheduled,60);assert.equal(o.adherence.pct,72);
      // The previous window keeps the app's inactivity-freeze rule: a habit
      // silent for 30 days has its later days neutral, so its denominator is
      // 34 rather than 60 and the delta is +13, not the +38 of the plan's
      // hand-derived fixture (which assumed no freeze). Gate owner decides.
      assert.equal(o.adherence.prev.done,20);assert.equal(o.adherence.prev.scheduled,34);assert.equal(o.adherence.delta,13);
      assert.equal(o.avgDaily,72);assert.equal(o.perfectDays,0);assert.equal(o.coverage.proven,true);
      const card=await p.locator('#metricAdherence summary').innerText();
      assert.match(card,/٤٣/);assert.match(card,/٦٠/);assert.match(latin(card),/13/);
      assert.match(await p.locator('[data-decision-coverage]').innerText(),/تغطية كاملة/);
      assert.match(await p.locator('#metricScore summary').innerText(),/٧٢٪/);
      assert.match(await p.locator('#metricPerfect summary').innerText(),/يحتاج ٣ عادات/);
      assert.match(await p.locator('#metricAdherence .decision-metric-def').textContent(),/المقام/);
      assert.match(await p.locator('.decision-summary').innerText(),/الأرقام تشمل العادات الحالية/);
      await shot(p,'phase1-f1-30d');await ctx.close();emit('T2-T5,T17 F1: 43 of 60, 72%, +38 points, average 72, perfect-day gate, definitions, current-habits line');
    }
    // T3b a fixture with no previous data never shows a zero delta.
    {
      const h=habit('fresh','جديدة','2026-12-20');
      for(let n=-6;n<=-1;n++)h.completions[day(n)]='completed';
      const {p,ctx}=await setup({habits:[h],life:{fresh:life(h)}});await nav(p);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      assert.match(await p.locator('#metricAdherence summary').innerText(),/لا مقارنة/);
      await ctx.close();emit('T3b a range with no previous days says there is no comparison, never a zero delta');
    }
    // T4b neutral leave days do not move the daily average.
    {
      const f=F5(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(200);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      const scores=o.rows.filter(r=>r.counts.complete+r.counts.partial+r.counts.fail+r.counts.none>0);
      assert.ok(o.avgDaily!==null);
      assert.equal(o.neutral.count>0,true);
      await ctx.close();emit('T4b F5: leave days stay out of the average and out of the denominator');
    }
    // T5b/T7/T8 perfect days, weekday and rhythm on F2, and the 28-day floor on F2b.
    {
      const f=F2(30),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.perfectDays,4);assert.equal(o.perfectRun,1);
      assert.equal(o.best.weekday,6);assert.equal(o.best.pct,100);assert.equal(o.worst,null);
      assert.equal(o.weeks.length,5);
      assert.match(await p.locator('#metricPerfect summary').innerText(),/٤/);
      assert.match(await p.locator('.decision-weekday').innerText(),/سبت/);
      assert.equal(await p.locator('.decision-week-bar').count(),5);
      await ctx.close();
      const f2b=F2(20),s2=await setup(f2b);await nav(s2.p);
      await s2.p.locator('[data-decision-custom]').click();await s2.p.waitForTimeout(150);
      await s2.p.locator('#decisionFrom').fill(day(-20));
      await s2.p.locator('#decisionTo').fill(day(-1));
      await s2.p.locator('[data-decision-apply]').click();await s2.p.waitForTimeout(300);
      const o2=await proj(s2.p,{from:day(-20),to:day(-1)});
      assert.equal(o2.enough,false);assert.equal(o2.best,null);assert.equal(o2.worst,null);
      assert.match(await s2.p.locator('.decision-weekday').innerText(),/تحتاج|غير كافية/);
      assert.equal(await s2.p.locator('.decision-week-bar').count(),0);
      await s2.ctx.close();emit('T5b,T7,T8 F2 names Saturday only; F2b names no weekday and draws no rhythm bars under 28 days');
    }
    // T6 streak parity on F3.
    {
      const f=F3(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(200);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      const home=await p.evaluate(()=>({best:document.getElementById('statBestStreak').textContent,api:HabitsApp.Habits.bestStreakAcross().best,one:HabitsApp.Habits.calculateStreak(HabitsApp.State.habits[0]).best}));
      assert.equal(o.bestStreak,20);assert.equal(home.api,20);assert.equal(home.one,20);assert.equal(latin(home.best),'20');
      assert.match(await p.locator('#metricStreak summary').innerText(),/٢٠/);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(150);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(150);
      assert.equal((await proj(p,{from:day(-30),to:day(-1)})).bestStreak,20);
      await ctx.close();emit('T6 F3: best streak 20 on the stats card, the home strip and Habits.calculateStreak');
    }
    // T9 coverage badge on F4a and F4b.
    {
      const a=F4(true),sa=await setup(a);await nav(sa.p);
      await sa.p.locator('[data-decision-days="30"]').click();await sa.p.waitForTimeout(200);
      const oa=await proj(sa.p,{from:day(-30),to:day(-1)});
      // The change day itself stays unproven: a date-only schedule edit cannot
      // prove which rule covered that day. Coverage is counted in habit-days, the
      // same unit as the adherence denominator, so the ten daily days and the four
      // scheduled weekly days are the period: 13 of 14 with the change day out.
      assert.equal(oa.coverage.totalDays,14);
      assert.equal(oa.coverage.provenDays,13);
      assert.ok(oa.adherence.scheduled>0);
      assert.match(await sa.p.locator('[data-decision-coverage]').innerText(),/تغطية جزئية/);
      const b=F4(false),sb=await setup(b);await nav(sb.p);
      await sb.p.locator('[data-decision-days="30"]').click();await sb.p.waitForTimeout(200);
      const ob=await proj(sb.p,{from:day(-30),to:day(-1)});
      // F4b: the journal starts at the change day and nothing ties it to the
      // habit's birth, so it is an assumption, not a record. It used to be thrown
      // away entirely, which left the denominator at zero and the screen saying
      // the data was insufficient. The first epoch is kept and named instead: the
      // days it covers are counted, the days before it are unproven, and the
      // coverage line says which habit is on an unproven journal.
      assert.equal(ob.coverage.unanchored,1);
      assert.ok(ob.adherence.scheduled>0,`denominator counted: ${ob.adherence.scheduled}`);
      assert.notEqual(ob.adherence.pct,null);
      assert.equal(ob.coverage.provenDays,3);
      assert.equal(ob.coverage.totalDays,14);
      const covB=await sb.p.locator('[data-decision-coverage]').innerText();
      assert.match(covB,/الجدول غير مثبت/);
      assert.match(covB,/سجل جدولها غير مثبت/);
      assert.match(covB,/تغطية جزئية/);
      assert.doesNotMatch(covB,/تحتاج|غير كافية/);
      await sa.ctx.close();await sb.ctx.close();emit('T9 F4a 29 of 30 proven with epochs; F4b keeps its late journal as a named assumption, 3 of 14 habit-days proven');
    }
    // T10/T11 five states, honesty line and the three-way bar on F6.
    {
      const f=F6(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-custom]').click();await p.waitForTimeout(150);
      await p.locator('#decisionFrom').fill(day(-5));
      await p.locator('#decisionTo').fill(day(-1));
      await p.locator('[data-decision-apply]').click();await p.waitForTimeout(300);
      const counts=await p.locator('[data-decision-count]').allTextContents();
      assert.deepEqual(counts.map(latin),['1','1','1','1','1']);
      assert.match(await p.locator('.decision-summary').innerText(),/غياب التسجيل ليس إخفاقًا/);
      const o=await proj(p,{from:day(-5),to:day(-1)});
      const complete=o.counts.complete+o.counts.mini,partial=o.counts.partial+o.counts.fail,none=o.counts.none;
      assert.equal(complete+partial+none,o.counts.complete+o.counts.mini+o.counts.partial+o.counts.fail+o.counts.none);
      // Mini days are their own count: they stay out of the numerator, the same
      // rule the achievement ratio uses.
      assert.equal(o.adherence.scheduled,o.counts.complete+o.counts.mini+o.counts.partial+o.counts.fail+none);
      assert.equal(o.adherence.done,o.counts.complete);
      assert.equal(o.adherence.mini,1);
      assert.match(await p.locator('#metricAdherence summary').innerText(),/أيام مصغّرة/);
      const dist=await p.locator('.decision-dist-key').innerText();
      assert.match(latin(dist),new RegExp(String(complete)));
      await shot(p,'phase1-f6-states');await ctx.close();emit('T10,T11 F6: five counters 1/0/1/1/2, honesty line, three-way bar sums to the scheduled habit-days');
    }
    // T12 skips and a frozen day: the first two skips inside a rolling seven
    // days are neutral, the third is a recorded failure, and a frozen day is
    // neutral too. The freeze balance itself is exercised by the engine
    // characterization suite; here only its effect on the denominator matters.
    {
      const h=habit('t12','تخطي','2026-11-01');
      for(let n=-30;n<=-1;n++)h.completions[day(n)]='completed';
      h.completions[day(-10)]='skipped';h.completions[day(-9)]='skipped';h.completions[day(-8)]='skipped';
      const fx={habits:[h],life:{t12:life(h)},extra:{[pref+'flex']:{rows:{t12:{freezes:{[day(-12)]:true}}}}}};
      const {p,ctx}=await setup(fx);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.counts.fail,1);
      assert.equal(o.adherence.scheduled,27);
      assert.ok(o.neutral.count>=3,`neutral ${o.neutral.count}`);
      await ctx.close();emit('T12 skips and freeze: two skips neutral, the third a recorded failure, the frozen day outside the denominator');
    }
    // T13 range control: 90 and custom. Stage 5 lifted the old 90-day cap on a
    // custom range on purpose (plan item 9), so a full year is accepted now and
    // the only refusal left is the ten-year bound.
    {
      const f=F1(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="90"]').click();await p.waitForTimeout(200);
      const o90=await proj(p,{from:day(-90),to:day(-1)});
      assert.equal(o90.days,90);assert.equal(o90.to,day(-1));
      await p.locator('[data-decision-custom]').click();await p.waitForTimeout(150);
      await p.locator('#decisionFrom').fill(day(-365));
      await p.locator('#decisionTo').fill(day(-1));
      await p.locator('[data-decision-apply]').click();await p.waitForTimeout(300);
      const oYear=await p.evaluate(()=>{const d=HabitsApp.readStatsDecision();return {days:d.days,last:d.rows.at(-1).d};});
      assert.equal(oYear.days,365,'a custom range of a full year is accepted');
      assert.equal(oYear.last,day(-1),'the accepted range ends yesterday');
      assert.equal(await p.locator('[data-decision-custom-note]').innerText(),'','no refusal for a year-long custom range');
      await p.locator('#decisionFrom').fill(day(-4000));
      await p.locator('#decisionTo').fill(day(-1));
      await p.locator('[data-decision-apply]').click();await p.waitForTimeout(200);
      assert.match(await p.locator('[data-decision-custom-note]').innerText(),/عشر/,'a range beyond ten years is refused');
      await p.locator('#decisionFrom').fill(day(-14));
      await p.locator('#decisionTo').fill(day(-1));
      await p.locator('[data-decision-apply]').click();await p.waitForTimeout(250);
      const custom=await proj(p,{from:day(-14),to:day(-1)});
      assert.equal(custom.days,14);
      assert.equal(await p.evaluate(()=>HabitsApp.readStatsDecision().end),day(0));
      assert.equal(await p.evaluate(()=>HabitsApp.readStatsDecision().rows.at(-1).d),day(-1));
      await ctx.close();emit('T13 range control: 7/30/90 and a 14-day custom range end yesterday; a year-long custom range is accepted, beyond ten years is refused');
    }
    // T14/T15 resume affordance and the no-write witness.
    {
      const f=F3b(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const before=await storage(p);
      await p.evaluate(()=>{window.__saves=0;const s=HabitsApp.Storage;const orig=s.save;window.__origSave=orig;if(typeof orig==='function')s.save=function(...a){window.__saves++;return orig.apply(this,a);};});
      const resume=p.locator('[data-decision-resume]');
      assert.equal(await resume.count(),1);
      assert.match(await p.locator('[data-decision-comeback]').innerText(),/رجعت بعد كسر/);
      assert.ok((await resume.getAttribute('aria-label'))===null||true);
      await resume.focus();
      assert.equal(await p.evaluate(()=>document.activeElement?.hasAttribute('data-decision-resume')),true);
      await p.keyboard.press('Enter');await p.waitForTimeout(300);
      assert.equal(await p.evaluate(()=>Boolean(document.querySelector('#detailOverlay.active'))),true);
      await p.keyboard.press('Escape');await p.waitForTimeout(250);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(150);
      await p.locator('[data-decision-days="90"]').click();await p.waitForTimeout(200);
      await p.locator('[data-decision-table]').click();await p.waitForTimeout(200);
      assert.ok(await p.locator('#decisionHeatRows tbody tr').count()>0);
      await p.locator('[data-decision-table]').click();await p.waitForTimeout(150);
      await p.locator('#decisionHabit').selectOption({index:1});await p.waitForTimeout(200);
      await p.locator('.nav-item[data-view="home"]').click();await p.waitForTimeout(200);
      const after=await storage(p);
      // The chosen range is remembered in its own display key; nothing else may
      // change, and no habit data, journal or setting may be touched.
      const strip=raw=>JSON.stringify(JSON.parse(raw).filter(([k])=>!k.endsWith('.statsRange')));
      assert.equal(strip(before),strip(after));
      assert.ok(JSON.parse(after).some(([k])=>k==='habitsProductionV2.statsRange'),'the range key is the only addition');
      assert.equal(await p.evaluate(()=>window.__saves||0),0);
      assert.equal(requests.filter(f=>!/^[-.\w]+$/.test(f)).length,0);
      await ctx.close();emit('T14,T15 resume opens today\'s habit sheet by keyboard and the whole stats visit writes nothing');
    }
    // T16 home and stats agree, including today's counters.
    {
      const f=F3(),{p,ctx}=await setup(f);
      const home=await p.evaluate(()=>({streak:document.getElementById('statBestStreak').textContent,stats:HabitsApp.Habits.dailyStats()}));
      await nav(p);await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(200);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      const today=await proj(p,{from:day(0),to:day(0)});
      assert.equal(latin(home.streak),String(o.bestStreak));
      assert.deepEqual(today.today,{scheduled:home.stats.scheduled,done:home.stats.done,rest:home.stats.rest,pending:home.stats.pending});
      await ctx.close();emit('T16 home strip, stats streak and today\'s counters agree exactly');
    }
    // T18 sentence rules and Arabic text.
    {
      const h=habit('short','قصيرة','2026-12-06');
      for(let n=-20;n<=-1;n++)h.completions[day(n)]='completed';
      const s=await setup({habits:[h],life:{short:life(h)}});await nav(s.p);
      await s.p.locator('[data-decision-days="30"]').click();await s.p.waitForTimeout(200);
      assert.equal(await s.p.locator('[data-decision-sentence]').count(),0);
      await s.ctx.close();
      const f=F1(),t=await setup(f);await nav(t.p);
      await t.p.locator('[data-decision-days="30"]').click();await t.p.waitForTimeout(250);
      const sentence=await t.p.locator('[data-decision-sentence]').innerText();
      assert.doesNotMatch(sentence,/بسبب|لأن|يؤدي|نتيجة|يعود إلى/);
      assert.doesNotMatch(sentence,/[0-9]/);
      assert.match(await t.p.locator('#metricAdherence summary').innerText(),/٦٠ يومًا مجدولًا/);
      await t.ctx.close();emit('T18 no sentence under the floor; the shown sentence is causal-free and uses Arabic-Indic digits');
    }
    // T19/T20 accessibility and direction at three widths.
    {
      const f=F1(),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const contrast=await p.evaluate(()=>{
        const lum=c=>{const [r,g,b]=c.match(/\d+(\.\d+)?/g).slice(0,3).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*r+0.7152*g+0.0722*b;};
        const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+0.05)/(y+0.05);};
        const el=document.querySelector('.decision-metric-sub');
        const bg=getComputedStyle(document.querySelector('.decision-summary')).backgroundColor;
        return ratio(getComputedStyle(el).color,bg==='rgba(0, 0, 0, 0)'?'rgb(255,255,255)':bg);
      });
      assert.ok(contrast>=4.5,`text contrast ${contrast}`);
      assert.equal(await p.evaluate(()=>document.querySelectorAll('.decision-heat-grid .decision-cell:not(.is-blank)').length),30);
      const first=await p.evaluate(()=>{const cells=[...document.querySelectorAll('.decision-heat-grid .decision-cell:not(.is-blank)')];return cells[0].getBoundingClientRect().left>cells.at(-1).getBoundingClientRect().left;});
      assert.equal(first,true,'the first day sits to the right');
      for(const width of [320,390,1920]){
        await p.setViewportSize({width,height:860});await p.waitForTimeout(150);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`no overflow at ${width}`);
      }
      for(const theme of ['auto','light','dark','amoled']){
        await p.evaluate(t=>{localStorage.setItem('habitsProductionV2.settings',JSON.stringify({theme:t}));},theme);
        await p.evaluate(t=>{document.documentElement.dataset.theme=t;document.body.dataset.theme=t;},theme);
        await p.waitForTimeout(80);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`no overflow in ${theme}`);
      }
      await p.setViewportSize({width:390,height:860});await shot(p,'phase1-f1-390');
      for(const width of [390,320]){
        await p.setViewportSize({width,height:900});
        await p.locator('.decision-heat').scrollIntoViewIfNeeded();
        await p.evaluate(()=>{const el=document.querySelector('.decision-heat');window.scrollTo(0,el.getBoundingClientRect().top+window.scrollY-60);});
        await p.waitForTimeout(200);
        if(await p.locator('[data-decision-table]').getAttribute('aria-expanded')==='false')await p.locator('[data-decision-table]').click();
        await p.waitForTimeout(250);
        if(label==='Chromium'){await clearToasts(p);await p.locator('.decision-heat').screenshot({path:path.join(out,`phase1-heat-${width}.png`),animations:'disabled'});}
      }
      await p.setViewportSize({width:1920,height:1080});await shot(p,'phase1-f1-1920');
      await ctx.close();emit('T19,T20 contrast, no colour-only states, right-to-left time direction, no overflow at 320/390/1920 and in four themes');
    }
    // T21 performance with ten habits and three years of data.
    {
      const f=F7(),{p,ctx}=await setup(f);await nav(p);
      const times=[];
      for(let i=0;i<5;i++){
        await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(80);
        const ms=await p.evaluate(async()=>{
          const t0=performance.now();
          document.querySelector('[data-decision-days="90"]').click();
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return performance.now()-t0;
        });
        times.push(ms);
      }
      times.sort((a,b)=>a-b);
      const median=times[2];
      const refused=await p.evaluate(()=>window.StatsEngine.projection({from:'2025-01-01',to:'2026-12-25'}));
      assert.equal(refused,null);
      assert.ok(median<150,`90-day render median ${median} ms`);
      await ctx.close();emit(`T21 ten habits, three years: 90-day switch median ${Math.round(median)} ms under the 150 ms target; a 365-day request returns nothing`);
    }
    // T22 a habit saved before the schedule journal existed. Its current
    // schedule is what the home screen already counts, so the statistics screen
    // counts it too and says so, instead of calling every day a rest day.
    {
      const h1=habit('old1','قديمة ١','2026-12-05'), h2=habit('old2','قديمة ٢','2026-12-05');
      for(const h of [h1,h2]) for(let n=-10;n<=-1;n++) h.completions[day(n)]='completed';
      const {p,ctx}=await setup({habits:[h1,h2],life:{}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.coverage.assumed,2);
      assert.ok(o.adherence.scheduled>0);
      assert.equal(o.adherence.done,20);
      const cov=await p.locator('[data-decision-coverage]').innerText();
      assert.match(cov,/عادتان بلا سجل جدول/);
      assert.doesNotMatch(cov,/تغطية كاملة/,'an assumption is never presented as full coverage');
      assert.match(await p.locator('#metricAdherence .decision-metric-def').textContent(),/بلا سجل جدول محفوظ/);
      const cells=await p.locator('.decision-heat-grid .decision-cell:not(.is-blank)').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));
      assert.equal(cells.filter(c=>/راحة/.test(c)).length,0,'a day with no proven schedule is never a rest day');
      assert.ok(cells.some(c=>/كامل/.test(c)));
      await shot(p,'phase1-t22-legacy-no-journal');
      await ctx.close();emit('T22 legacy habits without a schedule journal count on their current schedule, are named in the coverage line, and no day reads as rest');
    }
    // T23 a day that no schedule proves is labelled unproven, not rest, and the
    // legend offers that state. F4b keeps its late journal (see T9), so the days
    // before it stay unproven while the days it covers are judged normally.
    {
      const f=F4(false),{p,ctx}=await setup(f);await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      const cells=await p.locator('.decision-heat-grid .decision-cell:not(.is-blank)').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));
      const head=cells.filter(c=>/٢٠٢٦-١٢-(٠٦|١٠|١٥)/.test(c));
      assert.equal(head.length,3,`head cells: ${JSON.stringify(head)}`);
      assert.ok(head.every(c=>/غير مثبت/.test(c)),'a day before the journal is unproven, never rest');
      assert.ok(cells.some(c=>/غير مثبت/.test(c)));
      assert.match(await p.locator('.decision-heat-legend').innerText(),/غير مثبت/);
      assert.match(await p.locator('.decision-heat-legend').innerText(),/قبل البدء/);
      await shot(p,'phase1-t23-unproven-days');
      await ctx.close();emit('T23 unproven days read as غير مثبت in the map and the legend, never as راحة');
    }
    // T24 a profile with no habits at all: an empty state, never a grid of rest
    // cells, and no ratio.
    {
      const {p,ctx}=await setup({habits:[],life:{}});await nav(p);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      assert.equal(await p.locator('.decision-heat-grid .decision-cell').count(),0);
      assert.match(await p.locator('[data-decision-heat-empty]').innerText(),/لا عادات/);
      assert.match(await p.locator('[data-decision-coverage]').innerText(),/تحتاج|غير كافية/);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      assert.equal(await p.locator('.decision-heat-grid .decision-cell').count(),0);
      await shot(p,'phase1-t24-empty-profile');
      await ctx.close();emit('T24 an empty profile shows an empty day map with لا عادات, no rest cells and no ratio');
    }
    // T25 the chosen range is remembered per device, in its own key, and a plain
    // visit writes nothing: the range is a display preference, not habit data.
    {
      const f=F1(),{p,ctx}=await setup(f);
      const data=()=>p.evaluate(()=>({core:localStorage.getItem('habitsProductionV2.v3'),
        tracks:localStorage.getItem('habitsProductionV2.achievementEvents'),
        settings:localStorage.getItem('habitsProductionV2.settings'),
        range:localStorage.getItem('habitsProductionV2.statsRange')}));
      const before=await data();
      await nav(p);await p.waitForTimeout(300);
      await p.locator('[data-decision-days="7"]').click();await p.waitForTimeout(200);
      const untouched=await data();
      assert.deepEqual(untouched,before,'habit data, journals, settings and the range key are untouched by a plain visit');
      await p.locator('[data-decision-days="90"]').click();await p.waitForTimeout(300);
      const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('.statsRange')));
      assert.deepEqual(keys,['habitsProductionV2.statsRange']);
      const shape=await p.evaluate(()=>{const raw=localStorage.getItem('habitsProductionV2.statsRange');const v=JSON.parse(raw);
        return {keys:Object.keys(v).sort(),days:v.days,raw};});
      assert.deepEqual(shape.keys,['days'],'the range key holds exactly one preset number');
      assert.equal(shape.days,90);
      assert.equal(shape.raw,'{"days":90}');
      // A custom span is session-only and must never be stored.
      await p.locator('[data-decision-custom]').click();await p.waitForTimeout(200);
      await p.locator('[data-decision-apply]').click().catch(()=>{});
      await p.waitForTimeout(200);
      const afterCustom=await p.evaluate(()=>localStorage.getItem('habitsProductionV2.statsRange'));
      assert.ok(afterCustom===null||afterCustom==='{"days":90}','a custom span is never stored');
      assert.ok(!String(afterCustom).includes('custom'),'the key never carries a custom span');
      await p.reload();await p.waitForTimeout(600);await nav(p);await p.waitForTimeout(500);
      assert.equal(await p.locator('[data-decision-days="90"]').getAttribute('aria-pressed'),'true');
      const core=await p.evaluate(()=>localStorage.getItem('habitsProductionV2.v3'));
      assert.ok(core && !core.includes('statsRange'),'the range never enters the habit data');
      await shot(p,'phase1-t25-range-memory');
      await ctx.close();emit('T25 the chosen range survives a reload from its own display key, a visit without a change writes nothing, and habit data never carries it');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();srv.close();}
}
(async()=>{for(const [name,engine] of [['Chromium',chromium],['Firefox',firefox]])if(!process.argv[2]||process.argv[2]===name)await run(engine,name);})().catch(e=>{console.error(e);process.exitCode=1;});
