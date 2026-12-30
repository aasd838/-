'use strict';
// Stage 5, G1: the recovery entry. A profile from a newer version must have a
// way out at the same origin, and every build from 1.0.34 on must carry the
// panel itself. Synthetic fixtures only, loopback server, no accounts.
const {chromium,firefox}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require('../_pins/runtime-1.0.34-phase5-daily.json');
const coreKey='habitsProductionV2.v3';
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const newer={schemaVersion:9,habits:[{id:'n1',name:'من إصدار أحدث',hType:'normal',createdAt:Date.now()-10*86400000,schedule:{type:'daily'},completions:{}}],unlockedAchievements:[],moods:{},reviews:{}};
const older={format:'habits-pro-isolated-backup-1',core:{schemaVersion:7,habits:[{id:'o1',name:'من نسخة أقدم',hType:'normal',createdAt:Date.now()-5*86400000,schedule:{type:'daily'},completions:{}}],unlockedAchievements:[],moods:{},reviews:{}},journals:{rescue:{},flex:{},connected:{},achievements:{}}};
(async()=>{
  const srv=http.createServer((q,s)=>{
    const f=new URL(q.url,'http://x').pathname.slice(3)||'index.html';
    const p=path.join(repo,f);
    if(!p.startsWith(repo)||!fs.existsSync(p))return s.writeHead(404).end();
    s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain'}).end(fs.readFileSync(p));
  });
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
  const base=`http://127.0.0.1:${srv.address().port}/-/`;
  for(const engine of [chromium,firefox]){
    const label=engine===chromium?'Chromium':'Firefox';
    const b=await engine.launch();
    const ctx=await b.newContext({viewport:{width:390,height:860}});
    const p=await ctx.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'index.html');
    await p.evaluate(o=>localStorage.setItem('habitsProductionV2.v3',JSON.stringify(o)),newer);
    await p.goto(base+'index.html');
    await p.waitForTimeout(2500);
    assert.equal(await p.locator('#recoveryPanel').count(),1,label+': panel on a newer profile');
    const held=(await p.locator('#recoveryHeld').innerText()).replace(/\s+/g,' ');
    assert.match(held,/1\.0\.34/,label+': the panel states the build version');
    assert.equal(await p.evaluate(()=>!!localStorage.getItem('habitsProductionV2.v3.newer')),true,label+': the newer payload is kept');
    const p2=await ctx.newPage();
    await p2.goto(base+'recovery/index.html');
    await p2.waitForTimeout(2500);
    assert.equal(await p2.locator('#recoveryPanel').count(),1,label+': the /recovery/ entry shows the panel');
    const scope=await p2.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r?r.scope:null).catch(()=>null));
    assert.ok(scope===null||/\/recovery\/$/.test(scope),label+': recovery worker scope stays in its directory, saw '+scope);
    await p.setInputFiles('#recoveryFile',{name:'older.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(older))});
    await p.waitForTimeout(800);
    const go=p.locator('#recoveryGo');
    if(await go.count())await go.click();
    await p.waitForTimeout(1000);
    const restored=await p.evaluate(()=>{const c=JSON.parse(localStorage.getItem('habitsProductionV2.v3')||'null');return c&&c.habits?c.habits.map(h=>h.id):null;});
    assert.ok(restored&&restored.includes('o1'),label+': the v7 export restores, saw '+JSON.stringify(restored));
    assert.equal(await p.evaluate(()=>!!localStorage.getItem('habitsProductionV2.v3.newer')),true,label+': the newer copy survives the restore');
    assert.deepEqual(errors,[],label+': no page errors');
    console.log(label+' PASS recovery entry, kept payload, worker scope and v7 restore');
    await b.close();
  }
  srv.close();
})().catch(e=>{console.error(e);process.exit(1);});
