'use strict';
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..'), out=process.env.HABITS_QA_OUTPUT||'/tmp';
const {build}=require('../_pins/runtime-1.0.36-paper.json');
const coreKey='habitsProductionV2.v3', pref='habitsProductionV2.', now='2026-12-26T10:00:00Z';
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const daily={type:'daily'}, byWeek={type:'frequency',frequency:3};
const h=(id,over={})=>({id,name:id,hType:'normal',createdAt:+new Date(day(-6)+'T00:00:00+02:00'),schedule:daily,completions:{},...over});
const pin=(r,schedules)=>({born:r.createdAt,schedules:schedules||[{from:new Date(r.createdAt+7200000).toISOString().slice(0,10),value:r.schedule}],...(r.hType==='quant'?{goals:[{at:r.createdAt,mode:r.qMode || 'atLeast',target:r.target}]}:{})});
const core=habits=>({schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{}});
const a=h('قراءة 10 pages',{id:'reader',tiny:'أفتح كتاب Atomic Habits',stack:'بعد صلاة الفجر',completions:Object.fromEntries([-6,-5,-4,-3,-2,-1].slice(0,5).map(d=>[day(d),'completed']))});
const b=h('مشي',{id:'walk',multi:true,perDay:2,minis:{[day(-2)]:Date.parse(day(-2)+'T08:00:00Z')},logs:{[day(-6)]:[-1,-1],[day(-5)]:[-1,-1],[day(-3)]:[Date.parse(day(-3)+'T08:00:00Z')]},completions:{[day(-6)]:'completed',[day(-5)]:'completed',[day(-4)]:'incomplete'}});
const coverage={reader:pin(a),walk:pin(b)};
const nav=page=>page.locator('.nav-item[data-view="insights"]').click();
// The screen renders Arabic-Indic digits; compare the values, not the glyphs.
const ar=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const counts=p=>p.locator('[data-decision-count]').allTextContents().then(list=>list.map(t=>t.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))));
const state=(p,id,d)=>p.evaluate(([i,k])=>HabitsApp.readStatsDecision().byHabit.get(i)?.records.get(k)?.state,[id,d]);
const waitBuild=p=>p.waitForFunction(b=>window.__booted&&APP_BUILD===b,build);
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
async function run(engine,label){
 let offline=false;const errors=[],requests=[];
 const srv=http.createServer((q,s)=>{
   if(offline) return q.socket.destroy();
   const f=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';requests.push(f);
   if(!/^[\w.-]+$/.test(f))return s.writeHead(404).end();
   if(f==='fixture.html')return s.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>fixture</title>');
   const p=path.join(repo,f);if(!fs.existsSync(p))return s.writeHead(404).end();
   s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p));
 });
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${srv.address().port}/-/`;
 const browser=await engine.launch();
 const setup=async(habits,life={},extra={},at=now,fixture=true)=>{
   const ctx=await browser.newContext({viewport:{width:390,height:860},locale:'ar',timezoneId:'Africa/Khartoum'});
   await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   if(fixture) await ctx.addInitScript(()=>{window.__habitsStatsFixture=true;});
   const page=await ctx.newPage();page.setDefaultTimeout(5500);page.on('pageerror',e=>errors.push(e.message));
   if(at===now)await page.clock.setFixedTime(new Date(at));else await page.clock.install({time:new Date(at)});
   await page.goto(url+'fixture.html');
   await page.evaluate(o=>Object.entries(o).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v))),{[coreKey]:core(habits),[pref+'achievementEvents']:{life},[pref+'settings']:{lastExport:Date.parse(now)},...extra});
   await page.goto(url);await waitBuild(page);
   return {ctx,p:page};
 };
 const shot=(p,name,locator)=>label==='Chromium'?(locator?locator.screenshot({path:path.join(out,name+'.png'),animations:'disabled'}):p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'})):Promise.resolve();
 const widthOk=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 const emit=s=>console.log(`${label} PASS ${s}`);
 try {
   {
    const {p,ctx}=await setup([],{},{},now,false);await nav(p);
    assert.equal(await p.evaluate(()=>typeof HabitsApp.readStatsDecision),'undefined');
    assert.match(await p.locator('.decision-empty').textContent(),/لا توجد نتائج مسجّلة/);
    assert.equal(await p.locator('.decision-track, [data-weekly-preview]').count(),0);
    await p.locator('[data-decision-numbers]').click();assert.equal(await p.locator('#decisionNumbers tbody tr').count(),7);
    await p.locator('[data-decision-days="30"]').click();await p.locator('[data-decision-numbers]').click();assert.equal(await p.locator('#decisionNumbers tbody tr').count(),30);
    await ctx.close();
    const c=h('ten',{createdAt:Date.parse(day(-5)+'T00:00:00+02:00'),completions:{[day(-4)]:'completed',[day(-1)]:'completed'}});
    const d=h('ten-other',{createdAt:c.createdAt});
    const retired=h('retired',{createdAt:c.createdAt,completions:{[day(-4)]:'completed'}});
    const test=await setup([c,d],{}, {[pref+'achievementEvents']:{life:{ten:pin(c),'ten-other':pin(d),retired:pin(retired)},retired:{retired:{habit:retired,at:Date.parse(day(-1)+'T12:00:00Z')}}}});await nav(test.p);
    assert.deepEqual(await counts(test.p),['2','0','0','0','8']);
    assert.equal(await test.p.locator('#decisionHabit option[value=retired]').count(),0);
    assert.match(await test.p.locator('.decision-heading').textContent(),/العادات الحالية/);
    // Phase 1 shows a percentage only over proven days and always with a coverage
    // badge; the old bare ratio (2 / 10) must still never appear.
    assert.doesNotMatch(await test.p.locator('.decision-summary').textContent(),/2 \/ 10/);
    assert.match(await test.p.locator('[data-decision-coverage]').textContent(),/تغطية/);
    await test.ctx.close();emit('empty profile and ten proven opportunities with two completions, no ratios');
   }
   {
    const {p,ctx}=await setup([a,b],coverage);
    await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await p.waitForTimeout(160);
    const storage=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    const old=await storage();const start=requests.length;
    await nav(p);assert.deepEqual(await counts(p),['7','1','1','1','2']);
    assert.doesNotMatch(await p.locator('.decision-summary').textContent(),/كامل من المسجّل|7 \/ 10|10 \/ 12/);
    assert.match(await p.locator('[data-decision-coverage]').textContent(),/تغطية/);
    assert.equal(await p.getByText('أفضل العادات').count(),0);assert.equal(await p.getByText('روابط بين العادات').count(),0);
    assert.equal(await p.locator('.decision-detail').count(),0);
    assert.equal(await p.locator('#otherView .review-input, #otherView [data-p4="open-review-actions"]').count(),0);
    assert.equal(await p.locator('#openWeeklyReview').isVisible(),false);
    assert.match(await p.locator('.decision-review-note').textContent(),/المراجعة الأسبوعية في الرئيسية/);
    assert.equal(await p.locator('.decision-column').count(),7);
    assert.match(await p.locator('.decision-column').first().getAttribute('aria-label'),new RegExp(ar(day(-7))));
    assert.ok(await p.locator('.decision-column').evaluateAll(els=>els[0].getBoundingClientRect().x>els.at(-1).getBoundingClientRect().x));
    await p.locator('[data-decision-numbers]').click();assert.equal(await p.locator('#decisionNumbers tbody tr').count(),7);
    await p.locator('[data-decision-numbers]').click();
    await p.waitForTimeout(180);assert.equal(await storage(),old);
    assert.ok(requests.slice(start).every(f=>f==='sw.js'),'stats requested assets or network');
    assert.equal(await widthOk(p),true);await shot(p,'stats-390-7');
    await p.locator('#decisionHabit').selectOption('reader');assert.equal(await p.locator('.decision-detail').getByText(a.tiny,{exact:true}).count(),1);assert.equal(await p.locator('.decision-detail').getByText(a.stack,{exact:true}).count(),1);
    await p.locator('#decisionHabit').selectOption('walk');assert.equal(await p.locator('.decision-detail').getByText('الفرصة الجاية').count(),0);
    assert.match(await p.locator('.decision-rule').first().textContent(),/الكامل أولاً، ثم الجزئي، ثم المصغّر/);
    await p.locator('[data-decision-days="30"]').click();assert.ok([5,6].includes(await p.locator('.decision-column').count()));
    assert.ok(await p.locator('.decision-tick small').count());await shot(p,'stats-390-30');
    await p.locator('[data-decision-numbers]').click();assert.equal(await p.locator('#decisionNumbers tbody tr').count(),30);
    // Every date on the statistics screen uses Arabic-Indic digits, this table too.
    assert.equal(await p.locator('#decisionNumbers tbody tr:first-child th').textContent(),ar(day(-30)));
    assert.equal(await p.locator('#decisionNumbers tbody tr:last-child th').textContent(),ar(day(-1)));
    await shot(p,'stats-390-30-table');
    assert.equal(await widthOk(p),true);
    assert.equal(await p.locator('[data-decision-numbers]').getAttribute('aria-expanded'),'true');
    await p.setViewportSize({width:1920,height:1080});assert.equal(await widthOk(p),true);await shot(p,'stats-1920-30-table');
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const baseline=await counts(p);await p.close();offline=true;
    const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));
    await q.clock.setFixedTime(new Date(now));await q.goto(url);await waitBuild(q);await nav(q);await q.locator('[data-decision-days="30"]').click();assert.deepEqual(await counts(q),baseline);assert.equal(await storageSafe(q,coreKey),JSON.parse(old).find(([k])=>k===coreKey)[1]);
    offline=false;
    await q.locator('.nav-item[data-view="home"]').click();await q.locator('#openWeeklyReview').click();
    assert.equal(await q.locator('#responseTitle').textContent(),'المراجعة الأسبوعية');
    await q.keyboard.press('Shift+Tab');assert.equal(await q.locator('#responseBody [data-p4="open-review-actions"]').evaluate(e=>e===document.activeElement),true);
    await q.keyboard.press('Tab');assert.equal(await q.locator('#responseClose').evaluate(e=>e===document.activeElement),true);
    await q.locator('#responseBody .review-input').first().fill('مراجعة اختبار');
    await q.waitForFunction(k=>Object.values(JSON.parse(localStorage.getItem(k)).reviews).some(x=>x.a==='مراجعة اختبار'),coreKey);
    await q.locator('#responseBody [data-p4="open-review-actions"]').click();
    assert.ok(await q.locator('#p4ReviewHabit').isVisible());
    // The step form opens neutral, and after a save it goes back to neutral: no
    // change type chosen, no value field, preview disabled. The chosen habit stays
    // put, and the saved row carries the real duration of the freeze.
    assert.equal(await q.locator('#p4ReviewType').inputValue(),'');
    assert.equal(await q.locator('#p4ValueLabel').isVisible(),false);
    assert.equal(await q.locator('#responseBody [data-p4="preview-review"]').isDisabled(),true);
    await q.locator('#p4ReviewType').selectOption('week');
    assert.equal(await q.locator('#p4ValueLabel').isVisible(),true);
    assert.equal(await q.locator('#p4ValueLabel').textContent(),'عدد الأسابيع (١–٨)');
    assert.equal(await q.locator('#responseBody [data-p4="preview-review"]').isDisabled(),false);
    const reviewHabit=await q.locator('#p4ReviewHabit').inputValue();
    await q.locator('#p4ReviewValue').fill('3');
    await q.locator('#responseBody [data-p4="preview-review"]').click();
    await q.locator('#responseBody [data-p4="commit-review"]').click();
    assert.match(await q.locator('#reviewStepSlot .connected-panel').last().textContent(),/جمّد ٣ أسابيع/);
    assert.equal(await q.locator('#p4ReviewType').inputValue(),'');
    assert.equal(await q.locator('#p4ValueLabel').isVisible(),false);
    assert.equal(await q.locator('#responseBody [data-p4="preview-review"]').isDisabled(),true);
    assert.equal(await q.locator('#p4ReviewHabit').inputValue(),reviewHabit);
    assert.equal(await q.locator('#p4Preview').textContent(),'حُفظ التغيير للعادة المحددة فقط.');
    await q.locator('#responseClose').click();
    assert.equal(await q.locator('#responseBody .review-input').first().inputValue(),'مراجعة اختبار');
    await q.keyboard.press('Escape');
    assert.equal(await q.locator('#openWeeklyReview').evaluate(el=>el===document.activeElement),true);
    await nav(q);assert.equal(await q.locator('#otherView .review-input, #otherView [data-p4="open-review-actions"]').count(),0);
    await ctx.close();
    emit('12 opportunities produce 7 complete, 1 mini, 1 partial, 1 explicit fail, 2 no-log with no ratios; read-only bytes, RTL/accessibility, saved stack/tiny only, no fallback prompt, 30-day table, offline SW cold reopen; separately editable Home review and action flow');
   }
   {
    const legacy=h('Legacy',{hType:'routine',items:[{id:'z',name:'ثاني Z'},{id:'a',name:'أول A'}],checks:{[day(-2)]:['z','z','gone','gone'],[day(-3)]:['orphan-only','orphan-only'],[day(-4)]:['orphan-aggregate']},completions:{[day(-1)]:'completed',[day(-4)]:'completed'}});
    const l=h('at-least',{hType:'quant',target:8,completions:{[day(-2)]:3}});
    const m=h('at-most',{hType:'quant',qMode:'atMost',target:3,completions:{[day(-1)]:0,[day(-2)]:4}});
    const placeholders=h('placeholder',{multi:true,perDay:2,logs:{[day(-5)]:[-1,-1],[day(-4)]:[-1]},completions:{[day(-5)]:'completed'}});
    const logTest=await setup([placeholders]);await nav(logTest.p);
    assert.equal(await state(logTest.p,'placeholder',day(-4)),'none');assert.equal(await state(logTest.p,'placeholder',day(-5)),'complete');
    await logTest.p.evaluate(d=>{const {Habits,UI}=HabitsApp;Habits.removeLog(Habits.getById('placeholder'),d);UI.renderView();},day(-5));
    assert.equal(await state(logTest.p,'placeholder',day(-5)),'none');
    await logTest.ctx.close();emit('legacy session placeholders do not create partial or timed evidence and undo removes aggregate complete');
    const {p,ctx}=await setup([legacy,l,m],{'at-least':pin(l),'at-most':pin(m)});await nav(p);
    // A habit saved before the schedule journal existed is counted on its current
    // schedule, the same rule Habits.adherence30() and the home screen use, so the
    // unlogged days are counted here instead of being called unproven.
    assert.deepEqual(await counts(p),['3','0','2','1','11']);assert.match(await p.locator('[data-decision-coverage]').textContent(),/الجدول غير مثبت/);assert.match(await p.locator('[data-decision-coverage]').textContent(),/بلا سجل جدول/);
    await p.locator('#decisionHabit').selectOption('Legacy');
    // The item names are the user's text and keep their own characters; the count
    // beside each name is the app's own figure, so it now carries Arabic-Indic
    // digits like every other number the app generates.
    assert.deepEqual(await p.locator('.decision-detail li').allTextContents(),['ثاني Z١','أول Aلا تسجيل مؤكد']);
    assert.match(await p.locator('[data-decision-unavailable]').textContent(),/٤ من الأيام.*معروف: ٣/);
    assert.equal(await state(p,'Legacy',day(-1)),'complete');
    assert.equal(await state(p,'Legacy',day(-3)),'unknown');
    assert.equal(await state(p,'Legacy',day(-4)),'complete');
    assert.equal(await p.locator('.decision-mixed').count(),0);
    assert.deepEqual(await p.evaluate(d=>HabitsApp.readStatsDecision().byHabit.get('Legacy').itemRecords.get(d).marks.length,day(-1)),0);
    await shot(p,'stats-390-item-detail',p.locator('.decision-detail-card'));
    await p.locator('section[aria-labelledby="itemInsightsTitle"] [data-item-history="Legacy"]').click();
    assert.deepEqual(await p.locator('#itemSummary dd').allTextContents(),['١','لا تسجيل مؤكد']);
    await p.locator('#itemHistoryClose').click();
    await p.evaluate(d=>{const {Habits,UI}=HabitsApp;Habits.toggleQuantComplete(Habits.getById('at-least'),d);UI.renderView();},day(-2));assert.equal(await state(p,'at-least',day(-2)),'complete');
    await p.evaluate(d=>{const {Habits,UI}=HabitsApp;Habits.toggleQuantComplete(Habits.getById('at-least'),d);UI.renderView();},day(-2));assert.equal(await state(p,'at-least',day(-2)),'partial');
    assert.equal(await state(p,'at-most',day(-1)),'complete');assert.equal(await state(p,'at-most',day(-2)),'fail');
    await p.evaluate(d=>{const {Habits,UI}=HabitsApp;Habits.setQuantValue(Habits.getById('at-most'),d,-1);UI.renderView();},day(-2));assert.equal(await state(p,'at-most',day(-2)),'none');
    await p.evaluate(d=>{const {Habits,UI}=HabitsApp;const l=Habits.getById('at-least');l.minis[d]=Date.now();Habits._invalidateCache();UI.renderView();},day(-2));
    await p.locator('#decisionHabit').selectOption('at-least');
    assert.equal(await state(p,'at-least',day(-2)),'partial');
    assert.match(await p.locator('.decision-mixed').textContent(),/جزئي مؤكّد في المخطط؛ أيضاً مصغّر مؤكّد/);
    await p.evaluate(d=>{const {Habits,UI}=HabitsApp;Habits.toggleQuantComplete(Habits.getById('at-least'),d);UI.renderView();},day(-2));
    assert.equal(await state(p,'at-least',day(-2)),'complete');
    assert.match(await p.locator('.decision-mixed').textContent(),/كامل في المخطط؛ أيضاً جزئي مؤكّد، مصغّر مؤكّد/);
    emit('legacy aggregate without marks, deduplicated orphan and item IDs, editor order, quantity 3/8, at-most explicit zero and excess, edit/undo invalidation');
    await ctx.close();
   }
   {
    const dated=(date)=>Date.parse(date+'T00:00:00+02:00');
    const w=h('أسبوعي',{id:'weekly',schedule:byWeek,createdAt:dated(day(-18)),completions:{[day(-3)]:'completed',[day(-1)]:'completed'}});
    const overnight=h('نافذة',{id:'night',hType:'window',windowFrom:'22:00',windowTo:'02:00',completions:{[day(-1)]:'completed',[day(-2)]:'completed'}});
    const pause=h('pause',{id:'pause',pauses:[[day(-4),day(-3)]],completions:{[day(-7)]:'completed',[day(-4)]:'completed',[day(-2)]:'skipped'}});
    const r=h('recovery',{id:'recover',minis:{[day(-5)]:dated(day(-5))+100,[day(-4)]:dated(day(-4))+10},completions:{[day(-5)]:'completed'},items:[{id:'x',name:'Legacy item'}]});
    const changed=h('changed',{id:'changed',schedule:{type:'weekly',days:[2]},completions:{[day(-4)]:'completed'}});
    const notBorn=h('legacy epoch',{id:'legacyEpoch',schedule:{type:'weekly',days:[2]}});
    const life=Object.fromEntries([w,overnight,pause,r,changed].map(x=>[x.id,pin(x)]));
    life.changed.schedules=[{from:day(-6),value:daily},{from:day(-4),value:{type:'weekly',days:[1]}},{from:day(-4),value:changed.schedule}];
    life.legacyEpoch={schedules:[{from:day(-6),value:daily},{from:day(-4),value:notBorn.schedule}]};
    const x={[pref+'flex']:{periods:[{scope:'selected',habits:['weekly','pause'],effective:day(-1),end:day(-1)}],rows:{pause:{freezes:{[day(-5)]:{source:'manual',at:dated(day(-4))}}},recover:{recoveries:{[day(-5)]:{amount:'completed',at:dated(day(-4))}}}}}};
    const pageClock='2026-12-25T23:00:00Z';
    const {p,ctx}=await setup([w,overnight,pause,r,changed,notBorn],life,x,pageClock);
    await nav(p);
    assert.match(await p.locator('.decision-weekly').textContent(),/سجّلت ١ من هدف ٣ أيام/);
    assert.equal(await p.evaluate(()=>[...HabitsApp.readStatsDecision().byHabit.get('weekly').weeks.keys()].includes(HabitsApp.readStatsDecision().today)),false);
    assert.match(await p.locator('.decision-weekly').textContent(),/الأسبوع مفتوح، لا يدخل في الحصيلة؛ الهدف ٣ أيام.*أسبوع جزئي/);
    assert.match(await p.locator('[data-decision-coverage]').textContent(),/تغطية جزئية/);
    assert.equal(await state(p,'pause',day(-7)),undefined);assert.equal(await state(p,'pause',day(-5)),undefined);assert.equal(await state(p,'pause',day(-4)),undefined);assert.equal(await state(p,'pause',day(-2)),undefined);assert.equal(await state(p,'pause',day(-1)),undefined);
    assert.equal(await state(p,'recover',day(-5)),'complete');assert.equal(await state(p,'recover',day(-4)),'mini');
    await p.locator('#decisionHabit').selectOption('recover');
    assert.match(await p.locator('.decision-mixed').textContent(),/كامل في المخطط؛ أيضاً مصغّر مؤكّد/);
    assert.deepEqual(await p.locator('.decision-detail li').first().textContent(),'Legacy itemلا تسجيل مؤكد');
    assert.equal(await state(p,'changed',day(-5)),'none');assert.equal(await state(p,'changed',day(-4)),'complete');assert.equal(await state(p,'changed',day(-3)),undefined);
    assert.equal(await state(p,'night',day(-1)),undefined);
    assert.equal(await state(p,'night',day(-2)),'complete');
    await p.locator('#decisionHabit').selectOption('night');
    assert.equal(await p.locator('.decision-raw time').count(),2);
    assert.match(await p.locator('.decision-detail').textContent(),/وقت النافذة التاريخي غير مثبت/);
    assert.deepEqual(await p.evaluate(d=>{
      const {Habits,StablePolicies}=HabitsApp,h=Habits.getById('night'),[a,b]=StablePolicies.bounds(h,d);
      return [StablePolicies.slot(h,new Date(a)).open,StablePolicies.slot(h,new Date(b-1)).key,StablePolicies.slot(h,new Date(b)).open];
    },day(-1)),[true,day(-1),false]);
    await p.evaluate(()=>{const {Habits,UI}=HabitsApp;Habits.update('night',{windowFrom:'06:00',windowTo:'08:00'});UI.renderView();});
    assert.equal(await state(p,'night',day(-1)),undefined);
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).habits.find(h=>h.id==='night').windowFrom==='06:00',coreKey);
    await p.reload();await waitBuild(p);await nav(p);await p.locator('#decisionHabit').selectOption('night');
    assert.equal(await p.locator('.decision-raw time').count(),2);assert.equal(await state(p,'night',day(-1)),undefined);
    await p.clock.fastForward(60*60*1000+50);
    assert.equal(await state(p,'night',day(-1)),undefined);
    await p.clock.fastForward(22*60*60*1000);
    assert.equal(await p.evaluate(()=>HabitsApp.readStatsDecision().today),day(1));
    assert.equal(await state(p,'night',day(-1)),'complete');
    assert.equal(await p.locator('.decision-raw time').count(),2);
    emit('closed Sat-Fri weekly goal uses separate unit; pre-creation, qualified rest, suspension, vacation, schedule epochs, no fabricated legacy denominator; live exclusive window bounds, earlier-close edit and reload cannot prove closure; raw marks always visible, fallback closure invalidates at midnight; mini/recovery/complete precedence');
    await ctx.close();
   }
   {
    const current=h('checks',{hType:'routine',schedule:{type:'weekly',days:[6]},items:[{id:'p',name:'Parité'},{id:'q',name:'بند ثان'}],
      checks:Object.fromEntries([-1,-2,-3,-4,-5].map((j,i)=>[day(j),i===2?['p','p','orphan']:['p']])),pauses:[[day(-3),day(-3)]],completions:{[day(-2)]:'skipped'}});
    const {p,ctx}=await setup([current],{checks:pin(current)}, {[pref+'flex']:{rows:{checks:{freezes:{[day(-5)]:{source:'manual',at:Date.parse(now)}}}}}});
    await nav(p);assert.deepEqual((await counts(p)).slice(0,4),['0','0','0','0']);
    await p.locator('#decisionHabit').selectOption('checks');assert.deepEqual(await p.locator('.decision-detail li').allTextContents(),['Parité٥','بند ثانلا تسجيل مؤكد']);
    await p.locator('section[aria-labelledby="itemInsightsTitle"] [data-item-history="checks"]').click();
    assert.deepEqual(await p.locator('#itemSummary dd').allTextContents(),['٥','لا تسجيل مؤكد']);
    await ctx.close();emit('item marks match the item log on off-cadence, pause, qualified skip and frozen days');
   }
   {
    const e=(result,i)=>({id:`${i}`,day:day(-3),at:Date.parse(day(-3)+'T08:00:00Z')+i,result});
    const neg1=h('neg-a',{hType:'negative',completions:{[day(-3)]:'slipped'}}),neg2=h('neg-b',{hType:'negative',completions:{[day(-3)]:'completed'}}),neg3=h('neg-c',{hType:'negative',completions:{[day(-3)]:'completed'}});
    const rr={'neg-a':{urges:[e('resisted',1)]},'neg-b':{urges:[e('resisted',1),e('slipped',2)]},'neg-c':{urges:[e('slipped',1),e('resisted',2)]}};
    const {p,ctx}=await setup([neg1,neg2,neg3],{}, {[pref+'rescue']:rr});await nav(p);
    assert.deepEqual((await counts(p)).slice(0,4),['0','0','0','3']);
    await ctx.close();emit('native slip overrides a resistance, and both same-day urge recording orders preserve a slip');
   }
   {
    const dated=d=>Date.parse(d+'T00:00:00+02:00');
    const old=h('quant-history',{hType:'quant',qMode:'atMost',target:3,createdAt:dated(day(-12)),completions:{[day(-6)]:3,[day(-5)]:8,[day(-3)]:4,[day(-2)]:4,[day(-1)]:0}});
    const unknown=h('quant-legacy',{hType:'quant',qMode:'atMost',target:3,completions:{[day(-6)]:3,[day(-2)]:0}});
    const life={'quant-history':{...pin(old),goals:[{at:old.createdAt,mode:'atLeast',target:8},{at:dated(day(-3))+36000000,mode:'atMost',target:3}]},
      'quant-legacy':{goals:[{at:unknown.createdAt,mode:'atMost',target:3}]}};
    const {p,ctx}=await setup([old,unknown],life);await nav(p);
    assert.deepEqual((await counts(p)).slice(0,4),['2','0','1','1']);
    assert.equal(await state(p,'quant-history',day(-3)),'unknown');
    await p.locator('#decisionHabit').selectOption('quant-history');assert.deepEqual(await p.locator('.decision-raw li bdi').allTextContents(),[ar(day(-3)),'٤']);
    await p.locator('#decisionHabit').selectOption('quant-legacy');assert.deepEqual(await p.locator('.decision-raw li bdi').allTextContents(),[ar(day(-6)),'٣',ar(day(-2)),'٠']);
    await ctx.close();emit('historical modes and goals, ambiguous edit day and legacy reads show raw values; no retroactive target or status');
   }
   {
    const edit=h('stale-origin',{hType:'quant',target:8,createdAt:Date.parse(day(-12)+'T00:00:00+02:00')});
    const {p,ctx}=await setup([edit],{'stale-origin':pin(edit)},{},'2026-12-25T06:00:00Z');
    await p.evaluate(d=>{const {Habits}=HabitsApp;const h=Habits.getById('stale-origin');Habits.setQuantValue(h,d,8);},day(-1));
    const first=await p.evaluate(d=>HabitsApp.Habits.getById('stale-origin').recordAt[d],day(-1));
    await p.clock.fastForward(4*3600000);
    await p.evaluate(()=>HabitsApp.Habits.update('stale-origin',{qMode:'atMost',target:3}));
    await p.clock.fastForward(3600000);
    await p.evaluate(d=>{const {Habits}=HabitsApp;const h=Habits.getById('stale-origin');Habits.setQuantValue(h,d,2);},day(-1));
    assert.deepEqual(await p.evaluate(d=>{const h=HabitsApp.Habits.getById('stale-origin');return [h.recordAt[d],h.completions[d]];},day(-1)),[first,2]);
    await p.clock.fastForward(12*3600000);
    await nav(p);assert.equal(await state(p,'stale-origin',day(-1)),'unknown');
    assert.deepEqual((await counts(p)).slice(0,4),['0','0','0','0']);
    await p.locator('#decisionHabit').selectOption('stale-origin');
    assert.deepEqual(await p.locator('.decision-raw li bdi').allTextContents(),[ar(day(-1)),'٢']);
    await ctx.close();emit('live edit at 12:00 and replacement at 13:00 keep stale 08:00 recordAt; only raw 2 is shown');
   }
   {
    const today=Date.parse(now), winBase={hType:'window',windowFrom:'22:00',windowTo:'02:00'};
    const neutral=h('neutral-window',{...winBase,pauses:[[day(-5),day(-5)]],completions:Object.fromEntries([-5,-4,-3,-2].map(d=>[day(d),'completed']))});
    const off=h('off-window',{...winBase,schedule:{type:'weekly',days:[6]},completions:{[day(-2)]:'completed'}});
    const journals={[pref+'flex']:{periods:[{scope:'selected',habits:[neutral.id],effective:day(-4),end:day(-4)}],rows:{[neutral.id]:{freezes:{[day(-3)]:{source:'manual',at:today}}}}}};
    const {p,ctx}=await setup([neutral,off],{[neutral.id]:pin(neutral),[off.id]:pin(off)},journals);
    await nav(p);assert.deepEqual((await counts(p)).slice(0,4),['1','0','0','0']);
    for(const d of [-5,-4,-3])assert.equal(await state(p,neutral.id,day(d)),undefined);
    assert.equal(await state(p,off.id,day(-2)),undefined);
    await p.locator('#decisionHabit').selectOption(neutral.id);assert.equal(await p.locator('.decision-raw li').count(),4);
    await p.locator('#decisionHabit').selectOption(off.id);assert.equal(await p.locator('.decision-raw li').count(),1);
    await ctx.close();emit('old window raw completion remains in detail but proven pause, vacation, freeze and off-cadence days stay out of chart');
   }
   {
    const x=h('duplicate',{items:[{id:'i',name:'Duplicate Item'},{id:'j',name:'Other'}],checks:{[day(-3)]:['i']}});
    const {p,ctx}=await setup([x]);
    const bad=core([x,{...x,name:'Duplicate too'}]);
    await p.evaluate(bad=>HabitsApp.ReleaseData.import(new File([JSON.stringify(bad)],'duplicate.json',{type:'application/json'})),bad);
    assert.equal(await p.locator('#p6Apply').count(),0);
    await p.evaluate(([k,bad])=>localStorage.setItem(k,JSON.stringify(bad)),[coreKey,bad]);
    await nav(p);await p.locator('#decisionHabit').selectOption('duplicate');
    assert.deepEqual(await p.locator('.decision-detail li').allTextContents(),['Duplicate Itemلا تسجيل مؤكد','Otherلا تسجيل مؤكد']);
    assert.equal(await state(p,'duplicate',day(-3)),'unknown');
    assert.match(await p.locator('[data-decision-unavailable]').textContent(),/غير متاحة/);
    await ctx.close();emit('duplicate raw IDs rejected for import and unassignable item checks never recovered from normalized state');
   }
   {
    const dated=d=>Date.parse(d+'T00:00:00+02:00');
    const four={type:'frequency',frequency:4};
    const c=h('firstPartial',{schedule:byWeek,createdAt:dated(day(-5)),completions:{[day(-4)]:'completed'}});
    const sat=h('saturdayEdit',{schedule:four,createdAt:dated(day(-25)),completions:{[day(-6)]:'completed',[day(-3)]:'completed'}});
    const mid=h('midweekEdit',{schedule:four,createdAt:dated(day(-25)),completions:{[day(-6)]:'completed',[day(-3)]:'completed'}});
    const prior=h('lastPartial',{schedule:daily,createdAt:dated(day(-25)),completions:{[day(-6)]:'completed'}});
    const todaySat=h('todaySaturdayEdit',{schedule:four,createdAt:dated(day(-25))});
    const imported=h('importedQuota',{schedule:byWeek,createdAt:dated(day(-20)),completions:{[day(-6)]:'completed'}});
    const life={firstPartial:pin(c), saturdayEdit:pin(sat,[{from:day(-25),value:byWeek},{from:day(-7),value:four}]), midweekEdit:pin(mid,[{from:day(-25),value:byWeek},{from:day(-4),value:four}]), lastPartial:pin(prior,[{from:day(-25),value:byWeek},{from:day(-4),value:daily}]),todaySaturdayEdit:pin(todaySat,[{from:day(-25),value:byWeek},{from:day(0),value:four}])};
    const {p,ctx}=await setup([c,sat,mid,prior,todaySat,imported],life);await nav(p);
    const read=id=>p.evaluate(([i,d])=>HabitsApp.readStatsDecision().byHabit.get(i).weeks.get(d),[id,day(-7)]);
    assert.deepEqual(await read('firstPartial'),{week:day(-7),stop:day(-1),available:5,logged:1,target:3});
    assert.equal((await read('saturdayEdit')).target,null);
    assert.equal((await read('saturdayEdit')).available,6);
    assert.equal((await read('midweekEdit')).target,null);assert.equal((await read('lastPartial')).target,null);
    // importedQuota has no journal at all, so it is counted on its current
    // schedule like the home screen does; only a journaled-but-incomplete habit
    // stays unproven.
    assert.ok((await read('importedQuota')).available>0);
    const open=await p.evaluate(()=>Object.fromEntries([...HabitsApp.readStatsDecision().byHabit].map(([k,h])=>[k,h.open?.target??null])));
    assert.equal(open.saturdayEdit,4);assert.equal(open.midweekEdit,4);assert.equal(open.importedQuota,3);assert.equal(open.todaySaturdayEdit,null);
    assert.equal((await counts(p))[3],'0');
    await ctx.close();emit('weekly first/last partial week, date-only Saturday and midweek edits both unverified, no unpinned credit, open goal only when pinned');
   }
   {
    const f=h('morning',{createdAt:Date.parse(day(-20)+'T00:00:00+02:00'),completions:Object.fromEntries(Array.from({length:15},(_,i)=>[day(-17+i),'completed']))});
    const {p,ctx}=await setup([f],{morning:pin(f)},{},'2026-12-26T09:58:00Z');
    await p.evaluate(()=>HabitsApp.Flex.setMode(HabitsApp.Habits.getById('morning'),'auto'));
    const flex=()=>storageSafe(p,pref+'flex');const before=await flex();await nav(p);assert.equal(await flex(),before);
    await p.locator('.nav-item[data-view="home"]').click();
    assert.equal(await p.evaluate(d=>HabitsApp.Flex.freezeOn(HabitsApp.Habits.getById('morning'),d)?.source,day(-1)),'auto');
    await ctx.close();
    const late=await setup([f],{morning:pin(f)},{},'2026-12-26T09:59:00Z');
    await late.p.evaluate(()=>HabitsApp.Flex.setMode(HabitsApp.Habits.getById('morning'),'auto'));
    await nav(late.p);await late.p.clock.fastForward(120000);await late.p.locator('.nav-item[data-view="home"]').click();
    assert.equal(await late.p.evaluate(d=>HabitsApp.Flex.freezeOn(HabitsApp.Habits.getById('morning'),d),day(-1)),null);await late.ctx.close();
    emit('stats entry stays read-only; Home still runs automatic freeze inside morning and does not grant one after noon');
   }
   {
    const f=h('midnight',{createdAt:Date.parse(day(-20)+'T00:00:00+02:00'),completions:Object.fromEntries(Array.from({length:15},(_,i)=>[day(-15+i),'completed']))});
    const at='2026-12-26T21:59:40Z';
    for (const view of ['home','insights']) {
      const {p,ctx}=await setup([f],{midnight:pin(f)},{[pref+'flex']:{rows:{midnight:{mode:'auto'}}}},at);
      const before=await p.locator('#headerDate').textContent();
      if(view==='insights'){
        const old=await storageSafe(p,pref+'flex');await nav(p);assert.equal(await storageSafe(p,pref+'flex'),old);
      }
      assert.equal(await p.evaluate(d=>HabitsApp.Flex.freezeOn(HabitsApp.Habits.getById('midnight'),d),day(0)),null);
      await p.clock.fastForward(45000); // No navigation or manual render after midnight.
      assert.equal(await p.evaluate(d=>HabitsApp.Flex.freezeOn(HabitsApp.Habits.getById('midnight'),d)?.source,day(0)),'auto');
      if(view==='home') assert.notEqual(await p.locator('#headerDate').textContent(),before);
      else assert.match(await p.locator('.decision-heading').textContent(),new RegExp(ar(day(0))));
      await ctx.close();
    }
    emit('independent midnight lifecycle on idle Home and idle Stats refreshes the date and existing auto-freeze without panel entry writes');
   }
   {
    const items=Array.from({length:10},(_,i)=>({id:`i${i}`,name:i%2?'Long text هدف مخطّط '+i:'بند '+i}));
    const habits=Array.from({length:10},(_,i)=>h('perf'+i,{name:`عادة ${i+1}`,createdAt:Date.parse(day(-60)+'T00:00:00+02:00'),items,
      checks:Object.fromEntries(Array.from({length:60},(_,j)=>[day(-60+j),items.slice(0,(i+j)%11).map(it=>it.id)]))}));
    const life=Object.fromEntries(habits.map(x=>[x.id,pin(x)]));
    const {p,ctx}=await setup(habits,life);await nav(p);await p.locator('[data-decision-days="30"]').click();await p.locator('[data-decision-numbers]').click();await p.locator('#decisionHabit').selectOption('perf0');
    assert.equal(await widthOk(p),true);assert.equal(await p.locator('.decision-detail li').count(),10);
    assert.equal(await p.locator('.decision-column[aria-label]').count(),5);
    if (label==='Chromium') {
      const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      for (const width of [390,1920]) {
        await p.setViewportSize({width,height:1000});assert.equal(await widthOk(p),true);
        const samples=await p.evaluate(()=>Array.from({length:30},()=>{const t=performance.now();HabitsApp.Habits._invalidateCache();HabitsApp.UI.renderView();void document.querySelector('[data-decision]').offsetHeight;return performance.now()-t;}).sort((a,b)=>a-b));
        const p95=samples[Math.ceil(samples.length*.95)-1];assert.ok(p95<150,`p95 ${p95}ms at ${width}px`);console.log(`Chromium 4x CPU, 100 items × 60 stored days, ${width}px, cold projection + render/layout P95: ${p95.toFixed(1)}ms (n=30, budget 150ms)`);
        await shot(p,`stats-stress-${width}`);
      }
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    }
    await p.locator('[data-decision-days="7"]').click();
    const next=h('fresh',{id:'fresh',completions:{[day(-1)]:'completed'}});
    await p.evaluate(async data=>HabitsApp.ReleaseData.import(new File([JSON.stringify(data)],'synthetic.json',{type:'application/json'})),core([next]));
    await p.locator('#p6Apply').click();await p.waitForFunction(()=>HabitsApp.readStatsDecision().byHabit.has('fresh'));
    // The imported habit has no journal, so its day is counted on its current schedule.
    assert.deepEqual(await counts(p),['1','0','0','0','5']);
    const remote=h('sync-added',{completions:{[day(-1)]:'completed',[day(-2)]:'completed'}});
    await p.evaluate(async remote=>{
      // Fake only the transport: exercise preview, merge, commit and live state replacement.
      const {ReleaseData}=HabitsApp;const snapshot=ReleaseData.snapshot();snapshot.core.habits.push(remote);
      ReleaseData.relay=async (method,value)=>method==='GET'?{data:snapshot,mode:'v2',revision:1}:{revision:2,data:value.data};
      await ReleaseData.previewSync();
    },remote);
    await p.locator('#p6Apply').click();await p.waitForFunction(()=>HabitsApp.readStatsDecision().byHabit.has('sync-added'));
    assert.deepEqual(await counts(p),['3','0','0','0','9']);
    emit('100 items × 60 stored days, 390/1920 layout and ARIA; live import and mock-transport sync preview/merge/commit invalidate the same open panel');
    await ctx.close();
   }
   assert.deepEqual(errors,[]);
 } finally {await browser.close();await new Promise(ok=>srv.close(ok));}
}
const storageSafe=(p,k)=>p.evaluate(k=>localStorage.getItem(k),k);
(async()=>{for(const [name,engine] of [['Chromium',chromium],['Firefox',firefox]])if(!process.argv[2]||process.argv[2]===name)await run(engine,name);})().catch(e=>{console.error(e);process.exitCode=1;});
