/* Production version-controlled boot. Never clears caches or writes account data. */
'use strict';
<<<<<<<< HEAD:release-ce3095056bd4822b2c67-boot.js
const expectedHabitsBuild="release-ce3095056bd4822b2c67";
========
const expectedHabitsBuild="release-0c1beb28754165c11ba4";
>>>>>>>> origin/main:release-0c1beb28754165c11ba4-boot.js
if(document.documentElement.dataset.releaseBuild===expectedHabitsBuild){
 window.releaseWorker='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}):Promise.resolve(null);
 window.releaseWorker.catch(()=>null);
 window.addEventListener('load',()=>{
  if(window.__booted && window.APP_BUILD===expectedHabitsBuild)return;
  const alert=document.createElement('div');alert.className='boot-fail';alert.setAttribute('role','alert');
  alert.textContent='بعض ملفات الإصدار لا تطابق هذه النسخة. لم نغيّر بياناتك.';document.body.append(alert);
 });
}

/* Apply only to installed iOS. No new gesture, resize, or content handlers. */
const habitsStandaloneMedia=matchMedia('(display-mode: standalone)');
const habitsIsIOS=typeof navigator.standalone==='boolean'||/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const habitsInstalledIOS=()=>habitsIsIOS&&(navigator.standalone===true||habitsStandaloneMedia.matches);
const setHabitsInstalledHeight=()=>document.documentElement.toggleAttribute('data-habits-ios-height',habitsInstalledIOS());
setHabitsInstalledHeight();
habitsStandaloneMedia.addEventListener?.('change',setHabitsInstalledHeight);
window.addEventListener('pageshow',setHabitsInstalledHeight);
