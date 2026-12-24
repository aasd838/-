'use strict';
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');

const root=resolve(__dirname,'../..');
const pin=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.24-garden-stage.json'),'utf8'));
const built=readFileSync(resolve(process.env.HABITS_SITE || root,`${pin.build}-app.js`),'utf8');
const start='// UI-only count forms.';
const end='const VI_ICONS=';
function characterize(text,name){
  const a=text.indexOf(start), b=text.indexOf(end,a);
  assert.ok(a>=0 && b>a,`${name}: complete display-only region`);
  return runInNewContext(`${text.slice(a,b)}\n({uiCount,progressOutOf,trackGoalUnit})`,{}, {filename:name,timeout:500,contextCodeGeneration:{strings:false,wasm:false}});
}
const moduleText=readFileSync(resolve(root,'src/_runtime/scripts/display-counts.js'),'utf8');
const a=built.indexOf(start), b=built.indexOf(end,a);
assert.ok(a>=0 && b>a, 'pinned app.js contains the original display block');
assert.equal(moduleText,built.slice(a,b),'editable block equals exact assembled bytes');
const surfaces=[['shipped',characterize(built,'pinned app.js')],['editable',characterize(moduleText+end,'display-counts.js')]];
for(const [name,f] of surfaces){
  test(`${name}: Arabic count forms preserve exact singular, dual cases, and number tails`,()=>{
    const forms=[
      [0,'day',false,'0 أيام'],[1,'day',false,'يوم واحد'],[1,'habit',false,'عادة واحدة'],
      [2,'day',false,'يومان'],[2,'day',true,'يومين'],[2,'habit',true,'عادتين'],
      [3,'week',false,'3 أسابيع'],[10,'step',false,'10 خطوات'],[11,'step',false,'11 خطوةً'],
      [23,'time',false,'23 مرةً'],[100,'time',false,'100 مرة'],[103,'habit',false,'103 عادات']
    ];
    for(const [n,unit,oblique,want] of forms)assert.equal(f.uiCount(n,unit,oblique),want);
  });
  test(`${name}: progress keeps values and optional unit text as rendered`,()=>{
    assert.equal(f.progressOutOf(0,7),'0 من 7');
    assert.equal(f.progressOutOf(3,10,'أيام'),'3 من 10 أيام');
    assert.equal(f.progressOutOf('02','08',''),'02 من 08');
  });
  test(`${name}: goal unit inflection preserves plural, accusative and unmapped units`,()=>{
    for(const [n,unit,want] of [[2,'أيام','يوم'],[3,'أيام','أيام'],[10,'مرات','مرات'],[11,'أسباب','سبباً'],[103,'مقاومات','مقاومات'],[111,'مراجعات','مراجعةً'],[25,'إكمالات','إكمالاً'],[11,'صفحة','صفحة']]){
      assert.equal(f.trackGoalUnit(n,unit),want);
    }
  });
}
