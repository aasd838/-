'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=process.env.HABITS_REPO || resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.24-garden-stage.json'),'utf8'));
const runtime=readFileSync(resolve(process.env.HABITS_SITE || root,`${build}-app.js`),'utf8');
const start=runtime.indexOf('\n  monthLabel(month) {',runtime.indexOf('const ItemHistory = {'))+1;
const end=runtime.indexOf('\n};',start);
assert.ok(start>0 && end>start,'pinned item-history presentation methods must be present');
const staged=resolve(root,'src/_runtime/scripts/item-history-view.js');
assert.equal(readFileSync(staged,'utf8'),runtime.slice(start,end)+'\n','extracted presentation methods equal pinned bytes');
const make=()=>{
  const fields=new Map();
  const document={getElementById(id){
    if(!fields.has(id)) fields.set(id,{textContent:'',innerHTML:'',value:'',hidden:false,replaceChildren(){this.innerHTML='';}});
    return fields.get(id);
  }};
  const context={document,MONTHS:['يناير','فبراير'],DateUtils:{parse:s=>s,formatArabic:s=>s.slice(5)},escapeHtml:s=>s.replaceAll('&','&amp;')};
  const view=vm.runInNewContext(`({session:null,\n${runtime.slice(start,end)}\n})`,context,
    {timeout:1000,codeGeneration:{strings:false,wasm:false}});
  return {view,field:id=>document.getElementById(id)};
};
const today='2026-02-05';
const row=(day,aggregate,marks=[],unavailable=false)=>({day,aggregate,marks,unavailable});
const recentRows=[row(today,'completed',['a']),row('2026-02-03','unrecorded',[],true)];
const sample=()=>({items:new Map([['a','مشية & ماء'],['b','قراءة']]),
  recent:{rows:recentRows,counts:new Map([['a',1]]),completed:1},
  all:{months:new Map([['2026-02',recentRows],['2026-01',[row('2026-01-01','skipped',['b'])]]]),counts:new Map([['a',1],['b',1]]),completed:1}});

test('recent view keeps saved totals, unknown labels and recorded-day order',()=>{
  const {view,field}=make();view.session={data:sample(),period:'recent',today};view.paint();
  assert.equal(field('itemCompletedDays').textContent,'1');
  assert.equal(field('itemMonthPick').hidden,true);
  assert.match(field('itemHistoryPeriodStatus').textContent,/آخر ٣٠ يوم/);
  assert.match(field('itemSummary').innerHTML,/مشية &amp; ماء/);
  assert.match(field('itemSummary').innerHTML,/لا تسجيل مؤكد/);
  const output=field('itemHistoryDays').innerHTML;
  assert.deepEqual(Array.from(output.matchAll(/datetime="([^"]+)"/g),m=>m[1]),[today,'2026-02-03']);
  assert.match(output,/اليوم، /);
  assert.match(output,/بيانات ناقصة: تفاصيل البنود غير متاحة/);
});

test('all-time view preserves a valid month and otherwise selects the newest available',()=>{
  const {view,field}=make();view.session={data:sample(),period:'all',today,month:'2026-01'};view.paint();
  assert.equal(field('itemMonthPick').hidden,false);
  assert.equal(field('itemHistoryMonth').value,'2026-01');
  assert.match(field('itemHistoryMonth').innerHTML,/فبراير 2026.*يناير 2026/);
  assert.match(field('itemHistoryDays').innerHTML,/datetime="2026-01-01"/);
  view.session.month='2025-10';view.paint();
  assert.equal(view.session.month,'2026-02');
  assert.equal(field('itemHistoryMonth').value,'2026-02');
});

test('missing data clears stale detail; an empty saved period gets its own message',()=>{
  const {view,field}=make();view.session={data:null,period:'recent',today};field('itemHistoryDays').innerHTML='stale';view.paint();
  assert.equal(field('itemHistoryDays').innerHTML,'');
  assert.match(field('itemCoverage').textContent,/تعذّر عرض سجل محفوظ/);
  const data=sample();data.recent.rows=[];view.session.data=data;view.paint();
  assert.match(field('itemHistoryDays').innerHTML,/لا توجد أيام مسجّلة في هذه الفترة/);
});
