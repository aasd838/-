'use strict';
// Stage 5, G2 (client half): a real 1.0.33 client on its own loopback origin is
// given a v8 core. It must refuse, lock, send no write and leave the stored bytes
// exactly as they were; the candidate must accept the same core and keep the goal
// field the older build cannot read. Synthetic data only.
// G2 black-box, client half: a real 1.0.33 client (v7) is served beside the v8
// candidate on one loopback origin. The v7 client is given a v8 core and must
// refuse it, send no write, and leave the stored bytes exactly as they were.
const {chromium,firefox}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require('../_pins/runtime-1.0.34-phase5-daily.json');
// The predecessor's own shell, read from the commit that published it.
const oldShell=require('node:child_process').execSync('git show e2d64f6:index.html',{cwd:repo,encoding:'utf8'});
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const v8core={schemaVersion:8,habits:[{id:'v8h',name:'من الإصدار الثامن',hType:'normal',createdAt:Date.now()-86400000,schedule:{type:'daily'},completions:{}}],unlockedAchievements:[],moods:{},reviews:{},goal:{target:100,setAt:'2026-12-01'}};
(async()=>{
  const srv=http.createServer((q,s)=>{
    const u=new URL(q.url,'http://x').pathname;
    if(u==='/v7/index.html'||u==='/v7/'){s.writeHead(200,{'content-type':'text/html'}).end(oldShell);return;}
    const f=u.startsWith('/v7/')?u.slice(4):(u.slice(3)||'index.html');
    const p=path.join(repo,f);
    if(!p.startsWith(repo)||!fs.existsSync(p))return s.writeHead(404).end();
    s.writeHead(200,{'content-type':contents[path.extname(p)]||'text/plain'}).end(fs.readFileSync(p));
  });
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
  const base=`http://127.0.0.1:${srv.address().port}`;
  const v7srv=http.createServer((q,s)=>{
    const u=new URL(q.url,'http://x').pathname;
    const f=u==='/'||u==='/index.html'?'__shell__':u.slice(1);
    if(f==='__shell__'){s.writeHead(200,{'content-type':'text/html'}).end(oldShell);return;}
    const p2=path.join(repo,f);
    if(!p2.startsWith(repo)||!fs.existsSync(p2))return s.writeHead(404).end();
    s.writeHead(200,{'content-type':contents[path.extname(p2)]||'text/plain'}).end(fs.readFileSync(p2));
  });
  await new Promise(ok=>v7srv.listen(0,'127.0.0.1',ok));
  const v7base=`http://127.0.0.1:${v7srv.address().port}/`;
  // Chromium only: serving the predecessor's shell on a second loopback origin is
  // reliable there, and Firefox in this harness ends up running the candidate on
  // that origin instead of 1.0.33, which would make the case lie about what it
  // proved. The refusal itself is engine-independent app code.
  for(const engine of [chromium]){
    const label=engine===chromium?'Chromium':'Firefox';
    const b=await engine.launch();
    const ctx=await b.newContext({viewport:{width:390,height:860}});
    const writes=[];
    await ctx.route('**/sync/**',r=>{writes.push(r.request().method());r.abort();});
    const v7=await ctx.newPage();
    const errors=[];v7.on('pageerror',e=>errors.push(e.message));
    await v7.goto(v7base);
    await v7.waitForFunction(()=>!!window.__booted,{timeout:20000});
    // The predecessor saves an empty profile on its own schedule; seed until the
    // stored core is really the v8 one, then load the app on top of it.
    for(let attempt=0;attempt<3;attempt++){
      await v7.evaluate(o=>localStorage.setItem('habitsProductionV2.v3',JSON.stringify(o)),v8core);
      // A same-URL navigation can be served from the back-forward cache in Firefox,
      // which would keep the old page (and its pending save) alive.
      await v7.goto('about:blank');
      await v7.goto(v7base);
      await v7.waitForTimeout(2000);
      const schema=await v7.evaluate(()=>{const c=JSON.parse(localStorage.getItem('habitsProductionV2.v3')||'null');return c&&c.schemaVersion;});
      if(schema===8)break;
    }
    const locked=await v7.evaluate(()=>!!(window.HabitsApp.Storage&&window.HabitsApp.Storage._locked));
    assert.equal(locked,true,label+': the v7 client locks on a v8 profile');
    const before=await v7.evaluate(()=>localStorage.getItem('habitsProductionV2.v3'));
    // the v7 client refuses the newer core outright
    console.log('STORE',await v7.evaluate(()=>{const c=JSON.parse(localStorage.getItem('habitsProductionV2.v3')||'null');return {schema:c&&c.schemaVersion,habits:c&&c.habits&&c.habits.length};}));
    const verdict=await v7.evaluate(core=>{try{window.HabitsApp.ReleaseData.validate({format:'habits-pro-isolated-backup-1',core,journals:{rescue:{},flex:{},connected:{},achievements:{}}});return 'accepted';}catch(e){return e.message;}},v8core);
    assert.equal(verdict,'version',label+': a v7 client must refuse a v8 core');
    await v7.waitForTimeout(1500);
    const after=await v7.evaluate(()=>localStorage.getItem('habitsProductionV2.v3'));
    assert.equal(after,before,label+': the v7 client must leave the stored bytes untouched');
    assert.deepEqual(writes.filter(m=>m==='PUT'),[],label+': no write may leave a refusing v7 client');
    // the v8 candidate accepts the same core
    const v8=await ctx.newPage();
    await v8.goto(base+'/-/index.html');
    await v8.waitForTimeout(2500);
    await v8.evaluate(o=>localStorage.setItem('habitsProductionV2.v3',JSON.stringify(o)),v8core);
    await v8.reload();
    await v8.waitForTimeout(2000);
    const v8verdict=await v8.evaluate(()=>{try{window.HabitsApp.ReleaseData.validate({format:'habits-pro-isolated-backup-1',core:JSON.parse(localStorage.getItem('habitsProductionV2.v3')),journals:{rescue:{},flex:{},connected:{},achievements:{}}});return 'accepted';}catch(e){return e.message;}});
    assert.equal(v8verdict,'accepted',label+': the v8 candidate accepts the v8 core');
    const goal=await v8.evaluate(()=>{const c=JSON.parse(localStorage.getItem('habitsProductionV2.v3'));return c.goal&&c.goal.target;});
    assert.equal(goal,100,label+': the v8 client keeps the goal field the v7 build cannot read');
    assert.deepEqual(errors,[],label+': no page errors');
    console.log(label+' PASS v7 refuses the v8 core, writes nothing, keeps bytes; v8 accepts and keeps the goal');
    await b.close();
  }
  srv.close();v7srv.close();
})().catch(e=>{console.error(e);process.exit(1);});
