'use strict';
const {chromium,firefox}=require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const closeSettingsSheet=async p=>{for(let i=0;i<3;i++){if(!await p.locator('#settingsOverlay.active').count())break;await p.keyboard.press('Escape');await p.waitForTimeout(120);}await p.locator('#settingsOverlay').waitFor({state:'hidden'});};
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const repo=process.env.HABITS_REPO||path.resolve(__dirname,'../..');
const {build}=require(path.join(repo,'tests/_pins/runtime-1.0.36-paper.json'));
const origin='https://aasd838.github.io/-/', api='https://habits-pro-sync.mohamedawadnv.workers.dev/sync/v2/snapshot';
const K='habitsProductionV2.v3',P=K.replace(/\.v3$/,'.settings'),key='loopHabitTracker.sync', now=new Date('2026-12-24T13:00:00+02:00');
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const habit=(id,name)=>({id,name,hType:'normal',createdAt:+now-5*864e5,schedule:{type:'daily'}});
const seed={schemaVersion:6,habits:[habit('old','بيانات قديمة')],settings:{theme:'dark',sound:false,haptic:true,riskAlert:false,hideGarden:false,hideAchievements:false,hideShare:true,hideQr:true},moods:{},reviews:{},unlockedAchievements:[]};
const exact=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
const map=bytes=>new Map(JSON.parse(bytes));
const choice=field=>P.replace(/\.settings$/,'.preferenceChoice.'+field);
const apartFrom=(bytes,key)=>JSON.stringify(JSON.parse(bytes).filter(([k])=>k!==key));
const picked=(bytes,field)=>JSON.parse(map(bytes).get(choice(field))).value;
async function run(engine,label){
 const browser=await engine.launch(),c=await browser.newContext({locale:'ar',timezoneId:'Africa/Khartoum',viewport:{width:390,height:900},serviceWorkers:'block'});
 const requests=[],downloads=[],errors=[];let hold=null, hits=0, remote={epoch:1,revision:0,mode:'v2',proof:null,binding:'acct_'+'a'.repeat(64),generation:2,data:null};
 await c.route('**/*',async r=>{
  const q=r.request(),url=q.url();
  if(url===api){
   const method=q.method();requests.push(method);
   if(method==='GET'&&hold){const wait=hold;hold=null;hits++;await wait;}
   if(method==='PUT')remote={...remote,revision:remote.revision+1,data:q.postDataJSON().data};
   return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(remote)});
  }
  if(!url.startsWith(origin))return r.abort();
  const file=new URL(url).pathname.slice(3)||'index.html';
  if(file==='fixture')return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>QA Fixture</title>'});
  if(!/^[a-zA-Z0-9_.-]+$/.test(file)||!fs.existsSync(path.join(repo,file)))return r.fulfill({status:404});
  return r.fulfill({status:200,contentType:types[path.extname(file)]||'text/plain',path:path.join(repo,file)});
 });
 const make=async()=>{const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('download',d=>downloads.push(d));p.setDefaultTimeout(8500);await p.clock.setFixedTime(now);return p;};
 const a=await make(),b=await make();
 const boot=async p=>{await p.goto(origin);await p.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);};
 const garden=p=>p.locator('.nav-item[data-view="garden"]').click();
 const settings=async p=>{const active=await p.locator('#settingsOverlay.active').count();if(!active)await p.locator('#settingsBtn').click();};
 const block=async p=>{await p.locator('#gardenReload').waitFor();assert.equal(await p.locator('#settingsOverlay.active, #packsOverlay.active, #p6DataPreview[open]').count(),0);};
 const backup=async p=>{await settings(p);await openFor(p,'#exportRow');};
 const packs=async p=>{await settings(p);await openFor(p,'#packsRow');await (await openFor(p,'#packsRow'),p.locator('#packsRow')).click();};
 async function restoreFresh(name,prefs={},journalMarker=null){
  await b.evaluate(async ({habit,prefs,journalMarker})=>{const r=HabitsApp.ReleaseData,record={format:r.format,core:{schemaVersion:6,habits:[habit],settings:{...HabitsApp.Storage.extras().settings,...prefs},moods:{},reviews:{},unlockedAchievements:[]},journals:Object.fromEntries(Object.keys(r.journalKeys()).map(k=>[k,journalMarker?{witness:journalMarker+'-'+k}:{}]))};await r.import(new File([JSON.stringify(record)],'replacement.json',{type:'application/json'}));},{habit:habit('new',name),prefs,journalMarker});
  await b.locator('#p6Apply').click();await b.locator('#p6DataPreview').waitFor({state:'hidden'});
 }
 try {
  await b.goto(origin+'fixture');await b.evaluate(({K,seed,key})=>{localStorage.setItem(K,JSON.stringify(seed));localStorage.setItem(key,JSON.stringify({key:'fixture_key_no_live_access_01234567'}));},{K,seed,key});
  await boot(a);await garden(a);
  const reload=async p=>{await p.reload();await p.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);};
  const haptic=async(p,on)=>{await settings(p);assert.equal(await (await openFor(p,'#hapticToggle'),p.locator('#hapticToggle')).evaluate(n=>n.classList.contains('on')),on);};
  const closeSettings=async p=>{await closeSettingsSheet(p);};
  const initial=await exact(a);
  assert.equal(map(initial).get(P),undefined,'ordinary boot must not write core fallback preferences');
  await haptic(a,true);await (await openFor(a,'#hapticToggle'),a.locator('#hapticToggle')).click();
  const voted=await exact(a);assert.equal(apartFrom(voted,choice('haptic')),initial);assert.equal(picked(voted,'haptic'),false);
  assert.equal(JSON.parse(map(voted).get(K)).settings.haptic,true,'a preference click does not modify the compatibility copy');
  assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
  await reload(a);assert.equal(await exact(a),voted);await garden(a);await haptic(a,false);await closeSettings(a);
  console.log(`${label} PASS real Garden vibration edit stays off after normal reload, even though the compatibility copy is still on; only its dedicated field changed and no core save was scheduled`);

  // Real B Settings changes only the separate key; A's applied core still matches.
  await boot(b);await garden(b);await haptic(b,false);await (await openFor(b,'#soundToggle'),b.locator('#soundToggle')).click();
  const preferenceOnly=await exact(b);
  assert.equal(picked(preferenceOnly,'sound'),true);
  assert.equal(apartFrom(preferenceOnly,choice('sound')),voted);
  assert.equal(await a.evaluate(()=>HabitsApp.Storage.matchesAppliedCore()),true);
  await a.locator('.nav-item[data-view="home"]').click();await block(a);
  assert.equal(await a.evaluate(()=>HabitsApp.State.currentView),'garden');
  await a.evaluate(()=>{for(const type of ['visibilitychange','pagehide','beforeunload'])window.dispatchEvent(new Event(type));});
  assert.equal(await exact(b),preferenceOnly);
  await reload(a);assert.equal(await exact(a),preferenceOnly);await garden(a);await haptic(a,false);
  assert.equal(await (await openFor(a,'#soundToggle'),a.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),true);await closeSettings(a);
  console.log(`${label} PASS preferences-only B edit leaves core equal, blocks A's Garden-to-Home navigation, and survives A's exit events and normal reload without changing other bytes`);

  // Settings remains fully functional in a current Garden tab.
  await backup(a);const d=await Promise.all([a.waitForEvent('download'),(await openFor(a,'#exportRow'),a.locator('#exportRow')).click()]);assert.ok(d[0].suggestedFilename().endsWith('.json'));
  const dlpath=await d[0].path();assert.equal(JSON.parse(fs.readFileSync(dlpath,'utf8')).core.habits[0].id,'old');
  await (await openFor(a,'#p6Relay'),a.locator('#p6Relay')).click();await a.locator('#p6Apply').waitFor();await a.locator('#p6Apply').click();await a.locator('#p6DataPreview').waitFor({state:'hidden'});assert.deepEqual(requests,['GET','GET','PUT']);
  await packs(a);
  const beforeFailure=await exact(a);
  await a.evaluate(K=>{window.packFailures=0;const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===K&&!packFailures++){throw new DOMException('QA: fail one core write','QuotaExceededError');}return original.call(this,k,v);};},K);
  await a.locator('#packsOverlay.active [data-pack]').first().click();await a.getByText(/تعذّر حفظ الحزمة/).first().waitFor();
  assert.equal(await a.evaluate(()=>packFailures),1);assert.equal(await exact(a),beforeFailure);
  assert.deepEqual(await a.evaluate(()=>HabitsApp.State.habits.map(h=>h.id)),['old']);
  assert.equal(await a.evaluate(()=>HabitsApp.Storage._savePending),false);
  await a.reload();await a.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);
  assert.deepEqual(await a.evaluate(()=>HabitsApp.State.habits.map(h=>h.id)),['old']);assert.equal(await exact(a),beforeFailure);
  await garden(a);await packs(a);await a.locator('#packsOverlay.active [data-pack]').first().click();await a.getByText(/تمت إضافة الحزمة/).first().waitFor();
  console.log(`${label} PASS one failed core write leaves no provisional pack in memory, pending timer, storage or journals; reload cannot persist it and retry succeeds`);
  assert.ok(JSON.parse(await a.evaluate(k=>localStorage.getItem(k),K)).habits.length>1);
  const prevToast=a.locator('#toastContainer .toast').filter({hasText:'تمت إضافة الحزمة'});if(await prevToast.count())await prevToast.locator('.toast-close').click();
  // Refresh B with the committed current core before it performs the real replacement.
  await boot(b);await restoreFresh('نسخة محفوظة أحدث',{theme:'dark',sound:false});const baseline=await exact(b),n=downloads.length,net=requests.length;
  const prefsKey=P;const latestPrefs=JSON.parse(new Map(JSON.parse(baseline)).get(prefsKey));
  assert.equal(latestPrefs.theme,'dark');assert.equal(latestPrefs.sound,false);assert.equal(latestPrefs.haptic,false);
  await garden(b);await reload(b);assert.equal(await exact(b),baseline);await haptic(b,false);assert.equal(await (await openFor(b,'#soundToggle'),b.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),false);await closeSettings(b);
  await settings(a);await (await openFor(a,'#hapticToggle'),a.locator('#hapticToggle')).click();await block(a);
  assert.equal(await exact(b),baseline);assert.deepEqual(JSON.parse(new Map(JSON.parse(await exact(b))).get(prefsKey)),latestPrefs);
  console.log(`${label} PASS stale Garden vibration toggle leaves the restored dark theme, sound, vibration, every untouched setting and all core/journal bytes exact`);
  for(const selector of ['#exportRow','#exportCsvRow','#p6Relay','#releaseCloudRead']){await backup(a);await openFor(a,selector);await a.locator(selector).click();await block(a);assert.equal(await exact(b),baseline);}
  await packs(a);await block(a);
  assert.equal(downloads.length,n);assert.equal(requests.length,net);assert.equal(await a.locator('#toastContainer').getByText(/تمت إضافة الحزمة/).count(),0);assert.equal(await exact(b),baseline);
  console.log(`${label} PASS actual stale Garden Settings blocks JSON/CSV download, cloud preview and pack opening; current Garden Settings downloads coherent JSON, sends its mocked merge, and persists the pack before success`);

  // Force a real storage change during the transport's async confirmation GET.
  await Promise.all([a.waitForEvent('load'),a.locator('#gardenReload').click()]);await a.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);await garden(a);
  remote={...remote,data:null};await backup(a);await (await openFor(a,'#p6Relay'),a.locator('#p6Relay')).click();await a.locator('#p6Apply').waitFor();
  let release;hold=new Promise(resolve=>{release=resolve;});const beforePut=requests.filter(x=>x==='PUT').length;
  await a.locator('#p6Apply').click();for(let i=0;i<50&&!hits;i++)await new Promise(r=>setTimeout(r,50));assert.equal(hits,1);
  try{await restoreFresh('نسخة محفوظة أثناء التأكيد');}finally{release();}
  const during=await exact(b);await block(a);assert.equal(requests.filter(x=>x==='PUT').length,beforePut);assert.equal(await exact(b),during);
  // Pack already open, then B replaces its core: selection must recheck too.
  await Promise.all([a.waitForEvent('load'),a.locator('#gardenReload').click()]);await a.waitForFunction(v=>window.__booted&&window.APP_BUILD===v,build);await garden(a);await packs(a);
  await restoreFresh('نسخة محفوظة أثناء اختيار الحزمة');const afterPack=await exact(b);
  await a.locator('#packsOverlay.active [data-pack]').first().click();await block(a);assert.equal(await exact(b),afterPack);assert.equal(await a.locator('#toastContainer').getByText(/تمت إضافة الحزمة/).count(),0);
  assert.deepEqual(errors,[]);console.log(`${label} PASS staleness introduced after opening: actual sync transport rechecks after its asynchronous confirmation GET and sends zero PUTs; open pack selection is blocked with no success or local byte change`);
  // Interrupted native restore: the previous settings raw belong to the same rollback as core + journals.
  const protectedKeys=await b.evaluate(()=>[HabitsApp.STORAGE_KEY,...Object.values(HabitsApp.ReleaseData.journalKeys())]);
  const recovery=await make();await recovery.goto(origin+'fixture');
  const expected=await recovery.evaluate(({P,protectedKeys})=>{
   const keys=[...protectedKeys,P],previous=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
   const expected={theme:'amoled',sound:true,haptic:true},after=JSON.stringify(expected);
   localStorage.setItem(P.replace(/\.settings$/,'.settingsMirrorPending'),JSON.stringify({expected,before:previous[P],after}));
   localStorage.setItem(P,after);
   localStorage.setItem(P.replace(/\.settings$/,'.restorePending'),JSON.stringify(Object.fromEntries(protectedKeys.map(k=>[k,previous[k]]))));
   const next={...JSON.parse(previous[protectedKeys[0]]),settings:expected};
   localStorage.setItem(protectedKeys[0],JSON.stringify(next));return previous;
  },{P,protectedKeys});
  await boot(recovery);assert.deepEqual(await recovery.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(expected)),expected);
  assert.deepEqual(await recovery.evaluate(P=>['.restorePending','.settingsMirrorPending'].map(k=>localStorage.getItem(P.replace(/\.settings$/,k))),P),[null,null]);
  await garden(recovery);await haptic(recovery,false);assert.equal(await (await openFor(recovery,'#soundToggle'),recovery.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),false);
  console.log(`${label} PASS restart after an interrupted restore rolls back exact preferences with core and four journals before applying the displayed settings`);

  const ha=await make(),hb=await make();await boot(ha);await boot(hb);
  await haptic(ha,false);await haptic(hb,false);
  const homeStart=await exact(hb);assert.equal(await (await openFor(hb,'#soundToggle'),hb.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),false);
  await (await openFor(hb,'#soundToggle'),hb.locator('#soundToggle')).click();
  const homeB=await exact(hb);assert.equal(apartFrom(homeB,choice('sound')),apartFrom(homeStart,choice('sound')));assert.equal(picked(homeB,'sound'),true);
  await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).click();
  const homeA=await exact(ha);assert.equal(apartFrom(homeA,choice('haptic')),apartFrom(homeB,choice('haptic')));
  assert.equal(picked(homeA,'sound'),true);assert.equal(picked(homeA,'haptic'),true);
  assert.equal(await (await openFor(ha,'#soundToggle'),ha.locator('#soundToggle')).evaluate(n=>n.classList.contains('on')),true);
  await ha.evaluate(P=>{window.prefFailures=0;const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===P&&!prefFailures++){throw new DOMException('QA: fail one preferences mirror write','QuotaExceededError');}return original.call(this,k,v);};},choice('haptic'));
  await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).click();await ha.getByText(/تعذّر حفظ الإعداد/).first().waitFor();
  assert.equal(await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).evaluate(n=>n.classList.contains('on')),true);
  assert.equal(await exact(ha),homeA,'injected preferences failure must leave all persisted bytes unchanged');
  await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).click();
  assert.equal(await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).evaluate(n=>n.classList.contains('on')),false);
  const retried=await exact(ha);assert.equal(apartFrom(retried,choice('haptic')),apartFrom(homeA,choice('haptic')));
  assert.equal(picked(retried,'haptic'),false);assert.equal(JSON.parse(map(retried).get(K)).settings.haptic,false);
  console.log(`${label} PASS two real ordinary Home tabs preserve B's sound alongside A's vibration edit; one failed preference write leaves every saved byte unchanged and displays the saved state with an error; real retry changes only vibration`);
  await ha.evaluate(()=>{
   window.prefWriteTrace=[];
   for(const method of ['setItem','removeItem','clear']){const original=Storage.prototype[method];Storage.prototype[method]=function(...args){prefWriteTrace.push([method,args[0]]);return original.apply(this,args);};}
  });
  const staleName=await ha.evaluate(()=>HabitsApp.State.habits[0].name);
  await reload(b);await restoreFresh('استعادة حقيقية أحدث في التبويب الثاني',{haptic:false},'real-competing-restore');
  const won=await exact(b);assert.notEqual(JSON.parse(map(won).get(K)).habits[0].name,staleName);
  assert.equal(await ha.evaluate(()=>HabitsApp.State.habits[0].name),staleName);
  const jk=await b.evaluate(()=>HabitsApp.ReleaseData.journalKeys());
  for(const [k,key] of Object.entries(jk))assert.equal(JSON.parse(map(won).get(key)).witness,'real-competing-restore-'+k);
  const txnMark=P.replace(/\.settings$/,'.restorePending');assert.equal(map(won).get(txnMark),undefined);
  await (await openFor(ha,'#hapticToggle'),ha.locator('#hapticToggle')).click();
  const final=await exact(b);assert.equal(apartFrom(final,choice('haptic')),apartFrom(won,choice('haptic')));
  assert.equal(picked(final,'haptic'),true);assert.deepEqual(await ha.evaluate(()=>prefWriteTrace),[['setItem',choice('haptic')]]);
  assert.equal(await ha.evaluate(()=>HabitsApp.Storage._savePending),false);
  console.log(`${label} PASS real B restore wins core and all four journals while stale Home A changes vibration; A's complete storage-operation trace contains exactly one independent field write, no pending core save, and no write to B's data`);
  assert.deepEqual(errors,[]);



 }finally{if(hold){hold=null;}await browser.close();}
}
(async()=>{for(const [engine,label] of [[chromium,'Chromium'],[firefox,'Firefox']])if(!process.argv[2]||process.argv[2]===label)await run(engine,label);})().catch(e=>{console.error(e);process.exitCode=1;});
