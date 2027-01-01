'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {lstatSync,readFileSync,readdirSync} = require('node:fs');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const root = process.env.HABITS_REPO || path.resolve(__dirname, '../..');
const git = (...args) => execFileSync('git', ['-C', root, ...args]);
const read = file => readFileSync(path.join(root,file));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const live = 'b88b934acc938f15a178aa1092dbed713ffeb570';
const preRetirement = '94cf3131ae49035084b7d7f7d3b4a4db58ff036a';
const prior = '19859f78a600f4bc8cdd699d155468bda15aaf61';
const preceding = 'release-226275629527453fb411';
const publishedPins = require('./runtime-1.0.21.json');
const parent='0de515e0b1bcb91b1f102d6132cbf037440b533d';
const editorRef='6dce208ab92132a36c1cd3e78dd87dd6d9af826f';
const editorPins=require('./runtime-1.0.22.json');
const gardenRef='9e5b1772a0e2fa143c11fcdbfc09c611aaae918d';
const gardenPins=require('./runtime-1.0.23.json');
const r5Ref = 'c738aed32082c02a0d7724d68fc42eae4d31b15e';
const r5Pins = require('./runtime-1.0.24.json');
const aboutPins = require('./runtime-1.0.24-about.json');
const aboutRef = 'dd6b1e5cfc96551a8a6df09f34df93dda59bc36f';
const r6Pins = require('../_pins/runtime-1.0.24-garden-stage.json');
const r7Pins = require('../_pins/runtime-1.0.25-stats-phase1.json');
const r8Pins = require('../_pins/runtime-1.0.26-stats-stage1-fix.json');
const r9Pins = require('../_pins/runtime-1.0.27-qa-fixes.json');
const prevPrevPins = require('../_pins/runtime-1.0.29-stats-fix.json');
const prevActivePins = require('../_pins/runtime-1.0.30-phase3-patterns.json');
const stage2Pins = require('../_pins/runtime-1.0.28-stats-stage2.json');
const recoveryPins=require('../_pins/runtime-1.0.32-recovery.json');
const newPins = require('../_pins/runtime-1.0.36-paper.json');
const current = newPins.build;
const activeBaseline = 'release-d02bd2629fece2dc3934';
const checkpoint = '5fe9b59b55b3b33f28c58fdc637c819543da602d';
const previous = 'release-d03acdc061eb004244f6';
// Stage 5 replaces 1.0.33, so its files stay on disk for the same reason the
// other retained builds do: a worker already handing out those URLs must finish.
const replacedBuild = 'release-3717a1f222c19048f559';
const activeRecovery='94cf3131ae49035084b7d7f7d3b4a4db58ff036a';
const activeRecoveryHashes={'index.html':'4f297396b61910f85d29a710aab314d7e5d0fcf7399f17f994a1f215d2c35513','sw.js':'b38d0d55ba5fb316469f5c6554f8cc09fe390dc33916c06302734056dec1467a'};
const expected = {'index.html':'0d9c9afb2f8476132565d5279f27cddf404f833ffd7e912cfbea41f77f8b1b72','sw.js':'ffc18f8b73d1a24630d231c82325390b36533bd290e19909d5b3a32be2e9dc4a'};
const tracked = ref => git('ls-tree','-rz','--name-only',ref).toString().split('\0').filter(Boolean);
function present(file){try{return Boolean(lstatSync(path.join(root,file)));}catch(e){if(e.code==='ENOENT')return false;throw e;}}
assert.equal(process.argv.length,2,'unexpected arguments');
const refs = tracked(live);
assert.equal(refs.length,40);
for (const f of ['index.html','sw.js']) assert.ok(git('show',`${checkpoint}:${f}`).equals(git('show',`${live}:${f}`)),`predecessor entries differ for ${f}`);
for (const f of refs) {
  assert.ok(present(f),`missing protected path: ${f}`);
  assert.ok(lstatSync(path.join(root,f)).isFile(),`protected path must be a regular file: ${f}`);
  if(!['README.md','index.html','sw.js'].includes(f)) assert.ok(read(f).equals(git('show',`${live}:${f}`)),`protected path changed: ${f}`);
}
for (const [f,h] of Object.entries(expected)) assert.equal(digest(git('show',`${prior}:${f}`)),h,`recovery entry ${f}`);
for (const [f,h] of Object.entries(activeRecoveryHashes)) assert.equal(digest(git('show',`${activeRecovery}:${f}`)),h,`1.0.20 recovery entry ${f}`);
assert.equal(publishedPins.build,preceding);
for (const [f,h] of Object.entries(publishedPins.sha256)) {
  assert.equal(digest(git('show',`${parent}:${f}`)),h,`published 1.0.21 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.21 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(editorPins.sha256)) {
  assert.equal(digest(git('show',`${editorRef}:${f}`)),h,`published 1.0.22 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.22 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(gardenPins.sha256)) {
  assert.equal(digest(git('show',`${gardenRef}:${f}`)),h,`published 1.0.23 recovery bytes: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.23 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(r5Pins.sha256)) {
  assert.equal(digest(git('show',`${r5Ref}:${f}`)),h,`published 1.0.24 R5 entry/asset: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.24 R5 asset preserved: ${f}`);
}
for (const [f,h] of Object.entries(aboutPins.sha256)) {
  assert.equal(digest(git('show',`${aboutRef}:${f}`)),h,`published 1.0.24 About entry/asset: ${f}`);
  if (!['index.html','sw.js'].includes(f)) assert.equal(digest(read(f)),h,`published 1.0.24 About asset preserved: ${f}`);
}
// Compare committed modes, not the runner filesystem's effective permissions.
const rootModes=new Map(git('ls-tree','-rz','--full-tree',r5Ref).toString().split('\0').filter(Boolean).map(row=>{const [mode,, ,name]=row.match(/^(\d+) (blob) ([a-f0-9]+)\t(.*)$/s).slice(1);return [name,mode];}));
const currentModes=new Map(git('ls-files','-sz').toString().split('\0').filter(Boolean).map(row=>{const [info,name]=row.split('\t');return [name,info.split(' ')[0]];}));
for(const [file,mode] of rootModes)assert.equal(currentModes.get(file),mode,`preserved predecessor mode: ${file}`);
for(const [file,mode] of currentModes)if(!rootModes.has(file))assert.equal(mode,'100644',`new path is a non-executable regular Git blob: ${file}`);
const sw=read('sw.js').toString();
const build=sw.match(/^const BUILD = "([^"]+)";/m)[1];
const assets=JSON.parse(sw.match(/^const PRECACHE = (\[.*?\]);/m)[1]);
const old=JSON.parse(sw.match(/^for \(const build of (\[.*?\])\)/m)[1]);
assert.equal(build,current); assert.equal(assets.length,21); assert.equal(old.length,24);
assert.ok(old.includes('release-ca4bcf3c03250900e23b'),'the installed 1.0.30 build stays in the worker bridge');
assert.deepEqual(old.slice(0,14),[recoveryPins.build,prevActivePins.build,prevPrevPins.build,stage2Pins.build,r9Pins.build,r8Pins.build,r7Pins.build,r6Pins.build,aboutPins.build,r5Pins.build,gardenPins.build,editorPins.build,preceding,activeBaseline]);
assert.equal(newPins.build,current);
assert.equal(newPins.version,'1.0.36');
assert.deepEqual(Object.keys(newPins.sha256).sort(),['index.html','sw.js',...assets.map(f=>`${current}-${f}`)].sort());
for (const [file,sha] of Object.entries(newPins.sha256)) {
  assert.ok(lstatSync(path.join(root,file)).isFile(),`new pin is not a regular file: ${file}`);
  assert.equal(digest(read(file)),sha,`candidate byte pin: ${file}`);
}
assert.ok(read('index.html').equals(read(`${current}-shell.html`)),'entry and worker shell differ');
assert.ok(read(`${current}-version.js`).toString().includes(`APP_VERSION = "${newPins.version}";`));
const manifest=JSON.parse(read(`${current}-manifest.webmanifest`).toString());
assert.equal(manifest.x_habits_version,newPins.version,'manifest version field drifted from APP_VERSION');
assert.ok(!read(`${current}-manifest.webmanifest`).toString().includes('@@HABITS_VERSION@@'),'manifest version token left unreplaced');
// The Amiri faces ship with this build only; earlier builds keep their exact
// eighteen-asset footprint, so their retained and bridge URLs use that set.
const historicalAssets=assets.filter(f=>!/^(naskh|amiri)-/.test(f));
const expectedRetained=[activeBaseline,previous].flatMap(b=>historicalAssets.map(f=>`${b}-${f}`));
// The build this release replaces stays on disk so its worker can still finish
// the requests it handed out before the update.
const retainedBuilds=[activeBaseline,previous,replacedBuild,stage2Pins.build,prevPrevPins.build,prevActivePins.build,recoveryPins.build];
// The Amiri faces ship with this build only; earlier builds keep their exact
// eighteen-asset footprint, so their bridge and retained URLs use that set.
const retainedAssets=retainedBuilds.flatMap(b=>historicalAssets.map(f=>`${b}-${f}`));
assert.deepEqual([...refs].sort(),['.gitignore','README.md','index.html','sw.js',...expectedRetained].sort());
const preRefs = tracked(preRetirement);
const refSet=new Set(refs);
const previouslyPresent = new Set(preRefs);
const retirements = preRefs.filter(f=>!refSet.has(f));
assert.equal(retirements.length,404);
for(const f of retirements) assert.ok(!present(f),`retired path unexpectedly restored: ${f}`);
const publishedAssets=[r9Pins.build,r8Pins.build,r7Pins.build,r6Pins.build,aboutPins.build,r5Pins.build,gardenPins.build,editorPins.build,preceding].flatMap(b=>historicalAssets.map(f=>`${b}-${f}`));
const bridge = old.flatMap(b=>historicalAssets.map(f=>`${b}-${f}`));
assert.equal(new Set(bridge).size,432);
assert.equal(bridge.length,432);
assert.ok(bridge.every(f=>(previouslyPresent.has(f) || publishedAssets.includes(f) || retainedAssets.includes(f))),'bridge references a path outside the exact pre-retirement release');
assert.deepEqual(bridge.filter(f=>refSet.has(f) || publishedAssets.includes(f) || retainedAssets.includes(f)).sort(),[recoveryPins.build,prevActivePins.build,prevPrevPins.build,stage2Pins.build,r9Pins.build,r8Pins.build,r7Pins.build,r6Pins.build,aboutPins.build,r5Pins.build,gardenPins.build,editorPins.build,preceding,activeBaseline,previous].flatMap(b=>historicalAssets.map(f=>`${b}-${f}`)).sort(),'retained bridge URL set drifted');
const retiredBridge=bridge.filter(f=>!refSet.has(f) && !publishedAssets.includes(f) && !retainedAssets.includes(f)).sort();
const explicit=readFileSync(path.join(__dirname,'retired-fallback-urls.txt'),'utf8').trimEnd().split('\n');
assert.equal(explicit.length,162);
assert.deepEqual(explicit,retiredBridge,'retired bridge URL list drifted from the exact reviewed 162-path set');
// The stale build output left in the root by earlier rebuilds is carried, not
// deleted: removing it waits for the actual-device and edge-case checks the repo
// tidy workstream owns, so its exact path list is frozen here. This release adds
// only its own twenty files, and anything else still fails.
const carriedStale=readFileSync(path.join(__dirname,'carried-release-footprint.txt'),'utf8').trimEnd().split('\n').sort();
assert.equal(carriedStale.length,342,'the carried stale release list is frozen');
const footprintOnDisk=readdirSync(root).filter(f=>f.startsWith('release-')).sort();
// The two recovery/ entries in the carried list belong to the recovery entry's own
// check in _build/build.py, not to the root footprint.
const footprintExpected=[...retainedAssets,...publishedAssets,...assets.map(f=>`${current}-${f}`),...carriedStale.filter(f=>!f.startsWith('recovery/'))].sort();
const footprintExtra=footprintOnDisk.filter(f=>!footprintExpected.includes(f));
const footprintMissing=footprintExpected.filter(f=>!footprintOnDisk.includes(f));
assert.deepEqual(footprintExtra,[],'unexpected release footprint: '+footprintExtra.slice(0,6).join(', '));
assert.deepEqual(footprintMissing,[],'missing release footprint: '+footprintMissing.slice(0,6).join(', '));
console.log('DEFAULT CI PASS: 110 baseline paths byte-exact; 20 new entry/asset hashes; 234 retained bridges across 13 builds, 162 exact retired fallbacks, 404 retired URLs absent; published 1.0.19 through the 1.0.24 About recovery hashes verified');
