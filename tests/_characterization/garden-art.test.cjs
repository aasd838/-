'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=process.env.HABITS_REPO || resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.24-garden-stage.json'),'utf8'));
const runtime=readFileSync(resolve(process.env.HABITS_SITE || root,`${build}-app.js`),'utf8');
const start=runtime.indexOf('// Art-only: assignment v1');
const artStart=runtime.indexOf('\nconst GardenArt = {',start)+1;
const end=runtime.indexOf('\n\n// Prospective recording-game policy.',artStart);
assert.ok(start>=0 && artStart>start && end>artStart);
const staged=resolve(root,'src/_runtime/scripts/garden-art.js');
assert.equal(readFileSync(staged,'utf8'),runtime.slice(artStart,end)+'\n','extracted art must match the pinned bytes');
const art=vm.runInNewContext(runtime.slice(start,end)+'\nGardenArt',Object.create(null),{codeGeneration:{strings:false,wasm:false},timeout:1000});

test('Garden bed IDs retain the same four art slots',()=>{
  assert.deepEqual(Array.from(art.species),['نخلة','سنط','سدر','تبلدي']);
  assert.deepEqual(['','a','b','c','d'].map(id=>art.speciesV1(id)),[1,0,1,2,3]);
});

test('sprite includes each symbol once, in the shipped order, without reusing IDs',()=>{
  const svg=art.sprite();
  assert.equal(art.sprite(),svg);
  assert.match(svg,/^<svg width="0" height="0" class="garden-sprite" aria-hidden="true" focusable="false">/);
  assert.deepEqual(Array.from(svg.matchAll(/<symbol id="([^"]+)" viewBox="0 0 88 70">/g),m=>m[1]),[
    'gardenLegacy','gardenGrowth0','gardenGrowth1','gardenCycleEnd',
    ...[0,1,2,3].flatMap(s=>[2,3,4,5].map(n=>`gardenGrowth${s}-${n}`))
  ]);
});

test('draw uses the same symbol and data attributes for legacy, dormant, grown and ended art',()=>{
  assert.equal(art.draw(),'<svg class="garden-art" viewBox="0 0 88 70" aria-hidden="true" focusable="false"><use href="#gardenLegacy"/></svg>');
  assert.match(art.draw(2,0),/data-garden-species="2" data-garden-loss="0" data-garden-stage="0"><use href="#gardenGrowth0"/);
  assert.match(art.draw(2,4,2),/data-garden-species="2" data-garden-loss="2" data-garden-stage="4"><use href="#gardenGrowth2-4"/);
  assert.match(art.draw(3,5,1,true),/data-garden-species="3" data-garden-loss="1" data-garden-stage="5" data-garden-ended><use href="#gardenCycleEnd"/);
});
