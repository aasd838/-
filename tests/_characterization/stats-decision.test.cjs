'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=process.env.HABITS_REPO || resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.34-phase5-daily.json'),'utf8'));
const runtime=readFileSync(resolve(root,`${build}-app.js`),'utf8');
const start=runtime.indexOf('\nconst StatsDecision = {')+1;
const end=runtime.indexOf('\n\nconst StatsPanel = {',start);
assert.ok(start>0 && end>start,'read-only calculation block must be present');
const staged=resolve(root,'src/_runtime/stats-decision.js');
assert.equal(readFileSync(staged,'utf8'),runtime.slice(start,end)+'\n','extracted calculations equal pinned bytes');
// Only a civil-date stub for schedule predicates. The hosted browser fixtures
// exercise the real clock, inputs, storage, calculation and presentation together.
const format=d=>d.toISOString().slice(0,10);
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && format(new Date(d))===d;
const stats=vm.runInNewContext(runtime.slice(start,end)+'\nStatsDecision',{
  DateUtils:{format},ItemHistory:{validDay}
},{codeGeneration:{strings:false,wasm:false},timeout:1000});
const plain=x=>JSON.parse(JSON.stringify(x));
const counts=(c={})=>({...stats.zero(),...c});

test('unproven dates and windows do not count absence as a result',()=>{
  const model={rows:[
    {counts:counts({complete:1,none:4}),unproven:true,windowUnproven:false},
    {counts:counts({mini:1,fail:1,none:2}),unproven:false,windowUnproven:true},
    {counts:counts({partial:1,none:3}),unproven:false,windowUnproven:false}
  ]};
  const mixed=stats.period(model,3);
  assert.deepEqual(plain(mixed.counts),counts({complete:1,mini:1,partial:1,fail:1}));
  assert.deepEqual([mixed.total,mixed.proven,mixed.unproven,mixed.windowUnproven],[4,false,true,true]);
  const proven=stats.period(model,1);
  assert.deepEqual(plain(proven.counts),counts({partial:1,none:3}));
  assert.deepEqual([proven.total,proven.proven],[4,true]);
});

test('weekly and interval schedule keys retain their bounds and validation',()=>{
  assert.equal(stats.scheduleKey({type:'weekly',days:[4,2,4,0]}),'weekly:0,2,4');
  assert.equal(stats.scheduleKey({type:'weekly',days:[7]}),'');
  assert.equal(stats.scheduleKey({type:'frequency',frequency:7}),'frequency:7');
  assert.equal(stats.scheduleKey({type:'frequency',frequency:8}),'');
  assert.equal(stats.scheduleKey({type:'interval',anchor:'2026-12-01',interval:2}),'interval:2026-12-01:2');
  assert.equal(stats.scheduleKey({type:'interval',anchor:'2026-02-30',interval:2}),'');
});

test('a journal without a matching creation marker is kept and named, never thrown away',()=>{
  const createdAt=Date.parse('2026-12-01T00:00:00Z'), now=Date.parse('2026-12-20T00:00:00Z');
  const daily={type:'daily'}, weekly={type:'weekly',days:[2,4]}, h={createdAt,schedule:weekly};
  const first={from:'2026-12-01',value:daily}, latest={from:'2026-12-11',value:weekly};
  const schedules=[first,latest];
  // No birth marker behind the first epoch: the journal is an assumption. It used
  // to lose that first epoch, and a one-entry journal lost everything, which left
  // the whole period with no proven day. It is kept whole and the screen names it.
  assert.deepEqual(plain(stats.epochs(h,{schedules},now)),{rows:schedules,anchored:false});
  // A matching creation marker turns the same journal into a record.
  assert.deepEqual(plain(stats.epochs(h,{born:createdAt,schedules},now)),{rows:schedules,anchored:true});
  // A tail that disagrees with the habit is no usable journal: the caller falls
  // back to the current schedule from the creation day, disclosed the same way.
  assert.equal(stats.epochs({...h,schedule:daily},{born:createdAt,schedules},now),null);
  assert.equal(stats.epochs(h,{schedules:[]},now),null);
});

test('item ledger has inclusive bounds and does not convert orphans into marks',()=>{
  const h={itemMap:new Map([['a','First'],['b','Second']]),itemRecords:new Map([
    ['2026-12-01',{marks:['a'],orphans:0,detailsUnavailable:false}],
    ['2026-12-02',{marks:['a'],orphans:2,detailsUnavailable:true}],
    ['2026-12-03',{marks:['b'],orphans:0,detailsUnavailable:false}],
    ['2026-12-04',{marks:[],orphans:1,detailsUnavailable:true}]
  ])};
  const result=stats.itemCounts(h,'2026-12-02','2026-12-03');
  assert.deepEqual(plain(Array.from(result.counts)),[['a',1],['b',1]]);
  assert.deepEqual([result.unavailable,result.orphans],[1,2]);
});
