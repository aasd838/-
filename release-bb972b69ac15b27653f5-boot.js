/* Production version-controlled boot. Never clears caches or writes account data. */
'use strict';
const expectedHabitsBuild="release-bb972b69ac15b27653f5";
if(document.documentElement.dataset.releaseBuild===expectedHabitsBuild){
 window.releaseWorker='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}):Promise.resolve(null);
 window.releaseWorker.catch(()=>null);
 window.addEventListener('load',()=>{
  if(window.__booted && window.APP_BUILD===expectedHabitsBuild)return;
  const alert=document.createElement('div');alert.className='boot-fail';alert.setAttribute('role','alert');
  alert.textContent='بعض ملفات الإصدار لا تطابق هذه النسخة. لم نغيّر بياناتك.';document.body.append(alert);
 });
}
