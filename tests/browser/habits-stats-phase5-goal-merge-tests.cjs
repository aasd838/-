'use strict';
// Stage 5, B3: the cumulative goal merges as one decision. The sync merge used to
// take the first side that had a goal, which silently dropped the other device's
// goal in every one-sided and ancestor case. These cases drive the real merge the
// sync path uses, through the fixture-only bridge. Synthetic profiles only.
const {chromium,firefox}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const coreKey='habitsProductionV2.v3';
const contents={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const day=n=>new Date(Date.parse('2026-12-26T00:00Z')+n*86400000).toISOString().slice(0,10);
const at=d=>Date.parse(d+'T00:00:00+02:00');
const seed={schemaVersion:8,unlockedAchievements:[],moods:{},reviews:{},dayNotes:{},archive:[],domains:[],deleted:[],
  habits:[{id:'g1',name:'عادة',hType:'normal',createdAt:at(day(-30)),schedule:{type:'daily'},completions:{[day(-3)]:'completed',[day(-2)]:'completed',[day(-1)]:'completed'}}],
  goal:{target:20,setAt:day(-10)}};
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
    const ctx=await b.newContext({viewport:{width:390,height:860},locale:'ar',timezoneId:'Africa/Khartoum'});
    await ctx.addInitScript(()=>{window.__habitsPhase4Fixture=true;});
    const p=await ctx.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'index.html');
    await p.evaluate(([k,o])=>localStorage.setItem(k,JSON.stringify(o)),[coreKey,seed]);
    await p.goto(base+'index.html');
    await p.waitForTimeout(2500);
    assert.equal(await p.evaluate(()=>!!(window.__habitsPhase4&&window.__habitsPhase4.merge)),true,label+': the merge bridge is up');

    // B3-1 a goal set on this device only survives a merge with a device that has none.
    const one=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot(),remote=JSON.parse(JSON.stringify(local));
      delete remote.core.goal;
      const r=window.__habitsPhase4.merge(local,remote,undefined);
      const back=window.__habitsPhase4.merge(remote,local,undefined);
      return {a:r.candidate.core.goal,b:back.candidate.core.goal,ca:r.conflicts,cb:back.conflicts};
    });
    assert.equal(one.a&&one.a.target,20,label+': local-only goal kept, saw '+JSON.stringify(one.a));
    assert.equal(one.b&&one.b.target,20,label+': remote-only goal kept, saw '+JSON.stringify(one.b));
    assert.deepEqual(one.ca,[],label+': no conflict for a one-sided goal');
    assert.deepEqual(one.cb,[],label+': no conflict for a one-sided goal, reversed');

    // B3-2 a goal cleared on this device does not erase the other device's goal.
    const cleared=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot(),remote=JSON.parse(JSON.stringify(local));
      local.core.goal=null;remote.core.goal={target:30,setAt:'2026-12-20'};
      const r=window.__habitsPhase4.merge(local,remote,undefined);
      return {goal:r.candidate.core.goal,conflicts:r.conflicts};
    });
    assert.equal(cleared.goal&&cleared.goal.target,30,label+': a cleared side takes the other goal, saw '+JSON.stringify(cleared.goal));
    assert.deepEqual(cleared.conflicts,[],label+': clearing is not a disagreement');

    // B3-2b a clear is a decision, not a gap: with an ancestor that held a goal, a
    // side that cleared it beats a side that never touched it, on either side.
    const clearWins=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot();
      local.core.goal={target:20,setAt:'2026-12-10'};
      const remote=JSON.parse(JSON.stringify(local));
      const ancestor=JSON.parse(JSON.stringify(local));
      const localCleared=JSON.parse(JSON.stringify(local));localCleared.core.goal=null;
      const remoteCleared=JSON.parse(JSON.stringify(remote));remoteCleared.core.goal=null;
      const a=window.__habitsPhase4.merge(localCleared,remote,ancestor);
      const b=window.__habitsPhase4.merge(local,remoteCleared,ancestor);
      return {a:a.candidate.core.goal,b:b.candidate.core.goal,ca:a.conflicts,cb:b.conflicts};
    });
    assert.equal(clearWins.a,null,label+': a clear on this device beats an untouched goal, saw '+JSON.stringify(clearWins.a));
    assert.deepEqual(clearWins.ca,[],label+': a clear over an untouched goal is no conflict');
    assert.equal(clearWins.b,null,label+': a clear on the other device beats an untouched goal, saw '+JSON.stringify(clearWins.b));
    assert.deepEqual(clearWins.cb,[],label+': a clear over an untouched goal is no conflict, reversed');

    // B3-2c a clear against a goal the other side changed is a real disagreement.
    const clearConflict=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot();
      const ancestor=JSON.parse(JSON.stringify(local));
      ancestor.core.goal={target:20,setAt:'2026-12-10'};
      local.core.goal=null;
      const remote=JSON.parse(JSON.stringify(local));remote.core.goal={target:45,setAt:'2026-12-21'};
      const a=window.__habitsPhase4.merge(local,remote,ancestor);
      const b=window.__habitsPhase4.merge(remote,local,ancestor);
      return {a:a.candidate.core.goal,b:b.candidate.core.goal,ca:a.conflicts,cb:b.conflicts};
    });
    assert.equal(clearConflict.a,null,label+': the side that cleared keeps its clear when the other side changed the goal, saw '+JSON.stringify(clearConflict.a));
    assert.deepEqual(clearConflict.ca,['core \u203a goal'],label+': a clear against a change is reported');
    assert.equal(clearConflict.b&&clearConflict.b.target,45,label+': the side that changed keeps its goal, saw '+JSON.stringify(clearConflict.b));
    assert.deepEqual(clearConflict.cb,['core \u203a goal'],label+': a change against a clear is reported, reversed');

    // B3-3 both sides set a different goal: the ancestor decides.
    const three=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot();
      local.core.goal={target:20,setAt:'2026-12-10'};
      const remote=JSON.parse(JSON.stringify(local));remote.core.goal={target:45,setAt:'2026-12-21'};
      const ancestorLocal=JSON.parse(JSON.stringify(local));
      const ancestorRemote=JSON.parse(JSON.stringify(remote));
      const pickRemote=window.__habitsPhase4.merge(local,remote,ancestorLocal);
      const pickLocal=window.__habitsPhase4.merge(local,remote,ancestorRemote);
      const noAncestor=window.__habitsPhase4.merge(local,remote,undefined);
      return {r:pickRemote.candidate.core.goal,l:pickLocal.candidate.core.goal,n:noAncestor.candidate.core.goal,
        cr:pickRemote.conflicts,cl:pickLocal.conflicts,cn:noAncestor.conflicts};
    });
    assert.equal(three.r&&three.r.target,45,label+': the changed side wins over an unchanged one, saw '+JSON.stringify(three.r));
    assert.deepEqual(three.cr,[],label+': no conflict when the ancestor equals this device');
    assert.equal(three.l&&three.l.target,20,label+': the changed side wins, reversed, saw '+JSON.stringify(three.l));
    assert.deepEqual(three.cl,[],label+': no conflict when the ancestor equals the other device');
    assert.equal(three.n&&three.n.target,20,label+': no ancestor keeps this device, saw '+JSON.stringify(three.n));
    assert.deepEqual(three.cn,['core \u203a goal'],label+': two different goals without an ancestor are reported, saw '+JSON.stringify(three.cn));

    // B3-4 the goal that comes back is a whole goal, never a field mix.
    const whole=await p.evaluate(()=>{
      const local=window.__habitsPhase4.snapshot();
      local.core.goal={target:20,setAt:'2026-12-10'};
      const remote=JSON.parse(JSON.stringify(local));remote.core.goal={target:45,setAt:'2026-12-21'};
      const r=window.__habitsPhase4.merge(local,remote,JSON.parse(JSON.stringify(local)));
      const goal=r.candidate.core.goal;
      const text=window.__habitsPhase4.text(r.candidate);
      const parsed=window.__habitsPhase4.parse(text);
      return {goal,valid:window.__habitsPhase4.validateFile(r.candidate),roundTrip:parsed.core.goal};
    });
    assert.deepEqual(whole.goal,{target:45,setAt:'2026-12-21'},label+': the goal is one object, saw '+JSON.stringify(whole.goal));
    assert.equal(whole.valid,'ok',label+': the merged profile still validates');
    assert.deepEqual(whole.roundTrip,whole.goal,label+': the goal survives the export round trip');
    assert.deepEqual(errors,[],label+': no page errors');
    console.log(label+' PASS goal merge: one-sided both ways, cleared side, ancestor picks, no-ancestor conflict, whole goal');
    await b.close();
  }
  srv.close();
})().catch(e=>{console.error(e);process.exit(1);});
