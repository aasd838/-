'use strict';
// «المزاج»: وجوه مرسومة بدل الإيموجي، شاشة فيها اليوم والأسبوع والأرقام،
// وتسجيل يوم من آخر ٧ أيام. التخزين كما هو: 1–5 تحت نفس المفاتيح.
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
const WEEK=['أحد','إثن','ثلا','أرب','خمي','جمع','سبت'];
const habit=(id,name)=>({id,name,hType:'normal',createdAt:Date.parse('2026-10-20T09:00:00+02:00'),schedule:{type:'daily'},completions:{}});
const core=(habits,moods)=>({schemaVersion:6,habits,unlockedAchievements:[],moods,reviews:{}});

async function run(engine,label){
 const server=http.createServer((q,r)=>{const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(!/^[a-zA-Z0-9_.-]+$/.test(file))return r.writeHead(404).end();if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/-/`;
 const browser=await engine.launch();const errors=[];
 const shot=async(page,name)=>{if(label==='Chromium'&&process.env.HABITS_QA_OUTPUT)await page.screenshot({path:path.join(process.env.HABITS_QA_OUTPUT,`mood-${name}.png`),animations:'disabled'}).catch(()=>{});};
 const open=async(payload)=>{const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:1000}});await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());const p=await cx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);await p.clock.setFixedTime(new Date(TODAY+'T09:00:00Z'));await p.goto(url+'fixture');await p.evaluate(({K,payload})=>localStorage.setItem(K,JSON.stringify(payload)),{K,payload});await p.goto(url);await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.waitForTimeout(500);return {p,cx};};
 const moodOf=(p,d)=>p.evaluate(([k,d])=>{const m=JSON.parse(localStorage.getItem(k)).moods;return m[d]??null;},[K,d]);
 try{
  // A. الحالة الكاملة: ١٦ يوم مزاج، أسباب تخطي، وسجل عادات
  const habits=[habit('m0','قراءة'),habit('m1','رياضة')];
  for(let i=1;i<=20;i++)habits.forEach((h,hi)=>{h.completions[day(-i)]=hi<=i%3?'completed':'failed';});
  habits[0].skipReasons={[day(-2)]:'busy',[day(-5)]:'busy',[day(-6)]:'tired',[day(-9)]:'forgot'};
  const moods={};for(let i=1;i<=16;i++){if(i===3)continue;moods[day(-i)]=[5,4,3,2,4,5,3,4,2,5,4,3,5,4,2,4][i-1];}
  const {p,cx}=await open(core(habits,moods));
  const keysBefore=await p.evaluate(()=>Object.keys(localStorage).sort());
  // الرئيسية: خمسة وجوه مرسومة بدل الإيموجي، بالأسماء
  const home=await p.evaluate(()=>({count:document.querySelectorAll('#moodCard .mood-btn').length,svg:document.querySelectorAll('#moodCard .mood-btn svg.mood-face').length,emoji:/[\u{1F300}-\u{1FAFF}]/u.test(document.querySelector('#moodCard').textContent),labels:[...document.querySelectorAll('#moodCard .mood-btn-label')].map(x=>x.textContent),open:!!document.querySelector('#moodCard [data-open-mood]')}));
  assert.equal(home.count,5);assert.equal(home.svg,5);assert.equal(home.emoji,false);assert.deepEqual(home.labels,LABELS);assert.equal(home.open,true);
  await shot(p,'home');
  // الضغط على الرئيسية يكتب النهاردة فوراً، والضغط تاني بيشيله
  await p.locator('#moodCard .mood-btn[data-mood="5"]').click();await p.waitForTimeout(200);
  assert.equal(await moodOf(p,TODAY),5);
  await p.locator('#moodCard .mood-btn[data-mood="5"]').click();await p.waitForTimeout(200);
  assert.equal(await moodOf(p,TODAY),null);
  // الشاشة: أربع بطاقات، والأسبوع ٧ خلايا، والفاضي شرطة مش مستوى
  await p.locator('#moodCard [data-open-mood]').click();await p.waitForTimeout(300);
  assert.equal(await p.locator('#responseTitle').textContent(),'المزاج');
  assert.equal(await p.locator('.mood-card-paper').count(),4);
  // لا وجه مختار ولا مزاج محفوظ للنهاردة: زر الحفظ معطّل ظاهرياً
  assert.equal(await p.locator('#moodSave').isDisabled(),true);
  const strip=await p.evaluate(()=>({cells:[...document.querySelectorAll('.mood-day')].map(b=>({day:b.dataset.moodDay,label:b.getAttribute('aria-label'),dash:!!b.querySelector('.mood-day-empty'),face:!!b.querySelector('svg.mood-face')})),title:document.querySelector('.mood-day-title').textContent}));
  assert.equal(strip.cells.length,7);
  assert.deepEqual(strip.cells.map(c=>c.day),[day(-6),day(-5),day(-4),day(-3),day(-2),day(-1),TODAY]);
  for(const c of strip.cells){const want=moods[c.day];assert.equal(c.dash,!want,`dash mismatch ${c.day}`);assert.equal(c.face,!!want,`face mismatch ${c.day}`);if(!want)assert.equal(c.label.includes('بلا مزاج مسجّل'),true);}
  assert.equal(strip.title.startsWith('النهاردة — '),true);
  // اختيار وحفظ للنهاردة
  await p.locator('.mood-face-btn[data-mood-pick="4"]').click();await p.waitForTimeout(120);
  assert.equal(await p.locator('.mood-face-btn[aria-checked="true"]').getAttribute('data-mood-pick'),'4');
  assert.equal(await p.locator('#moodSave').isDisabled(),false);
  await p.locator('#moodSave').click();await p.waitForTimeout(250);
  assert.equal(await moodOf(p,TODAY),4);
  assert.equal(await p.locator('#moodStatus').textContent(),'حُفظ مزاج النهاردة.');
  await shot(p,'sheet');
  // الضغط تاني على نفس الوجه بيشيله، والحفظ بيمسح اليوم
  await p.locator('.mood-face-btn[data-mood-pick="4"]').click();await p.waitForTimeout(120);
  assert.equal(await p.locator('.mood-face-btn[aria-checked="true"]').count(),0);
  await p.locator('#moodSave').click();await p.waitForTimeout(250);
  assert.equal(await moodOf(p,TODAY),null);
  assert.equal(await p.locator('#moodStatus').textContent(),'انشال مزاج النهاردة.');
  // يوم فاضي من الأسبوع: يتفتح، يتسجّل، ويتحفظ تحت تاريخه
  const empty=await p.evaluate(()=>{const t=HabitsApp.DateUtils.todayStr();const c=[...document.querySelectorAll('.mood-day')].find(b=>b.querySelector('.mood-day-empty')&&b.dataset.moodDay!==t);return c?c.dataset.moodDay:null;});
  assert.ok(empty,'no empty day in the strip');
  await p.locator(`[data-mood-day="${empty}"]`).click();await p.waitForTimeout(200);
  const d=new Date(empty+'T00:00:00Z');
  assert.equal(await p.locator('.mood-day-title').textContent(),`${FULL[d.getUTCDay()]} ${ar(d.getUTCDate())} ${['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][d.getUTCMonth()]}`);
  await p.locator('.mood-face-btn[data-mood-pick="2"]').click();await p.waitForTimeout(120);
  await p.locator('#moodSave').click();await p.waitForTimeout(250);
  assert.equal(await moodOf(p,empty),2);
  assert.equal(await p.locator(`[data-mood-day="${empty}"] .mood-day-empty`).count(),0);
  // «اللي بيوقفك»: نفس أسباب التطبيق وعدّها
  const reasons=await p.evaluate(()=>[...document.querySelectorAll('[data-mood-reason]')].map(r=>[r.getAttribute('data-mood-reason'),r.textContent.replace(/\s+/g,' ').trim()]));
  assert.deepEqual(reasons.map(r=>r[0]).sort(),['busy','tired']);
  assert.equal(reasons.find(r=>r[0]==='busy')[1].includes('مرتين'),true);
  // «مزاجك وإنجازك»: نفس كتلة الأنماط — ثلاث صفوف ونسبها
  const tally=await p.evaluate(()=>[...document.querySelectorAll('[data-mood-group]')].map(r=>r.textContent.replace(/\s+/g,' ').trim()));
  assert.equal(tally.length,3);
  assert.equal(tally[0].startsWith('أيام جيدة (٤–٥)'),true);
  assert.equal(tally[1].startsWith('أيام عادية (٣)'),true);
  assert.equal(tally[2].startsWith('أيام صعبة (١–٢)'),true);
  for(const row of tally)assert.equal(/الالتزام [٠-٩]+٪ · [٠-٩]+ من [٠-٩]+/.test(row)||row.includes('لا أيام مسجّلة بهذا المزاج')||row.includes('لا أيام مجدولة'),true,row);
  // Escape يقفل، ومفاتيح التخزين ما اتغيّرتش
  await p.keyboard.press('Escape');await p.waitForTimeout(250);
  assert.equal(await p.evaluate(()=>document.getElementById('responseOverlay').classList.contains('active')),false);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).sort()),keysBefore);
  await cx.close();
  // B. أقل من ١٤ يوم: نفس بوابة الأنماط بالنص
  const few={};for(let i=1;i<=6;i++)few[day(-i)]=4;
  const {p:p2,cx:cx2}=await open(core([habit('m0','قراءة')],few));
  await p2.locator('#moodCard [data-open-mood]').click();await p2.waitForTimeout(300);
  assert.equal(await p2.locator('[data-mood-insufficient]').textContent(),'أيام المزاج المسجّلة ٦ أيام فقط، وتحتاج ١٤ يومًا.');
  assert.equal(await p2.locator('[data-mood-group]').count(),0);
  await cx2.close();
  // C. الإحصائيات: الوجوه ظاهرة في كتلة «المزاج والإنجاز»
  const {p:p3,cx:cx3}=await open(core([habit('m0','قراءة'),habit('m1','رياضة')],(()=>{const m={};for(let i=1;i<=30;i++)m[day(-i)]=[5,4,3,2][i%4];return m;})()));
  await p3.locator('.nav-item[data-view="insights"]').click();await p3.waitForTimeout(1500);
  await p3.locator('[data-decision-days="30"]').click();await p3.waitForTimeout(1800);
  const pat=await p3.evaluate(()=>{const blk=document.querySelector('[data-pattern-block="mood"]');return {faces:blk?blk.querySelectorAll('.mood-tally-face').length:0,text:blk?blk.textContent.replace(/\s+/g,' '):null};});
  assert.equal(pat.faces,3);
  assert.equal(pat.text.includes('أيام جيدة (٤–٥)'),true);
  await cx3.close();
  // D. البوابة على الأيام المغلقة فقط: ١٣ يوم سابق + مزاج النهاردة = لسه ما وصلتش ١٤
  const thirteen={};for(let i=1;i<=13;i++)thirteen[day(-i)]=4;thirteen[TODAY]=5;
  const {p:p4,cx:cx4}=await open(core([habit('m0','قراءة'),habit('m1','رياضة')],thirteen));
  await p4.locator('#moodCard [data-open-mood]').click();await p4.waitForTimeout(400);
  assert.equal(await p4.locator('[data-mood-insufficient]').textContent(),'أيام المزاج المسجّلة ١٣ يومًا فقط، وتحتاج ١٤ يومًا.','today must not count toward the gate');
  assert.equal(await p4.locator('[data-mood-group]').count(),0);
  // اليوم نفسه لسه في الشريط وفي المختار
  assert.equal(await p4.locator(`[data-mood-day="${TODAY}"] svg.mood-face`).count(),1);
  await p4.keyboard.press('Escape');await p4.waitForTimeout(200);
  await p4.locator('.nav-item[data-view="insights"]').click();await p4.waitForTimeout(1500);
  await p4.locator('[data-decision-days="30"]').click();await p4.waitForTimeout(1800);
  const statsShort=await p4.evaluate(()=>{const b=document.querySelector('[data-pattern-block="mood"]');return b?b.textContent.replace(/\s+/g,' '):null;});
  assert.equal(/تحتاج/.test(statsShort),true,'Statistics must stay gated too');
  assert.equal(await p4.locator('[data-pattern-block="mood"] li').count(),0);
  await cx4.close();
  // E. نفس الأرقام بعد حفظ مزاج النهاردة: الشاشة والإحصائيات يتفقان
  const sixteen={};for(let i=1;i<=16;i++)sixteen[day(-i)]=[5,4,3,2][i%4];sixteen[TODAY]=5;
  const eh=[habit('m0','قراءة'),habit('m1','رياضة'),{id:'w0',name:'نافذة',hType:'window',windowFrom:'18:00',windowTo:'22:00',createdAt:Date.parse('2026-10-20T09:00:00+02:00'),schedule:{type:'daily'},completions:{[day(-1)]:'completed'}}];
  for(let i=1;i<=20;i++)eh.forEach((h,hi)=>{h.completions[day(-i)]=hi<=i%3?'completed':'failed';});
  const {p:p5,cx:cx5}=await open(core(eh,sixteen));
  await p5.locator('#moodCard [data-open-mood]').click();await p5.waitForTimeout(400);
  const moodRows=await p5.evaluate(()=>[...document.querySelectorAll('[data-mood-group]')].map(r=>{const m=(r.textContent.replace(/\s+/g,' ').match(/الالتزام [٠-٩]+٪ · [٠-٩]+ من [٠-٩]+/)||[])[0];return m||'';}));
  assert.equal(moodRows.filter(Boolean).length,3);
  await p5.keyboard.press('Escape');await p5.waitForTimeout(200);
  await p5.locator('.nav-item[data-view="insights"]').click();await p5.waitForTimeout(1500);
  await p5.locator('[data-decision-days="30"]').click();await p5.waitForTimeout(1800);
  const statsRows=await p5.evaluate(()=>[...document.querySelectorAll('[data-pattern-block="mood"] li')].map(r=>{const m=(r.textContent.replace(/\s+/g,' ').match(/الالتزام [٠-٩]+٪ · [٠-٩]+ من [٠-٩]+/)||[])[0];return m||'';}));
  // الترتيب مختلف عمداً (الشاشة: جيد ← صعب، الإحصائيات كما هي)، فالمقارنة على المجموعة
  assert.deepEqual(moodRows.slice().sort(),statsRows.slice().sort(),'mood screen and Statistics must report the same figures after saving today');
  assert.deepEqual(moodRows,statsRows.slice().reverse(),'same buckets, opposite display order');
  // عادة «نافذة» مكتملة أمس: يومها لسه مفتوح، فالوجهان لازم يستبعدوها بنفس الطريقة
  const normalRow=moodRows[1];
  assert.equal(/الالتزام [٠-٩]+٪ · [٠-٩]+ من [٠-٩]+/.test(normalRow),true,'normal bucket must carry a figure, not an empty state');
  await cx5.close();
  assert.deepEqual(errors,[],errors.join(' | '));
  console.log(`${label} PASS mood screen: drawn faces on Home and in the sheet, immediate Home write, explicit save, week strip records a past day, skip reasons, the shared 14-day mood block, faces in Statistics, Escape and unchanged storage keys`);
 } finally {await browser.close();server.close();}
}
(async()=>{for(const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']])await run(engine,label);})().catch(e=>{console.error(e);process.exit(1);});
