'use strict';
// Lightweight hosted HTTP check for immutable asset availability and reviewed negative URLs.
// Not a Jekyll renderer, physical device test, or CDN/production observation.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const overlap=require('./overlap-retirement.json');
const controls=require('./overlap-negative-controls.json');
const active=require('./runtime-1.0.24-garden-stage.json').sha256;
const about=require('../browser/runtime-1.0.24-about.json').sha256;
const sha=b=>createHash('sha256').update(b).digest('hex');
const root=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const generated=new Set(['assets/css/style.css','docs/release-retention.html','tests/browser/garden-rollback-notes.html','tests/browser/index.html']);
function normalizeRequest(raw){
  assert.match(raw,/^[-a-zA-Z0-9._/]+$/);
  assert.ok(!raw.startsWith('/')&&!raw.includes('//')&&!raw.split('/').some(v=>v==='.'||v==='..'));
  return raw;
}
async function check(){
 const groups=[controls.builder,controls.peer];
 assert.deepEqual(groups.map(g=>g.length),[461,470]);
 for(const group of groups)assert.equal(group.length,new Set(group.map(normalizeRequest)).size);
 const prior=new Set(groups.flat());
 const footprint=Object.keys(overlap.paths);
 assert.equal(footprint.length,108);
 assert.ok(footprint.every(f=>!prior.has(f)), 'overlap must be distinct from prior negatives');
 const retired=new Set(controls.earlierRetirements.map(normalizeRequest));
 assert.equal(retired.size,404);
 for(const f of retired)assert.ok(prior.has(f),`prior union omitted historical retirement ${f}`);
 const mapped=fs.readFileSync(path.join(root,'tests/browser/retired-fallback-urls.txt'),'utf8').trim().split('\n');
 assert.equal(mapped.length,162);for(const f of mapped)assert.ok(retired.has(f),`prior union omitted a mapped fallback ${f}`);
 const excludedInputs=['tests/_pins/overlap-retirement-negative-routes.cjs','tests/_pins/overlap-negative-controls.json'];
 const negative=new Set([...prior,...excludedInputs,...(overlap.availability==='retired'?footprint:[])]);
 const tracked=execFileSync('git',['-C',root,'ls-files','-z']).toString().split('\0').filter(Boolean);
 assert.ok(!tracked.includes('_config.yml')&&!tracked.includes('_config.yaml')&&!tracked.includes('.nojekyll'),'projection assumptions changed; review publisher and local Pages output');
 // Tests use tracked, normal project-root files, never historical `git show` bytes.
 const publicFiles=new Set(tracked.filter(f=>!f.split('/').some(segment=>/^[_\.#]/.test(segment))));
 assert.equal(publicFiles.size+generated.size,overlap.availability==='retired'?68:176);
 for(const f of generated)assert.ok(!publicFiles.has(f),'route now maps to both source and generated path');
 function route(raw){
  if(raw==='')return 'index.html';
  if(raw.endsWith('/'))return raw+'index.html';
  return raw;
 }
 for(const f of negative)assert.ok(!publicFiles.has(route(f))&&!generated.has(route(f)),`expected absent path has a projected public source or generated route: ${f}`);
 const positives={...active,...Object.fromEntries(Object.entries(about).filter(([f])=>f.startsWith('release-')))};
 if(overlap.availability==='restored')for(const f of footprint)positives[f]=overlap.paths[f].sha256;
 assert.equal(Object.keys(positives).length,overlap.availability==='restored'?146:38);
 const server=http.createServer((req,res)=>{
  if(req.method!=='GET'||!req.url.startsWith('/-/'))return res.writeHead(404).end();
  const relative=route(req.url.slice(3));
  if(generated.has(relative))return res.writeHead(409).end(); // not a Jekyll rendering witness
  if(!publicFiles.has(relative))return res.writeHead(404).end();
  const file=path.join(root,relative);
  if(!fs.lstatSync(file).isFile())return res.writeHead(500).end();
  res.writeHead(200,{'Cache-Control':'no-store'}).end(fs.readFileSync(file));
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const origin=`http://127.0.0.1:${server.address().port}/-/`;
 const rows=[...[...negative].map(f=>[f,404,null]),...Object.entries(positives).map(([f,h])=>[f,200,h])];
 try{
  const herd=Array.from({length:8},(_,i)=> (async()=>{for(let n=i;n<rows.length;n+=8){
   const [f,code,digest]=rows[n];const r=await fetch(origin+f,{redirect:'manual',signal:AbortSignal.timeout(6000)});
   assert.equal(r.status,code,`candidate-shaped checkout HTTP ${f}`);
   const bytes=Buffer.from(await r.arrayBuffer());if(digest)assert.equal(sha(bytes),digest,`candidate-shaped checkout body ${f}`);
  }})());
  await Promise.all(herd);
  console.log(`LOOPBACK CHECKOUT HTTP PASS: ${prior.size} reviewed prior URLs, ${negative.size} total negatives, ${Object.keys(positives).length} exact immutable/current positives; production-shaped, no historic files or rendered CDN evidence`);
 }finally{await new Promise(ok=>server.close(ok));}
}
module.exports=check;
if(require.main===module)check().catch(e=>{console.error(e);process.exitCode=1;});
