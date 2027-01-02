'use strict';
// Proven-schedule regressions for the statistics screen.
// A day is proven when a schedule epoch from the achievement journal covers it.
// A journal that is not tied to a birth marker, or that starts after the habit
// did, used to leave every day unproven: the denominator went to zero and the
// screen read "لا أيام مثبتة في الفترة" while the state distribution counted
// months of completed days. These fixtures pin the disclosed-assumption path
// instead: the history is counted, the assumption is named, and the distribution
// names the habit-days it left out.
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'), out=process.env.HABITS_QA_OUTPUT||'/tmp';
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const daily={type:'daily'}, weekly={type:'weekly',days:[1,4]};
const birth=day(-40);
const h=(id,name,over={})=>({id,name,hType:'normal',createdAt:Date.parse(birth+'T09:00:00+02:00'),schedule:daily,completions:{},...over});
const done=(habit,from,to,every)=>{for(let n=from;n<=to;n++)if((n-from)%every===0)habit.completions[day(n)]='completed';return habit;};
const core=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}});
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const nav=page=>page.locator('.nav-item[data-view="insights"]').click();
const proj=(p,range)=>p.evaluate(r=>window.StatsEngine.projection(r),range);
const coverage=p=>p.locator('[data-decision-coverage]').innerText();
const dist=p=>p.locator('.decision-dist-key').innerText();

async function run(engine,label){
  const errors=[];
  const srv=http.createServer((q,s)=>{
    const f=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';
    if(!/^[\w.-]+$/.test(f))return s.writeHead(404).end();
    if(f==='fixture.html')return s.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>fixture</title>');
    const file=path.join(repo,f);
    if(!fs.existsSync(file))return s.writeHead(404).end();
    s.writeHead(200,{'content-type':contents[path.extname(file)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(file));
  });
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
  const url=`http://127.0.0.1:${srv.address().port}/-/`;
  const browser=await engine.launch();
  const setup=async(habits,life)=>{
    const ctx=await browser.newContext({viewport:{width:390,height:860},locale:'ar',timezoneId:'Africa/Khartoum'});
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await ctx.addInitScript(()=>{window.__habitsStatsFixture=true;});
    const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));
    await p.clock.setFixedTime(new Date(now));
    await p.goto(url+'fixture.html');
    await p.evaluate(o=>Object.entries(o).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v))),{[coreKey]:core(habits),[pref+'achievementEvents']:{life},[pref+'settings']:{lastExport:Date.parse(now)}});
    await p.goto(url);
    await p.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
    await nav(p);
    await p.locator('[data-decision-days="30"]').click();
    await p.waitForTimeout(350);
    return {ctx,p};
  };
  const emit=s=>console.log(`${label} PASS ${s}`);
  try {
    // 1. The reported screen: a journal with one epoch at the creation day and no
    //    birth marker (what a hand-built or restored profile looks like). Every
    //    day used to be unproven; the history is now counted on the assumed
    //    schedule and the assumption is named.
    {
      const a=done(h('a1','عادة ١'),-30,-1,2), b=done(h('a2','عادة ٢'),-29,-1,3);
      const {p,ctx}=await setup([a,b],{a1:{schedules:[{from:birth,value:daily}]},a2:{schedules:[{from:birth,value:daily}]}});
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.coverage.unanchored,2,'both habits are named as an unproven journal');
      assert.equal(o.coverage.assumed,0,'a journal that exists is not the no-journal path');
      assert.ok(o.adherence.scheduled>0,`denominator counted: ${o.adherence.scheduled}`);
      assert.notEqual(o.adherence.pct,null,'a ratio is shown');
      const cov=await coverage(p);
      assert.match(cov,/الجدول غير مثبت/);
      assert.match(cov,/سجل جدولها غير مثبت/);
      assert.doesNotMatch(cov,/تغطية كاملة/,'a counted assumption is never full coverage');
      assert.doesNotMatch(cov,/تحتاج|غير كافية/,'months of logging are not reported as insufficient data');
      assert.match(await p.locator('#metricAdherence summary').innerText(),/٪/);
      await ctx.close();
      emit('T1 a journal with no birth marker keeps its history, is named as an assumption, and shows a ratio');
    }
    // 2. A start date moved later than the birth marker (the editor rewrites
    //    createdAt). The journal's first epoch is no longer anchored, and it is
    //    kept: the pre-edit days stay in the denominator instead of vanishing.
    {
      const a=done(h('m1','متحركة',{createdAt:Date.parse(day(-20)+'T09:00:00+02:00'),schedule:weekly}),-30,-1,2);
      const {p,ctx}=await setup([a],{m1:{born:Date.parse(birth+'T09:00:00+02:00'),schedules:[{from:birth,value:daily},{from:day(-15),value:weekly}]}});
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.coverage.unanchored,1);
      // Days before the moved start date are preborn by the habit's own record,
      // so the window that matters is the one after it. Without the kept first
      // epoch this habit had no proven day at all and the period read as blank.
      assert.ok(o.adherence.scheduled>=9,`the kept first epoch still proves days: ${o.adherence.scheduled}`);
      assert.notEqual(o.adherence.pct,null,'a ratio is shown');
      const cov=await coverage(p);
      assert.match(cov,/سجل جدولها غير مثبت/);
      assert.doesNotMatch(cov,/تحتاج|غير كافية/);
      await ctx.close();
      emit('T2 a moved start date keeps the pre-edit days in the denominator');
    }
    // 3. A schedule edited today. Its seeded journal has no birth marker, so the
    //    whole period used to be unproven on the day of the edit.
    {
      const a=done(h('e1','محرَّرة'),-30,-1,2);
      const {p,ctx}=await setup([a],{e1:{schedules:[{from:birth,value:daily},{from:day(0),value:daily}]}});
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.adherence.scheduled,30,'every day in the range keeps its proven schedule');
      assert.notEqual(o.adherence.pct,null);
      assert.doesNotMatch(await coverage(p),/تحتاج|غير كافية/);
      await ctx.close();
      emit('T3 a schedule edit made today does not blank the period before it');
    }
    // 4. A journal that starts late: the days before it are unproven. The
    //    distribution must name them instead of printing a 100% complete bar over
    //    the days it left out, and the coverage line counts habit-days.
    {
      const a=done(h('l1','متأخرة'),-30,-1,3);
      const {p,ctx}=await setup([a],{l1:{schedules:[{from:day(-15),value:daily}]}});
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.coverage.totalDays,30);
      // The journal's own first day is ambiguous like any unanchored first epoch,
      // so 14 of the last 15 days are proven and 16 are named as excluded.
      assert.equal(o.coverage.provenDays,14,'the proven days are counted in habit-days');
      assert.equal(o.coverage.excludedDays,16);
      const key=await dist(p);
      assert.match(key,/غير مثبت/,'the excluded habit-days are named');
      assert.match(key,/١٦/);
      const completeShare=await p.locator('.decision-dist-key li').first().innerText();
      assert.doesNotMatch(completeShare,/١٠٠٪/,'a partial period never reads as a full bar');
      const cells=await p.locator('.decision-heat-grid .decision-cell:not(.is-blank)').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));
      assert.ok(cells.some(c=>/غير مثبت/.test(c)),'head days read as غير مثبت');
      assert.equal(cells.filter(c=>/راحة/.test(c)).length,0,'an unproven day is never a rest day');
      await ctx.close();
      emit('T4 late journal: coverage and distribution count the habit-days they exclude');
    }
    // 5. The same failure driven through the real editor, not a fixture. One
    //    legacy habit with no journal: on 1.0.34 saving a schedule change seeded a
    //    journal with no birth marker, the first epoch was dropped, and the screen
    //    read "لا أيام مثبتة في الفترة" with ٠ يومًا مجدولًا. The edit must leave
    //    the ratio and the history in place.
    {
      const a=done(h('u1','قديمة'),-30,-1,2);
      const {p,ctx}=await setup([a],{});
      const before=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(before.adherence.scheduled,30,'the untouched habit is counted on its current schedule');
      await p.locator('.nav-item[data-view="home"]').click();
      await p.locator('.habit-card-header[data-habit-id="u1"]').first().click();
      await p.locator('#detailOverlay.active').waitFor();
      await p.locator('#detailEdit').click();
      await p.waitForTimeout(800);
      await p.evaluate(()=>{const d=document.getElementById('frequencyDisclosure');if(d)d.open=true;});
      await p.locator('#styleToggle').click();await p.locator('#scheduleSegmented .segmented-btn[data-type="weekly"]').click();
      await p.waitForTimeout(250);
      await p.locator('#weekdayGrid .weekday-btn[data-day="1"]').click();
      await p.locator('#weekdayGrid .weekday-btn[data-day="4"]').click();
      await p.locator('#editorSave').click();
      await p.waitForTimeout(1300);
      const err=await p.locator('#editorError').innerText().catch(()=>'');
      assert.equal(err,'','the editor saved without an error');
      await p.evaluate(()=>{const o=document.getElementById('editorOverlay');if(o)o.classList.remove('active');});
      await nav(p);
      await p.locator('[data-decision-days="30"]').click();
      await p.waitForTimeout(400);
      const after=await proj(p,{from:day(-30),to:day(-1)});
      assert.ok(after.adherence.scheduled>0,'the saved edit does not empty the denominator');
      assert.notEqual(after.adherence.pct,null,'a ratio survives the edit');
      const cov=await coverage(p);
      assert.match(cov,/سجل جدولها غير مثبت/,'the seeded journal is named as an assumption');
      assert.doesNotMatch(cov,/تحتاج|غير كافية/);
      await ctx.close();
      emit('T5 a schedule change saved through the real editor keeps the history and the ratio');
    }
    // 6. The start-date move as the reviewer reproduced it: Habits.update with a
    //    startDate 30 days earlier on a healthy journal with no completions. The app
    //    does write a second journal segment, but the days that follow are already
    //    frozen by the inactivity rule (a habit with no completion in 30 days has its
    //    days counted as rest, not as scheduled), so this shape reads as insufficient
    //    data on 1.0.34 and here alike. It is a freeze, not the proven-day defect:
    //    the assertion below is that nothing is excluded as unproven, which is what
    //    the dropped-epoch bug produced.
    {
      const a=h('s1','بداية أقدم');
      const life={s1:{born:Date.parse(birth+'T09:00:00+02:00'),schedules:[{from:birth,value:daily}]}};
      const {p,ctx}=await setup([a],life);
      const moved=await p.evaluate(()=>{
        const to=new Date(Date.parse('2026-12-26T00:00:00Z')-120*86400000).toISOString().slice(0,10);
        const ok=HabitsApp.Habits.update('s1',{startDate:to});
        const raw=JSON.parse(localStorage.getItem('habitsProductionV2.achievementEvents')||'{}');
        return {ok,to,segments:(raw.life&&raw.life.s1&&raw.life.s1.schedules||[]).length};
      });
      assert.equal(moved.ok,true,'the app applied the start-date move');
      assert.ok(moved.segments>1,'the move wrote a second journal segment');
      await p.reload();
      await p.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
      await nav(p);
      await p.locator('[data-decision-days="30"]').click();
      await p.waitForTimeout(400);
      const o=await proj(p,{from:day(-30),to:day(-1)});
      assert.equal(o.coverage.excludedDays,0,'no day is excluded as unproven by the move');
      assert.equal(o.coverage.proven,true);
      await ctx.close();
      emit('T6 a start-date move writes a second segment and excludes no day as unproven (the blank screen there is the inactivity freeze)');
    }
    assert.deepEqual(errors,[],'no page errors');
    await browser.close();srv.close();
  } catch (e) {
    await browser.close().catch(()=>{});srv.close();
    throw e;
  }
}

(async()=>{
  for (const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']]) await run(engine,label);
  console.log('PROVEN-DAY SUITE PASS');
})().catch(e=>{console.error(e);process.exit(1);});
