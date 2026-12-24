'use strict';
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.24-garden-stage.json'),'utf8'));
const runtime=readFileSync(resolve(process.env.HABITS_SITE || root,`${build}-app.js`),'utf8');
const range=(start,end)=>{
  const a=runtime.indexOf(start), b=runtime.indexOf(end,a);
  assert.ok(a>=0 && b>a,`pinned runtime has ${start}`);
  return runtime.slice(a,b);
};
const colors=range('const COLORS =','const WEEKDAY_LABELS =');
const catalog=range('const STARTER_PACKS =','\nconst Habits =');
assert.equal(readFileSync(resolve(root,'src/_runtime/scripts/habit-presets.js'),'utf8'),catalog,'separate source equals pinned catalog bytes');
const {packs,templates,units}=JSON.parse(runInNewContext(`${colors}\n${catalog}\nJSON.stringify({packs:STARTER_PACKS,templates:HABIT_TEMPLATES,units:UNIT_PRESETS})`,Object.create(null),{
  filename:'Habit presets in pinned app.js',timeout:500,contextCodeGeneration:{strings:false,wasm:false}
}));
test('keeps starter pack identity, order and representative old-name, quantitative and reminder defaults',()=>{
  assert.deepEqual(packs.map(p=>[p.id,p.habits.length]),[['morning',3],['study',3],['health',3]]);
  assert.deepEqual(packs[0].habits[0],{name:'كوب ماء',formerName:'كوب موية',color:'var(--blue)',tiny:'رشفة واحدة',reminders:['07:00']});
  const study=packs[1].habits[0];assert.deepEqual([study.hType,study.target,study.unit,study.timer],['quant',25,'دقيقة',true]);
  const water=packs[2].habits[1];assert.deepEqual([water.formerName,water.multi,water.perDay],['شرب الموية',true,6]);
  for(const pack of packs)assert.match(pack.icon,/^<svg class="vi-icon"[^>]+aria-hidden="true"[^>]+focusable="false">/);
});
test('keeps preset editor fields and multilingual shortcut titles without creating a habit',()=>{
  assert.deepEqual(templates.map(t=>t.id),['fajr','prayers','quran','walk','sleep','weekly']);
  assert.deepEqual(templates.find(t=>t.id==='prayers').fields.itemsText.split('\n'),['الفجر','الظهر','العصر','المغرب','العشاء']);
  assert.deepEqual(templates.find(t=>t.id==='sleep').fields.reminders,['21:45']);
  assert.deepEqual(templates.at(-1).fields,{name:'تحدي الأسبوع',scheduleType:'frequency',frequency:3});
});
test('keeps visible quantitative unit chips ordered',()=>{
  assert.deepEqual(units,['ثانية','دقيقة','صفحة','جزء','كوب','كم','مرة']);
});
