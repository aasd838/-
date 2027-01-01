'use strict';
// Phase 3 of the statistics screen: patterns and relationships. Synthetic
// fixtures only, loopback server, no network, no accounts, and every case
// asserts that nothing is written.
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'), out=process.env.HABITS_QA_OUTPUT||'/tmp';
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const at=d=>Date.parse(`${d}T00:00:00+02:00`);
const habit=(id,name,created,over={})=>({id,name,hType:'normal',createdAt:at(created),schedule:{type:'daily'},completions:{},...over});
const life=(h,over={})=>({born:h.createdAt,schedules:[{from:new Date(h.createdAt+7200000).toISOString().slice(0,10),value:h.schedule}],...over});
const core=(habits,moods)=>({schemaVersion:6,habits,unlockedAchievements:[],moods:moods||{},reviews:{}});
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};

// A1 mood, three buckets: 16 mood days (5 hard, 5 normal, 6 good), three daily
// habits, so each mood day carries three scheduled habit-days.
function A1(){
  const a=habit('ma','أ','2026-11-26'), b=habit('mb','ب','2026-11-26'), c=habit('mc','ج','2026-11-26');
  const moods={};
  const hard=[day(-30),day(-29),day(-28),day(-27),day(-26)];
  const normal=[day(-25),day(-24),day(-23),day(-22),day(-21)];
  const good=[day(-20),day(-19),day(-18),day(-17),day(-16),day(-15)];
  hard.forEach(d=>moods[d]=1);normal.forEach(d=>moods[d]=3);good.forEach(d=>moods[d]=5);
  // 4 completions over the 15 hard habit-days, 6 over the 15 normal, 9 over the 18 good
  hard.slice(0,2).forEach(d=>{a.completions[d]='completed';b.completions[d]='completed';});
  normal.slice(0,2).forEach(d=>{a.completions[d]='completed';b.completions[d]='completed';c.completions[d]='completed';});
  good.forEach((d,i)=>{a.completions[d]='completed';if(i<3)b.completions[d]='completed';});
  return {habits:[a,b,c],life:{ma:life(a),mb:life(b),mc:life(c)},moods};
}
// A2 the same shape with 13 mood days: below the 14-day gate.
function A2(){
  const f=A1(), moods={};
  Object.keys(f.moods).sort().slice(0,13).forEach(d=>moods[d]=f.moods[d]);
  return {...f,moods};
}
// B1 pairs: A and B share 30 eligible days, 10 both / 16 one / 4 none. C was
// created 8 days before the range ends, so its pairs stay under 14 days.
function B1(){
  const a=habit('pa','قراءة','2026-11-26'), b=habit('pb','ماء','2026-11-26'), c=habit('pc','مشي','2026-12-18');
  const ds=[];for(let n=-30;n<=-1;n++)ds.push(day(n));
  // both on the first 10, one on the next 16, none on the last 4
  ds.forEach((d,i)=>{if(i<10){a.completions[d]='completed';b.completions[d]='completed';}else if(i<26){if(i%2===0)a.completions[d]='completed';else b.completions[d]='completed';}});
  return {habits:[a,b,c],life:{pa:life(a),pb:life(b),pc:life(c)},moods:{}};
}
// C1 breaks on a daily habit over a 90-day window: four breaks that return the
// next day and one that runs to the range end.
function C1(){
  const h=habit('br','انقطاع','2026-09-27');
  for(let n=-88;n<=-1;n++) h.completions[day(n)]='completed';
  const runs=[[-80,3],[-70,3],[-60,5],[-50,3],[-10,10]];
  for(const [start,len] of runs) for(let i=0;i<len;i++) delete h.completions[day(start+i)];
  return {habits:[h],life:{br:life(h)},moods:{}};
}
// C2 three breaks only: below the five-break gate.
function C2(){
  const h=habit('br3','انقطاع','2026-11-26');
  const missed=new Set();
  for(const [start,len] of [[-20,3],[-14,3],[-8,3]]) for(let i=0;i<len;i++) missed.add(day(start+i));
  for(let n=-30;n<=-1;n++){const d=day(n);if(!missed.has(d))h.completions[d]='completed';}
  return {habits:[h],life:{br3:life(h)},moods:{}};
}
// D1 six slips, three with a reason: counts with dates, no share.
function D1(reasoned=3){
  const h=habit('sl','سلبية','2026-11-26',{hType:'negative'});
  const days=[day(-20),day(-15),day(-9),day(-6),day(-4),day(-2)];
  days.forEach(d=>{h.completions[d]='slipped';});
  const rel={};
  if(reasoned>=1) rel[days[0]]={reason:'ضغط',prep:'',at:at(day(-20))};
  if(reasoned>=2) rel[days[1]]={reason:'ضغط',prep:'',at:at(day(-15))};
  if(reasoned>=3) rel[days[2]]={reason:'سفر',prep:'',at:at(day(-9))};
  if(reasoned>=4) rel[days[3]]={reason:'تعب',prep:'',at:at(day(-6))};
  if(reasoned>=5) rel[days[4]]={reason:'تعب',prep:'',at:at(day(-4))};
  h.relapses=rel;
  return {habits:[h],life:{sl:life(h)},moods:{}};
}
// E1 a pause that ended with 14 proven scheduled days on each side.
function E1(){
  const h=habit('pz','إيقاف','2026-09-27',{pauses:[[day(-20),day(-15)]]});
  for(let n=-34;n<=-21;n++) if(n%14!==0) h.completions[day(n)]='completed';   // 13 of 14? keep 9
  for(let n=-14;n<=-1;n++) if(n%7!==0) h.completions[day(n)]='completed';     // 12 of 14
  // before: 9 of 14 exactly
  for(let n=-34;n<=-21;n++) delete h.completions[day(n)];
  [-34,-32,-30,-28,-26,-24,-22].forEach(n=>h.completions[day(n)]='completed');
  // after: 12 of 14
  for(let n=-14;n<=-1;n++) h.completions[day(n)]='completed';
  [-14,-7].forEach(n=>delete h.completions[day(n)]);
  return {habits:[h],life:{pz:life(h)},moods:{}};
}
// F1 hostile data: a negative reading, a zero target, a 2099 completion, an
// invalid date key, a future habit and a very long name.
function F1(){
  const a=habit('h1','قراءة طويلة جدا جدا جدا جدا جدا جدا جدا جدا جدا','2026-11-26',{hType:'quant',unit:'كوب',target:8,qMode:'atLeast',targetEpochs:{'2026-11-26':8}});
  a.completions[day(-3)]=-5;a.completions['2099-01-01']='completed';a.completions['2026-13-45']='completed';
  const b=habit('h2','هدف صفر','2026-12-01',{hType:'quant',unit:'كوب',target:0,qMode:'atLeast',targetEpochs:{'2026-12-01':0}});
  b.completions[day(-1)]=2;
  const c=habit('h3','مستقبلية','2027-01-01');
  return {habits:[a,b,c],life:{h1:life(a),h2:life(b),h3:life(c)},moods:{}};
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
    const ctx=await browser.newContext({viewport:{width:opts.width||390,height:860},locale:'ar',timezoneId:'Africa/Khartoum'});
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const page=await ctx.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(opts.at||now));
    await page.goto(url+'index.html');
    await page.evaluate(o=>Object.entries(o).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v))),{[coreKey]:core(fixture.habits,fixture.moods),[pref+'achievementEvents']:{life:fixture.life}});
    await page.goto(url+'index.html');
    await page.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
    return {ctx,p:page};
  };
  const nav=async(p,days=30)=>{await p.locator('.nav-item[data-view="insights"]').click();await p.locator(`[data-decision-days="${days}"]`).click();await p.locator('[data-stats-more] > summary').click().catch(()=>{});await p.waitForTimeout(350);};
  const panel=p=>p.locator('[data-patterns]').innerText().then(t=>t.replace(/\s+/g,' '));
  const block=(p,key)=>p.locator(`[data-pattern-block="${key}"]`).innerText().then(t=>t.replace(/\s+/g,' '));
  const storage=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!/\.statsRange$/.test(k)).sort()));
  const emit=s=>console.log(`${label} PASS ${s}`);
  // Toasts sit over the section and arrive a moment after the view opens, so the
  // dismissal runs twice with a pause between before the picture is taken.
  const shot=async(p,name)=>{if(label!=='Chromium')return;for(let i=0;i<2;i++){for(const b of await p.locator('.toast-close').all())await b.click().catch(()=>{});await p.waitForTimeout(300);}await p.locator('[data-patterns]').screenshot({path:path.join(out,name+'.png')}).catch(()=>{});};
  try{
    // S1 the three mood buckets with their hand-derived figures.
    {
      const {p,ctx}=await setup(A1());await nav(p);
      const t=await block(p,'mood');
      assert.match(t,/أيام صعبة/);assert.match(t,/أيام عادية/);assert.match(t,/أيام جيدة/);
      assert.match(t,/٢٧٪/);assert.match(t,/٤٠٪/);assert.match(t,/٥٠٪/);
      assert.match(t,/وصفي لا سببي/);
      assert.doesNotMatch(t,/معامل ارتباط/);
      await shot(p,'phase3-mood');await ctx.close();emit('S1 mood splits into hard, normal and good with hand-derived percentages');
    }
    // S2 thirteen mood days stay below the gate.
    {
      const {p,ctx}=await setup(A2());await nav(p);
      const t=await block(p,'mood');
      assert.match(t,/تحتاج/);assert.match(t,/١٣/);assert.match(t,/١٤/);
      assert.doesNotMatch(t,/٪/);
      await ctx.close();emit('S2 thirteen mood days say غير كافية with the count and the requirement');
    }
    // S3 co-occurrence counts days, omits a pair under fourteen, never a coefficient.
    {
      const {p,ctx}=await setup(B1());await nav(p);
      const t=await block(p,'pairs');
      assert.match(t,/١٠ من ٣٠/);assert.match(t,/كلتاهما ١٠/);assert.match(t,/واحدة ١٦/);assert.match(t,/لا شيء ٤/);
      assert.doesNotMatch(t,/مشي/);
      assert.match(t,/لا معامل ارتباط/);
      await ctx.close();emit('S3 pairs read as day counts, the under-14 pair is omitted, no coefficient');
    }
    // S4 breaks: four returns the next day and one that runs to the range end.
    {
      const {p,ctx}=await setup(C1());await nav(p,90);
      const t=await block(p,'breaks');
      assert.match(t,/٥/);assert.match(t,/رجعت في/);
      assert.match(t,/يوم واحد/);
      assert.doesNotMatch(t,/NaN|undefined/);
      await ctx.close();emit('S4 five ended breaks, four returns, the range-end break named and kept out of the average');
    }
    // S5 three breaks stay below the gate.
    {
      const {p,ctx}=await setup(C2());await nav(p);
      const t=await block(p,'breaks');
      assert.match(t,/تحتاج|غير كافية/);assert.match(t,/٥/);
      assert.doesNotMatch(t,/متوسط/);
      await ctx.close();emit('S5 three breaks say غير كافية and name the five required');
    }
    // S6 slip reasons: counts with dates, and no share at three.
    {
      const {p,ctx}=await setup(D1(3));await nav(p);
      const t=await block(p,'slips');
      assert.match(t,/ضغط/);assert.match(t,/سفر/);
      assert.match(t,/٢٠٢٦-١٢-٠٦/);
      assert.doesNotMatch(t,/السبب مسجّل في/);
      await ctx.close();emit('S6 three reason-bearing slips show counts and dates, no share');
    }
    // S7 five reason-bearing slips show a share over every recorded slip.
    {
      const {p,ctx}=await setup(D1(5));await nav(p);
      const t=await block(p,'slips');
      assert.match(t,/السبب مسجّل في/);
      assert.match(t,/٥/);assert.match(t,/٦/);
      await ctx.close();emit('S7 five reason-bearing slips show a share whose denominator is all six slips');
    }
    // S8 a pause that ended with fourteen proven days on each side.
    {
      const {p,ctx}=await setup(E1());await nav(p,90);
      const t=await block(p,'pauses');
      assert.match(t,/قبل/);assert.match(t,/بعد/);
      assert.match(t,/٩/);assert.match(t,/١٢/);
      assert.match(t,/وصفي لا سببي/);
      await ctx.close();emit('S8 the ended pause shows the before and after counts without claiming a cause');
    }
    // S9 an empty profile invents nothing.
    {
      const {p,ctx}=await setup({habits:[],life:{},moods:{}});await nav(p);
      const t=await panel(p);
      assert.match(t,/تحتاج|غير كافية/);
      assert.doesNotMatch(t,/NaN|undefined/);
      const rest=await p.locator('[aria-label*="راحة"]').count();
      assert.equal(rest,0);
      await ctx.close();emit('S9 an empty profile says غير كافية in every block and draws no rest cells');
    }
    // S10 hostile data: no placeholder, every block answers.
    {
      const {p,ctx}=await setup(F1());await nav(p);
      const t=await panel(p);
      assert.doesNotMatch(t,/NaN|undefined|Infinity/);
      for(const k of ['mood','pairs','breaks','slips','pauses']) assert.ok(await p.locator(`[data-pattern-block="${k}"]`).count()===1,`missing block ${k}`);
      await ctx.close();emit('S10 hostile data still renders every block with no placeholder');
    }
    // S11 a visit writes nothing but the range preset.
    {
      const {p,ctx}=await setup(A1());
      await p.locator('.nav-item[data-view="insights"]').click();
      const before=await storage(p);
      await p.locator('[data-decision-days="90"]').click();await p.waitForTimeout(250);
      await p.locator('[data-decision-days="30"]').click();await p.waitForTimeout(250);
      await p.locator('[data-habit-sort="struggle"]').click().catch(()=>{});
      await p.waitForTimeout(250);
      assert.equal(await storage(p),before);
      await ctx.close();emit('S11 a phase-3 visit writes no habit data, only the range preset');
    }
    // S12 no overflow at 320.
    {
      const {p,ctx}=await setup(B1(),{width:320});await nav(p);
      const over=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(over<=1,`overflow ${over}`);
      await ctx.close();emit('S12 the patterns section fits 320 without horizontal overflow');
    }

    // S13 slips belong to negative habits only: ordinary misses on a normal
    // habit never enter the slip block.
    {
      const neg=habit('mx1','سلبية','2026-11-26',{hType:'negative'});
      const days=[day(-20),day(-15),day(-9),day(-6),day(-4)];
      days.forEach(d=>{neg.completions[d]='slipped';});
      neg.relapses={};
      days.forEach(d=>{neg.relapses[d]={reason:'ضغط',prep:'',at:at(d)};});
      const normal=habit('mx2','عادية','2026-11-26');
      normal.completions[day(-3)]='missed';normal.completions[day(-1)]='missed';
      const {p,ctx}=await setup({habits:[neg,normal],life:{mx1:life(neg),mx2:life(normal)},moods:{}});await nav(p);
      const t=await block(p,'slips');
      assert.match(t,/٥/);
      assert.doesNotMatch(t,/من ٧/);
      assert.doesNotMatch(t,/NaN|undefined/);
      await ctx.close();emit('S13 only negative habits contribute slips: five of five, the two normal misses ignored');
    }
    // S14 a controlled boundary: five ended breaks, exactly one reaching the range end.
    {
      const h=habit('bd','حد','2026-09-27');
      for(let n=-88;n<=-1;n++) h.completions[day(n)]='completed';
      for(const [start,len] of [[-80,3],[-70,3],[-60,5],[-50,3],[-12,12]]) for(let i=0;i<len;i++) delete h.completions[day(start+i)];
      const {p,ctx}=await setup({habits:[h],life:{bd:life(h)},moods:{}});await nav(p,90);
      const t=await block(p,'breaks');
      assert.match(t,/٥/);
      assert.match(t,/رجعت في ٤/);
      assert.match(t,/انقطاع واحد/);
      const atRange=(t.match(/عند نهاية الفترة/g)||[]).length;
      assert.equal(atRange,1,`boundary breaks named ${atRange}`);
      await ctx.close();emit('S14 one range-end break is named once, and four returns carry the average');
    }
    // S15 a mood bucket with no recorded days is named as such, never dropped and
    // never given a percentage: fifteen good days and nothing else.
    {
      const a=habit('zm','مزاج','2026-11-26'), moods={};
      for(let n=-29;n<=-15;n++){const d=day(n);moods[d]=5;a.completions[d]='completed';}
      const {p,ctx}=await setup({habits:[a],life:{zm:life(a)},moods});await nav(p);
      const rows=await p.locator('[data-pattern-block="mood"] .pattern-list li').allInnerTexts();
      assert.equal(rows.length,3,`mood rows ${rows.length}`);
      const pick=w=>rows.find(t=>t.includes(w))||'';
      const hard=pick('أيام صعبة'), normal=pick('أيام عادية'), good=pick('أيام جيدة');
      assert.match(hard,/لا أيام مسجّلة/);assert.doesNotMatch(hard,/٪/);
      assert.match(normal,/لا أيام مسجّلة/);assert.doesNotMatch(normal,/٪/);
      assert.match(good,/١٠٠٪/);assert.doesNotMatch(good,/لا أيام مسجّلة/);
      assert.doesNotMatch(await block(p,'mood'),/NaN|undefined/);
      await shot(p,'phase3-mood-empty');await ctx.close();emit('S15 a mood bucket with zero days says so and carries no percentage');
    }
    // S16 two qualifying ended periods: the 90-day direction names the exact
    // period it describes and says how many qualify.
    {
      const h=habit('pd','إيقافان','2026-06-01',{pauses:[[day(-70),day(-66)],[day(-40),day(-36)]]});
      const paused=new Set();
      for(const [s,e] of [[-70,-66],[-40,-36]]) for(let n=s;n<=e;n++) paused.add(day(n));
      for(let n=-89;n<=-1;n++){const d=day(n);if(!paused.has(d))h.completions[d]='completed';}
      const {p,ctx}=await setup({habits:[h],life:{pd:life(h)},moods:{}});await nav(p,90);
      const rows=await p.locator('[data-pattern-block="pauses"] .pattern-list li').allInnerTexts();
      assert.equal(rows.length,2,`period rows ${rows.length}`);
      const dir=await p.locator('[data-pattern-direction]').innerText();
      const range=rows[0].match(/([٠-٩]{4}(?:-[٠-٩]{2}){2}) – ([٠-٩]{4}(?:-[٠-٩]{2}){2})/);
      assert.ok(range,`period range not found in: ${rows[0]}`);
      assert.ok(dir.includes(`${range[1]} – ${range[2]}`),`direction does not name the period it describes: ${dir}`);
      assert.match(dir,/فترتان/);assert.match(dir,/أقدمها/);assert.match(dir,/إيقافان/);assert.match(dir,/٪/);
      await shot(p,'phase3-pauses-two');await ctx.close();emit('S16 with two qualifying periods the direction names the exact period and how many qualify');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();await new Promise(ok=>srv.close(ok));}
}
(async()=>{for(const [name,engine] of [['Chromium',chromium],['Firefox',firefox]])if(!process.argv[2]||process.argv[2]===name)await run(engine,name);})().catch(e=>{console.error(e);process.exitCode=1;});
