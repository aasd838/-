'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=process.env.HABITS_REPO || resolve(__dirname,'../..');
const {build}=JSON.parse(readFileSync(resolve(root,'tests/_pins/runtime-1.0.36-paper.json'),'utf8'));
const shell=readFileSync(resolve(root,'index.html'),'utf8');
const app=readFileSync(resolve(root,`${build}-app.js`),'utf8');
const cut=(text,a,b,after=0)=>{
  const start=text.indexOf(a,after),end=text.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,`pinned cut present: ${a}`);
  return text.slice(start,end);
};
const home=cut(shell,'  <div id="homeView">','\n  <div id="otherView">');
const editor=cut(shell,'<!-- Editor Modal -->','\n\n<div class="modal-overlay" id="responseOverlay"');
const detail=cut(shell,'<!-- Detail Modal -->','\n\n<!-- Settings Modal -->');
const card=cut(app,'    return `<div class="${cardClass}" data-vi-type=','\n  },\n  connectedButton',app.indexOf('  renderHabitCard('));
const legacy=cut(app,'    const cards = all.map(a => `','\n  },\n  renderAchievementTracks()',app.indexOf('  renderAchievementsView()'));
const tracks=cut(app,"    const names=['برونزي','فضي','ذهبي','ماسي'];",'\n  },\n  // القيم الافتراضية',app.indexOf('  renderAchievementTracks()'));
const fragments={'home-shell.html':home,'habit-editor-shell.html':editor,'habit-detail-shell.html':detail,
  'home-habit-card.js':card,'achievements-legacy-view.js':legacy,'achievement-tracks-view.js':tracks};
for(const [name,bytes] of Object.entries(fragments)){
  const file=resolve(root,'src/_runtime',name);
  assert.equal(readFileSync(file,'utf8'),bytes+'\n',`${name} equals pinned output fragment`);
}
const evalIn=(script,context)=>vm.runInNewContext(script,context,{timeout:1000,codeGeneration:{strings:false,wasm:false}});

test('Home shell preserves list anchors and the weekly review dialog hook',()=>{
  const ids=Array.from(home.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(ids,['homeView','listHeader','sortBtn','sortLabel','homeHabitActions','moodCard','dayNoteCard','habitList','openWeeklyReview']);
  assert.match(home,/aria-haspopup="dialog" aria-controls="responseOverlay"/);
});

test('Editor and Detail keep their own labelled modal markup and action hooks',()=>{
  assert.match(editor,/id="editorOverlay" role="dialog" aria-modal="true" aria-labelledby="editorTitle"/);
  for(const id of ['editorCancel','editorSave','habitNameInput','templatesList','unitPresets','editorDelete']) assert.match(editor,new RegExp(`id="${id}"`));
  assert.match(detail,/id="detailOverlay" role="dialog" aria-modal="true" aria-labelledby="detailName"/);
  for(const id of ['detailClose','itemHistoryFromDetail','detailIcs','shareStreakBtn']) assert.match(detail,new RegExp(`id="${id}"`));
  assert.doesNotMatch(editor,/id="responseOverlay"/);
  assert.doesNotMatch(detail,/id="linkedSessionOverlay"/);
});

test('Home card fragment renders the same heading, reminder and day-grid hooks',()=>{
  const ctx={habit:{hType:'normal',id:'synthetic',name:'قراءة',color:'green'},index:0,cardClass:'habit-card',typeIcon:'[book]',strengthColor:'green',strength:50,
    firstReminder:'٧:٠٠ ص',tagsHtml:'',streakClass:'active',streak:{current:1},check:'',miniAdvice:'',low:false,prominentMini:false,mini:'',quantHtml:'',daysHtml:'[days]',STABILIZE_OPT_IN:false,
    safeColor:s=>s,escapeHtml:s=>s,arDigits:v=>String(v).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]),Habits:{scheduleLabel:()=> 'يوميًا'},view:Object.fromEntries(['flexRiskHtml','multiRowHtml','checklistHtml','habitPlanActions','flexCard','connectedCounts'].map(k=>[k,()=> '']))};
  const result=evalIn(`(function(){${card}}).call(view)`,ctx);
  assert.match(result,/data-vi-type="normal" data-habit-id="synthetic"/);
  assert.match(result,/data-action="open-detail"[^>]+aria-label="تفاصيل قراءة"/);
  assert.match(result,/<bdi class="vi-time">٧:٠٠ ص<\/bdi>/);
  // The day grid also carries the row's open-detail hooks, so the class list is
  // followed by attributes before the content. Assert the class and the days
  // content separately rather than pinning the attribute order.
  assert.match(result,/<div class="[^"]*day-grid[^"]*"[^>]*>\[days\]<\/div>/);
});

test('Achievements fragments preserve legacy next-goal and retained-track states',()=>{
  const box={},ctx={box,view:{el:()=>box},all:[{id:'read',title:'قراءة',desc:'اختبار',icon:'[book]',unlocked:false,metric:true,cur:1,goal:2}],unlocked:0};
  evalIn(`(function(){${legacy}}).call(view)`,ctx);
  assert.match(box.innerHTML,/0\/1/);assert.match(box.innerHTML,/الهدف الجاي/);assert.match(box.innerHTML,/width:50%/);
  Object.assign(ctx,{all:[{id:'streak',track:'progress',title:'سلسلة',desc:'اختبار',unit:'day',goals:[3,7],reached:[],retained:[3],unlocked:false,cur:2}],legacy:[{id:'older',track:'progress',title:'سابق',desc:'اختبار'}],AchievementTracks:{progress:'التقدّم'},VI_ICONS:{medal:'[medal]',flame:'[flame]'},uiCount:n=>String(n),progressOutOf:(x,y)=>`${x}/${y}`,trackGoalUnit:()=> 'day'});
  evalIn(`(function(){${tracks}}).call(view)`,ctx);
  assert.match(box.innerHTML,/data-track-badge="streak"/);assert.match(box.innerHTML,/value="2" max="7"/);
  assert.match(box.innerHTML,/المستوى السابق محفوظ/);assert.match(box.innerHTML,/data-legacy-achievement="older"/);
});
