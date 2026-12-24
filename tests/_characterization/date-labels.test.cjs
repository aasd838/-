'use strict';
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.24-garden-stage.json'),'utf8'));
const runtime=readFileSync(resolve(process.env.HABITS_SITE || root,`${build}-app.js`),'utf8');
const start='const WEEKDAY_FULL =';
const end='\nconst State =';
const a=runtime.indexOf(start), b=runtime.indexOf(end,a);
assert.ok(a>=0 && b>a,'date-display text table present');
const table=runtime.slice(a,b);
const editable=readFileSync(resolve(root,'src/_runtime/scripts/date-labels.js'),'utf8');
assert.equal(editable,table,'editable label bytes match the same region of the release');
const fn=runtime.match(/^  formatArabic\(date\) \{[^\n]+\},$/m);
assert.ok(fn,'formatArabic caller remains present');
const labels=runInNewContext(`${table}\n({WEEKDAY_FULL,MONTHS_SHORT,MONTHS,${fn[0]}})`,Object.create(null),{
  filename:'Arabic display labels of pinned app.js',timeout:500,contextCodeGeneration:{strings:false,wasm:false}
});
test('keeps all seven native getDay() indices, including Saturday',()=>{
  assert.deepEqual(Array.from(labels.WEEKDAY_FULL),['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت']);
});
test('keeps all twelve long and compact month labels in order',()=>{
  assert.deepEqual(Array.from(labels.MONTHS_SHORT),['ينا','فبر','مار','أبر','ماي','يون','يول','أغس','سبت','أكت','نوف','ديس']);
  assert.deepEqual(Array.from(labels.MONTHS),['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']);
});
test('keeps local day/month wording, comma and spacing across leap day and year rollover',()=>{
  for (const [date,want] of [[new Date(2024,1,29,23,59),'الخميس، 29 فبراير'],[new Date(2024,2,1,0,0),'الجمعة، 1 مارس'],[new Date(2025,11,31,23,59),'الأربعاء، 31 ديسمبر'],[new Date(2026,0,1,0,0),'الخميس، 1 يناير']]) {
    assert.equal(labels.formatArabic(date),want);
  }
});
