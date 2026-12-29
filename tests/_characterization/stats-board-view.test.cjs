'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=process.env.HABITS_REPO || resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.30-phase3-patterns.json'),'utf8'));
const runtime=readFileSync(resolve(root,`${build}-app.js`),'utf8');
const model=runtime.indexOf('\nconst StatsDecision = {')+1;
const panel=runtime.indexOf('\nconst StatsPanel = {',model)+1;
const start=runtime.indexOf('\n  date(d,short=false)',panel)+1;
const end=runtime.indexOf('\n  render() {',start);
assert.ok(model>0 && panel>model && start>panel && end>start,'pinned stats view block must be present');
const staged=resolve(root,'src/_runtime/stats-board-view.js');
assert.equal(readFileSync(staged,'utf8'),runtime.slice(start,end)+'\n','extracted formatting methods equal pinned bytes');
// The browser fixtures verify the actual DOM, date helpers and escaped text.
// This witness isolates the output shape with no DOM, timers or saved-data APIs.
const context={escapeHtml:s=>s,escapeAttr:s=>s};
const {view,stats}=vm.runInNewContext(runtime.slice(model,panel)+`\nconst view={days:7,\n${runtime.slice(start,end)}\n};\n({view,stats:StatsDecision})`,context,
  {timeout:1000,codeGeneration:{strings:false,wasm:false}});
const row=(d,week,c)=>({d,week,counts:{...stats.zero(),...c}});
const rows=[row('2026-12-19','2026-12-19',{complete:1,none:5}),row('2026-12-20','2026-12-19',{partial:1}),row('2026-12-26','2026-12-26',{mini:1,fail:1})];

test('chart keeps individual dates in the 7-day view and groups by week in the 30-day view',()=>{
  view.days=7;
  const short=view.chart(rows);
  assert.match(short,/--decision-columns:3/);
  assert.match(short,/عدد حالات العادات لكل يوم/);
  assert.doesNotMatch(short,/decision-none/);
  view.days=30;
  const long=view.chart(rows);
  assert.match(long,/--decision-columns:2/);
  assert.match(long,/عدد حالات العادات لكل فترة/);
  assert.match(long,/٢٠٢٦-١٢-١٩ إلى ٢٠٢٦-١٢-٢٠/);
  assert.match(long,/<small>يومان<\/small>/);
});

test('numbers table preserves Arabic caption, row order and the proven-only absence column',()=>{
  const unknown=view.table(rows,false), proven=view.table(rows,true);
  assert.match(unknown,/الأرقام اليومية، من الأقدم إلى الأحدث/);
  const ar=v=>v.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
  // Dates on the statistics screen use Arabic-Indic digits, this table included.
  assert.deepEqual(Array.from(unknown.matchAll(/<th scope="row"><bdi dir="ltr">([^<]+)/g),m=>m[1]),rows.map(r=>ar(r.d)));
  assert.doesNotMatch(unknown,/decision-none/);
  assert.match(proven,/decision-none/);
  assert.equal((proven.match(/<td>/g)||[]).length-(unknown.match(/<td>/g)||[]).length,rows.length);
});

test('detail preserves the empty view and labels unavailable marks without rendering a zero bar',()=>{
  assert.equal(view.detail(null,'2026-12-19','2026-12-26'),'');
  const habit={name:'اختبار',itemMap:new Map([['s','مشي']]),itemRecords:new Map(),plan:[],records:new Map(),quantityRecords:new Map(),windowRecords:new Map()};
  assert.match(view.detail(habit,'2026-12-19','2026-12-26'),/width:0%/);
  habit.itemRecords.set('2026-12-23',{marks:[],detailsUnavailable:true,orphans:1});
  const detail=view.detail(habit,'2026-12-19','2026-12-26');
  assert.match(detail,/لا تسجيل مؤكد/);
  assert.match(detail,/علامات بلا بند معروف: <bdi>1<\/bdi>/);
  assert.doesNotMatch(detail,/decision-item-track/);
});
