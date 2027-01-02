'use strict';
// «ملاحظة اليوم»: هامش على الرئيسية يتفتح لمحرّر بحفظ تلقائي وعدّاد،
// وأرشيف «كل ملاحظاتك» قابل للبحث. نافذة الكتابة ٧ أيام ورا؛ القراءة والتعديل بلا حد.
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const K='habitsProductionV2.v3';
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const ar=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const TODAY='2027-01-02';
const day=off=>{const d=new Date(TODAY+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+off);return d.toISOString().slice(0,10);};
const LABELS=['صعب','غير جيد','عادي','جيد','ممتاز'];
const FULL=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const habit=(id,name)=>({id,name,hType:'normal',createdAt:Date.parse('2026-10-20T09:00:00+02:00'),schedule:{type:'daily'},completions:{}});
const core=(habits,moods,dayNotes,reviews)=>({schemaVersion:6,habits,unlockedAchievements:[],moods,reviews:reviews||{},dayNotes:dayNotes||{}});
const label=d=>{const dt=new Date(d+'T00:00:00Z');return `${ar(dt.getUTCDate())} ${MONTHS[dt.getUTCMonth()]}`;};

async function run(engine,labelName){
 const server=http.createServer((q,r)=>{const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(!/^[a-zA-Z0-9_.-]+$/.test(file))return r.writeHead(404).end();if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/-/`;
 const browser=await engine.launch();const errors=[];
 const shot=async(page,name)=>{if(labelName==='Chromium'&&process.env.HABITS_QA_OUTPUT)await page.screenshot({path:path.join(process.env.HABITS_QA_OUTPUT,`note-${name}.png`),animations:'disabled'}).catch(()=>{});};
 const open=async(payload)=>{const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:1000}});await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());const p=await cx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);await p.clock.setFixedTime(new Date(TODAY+'T09:00:00Z'));await p.goto(url+'fixture');await p.evaluate(({K,payload})=>localStorage.setItem(K,JSON.stringify(payload)),{K,payload});await p.goto(url);await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.waitForTimeout(500);return {p,cx};};
 const notesOf=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)).dayNotes||{},K);
 const ok=(name,cond,detail)=>assert.ok(cond,`${labelName} ${name}${detail?' — '+detail:''}`);
 try{
  const habits=[habit('n0','قراءة'),habit('n1','رياضة')];
  habits.forEach((h,hi)=>{for(let i=1;i<=12;i++)h.completions[day(-i)]=hi===0?'completed':'failed';});
  const moods={[day(-2)]:4,[day(-30)]:2};
  const seeded={[day(-2)]:'مشيت مع يوسف بعد الشغل',[day(-30)]:'يوم طويل، قعدت أراجع الأرقام'};
  const {p,cx}=await open(core(habits,moods,seeded,{week:'أسبوع هادي'}));
  const keysBefore=await p.evaluate(()=>Object.keys(localStorage).sort());
  const reviewsBefore=await p.evaluate(k=>JSON.stringify((JSON.parse(localStorage.getItem(k)).reviews)||{}),K);

  // A. الرئيسية: عنوان مربوط بحقل، عدّاد حقيقي، «كل ملاحظاتك» بعددها، و«+ أمس» لأن أمس فاضي
  const home=await p.evaluate(()=>{
    const card=document.querySelector('#dayNoteCard');
    const label=card.querySelector('.note-label'), input=card.querySelector('#dayNoteInput');
    return {label:label&&label.textContent, forId:label&&label.getAttribute('for'), inputId:input&&input.id,
      collapsed:input&&input.classList.contains('is-collapsed'), rows:input&&input.rows,
      count:card.querySelector('#dayNoteCount').textContent.replace(/\s+/g,' ').trim(),
      archive:card.querySelector('.note-archive').textContent,
      archiveCount:card.querySelector('#noteArchiveCount').textContent.replace(/\s+/g,' ').trim(),
      yesterday:!!card.querySelector('[data-note-yesterday]'),
      foot:card.querySelector('.note-foot').textContent,
      placeholder:input.getAttribute('placeholder')};
  });
  ok('A1 the label is tied to the field',home.label==='ملاحظة اليوم — اختياري'&&home.forId==='dayNoteInput'&&home.inputId==='dayNoteInput',JSON.stringify(home));
  ok('A2 collapsed it reads as one bordered line',home.collapsed===true&&home.rows===1,String(home.rows));
  ok('A3 the counter is real and empty',home.count===`٠ من ٢٠٠`,home.count);
  ok('A4 «كل ملاحظاتك» carries the stored count',home.archive==='كل ملاحظاتك'&&home.archiveCount==='ملاحظتان',home.archiveCount);
  ok('A5 «+ أمس» shows because yesterday has no note',home.yesterday===true);
  ok('A6 the card states the seven-day window',home.foot.includes('الكتابة للنهاردة و٧ أيام ورا')&&home.foot.includes('بتتحفظ لوحدها'),home.foot);
  await shot(p,'home-collapsed');

  // B. الكتابة على الرئيسية: العدّاد يتحرك، والحفظ تلقائي، والتأكيد ظاهر
  const typed='نهار شغل طويل، بس خلّصت اللي ورايا';
  await p.locator('#dayNoteInput').fill(typed);
  await p.waitForTimeout(120);
  const live=await p.evaluate(()=>({count:document.querySelector('#dayNoteCount').textContent.replace(/\s+/g,' ').trim(),collapsed:document.querySelector('#dayNoteInput').classList.contains('is-collapsed'),rows:document.querySelector('#dayNoteInput').rows}));
  ok('B1 focusing expands the field and the counter follows typing',live.collapsed===false&&live.rows===3&&live.count===`${ar(typed.length)} من ٢٠٠`,JSON.stringify(live));
  await p.waitForTimeout(700);
  const saved=(await notesOf(p))[TODAY];
  ok('B2 the note saves itself',saved===typed,String(saved));
  const status=await p.locator('#dayNoteStatus').textContent();
  ok('B3 the autosave confirmation is visible',status==='اتحفظت',status);
  ok('B4 the archive count follows the save',(await p.locator('#noteArchiveCount').textContent()).replace(/\s+/g,' ').trim()==='٣ ملاحظات');
  ok('B5 «+ أمس» stays because yesterday is still empty',await p.locator('[data-note-yesterday]').count()===1);
  await shot(p,'home-expanded');

  // C. بعد إعادة التحميل النص محفوظ والعدّاد مطابق
  await p.reload();await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.waitForTimeout(400);
  const after=await p.evaluate(()=>({value:document.querySelector('#dayNoteInput').value,count:document.querySelector('#dayNoteCount').textContent.replace(/\s+/g,' ').trim()}));
  ok('C1 the note survives a reload with its counter',after.value===saved&&after.count===`${ar(typed.length)} من ٢٠٠`,JSON.stringify(after));

  // D. الأرشيف: صفوف لأيام فيها ملاحظة بس، بالتاريخ والمزاج والعادات
  await p.locator('[data-open-notes]').click();await p.waitForTimeout(300);
  ok('D1 the sheet opens as «الملاحظات»',await p.locator('#responseTitle').textContent()==='الملاحظات');
  const sheet=await p.evaluate(()=>({
    cta:document.querySelector('[data-note-today]').textContent,
    search:document.querySelector('#noteSearch').getAttribute('placeholder'),
    days:[...document.querySelectorAll('.note-item')].map(x=>x.dataset.noteDay),
    texts:[...document.querySelectorAll('.note-item-text')].map(x=>x.textContent),
    contexts:[...document.querySelectorAll('.note-item-context')].map(x=>x.textContent),
    missing:[...document.querySelectorAll('.note-missing-day')].map(x=>x.dataset.noteStart)
  }));
  ok('D2 rows only for days with saved notes, newest first',JSON.stringify(sheet.days)===JSON.stringify([TODAY,day(-2),day(-30)]),JSON.stringify(sheet.days));
  ok('D3 the button reads as an edit once today has a note, and the search box is there',sheet.cta==='عدّل ملاحظة النهاردة'&&sheet.search==='دوّر في ملاحظاتك…',JSON.stringify([sheet.cta,sheet.search]));
  const ctx2=sheet.contexts[1]||'';
  ok('D4 a row carries the mood and habit context of its day',ctx2.includes(`مزاج ${LABELS[3]}`)&&/من\s*٢\s*عادات/.test(ctx2),ctx2);
  ok('D5 empty days in the last week are offered for writing',sheet.missing.includes(day(-1))&&sheet.missing.includes(day(-5))&&!sheet.missing.includes(day(-8)),JSON.stringify(sheet.missing));
  await shot(p,'archive');

  // E. البحث يضيّق الصفوف
  await p.locator('#noteSearch').fill('يوسف');await p.waitForTimeout(500);
  const found=await p.evaluate(()=>[...document.querySelectorAll('.note-item')].map(x=>x.dataset.noteDay));
  ok('E1 search narrows to the matching note',JSON.stringify(found)===JSON.stringify([day(-2)]),JSON.stringify(found));
  await p.locator('#noteSearch').fill('كلمة مش موجودة');await p.waitForTimeout(500);
  ok('E2 a miss says so instead of an empty list',(await p.locator('.note-empty').textContent()).includes('كلمة مش موجودة'));
  await p.locator('#noteSearch').fill('');await p.waitForTimeout(500);
  ok('E3 clearing the search brings every note back',await p.locator('.note-item').count()===3);

  // F. ملاحظة قديمة (٣٠ يوم) تتقرأ وتتعدّل — النافذة للكتابة الجديدة بس
  await p.locator(`.note-item[data-note-day="${day(-30)}"] .note-item-text`).click();await p.waitForTimeout(250);
  ok('F1 an old note opens for editing',await p.locator(`.note-item[data-note-day="${day(-30)}"] #noteEditInput`).count()===1);
  await p.locator('#noteEditInput').fill('رجعت للأرقام تاني، وطلعت منها');
  await p.locator(`[data-note-save="${day(-30)}"]`).click();await p.waitForTimeout(300);
  const edited=(await notesOf(p))[day(-30)];
  ok('F2 the edit of a 30-day-old note is saved',edited==='رجعت للأرقام تاني، وطلعت منها',String(edited));

  // G. يوم فاضي جوه النافذة يتكتب، ويوم أقدم منها يُرفض
  await p.locator(`[data-note-start="${day(-5)}"]`).click();await p.waitForTimeout(250);
  await p.locator('#noteEditInput').fill('ملاحظة متأخرة بخمسة أيام');
  await p.locator(`[data-note-save="${day(-5)}"]`).click();await p.waitForTimeout(300);
  ok('G1 a note can be created five days back',(await notesOf(p))[day(-5)]==='ملاحظة متأخرة بخمسة أيام');
  const refused=await p.evaluate(()=>{const before=Object.keys(JSON.parse(localStorage.getItem('habitsProductionV2.v3')).dayNotes).length;const r=HabitsApp.UI.setDayNote('قديمة','2026-11-01');const after=Object.keys(JSON.parse(localStorage.getItem('habitsProductionV2.v3')).dayNotes).length;return {r,before,after};});
  ok('G2 creating on an empty day older than seven is refused',refused.r===false&&refused.after===refused.before,JSON.stringify(refused));

  // H. الحفظ في الأرشيف يحدّث الرئيسية والعدّاد
  await p.locator('#responseClose').click();await p.waitForTimeout(250);
  ok('H1 the archive count on Home matches the store',(await p.locator('#noteArchiveCount').textContent()).replace(/\s+/g,' ').trim()==='٤ ملاحظات');

  // I. الحد ٢٠٠ محفوظ للكتابة
  await p.locator('#dayNoteInput').fill('ا'.repeat(250));await p.waitForTimeout(700);
  const capped=(await notesOf(p))[TODAY];
  ok('I1 the 200-character cap still holds',capped.length===200,String(capped.length));
  ok('I2 the counter stops at the cap',(await p.locator('#dayNoteCount').textContent()).replace(/\s+/g,' ').trim()===`٢٠٠ من ٢٠٠`);

  // J. «+ أمس» يختفي لما أمس يبقى فيه ملاحظة
  await p.evaluate(()=>HabitsApp.UI.setDayNote('ملاحظة أمس','2027-01-01'));
  await p.evaluate(()=>HabitsApp.UI.renderDayNote());await p.waitForTimeout(200);
  ok('J1 «+ أمس» disappears once yesterday has a note',await p.locator('[data-note-yesterday]').count()===0);

  // K. مساحة المراجعة الأسبوعية ما اتلمستش، والمفاتيح كما هي
  const store=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);
  ok('K1 weekly review answers stay their own store, untouched',JSON.stringify(store.reviews||{})===reviewsBefore&&Object.keys(store.dayNotes||{}).every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)),JSON.stringify(store.reviews));
  const keysAfter=await p.evaluate(()=>Object.keys(localStorage).sort());
  ok('K2 no new storage key appeared',JSON.stringify(keysAfter)===JSON.stringify(keysBefore),JSON.stringify(keysAfter));
  ok('K3 no page errors',errors.length===0,errors.join(' | '));
  await cx.close();
 }finally{await browser.close();server.close();}
}

(async()=>{
 for(const [engine,name] of [[chromium,'Chromium'],[firefox,'Firefox']]) await run(engine,name);
 console.log('NOTE SUITE PASS: home field, autosave, counter, archive rows/search/edit, seven-day window, cap');
})().catch(e=>{console.error(e);process.exit(1);});
