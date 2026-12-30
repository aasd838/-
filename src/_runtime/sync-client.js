/* Production transport for the existing Habits Pro Worker. No credential ships in this file. */
'use strict';
window.HabitsReleaseSync=(()=>{
 const base='https://habits-pro-sync.mohamedawadnv.workers.dev',origin='https://aasd838.github.io',root='/-/';
 const syncStore='loopHabitTracker.sync',bindingStore='habitsProductionV2.binding',localMarker='habitsProductionV2.importedV41';
 const previousKeys=['loopHabitTracker.v3','loopHabitTracker.v2'];
 const route='/sync/v2/snapshot',generation=2,protocol='habits-snapshot-v1';
 const keyOK=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{24,200}$/.test(k);
 const value=()=>{try {const o=JSON.parse(localStorage.getItem(syncStore)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch{return {};}};
 const currentKey=()=>{const k=value().key;if(!keyOK(k))throw Error('key');return k;};
 function exactlyLive(){if(location.origin!==origin||![root,root+'index.html'].includes(location.pathname))throw Error('origin');}
 const isLive=()=>location.origin===origin&&[root,root+'index.html'].includes(location.pathname);
 function keyFrom(input){
  const text=input.trim();if(keyOK(text))return text;
  try{const u=new URL(text),match=/^#sync=([A-Za-z0-9_-]{24,200})$/.exec(u.hash);
   return u.origin===origin&&[root,root+'index.html'].includes(u.pathname)&&!u.username&&!u.password&&!u.search&&match?match[1]:null;
  }catch{return null;}
 }
 function linkFor(key){exactlyLive();if(!keyOK(key))throw Error('key');return origin+root+'#sync='+key;}
 let incoming=null;
 if(isLive()&&location.hash.startsWith('#sync=')){
  const key=keyFrom(location.href);
  try{history.replaceState(history.state,'',location.pathname+location.search);incoming=key;}catch{}
 }
 function takeIncoming(){const key=incoming;incoming=null;return key;}
 function existingLocal(){return previousKeys.map(k=>({key:k,raw:localStorage.getItem(k)})).find(row=>row.raw!==null)||null;}
 const rawMatch=(a,b)=>!!a&&!!b&&a.key===b.key&&a.raw===b.raw;
 let check=null;
 const hash=async old=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(old.key+'\n'+old.raw))),v=>v.toString(16).padStart(2,'0')).join('');
 function sameLocal(old){return rawMatch(existingLocal(),old);}
 async function refreshLocal(){
  const old=existingLocal();if(!old){check=null;return;}
  const signature=await hash(old);
  if(sameLocal(old)){check={...old,signature};window.dispatchEvent(new Event('habitsLegacyMigrationChecked'));}
 }
 function pendingLocal(){const row=existingLocal();return !!row&&(!rawMatch(row,check)||check.signature!==localStorage.getItem(localMarker));}
 window.addEventListener('storage',e=>{if(previousKeys.includes(e.key)||e.key===localMarker||e.key===null){window.dispatchEvent(new Event('habitsLegacyMigrationChecked'));void refreshLocal().catch(()=>{});}});
 void refreshLocal().catch(()=>{});
 function bind(record){
  const pinned=localStorage.getItem(bindingStore);
  if(pinned!==null&&pinned!==record.binding)throw Error('account');
 }
 async function send(method,key,claim,payload){
  exactlyLive();
  const headers={'Authorization':'Bearer '+key,'X-Habits-Protocol':protocol,'X-Habits-Generation':String(generation)};
  if(claim)headers['X-Habits-Binding']=claim;
  if(payload)headers['Content-Type']='application/json';
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
  let response;
  try{response=await fetch(base+route,{method,headers,mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,...(payload?{body:JSON.stringify(payload)}:{})});}
  catch{throw Error(method==='PUT'?'unknown':'service');}finally{clearTimeout(timer);}
  let r=null;try{if(/^application\/json\b/i.test(response.headers.get('content-type')||''))r=await response.json();}catch{}
  if(!response.ok){if(response.status===409&&r?.error==='cannot_rollback')throw Error('cannot-rollback');throw Error(({401:'key',403:'account',409:'stale',410:'retired',413:'size'})[response.status]||'service');}
  if(!r||!/^(acct_)[a-f0-9]{64}$/.test(r.binding)||r.generation!==generation||!Number.isSafeInteger(r.revision)||r.revision<0||!Number.isSafeInteger(r.epoch)||r.epoch<1||!['legacy','v2'].includes(r.mode)||!(r.data===null||r.data?.format==='habits-pro-isolated-backup-1')||!(r.mode==='v2'?r.proof===null:/^[a-f0-9]{64}$/.test(r.proof)))throw Error('response');
  if(claim&&claim!==r.binding)throw Error('account');bind(r);return r;
 }
 let pending=null;
 async function relay(method,payload,preview,verifyLocal){
  if(document.getElementById('lockOverlay')?.classList.contains('active'))throw Error('locked');
  if(pendingLocal())throw Error('local-first');
  const key=currentKey();
  if(method==='GET')return send('GET',key,null,null);
  if(method!=='PUT'||!navigator.locks?.request)throw Error('lock');
  return navigator.locks.request('habits-v2-confirm-write',{mode:'exclusive'},async()=>{
   if(!preview||preview.revision!==payload?.revision||key!==currentKey()||pendingLocal())throw Error('account');
   const latest=await send('GET',key,preview.binding,null);
   if(latest.epoch!==preview.epoch||latest.revision!==preview.revision||latest.proof!==preview.proof)throw Error('stale');
   verifyLocal?.(); // Check local core and journals after the async remote recheck, before any commit.
   bind(preview);
   if(localStorage.getItem(bindingStore)===null)localStorage.setItem(bindingStore,preview.binding);
   const body={epoch:preview.epoch,revision:preview.revision,proof:preview.proof,data:payload.data};
   const serial=JSON.stringify(body),p={...body,op:pending?.serial===serial&&pending?.binding===preview.binding?pending.op:crypto.randomUUID()};
   pending={serial,binding:preview.binding,op:p.op};
   const out=await send('PUT',key,preview.binding,p);
   if(out.revision!==preview.revision+1||out.epoch!==preview.epoch+(preview.mode==='legacy'?1:0)||out.mode!=='v2')throw Error('response');
   pending=null;return out;
  });
 }
 async function confirmRead(preview,verifyLocal){
  if(pendingLocal())throw Error('local-first');
  if(document.getElementById('lockOverlay')?.classList.contains('active'))throw Error('locked');
  const key=currentKey();const latest=await send('GET',key,preview.binding,null);
  if(key!==currentKey()||latest.epoch!==preview.epoch||latest.revision!==preview.revision||latest.proof!==preview.proof||pendingLocal())throw Error('stale');
  verifyLocal?.();
  if(localStorage.getItem(bindingStore)===null)localStorage.setItem(bindingStore,preview.binding);
 }
 function setKey(k){
  exactlyLive();if(!keyOK(k))throw Error('key');
  if(localStorage.getItem(bindingStore)!==null&&value().key!==k)throw Error('account');
  localStorage.setItem(syncStore,JSON.stringify({...value(),key:k}));
 }
 const makeKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
 const message={locked:'افتح قفل التطبيق قبل الوصول للمزامنة.',key:'أدخل مفتاح المزامنة الصحيح. لم تُستبدل بياناتك.',account:'هذا المفتاح مختلف عن الحساب المرتبط بالبيانات على الجهاز. لم تُستبدل البيانات.',stale:'تغيّرت النسخة أثناء المعاينة. أعد فتح المعاينة قبل الحفظ.',retired:'هذه النسخة لا تستطيع الكتابة. حدّث التطبيق وافتح المعاينة مرة أخرى.',unknown:'الاتصال انقطع قبل تأكيد الحفظ. أعد المعاينة للتحقق من آخر نسخة، ولا تعِد الاستبدال من المعاينة القديمة.','cannot-rollback':'لا يمكن إرجاع هذا النوع من البيانات للنسخة القديمة بأمان. لم تُكتب بيانات سحابية.',version:'النسخة السحابية من إصدار أحدث من تطبيقك. حدّث التطبيق ثم أعد فتح المعاينة. لم نغيّر بياناتك.',service:'خدمة المزامنة غير متاحة الآن. بياناتك المحلية كما هي.',origin:'المزامنة متاحة فقط في موقع التطبيق الرسمي.',response:'ردّ الخدمة غير مطابق. أوقفنا المزامنة لحماية بياناتك.',size:'الملف أكبر من الحد المسموح للمزامنة. يمكنك حفظه كملف محلي.',lock:'لا يدعم هذا المتصفح قفل الكتابة الآمنة. لم تُحفظ البيانات.','local-first':'توجد بيانات من النسخة القديمة على الجهاز. راجع نقلها قبل المزامنة.'};
 async function imported(old){if(!sameLocal(old))throw Error('stale');const signature=await hash(old);if(!sameLocal(old))throw Error('stale');localStorage.setItem(localMarker,signature);check={...old,signature};}
 return Object.freeze({relay,confirmRead,value,setKey,makeKey,keyFrom,linkFor,takeIncoming,pendingLocal,existingLocal,sameLocal,imported,message:k=>message[k]||message.service});
})();
// The existing reminders module uses only these key-management calls, not its old backup writer.
window.HabitsSync=Object.freeze({newKey:window.HabitsReleaseSync.makeKey,get:window.HabitsReleaseSync.value,set:x=>window.HabitsReleaseSync.setKey(x.key),render:()=>{}});
