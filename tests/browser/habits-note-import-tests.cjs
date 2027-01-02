'use strict';
// قَصّ الملاحظات عند استيراد نسخة احتياطية حقيقية: النص يُحفظ عند ٢٠٠، والعدد يُعلن بصيغة عربية صحيحة
const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const K='habitsProductionV2.v3';
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const TODAY='2027-01-02';
const day=off=>{const d=new Date(TODAY+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+off);return d.toISOString().slice(0,10);};
const ar=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const habit=(id,name)=>({id,name,hType:'normal',createdAt:Date.parse('2026-10-20T09:00:00+02:00'),schedule:{type:'daily'},completions:{}});
const base=()=>({schemaVersion:6,habits:[habit('i0','قراءة')],unlockedAchievements:[],moods:{},reviews:{},dayNotes:{}});

async function run(engine,label){
 const server=http.createServer((q,r)=>{const file=new URL(q.url,'http://localhost').pathname.slice(3)||'index.html';if(file==='fixture')return r.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Fixture</title>');const p=path.join(repo,file);return fs.existsSync(p)?r.writeHead(200,{'content-type':types[path.extname(p)]||'text/plain','cache-control':'no-store'}).end(fs.readFileSync(p)):r.writeHead(404).end();});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const url=`http://127.0.0.1:${server.address().port}/-/`;
 const browser=await engine.launch();const errors=[];
 const cx=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:1000}});
 await cx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await cx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
 const ok=(n,c,d)=>assert.ok(c,`${label} ${n}${d?' — '+d:''}`);
 try{
  await p.clock.setFixedTime(new Date(TODAY+'T09:00:00Z'));
  await p.goto(url+'fixture');
  await p.evaluate(({K,payload})=>localStorage.setItem(K,JSON.stringify(payload)),{K,payload:base()});
  await p.goto(url);await p.waitForFunction(x=>window.__booted&&window.APP_BUILD===x,build);await p.waitForTimeout(400);

  const long1='ا'.repeat(250), long2='ب'.repeat(260);
  const file={format:'habits-pro-isolated-backup-1',core:{...base(),dayNotes:{[day(0)]:long1,[day(-1)]:long2}},journals:{rescue:{},flex:{},connected:{},achievements:{}}};

  // العدّ يُحسب حيث يحدث القص، لا بعد أن يصبح النص ٢٠٠
  const validated=await p.evaluate(f=>{const v=HabitsApp.ReleaseData.validate(f);return {cut:v.notesCut,lens:Object.values(v.core.dayNotes).map(x=>x.length)};},file);
  ok('T1 the validating pass reports two cut notes',validated.cut===2&&validated.lens.every(n=>n===200),JSON.stringify(validated));

  // المسار الحقيقي: ملف نسخة احتياطية → معاينة → حفظ بعد المعاينة
  const staged=await p.evaluate(async f=>{
    HabitsApp.ReleaseData.pendingSource='backup-2027-01-02.json';
    const blob=new File([JSON.stringify(f)],'backup-2027-01-02.json',{type:'application/json'});
    const done=HabitsApp.ReleaseData.import(blob);
    await Promise.race([done,new Promise(r=>setTimeout(r,2000))]);
    const dlg=document.querySelector('dialog[open]');
    return {open:!!dlg, apply:!!(dlg&&dlg.querySelector('#p6Apply')), mode:HabitsApp.ReleaseData.staged&&HabitsApp.ReleaseData.staged.mode};
  },file);
  ok('T2 the release-backup preview opens with its save action',staged.open&&staged.apply&&staged.mode==='import',JSON.stringify(staged));

  const applied=await p.evaluate(async ()=>{
    const toasts=[];
    const seen=new MutationObserver(()=>{document.querySelectorAll('.toast,[role=status]').forEach(t=>{const x=(t.textContent||'').replace(/\s+/g,' ').trim();if(x&&!toasts.includes(x))toasts.push(x);});});
    seen.observe(document.body,{childList:true,subtree:true,characterData:true});
    document.querySelector('dialog[open]').querySelector('#p6Apply').click();
    await new Promise(r=>setTimeout(r,2600));
    seen.disconnect();
    const store=JSON.parse(localStorage.getItem('habitsProductionV2.v3'));
    const notes=store.dayNotes||{};
    return {toasts, lens:Object.values(notes).map(x=>x.length), heads:Object.values(notes).map(x=>x.slice(0,1))};
  });
  ok('T3 both notes are stored at exactly 200 characters',applied.lens.length===2&&applied.lens.every(n=>n===200),JSON.stringify(applied.lens));
  ok('T4 the stored text is the imported text cut at the cap',applied.heads.sort().join('')==='اب',JSON.stringify(applied.heads));
  const notice=applied.toasts.find(t=>t.includes('قُصّت'))||'';
  ok('T5 the notice names the cut with the Arabic dual',notice.includes('قُصّت ملاحظتان'),notice||JSON.stringify(applied.toasts));
  ok('T6 the notice carries Arabic-Indic digits only',notice.includes(`${ar(200)} حرفًا`)&&!/[0-9]/.test(notice),notice);
  ok('T7 no page errors',errors.length===0,errors.join(' | '));
  await cx.close();
 }finally{await browser.close();server.close();}
}

(async()=>{
 const engines=process.env.ONE?[[chromium,'Chromium']]:[[chromium,'Chromium'],[firefox,'Firefox']];
 for(const [engine,name] of engines) await run(engine,name);
 console.log('IMPORT TRUNCATION PASS: real release-backup path stores 200-char notes and reports «قُصّت ملاحظتان»');
})().catch(e=>{console.error(e);process.exit(1);});
