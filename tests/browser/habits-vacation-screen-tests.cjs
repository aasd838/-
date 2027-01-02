'use strict';
// «إجازة/مرض»: الحالة، الضغطة السريعة، الفترة بالتقويم، فتراتك، وأثر الأيام المحايدة
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const K='habitsProductionV2.v3', FLEX='habitsProductionV2.flex';
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const TODAY='2027-01-02';
const day=off=>{const d=new Date(TODAY+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+off);return d.toISOString().slice(0,10);};
const ar=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const habit=(id,name,extra={})=>({id,name,hType:'normal',createdAt:Date.parse('2026-10-20T09:00:00+02:00'),schedule:{type:'daily'},completions:{},...extra});

async function run(engine,label){
 const server=http.createServer((q,r)=>{const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>F</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/-/`;
 const browser=await engine.launch();const errors=[];
 const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:1100}});
 await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await cx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
 const ok=(n,c,d)=>assert.ok(c,`${label} ${n}${d?' — '+d:''}`);
 const periods=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}').periods||[],FLEX);
 const openSheet=async()=>{await p.locator('#homeHabitActions [data-flex="open-vacation"]').click();await p.waitForTimeout(400);};
 try{
  await p.clock.setFixedTime(new Date(TODAY+'T09:00:00Z'));
  const habits=[habit('h0','قراءة'),habit('h1','رياضة'),habit('h2','مشي'),habit('w0','نافذة',{hType:'window',windowFrom:'18:00',windowTo:'22:00'})];
  habits.forEach(h=>{for(let i=1;i<=12;i++)h.completions[day(-i)]='completed';});
  const payload={schemaVersion:6,habits,unlockedAchievements:[],moods:{},reviews:{},dayNotes:{},settings:{theme:'light'}};
  await p.goto(url+'fixture');
  await p.evaluate(({K,FLEX,payload})=>{localStorage.setItem(K,JSON.stringify(payload));localStorage.setItem(FLEX,JSON.stringify({rows:{},periods:[]}));},{K,FLEX,payload});
  await p.goto(url);await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.waitForTimeout(500);

  // A. لا فترة: الشريحة كما هي، والورقة فيها الضغطة السريعة والفترة وفتراتك فاضية
  ok('A1 the Home chip reads «إجازة أو مرض»',(await p.locator('#homeHabitActions [data-flex="open-vacation"]').textContent()).trim()==='إجازة أو مرض');
  await openSheet();
  const empty=await p.evaluate(()=>({title:document.querySelector('#responseTitle').textContent,status:document.querySelectorAll('.flex-status').length,quick:document.querySelectorAll('[data-flex-quick]').length,form:!!document.querySelector('#flexVacationForm'),empty:((document.querySelector('.flex-empty')||{}).textContent||'').trim(),morning:document.querySelectorAll('#responseBody #flexMorningSetting').length}));
  ok('A2 the sheet opens with quick actions, the form, and an empty list',empty.title==='إجازة أو مرض'&&empty.status===0&&empty.quick===3&&empty.form===true&&empty.empty.length>0,JSON.stringify(empty));
  ok('A3 the morning review toggle is no longer in the sheet',empty.morning===0);

  // B. ضغطة واحدة: «مريض النهاردة» تكتب فترة تغطي النهاردة
  await p.locator('[data-flex-quick="sick-today"]').click();await p.waitForTimeout(500);
  const afterQuick=await periods();
  ok('B1 one tap creates a sick period covering today',afterQuick.length===1&&afterQuick[0].kind==='sick'&&afterQuick[0].start===TODAY&&afterQuick[0].effective===TODAY&&afterQuick[0].end===TODAY&&afterQuick[0].scope==='all',JSON.stringify(afterQuick));
  const status=await p.evaluate(()=>({flag:(document.querySelector('.flex-status-flag')||{}).textContent||'',title:(document.querySelector('.flex-status-title')||{}).textContent||'',meta:(document.querySelector('.flex-status-meta')||{}).textContent||'',impact:(document.querySelector('.flex-status-impact')||{}).textContent||'',acts:[...document.querySelectorAll('.flex-status-actions button')].map(b=>b.textContent.trim())}));
  ok('B2 the status card names the day, the end, and the impact',status.flag==='شغالة الآن'&&status.title==='في راحة — مرض'&&status.meta.includes('يوم')&&status.meta.includes('لحد'),JSON.stringify(status));
  ok('B3 the impact counts the live streaks',/٤ سلسلة|٤ سلاسل|أربع/.test(status.impact)||status.impact.includes('٤'),status.impact);
  ok('B4 both actions are there, the extension shows the new end',status.acts.length===2&&status.acts[0].includes('أنهِ الراحة بعد النهاردة')&&status.acts[1].includes('مدّد يوم')&&status.acts[1].includes(ar(3)),JSON.stringify(status.acts));
  await p.keyboard.press('Escape');await p.waitForTimeout(300);
  ok('B5 the Home chip shows the rest state',(await p.locator('#homeHabitActions [data-flex="open-vacation"]').textContent()).replace(/\s+/g,' ').trim()===`في راحة · يوم ١ من ١`);

  // C. الأيام المغطاة محايدة: الحالة «راحة»، والسلسلة كما هي، والنافذة ما بتفتحش
  const neutral=await p.evaluate(()=>{
    const S=HabitsApp.State,H=HabitsApp.Habits;
    const h=S.habits.find(x=>x.id==='h0'),w=S.habits.find(x=>x.id==='w0');
    return {state:H.dayState(h,HabitsApp.DateUtils.todayStr()),streak:H.calculateStreak(h).current,window:H.dayState(w,HabitsApp.DateUtils.todayStr())};
  });
  ok('C1 a covered day is a rest day, not a miss',neutral.state==='vacation'||neutral.state==='rest',neutral.state);
  ok('C2 the streak is preserved, not advanced',neutral.streak===12,String(neutral.streak));
  ok('C3 a window habit shows no open window on a covered day',neutral.window!=='pending',neutral.window);

  // D. التمديد يوم واحد
  await openSheet();
  await p.locator('[data-flex="extend-vacation"]').click();await p.waitForTimeout(500);
  const extended=await periods();
  ok('D1 extend adds one day',extended[0].end===day(1),JSON.stringify(extended.map(x=>[x.start,x.end])));
  ok('D2 the status card follows the new end',(await p.locator('.flex-status-meta').textContent()).includes('من ٢'),await p.locator('.flex-status-meta').textContent());

  // E. «إجازة من بكرة» تجهّز النموذج وتفتح التقويم
  await p.locator('[data-flex-quick="vacation-tomorrow"]').click();await p.waitForTimeout(400);
  const prep=await p.evaluate(()=>({kind:[...document.querySelectorAll('[data-flex-kind]')].find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.flexKind,picker:!!document.querySelector('.flex-picker'),from:(document.querySelector('[data-flex-picker="start"] b')||{}).textContent||''}));
  ok('E1 it prefills a vacation from tomorrow and opens the picker',prep.kind==='vacation'&&prep.picker===true,JSON.stringify(prep));

  // F. التقويم: بداية ونهاية، والحد ١٤ في التقويم نفسه
  const far=day(20);
  // البداية من «إجازة من بكرة» هي بكرة؛ لمسة على يوم ثالث تمدّ النهاية
  await p.locator(`[data-flex-day="${day(3)}"]`).click();await p.waitForTimeout(250);
  const span=await p.evaluate(()=>({feedback:(document.querySelector('#flexVacationFeedback')||{}).textContent||'',duration:(document.querySelectorAll('.flex-field.static b')[0]||{}).textContent||'',inRange:document.querySelectorAll('.flex-day.in').length}));
  ok('F1 a start and an end give a three-day span',span.duration.includes('٣ أيام')&&span.inRange===3,JSON.stringify(span));
  await p.locator(`[data-flex-day="${far}"]`).click();await p.waitForTimeout(250);
  const over=await p.evaluate(()=>({feedback:(document.querySelector('#flexVacationFeedback')||{}).textContent||'',duration:(document.querySelectorAll('.flex-field.static b')[0]||{}).textContent||''}));
  ok('F2 a span over fourteen days is refused in the picker, with the reason',over.feedback.includes('١٤')&&over.duration.includes('يوم واحد'),JSON.stringify(over));

  // G. الحفظ: فترة إجازة لثلاثة أيام على عادة واحدة، والأثر يحسب سلسلتها فقط
  await p.locator('[data-flex-day="' + day(3) + '"]').click();await p.waitForTimeout(200);
  await p.locator('[data-flex-habit="h0"]').click();await p.waitForTimeout(300);
  const scopeLine=await p.evaluate(()=>({impact:(document.querySelector('#flexImpact')||{}).textContent||'',on:[...document.querySelectorAll('.flex-habit-chips .on')].map(b=>b.textContent.trim())}));
  ok('G1 picking a habit switches the scope and the impact counts it',scopeLine.on.join(',')==='قراءة'&&scopeLine.impact.includes('٣ أيام محايدة'),JSON.stringify(scopeLine));
  await p.locator('#flexVacationForm button[type="submit"]').click();await p.waitForTimeout(500);
  const saved=await periods();
  ok('G2 the period saves with the chosen scope',saved.length===2&&saved.some(x=>x.kind==='vacation'&&x.start===day(1)&&x.end===day(3)&&x.scope==='selected'&&x.habits.join()==='h0'),JSON.stringify(saved));
  ok('G3 the list shows the saved period',(await p.locator('.flex-period-row').count())===2);
  // تكرار نفس الفترة يُرفض بشرح
  // نفس المدى ونفس النوع ونفس العادات: الحفظ تاني يُرفض
  await p.locator('#flexVacationForm button[type="submit"]').click();await p.waitForTimeout(400);
  const dup=await p.evaluate(()=>({feedback:(document.querySelector('#flexVacationFeedback')||{}).textContent||'',n:JSON.parse(localStorage.getItem('habitsProductionV2.flex')).periods.length}));
  ok('G4 a duplicate is refused and explained',dup.n===2&&dup.feedback.includes('بالفعل'),JSON.stringify(dup));

  // H. الإنهاء: من بكرة، والشريحة ترجع لحالتها
  await p.locator('.flex-status [data-flex="end-vacation"]').click();await p.waitForTimeout(500);
  const ended=await p.evaluate(()=>JSON.parse(localStorage.getItem('habitsProductionV2.flex')).periods.find(p=>p.kind==='sick'));
  ok('H1 ending keeps today and stops tomorrow',ended.ended===TODAY,JSON.stringify(ended));
  const states=await p.evaluate(()=>[...document.querySelectorAll('.flex-period-row')].map(r=>({state:r.querySelector('.flex-period-state').textContent,edit:!!r.querySelector('[data-flex="edit-vacation"]')})));
  // الإنهاء بعد النهاردة يعني النهاردة لسه راحة، والفترة القادمة «قادمة»
  ok('H2 today stays a rest day, the edit link is gone, the future one reads «قادمة»',states.length===2&&states[0].state==='شغالة'&&states[0].edit===false&&states.some(s=>s.state==='قادمة'),JSON.stringify(states));

  // K. المانع ١: البداية السارية في الصف تطابق بطاقة الحالة
  const past = {id:'p9',kind:'vacation',start:day(-10),effective:day(0),end:day(2),scope:'all',habits:[]};
  await p.evaluate(({FLEX,past})=>{const f=JSON.parse(localStorage.getItem(FLEX));f.periods.push(past);localStorage.setItem(FLEX,JSON.stringify(f));},{FLEX,past});
  await p.evaluate(()=>{HabitsApp.UI.render();HabitsApp.UI.paintFlexVacation();});await p.waitForTimeout(400);
  const clamped=await p.evaluate(()=>{
    const row=document.querySelector('[data-period-row="p9"] .flex-period-dates')?.textContent.replace(/\s+/g,' ').trim();
    const p9=JSON.parse(localStorage.getItem('habitsProductionV2.flex')).periods.find(x=>x.id==='p9');
    const U=window.HabitsApp.UI;
    return {row,start:p9.start,effective:p9.effective,end:p9.end,day:U.flexPeriodDay(p9),total:U.flexPeriodTotal(p9)};
  });
  ok('K1 the row shows the effective start, so row and status agree',clamped.row.startsWith('٢ –'),JSON.stringify(clamped));
  ok('K2 the clamped period is day one of three, though it was saved ten days back',clamped.start!==clamped.effective&&clamped.day===1&&clamped.total===3,JSON.stringify(clamped));

  // L. المانع ٢: بعد الإنهاء الطول على النهاية الفعلية، ولا زر إنهاء
  const endedCard=await p.evaluate(()=>{
    const id=JSON.parse(localStorage.getItem('habitsProductionV2.flex')).periods.find(x=>x.id==='p9').id;
    window.HabitsApp.Flex.endVacation(id);
    window.HabitsApp.UI.render();window.HabitsApp.UI.paintFlexVacation();
    const st=window.HabitsApp.UI.flexActivePeriod();
    return {total:st?window.HabitsApp.UI.flexPeriodTotal(st):null,day:st?window.HabitsApp.UI.flexPeriodDay(st):null,
      meta:(document.querySelector('.flex-status-meta')||{}).textContent.replace(/\s+/g,' ').trim(),
      endBtn:document.querySelectorAll('.flex-status [data-flex="end-vacation"]').length,
      extBtn:document.querySelectorAll('.flex-status [data-flex="extend-vacation"]').length,
      note:((document.querySelector('.flex-status-done')||{}).textContent||'').trim()};
  });
  ok('L1 the total follows the ended date',endedCard.total===1&&endedCard.day===1,JSON.stringify(endedCard));
  ok('L2 the End action is gone and the card says it finished',endedCard.endBtn===0&&endedCard.extBtn===0&&endedCard.note.length>0,JSON.stringify(endedCard));

  // M. إلغاء فترة قادمة: الصف يحتفظ بالمدى المخطط ويقول «ملغاة»
  const cancelled=await p.evaluate(()=>{
    const today=window.HabitsApp.DateUtils.todayStr();
    const shift=(d,n)=>window.HabitsApp.Flex.shift(d,n);
    const id='pc1';
    const f=JSON.parse(localStorage.getItem('habitsProductionV2.flex'));
    f.periods.push({id,kind:'vacation',start:shift(today,2),effective:shift(today,2),end:shift(today,4),scope:'all',habits:[]});
    localStorage.setItem('habitsProductionV2.flex',JSON.stringify(f));
    window.HabitsApp.UI.render();window.HabitsApp.UI.paintFlexVacation();
    const btn=document.querySelector('[data-period-row="pc1"] [data-flex="end-vacation"]');
    const hadCancel=!!btn;
    if(btn) btn.click();
    return {hadCancel,start:shift(today,2),end:shift(today,4),today};
  });
  await p.waitForTimeout(400);
  const cancelledRow=await p.evaluate(()=>{
    const row=document.querySelector('[data-period-row="pc1"]');
    return {text:row?row.textContent.replace(/\s+/g,' ').trim():null,
      dates:row?row.querySelector('.flex-period-dates').textContent.replace(/\s+/g,' ').trim():null,
      state:row?row.querySelector('.flex-period-state').textContent.trim():null,
      feedback:(document.querySelector('#flexVacationFeedback')||{}).textContent.trim(),
      stored:JSON.parse(localStorage.getItem('habitsProductionV2.flex')).periods.find(x=>x.id==='pc1')};
  });
  ok('M1 a future period offers «إلغاء»',cancelled.hadCancel===true,JSON.stringify(cancelled));
  const wantDates=`${ar(Number(day(2).slice(-2)))} – ${ar(Number(day(4).slice(-2)))} يناير · الكل`;
  ok('M2 the cancelled row keeps the planned range, not the cancellation date',cancelledRow.dates===wantDates,`${cancelledRow.dates} vs ${wantDates}`);
  ok('M3 the row reads «ملغاة» and the notice says the period was cancelled',cancelledRow.state==='ملغاة'&&cancelledRow.feedback==='أُلغيت الفترة.',JSON.stringify({state:cancelledRow.state,feedback:cancelledRow.feedback}));
  ok('M4 the stored period keeps its planned end and records the cancellation',cancelledRow.stored.end===cancelled.end&&cancelledRow.stored.ended===cancelled.today,JSON.stringify(cancelledRow.stored));

  // I. الإعدادات: المفتاح انتقل إليها ويحفظ القيمة
  const morning=await p.evaluate(()=>{
    HabitsApp.UI.openSettings();HabitsApp.UI.openSettingsPage('reminders',false);
    const t=document.getElementById('flexMorningSetting');
    const before=JSON.parse(localStorage.getItem('habitsProductionV2.flex')).morning;
    t.click();
    return {found:!!t,checked:t.getAttribute('aria-checked'),before,after:JSON.parse(localStorage.getItem('habitsProductionV2.flex')).morning};
  });
  ok('I1 the morning review toggle lives in Settings and writes the stored value',morning.found===true&&morning.after===false&&morning.before!==false,JSON.stringify(morning));

  // J. لا مفتاح تخزين جديد، والشكل محفوظ
  const keys=await p.evaluate(()=>Object.keys(localStorage).sort());
  ok('J1 no new storage key appeared',keys.every(k=>!k.includes('flexPeriods')&&!k.includes('vacation')),keys.join(','));
  ok('J2 no page errors',errors.length===0,errors.slice(0,2).join(' | '));
  await cx.close();
 }finally{await browser.close();server.close();}
}

(async()=>{
 const engines=process.env.ONE?[[chromium,'Chromium']]:[[chromium,'Chromium'],[firefox,'Firefox']];
 for(const [engine,name] of engines) await run(engine,name);
 console.log('VACATION SUITE PASS: status, quick tap, picker with the 14-day cap, scope, duplicate, extend, end, list, settings move');
})().catch(e=>{console.error(e);process.exit(1);});
