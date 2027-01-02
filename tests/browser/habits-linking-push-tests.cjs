// Usage: npm install playwright@1.66.1 jsqr pngjs; HABITS_REPO=/path/to/repo node focused.cjs
// All requests are intercepted. The production origin is simulated using reviewed local bytes.
const {chromium,firefox}=require('playwright');
const openFor=async(p,sel)=>{await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return;const pg=el.closest('.settings-page');if(pg){if(pg.hidden&&window.HabitsApp.UI.openSettingsPage)window.HabitsApp.UI.openSettingsPage(pg.dataset.settingsPage,false);return;}const d=el.closest('details');if(d&&!d.open)d.open=true;},sel);};
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PNG}=require('pngjs');
const jsQR=require('jsqr');
const root=process.env.HABITS_REPO||process.cwd();
const output=process.env.HABITS_QA_OUTPUT||process.cwd();
const base='https://aasd838.github.io/-/';
const target='https://habits-pro-sync.mohamedawadnv.workers.dev';
const key='synthetic_device_link_test_fixture_only_123';
const other='synthetic_bound_account_different_key_789';
const link=base+'#sync='+key;
const local='loopHabitTracker.sync';
const binding='habitsProductionV2.binding';
const flag='loopHabitTracker.push';
const build=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/data-release-build="([^"]+)"/)[1];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const snapshot={binding:'acct_'+'c'.repeat(64),generation:2,revision:0,epoch:1,mode:'v2',data:null,proof:null};
const sname='08300000-aaaa-bbbb-cccc-0123456789ab';
const start=Date.parse('2026-12-22T12:00:00Z');
const habit={id:sname,name:'عادة تذكير اختبارية',hType:'normal',createdAt:start,items:[],completions:{},schedule:{type:'daily'},reminders:['08:30']};
const setUp=async(browser,opts={})=>{
 const requests=[], rejects=[], errors=[], failures=[];
 const ctx=await browser.newContext({viewport:{width:opts.width||390,height:844},locale:'ar',timezoneId:'Africa/Khartoum',serviceWorkers:'block'});
 await ctx.addInitScript(({key,other,local,binding,habit,opts})=>{
   if(opts.seed) localStorage.setItem(local,JSON.stringify({key:opts.bound?other:key}));
   if(opts.bound) localStorage.setItem(binding,'acct_'+'c'.repeat(64));
   if(opts.legacy) localStorage.setItem('loopHabitTracker.v3',JSON.stringify({schemaVersion:6,habits:[]}));
   if(opts.habit) localStorage.setItem('habitsProductionV2.v3',JSON.stringify({schemaVersion:6,habits:[habit],unlockedAchievements:[],moods:{},reviews:{}}));
   if(opts.ios){Object.defineProperty(navigator,'userAgent',{value:'Safari iPhone test fixture'});Object.defineProperty(navigator,'standalone',{value:!!opts.installed});}
   window.fixture={clipboard:[],shares:[],subscribe:0,unsubscribe:0,permission:0};
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{if(opts.noClipboard)throw Error('fixture-denied');fixture.clipboard.push(t);}}});
   Object.defineProperty(navigator,'share',{value:opts.share===false?undefined:async data=>{if(opts.cancelShare)throw Object.assign(Error('fixture-cancel'),{name:'AbortError'});fixture.shares.push(data);}});
   if(!opts.mockPush)return;
   let perm='default';
   let sub=null;
   const endpoint='https://push.invalid/subscription-fixture';
   const registration={pushManager:{getSubscription:async()=>sub,subscribe:async input=>{
     if(!input.userVisibleOnly||input.applicationServerKey.byteLength!==65)throw Error('fixture-invalid-subscribe');
     fixture.subscribe++;sub={endpoint,toJSON:()=>({endpoint,keys:{p256dh:'fixture-public',auth:'fixture-auth'}}),unsubscribe:async()=>{fixture.unsubscribe++;sub=null;return true;}};return sub;
   }}};
   Object.defineProperty(navigator.serviceWorker,'ready',{value:Promise.resolve(registration)});
   Object.defineProperty(window,'PushManager',{value:function(){}});
   Object.defineProperty(window,'Notification',{value:class{
     static get permission(){return perm;}
     static async requestPermission(){fixture.permission++;perm=opts.deny?'denied':'granted';return perm;}
   }});
 },{key,other,local,binding,habit,opts});
 await ctx.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),method=req.method();
   if(u.origin===new URL(base).origin&&u.pathname.startsWith('/-/')&&method==='GET'){
     const name=u.pathname.slice(3)||'index.html';
     const f=path.join(root,name);
     if(!/^[a-zA-Z0-9_.-]+$/.test(name)||!fs.existsSync(f))return r.fulfill({status:404,body:'fixture missing'});
     return r.fulfill({status:200,contentType:types[path.extname(f)]||'text/plain',body:fs.readFileSync(f)});
   }
   if(u.origin===target){
     const route=u.pathname;
     const cors={'access-control-allow-origin':new URL(base).origin,'access-control-allow-methods':'GET,POST,PUT,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type,x-habits-key,x-habits-protocol,x-habits-generation,x-habits-binding'};
     if(method==='OPTIONS')return r.fulfill({status:204,headers:cors});
     const headers=req.headers(),payload=req.postData()?JSON.parse(req.postData()):null;
     requests.push({route,method,headers,payload});
     if(route==='/sync/v2/snapshot'&&method==='GET')return r.fulfill({status:200,headers:cors,json:snapshot});
     if(opts.mockPush&&((method==='POST'&&['/push/save','/push/test'].includes(route))||(method==='DELETE'&&route==='/push'))){
       if(opts.rejectPush&&route==='/push/save')return r.fulfill({status:403,headers:cors,json:{error:'fixture-denied'}});
       return r.fulfill({status:200,headers:cors,json:{ok:true,sent:route==='/push/test'?1:undefined}});
     }
   }
   rejects.push({origin:u.origin,path:u.pathname,method});return r.abort();
 });
 const page=await ctx.newPage();page.setDefaultTimeout(4500);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('requestfailed',r=>failures.push(r.failure()?.errorText));
 await page.goto(opts.url||base);
 await page.waitForFunction(b=>window.__booted&&window.APP_BUILD===b,build);
 return {ctx,page,requests,rejects,errors,failures};
};
const picker=async(p)=>{await p.locator('#settingsBtn').click();await openFor(p,'#settingsBackup');await (await openFor(p,'#releaseKey'),p.locator('#releaseKey')).click();await p.locator('#releaseKeyDialog[open]').waitFor();};
const advanced=async(p)=>{await p.locator('#settingsBtn').click();await openFor(p,'#settingsAdvanced');};
const saved=p=>p.evaluate(local=>JSON.parse(localStorage.getItem(local))?.key||null,local);
const pushFlag=p=>p.evaluate(flag=>localStorage.getItem(flag),flag);
const labels=async p=>{await openFor(p,'#pushState');return p.locator('#pushState').textContent();};

async function checks(engine,name){
 const browser=await engine.launch();let n=0;
 const use=async(label,opts,fn)=>{
  const t=await setUp(browser,opts);
  try{await fn(t);assert.deepEqual(t.rejects,[]);assert.deepEqual(t.errors,[]);assert.deepEqual(t.failures,[]);console.log(`${name} ${++n} PASS ${label}`);}
  finally{await t.ctx.close();}
 };
 try{
 await use('saved key is masked; exact key copied; native share receives exact fragment-only link; QR decodes to that link and disappears on conceal',{seed:true,width:320},async({page:p,requests})=>{
   await picker(p);const input=p.locator('#releaseKeyValue');assert.equal(await input.getAttribute('type'),'password');assert.equal(await input.inputValue(),key);
   assert.equal(await p.locator('#releaseKeyDialog').textContent().then(t=>t.includes(key)),false);
   assert.equal(await p.locator('#releaseKeyManual').isVisible(),false);assert.equal(await p.locator('#releaseKeyQRBox').isVisible(),false);
   if(name==='Chrome')await p.screenshot({path:path.join(output,'habits-1.0.20-sync.png'),animations:'disabled'});
   await p.locator('#releaseKeyCopy').click();await p.waitForFunction(()=>fixture.clipboard.length===1);assert.equal(await p.evaluate(()=>fixture.clipboard[0]),key);
   await p.locator('#releaseKeyShare').click();await p.waitForFunction(()=>fixture.shares.length===1);assert.equal(await p.evaluate(()=>fixture.shares[0].url),link);
   await p.locator('#releaseKeyQR').click();const svg=p.locator('#releaseKeyQRBox svg');await svg.waitFor();
   const ppm=PNG.sync.read(await svg.screenshot({animations:'disabled'}));assert.equal(jsQR(new Uint8ClampedArray(ppm.data),ppm.width,ppm.height)?.data,link);
   await p.locator('#releaseKeyQR').click();assert.equal(await svg.count(),0);
   const fits=await p.locator('#releaseKeyDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1);assert.equal(fits,true);
   await p.locator('#releaseKeyClose').click();await p.locator('#releaseKeyDialog').waitFor({state:'detached'});assert.deepEqual(requests,[]);
 });
 await use('when sharing is unsupported, clipboard gets the link; when clipboard is denied, only explicit action reveals the selectable value',{seed:true,share:false,noClipboard:true},async({page:p,requests})=>{
   await picker(p);assert.equal(await p.locator('#releaseKeyManual').isVisible(),false);await p.locator('#releaseKeyShare').click();await p.locator('#releaseKeyManual input').waitFor();assert.equal(await p.locator('#releaseKeyManual input').inputValue(),link);
   await p.locator('#releaseKeyCopy').click();await p.waitForFunction(k=>document.getElementById('releaseKeyManualValue').value===k,key);await p.locator('#releaseKeyClose').click();await p.locator('#releaseKeyManualValue').waitFor({state:'detached'});assert.deepEqual(requests,[]);
 });
 await use('cancelling system share does not fall back to clipboard or show a key',{seed:true,cancelShare:true},async({page:p})=>{
   await picker(p);await p.locator('#releaseKeyShare').click();assert.deepEqual(await p.evaluate(()=>fixture.clipboard),[]);assert.equal(await p.locator('#releaseKeyManual').isVisible(),false);
 });
 await use('fresh device: fragment scrubbed, no implicit storage/fetch, explicit save, then preview uses only V2 GET',{url:link},async({page:p,requests})=>{
  assert.equal(p.url(),base);assert.equal(await saved(p),null);assert.deepEqual(requests,[]);await p.locator('#releaseIncomingHome button').click();
  assert.equal(await p.locator('#releaseKeyValue').getAttribute('type'),'password');assert.equal(await p.locator('#releaseKeyValue').inputValue(),key);
  await p.locator('#releaseKeyClose').click();assert.equal(await saved(p),null);assert.deepEqual(requests,[]);
  await p.locator('#releaseIncomingHome button').click();await p.locator('#releaseKeySave').click();assert.equal(await saved(p),key);assert.deepEqual(requests,[]);
  await (await openFor(p,'#p6Relay'),p.locator('#p6Relay')).click();await p.locator('#p6DataPreview[open]').waitFor();assert.equal(requests.length,1);assert.equal(requests[0].route,'/sync/v2/snapshot');assert.equal(requests[0].method,'GET');assert.equal(requests[0].headers.authorization,'Bearer '+key);assert.equal(requests[0].headers['x-habits-generation'],'2');assert.equal(requests[0].headers['x-habits-protocol'],'habits-snapshot-v1');await p.locator('#p6Cancel').click();
 });
 await use('different bound key cannot be displaced by incoming link, pasted link, or automatic traffic',{url:link,seed:true,bound:true},async({page:p,requests})=>{
   assert.equal(p.url(),base);await p.locator('#releaseIncomingHome button').click();assert.equal(await p.locator('#releaseKeySave').isDisabled(),true);assert.equal(await saved(p),other);
   await p.locator('#releaseKeyClose').click();await picker(p);await p.locator('#releaseKeyValue').fill(link);await p.locator('#releaseKeySave').click();assert.match(await p.locator('#releaseKeyStatus').textContent(),/مختلف/);assert.equal(await saved(p),other);assert.deepEqual(requests,[]);
 });
 await use('fresh source: invalid foreign link rejected; valid pasted link works; no network to create or save key',{},async({page:p,requests})=>{
   await picker(p);assert.equal(await p.locator('#releaseKeyActions').isVisible(),false);
   await p.locator('#releaseKeyNew').click();assert.match(await p.locator('#releaseKeyValue').inputValue(),/^[a-f0-9]{48}$/);assert.equal(await p.locator('#releaseKeyValue').getAttribute('type'),'password');assert.equal(await saved(p),null);
   await p.locator('#releaseKeyValue').fill('https://foreign.invalid/-/#sync='+key);await p.locator('#releaseKeySave').click();assert.equal(await saved(p),null);assert.match(await p.locator('#releaseKeyStatus').textContent(),/الصحيح/);
   await p.locator('#releaseKeyValue').fill(link);await p.locator('#releaseKeySave').click();assert.equal(await saved(p),key);assert.deepEqual(requests,[]);
 });
 await use('Push controls are real buttons; standalone iPhone-shaped mock permission, subscribe/save, test, delete and unsubscribe',{ios:true,installed:true,mockPush:true,seed:true,habit:true},async({page:p,requests})=>{
   await advanced(p);assert.equal(await labels(p),'غير مفعّلة');
   for(const id of ['pushEnableRow','pushTestRow','pushDisableRow']){const b=p.locator('#'+id);assert.equal(await b.isVisible(),true);assert.equal(await b.evaluate(el=>el.tagName),'BUTTON');}
   if(name==='Chrome'){await p.locator('.toast').first().waitFor({state:'hidden'});await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).scrollIntoViewIfNeeded();await p.screenshot({path:path.join(output,'habits-1.0.20-push.png'),animations:'disabled'});}
   await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).click();await p.waitForFunction(()=>document.querySelector('#pushState').textContent==='مفعّلة');assert.equal(await pushFlag(p),'1');
   assert.deepEqual(requests.map(q=>[q.method,q.route]),[['POST','/push/save']]);assert.equal(requests[0].headers['x-habits-key'],key);assert.equal(requests[0].payload.tz,'Africa/Khartoum');assert.deepEqual(requests[0].payload.reminders.map(q=>[q.name,q.time]),[[habit.name,'08:30']]);assert.equal(requests[0].payload.subscription.endpoint,'https://push.invalid/subscription-fixture');
   await (await openFor(p,'#pushTestRow'),p.locator('#pushTestRow')).click();await p.getByText('أُرسل تنبيه تجريبي. انتظر بضع ثوانٍ.').waitFor();
   await (await openFor(p,'#pushDisableRow'),p.locator('#pushDisableRow')).click();await p.getByText('تم إيقاف التذكيرات الخلفية').waitFor();assert.equal(await pushFlag(p),null);assert.equal(await labels(p),'غير مفعّلة');
   assert.deepEqual(requests.map(q=>[q.method,q.route]),[['POST','/push/save'],['POST','/push/save'],['POST','/push/test'],['DELETE','/push']]);
   assert.deepEqual(await p.evaluate(()=>[fixture.permission,fixture.subscribe,fixture.unsubscribe]),[1,1,1]);
   await (await openFor(p,'#pushTestRow'),p.locator('#pushTestRow')).click();await p.getByText('فعّل التذكيرات أولاً').waitFor();assert.equal(requests.length,4);
 });
 await use('iPhone outside Home Screen answers with install instructions and makes no permission, subscribe or server call',{ios:true,mockPush:true},async({page:p,requests})=>{
   await advanced(p);assert.equal(await labels(p),'تحتاج الشاشة الرئيسية');await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).click();await p.getByText(/افتح التطبيق من أيقونته في الشاشة الرئيسية.*فعّل التذكيرات/).waitFor();assert.equal(await p.evaluate(()=>fixture.permission),0);assert.deepEqual(requests,[]);
 });
 await use('denied permission leaves reminders inactive and sends nothing',{mockPush:true,deny:true},async({page:p,requests})=>{
   await advanced(p);await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).click();await p.getByText('لم يتم السماح بالإشعارات').waitFor();assert.equal(await pushFlag(p),null);assert.equal(await p.evaluate(()=>fixture.subscribe),0);assert.deepEqual(requests,[]);
 });
 await use('legacy data pending blocks Push enable before any permission or transmission',{mockPush:true,legacy:true},async({page:p,requests})=>{
   await advanced(p);await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).click();await p.getByText('راجع بيانات النسخة القديمة أولاً. لم تتغيّر إعدادات التذكيرات.').waitFor();assert.equal(await p.evaluate(()=>fixture.permission),0);assert.deepEqual(requests,[]);
 });
 await use('backend save rejection does not report push active',{mockPush:true,seed:true,rejectPush:true},async({page:p,requests})=>{
   await advanced(p);await (await openFor(p,'#pushEnableRow'),p.locator('#pushEnableRow')).click();await p.getByText(/تم الاشتراك لكن تعذّر الحفظ على الخادم/).waitFor();assert.equal(await pushFlag(p),null);assert.equal(await labels(p),'غير مفعّلة');assert.equal(requests.length,1);
 });
 console.log(`${name}: ${n} focused cases passed (${browser.version()})`);
 }finally{await browser.close();}
}
(async()=>{for(const [n,t] of [['Chrome',chromium],['Firefox',firefox]])if(!process.argv[2]||process.argv[2]===n)await checks(t,n);})().catch(e=>{console.error(e);process.exitCode=1;});
