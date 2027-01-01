/* Compiled by build-local.cjs; cache and routes are scoped per local stage. */
'use strict';
const BUILD = "release-0d60976f4ab9840f2900";
const PRECACHE = ["phase1.js","styles.css","qr.js","icon.svg","icon-180.png","icon-192.png","icon-512.png","shell.html","manifest.webmanifest","sync-client.js","push.js","app.js","version.js","boot.js","plex-arabic-400.woff2","plex-arabic-600.woff2","plex-arabic-700.woff2","plex-OFL.txt","amiri-arabic-400.woff2","amiri-arabic-700.woff2","amiri-OFL.txt"];
const root = new URL(self.registration.scope);
const versioned = file => new URL(`${BUILD}-${file}`, root);
const shell = versioned('shell.html');
const cacheKey = `habits-pro-production-release:${root.pathname}:${BUILD}`;
const allowed = new Set(PRECACHE.map(file => versioned(file).href));
// A navigation can receive the previous worker's shell just before this
// worker takes control. Finish its exact versioned requests from the
// previous complete cache. Do not use that cache for a new shell or alias.
const previousAssets = new Map();
for (const build of ["release-b761f1f96af1636bf257", "release-ca4bcf3c03250900e23b", "release-62c393f959a3b7daa63e", "release-fa3eaedfe53aef21cd1f", "release-4742cb06d6f3f1fdea05", "release-ef80229c4ca0c39e12fd", "release-6bc16160eb834126cf3a", "release-e3a6bab934d417cdddbd", "release-27fed63e8b8a5f669171", "release-1c7a9d79586486648927", "release-8e1ca678e2049dff8ca8", "release-afd3afb033ec4e334c95", "release-226275629527453fb411", "release-d02bd2629fece2dc3934", "release-d03acdc061eb004244f6", "release-d287d7acf35afdebf6cc", "release-6ad087ff4466dfe1a96f", "release-69d1a0177be3924bf58a", "release-c99bb95b1362cad089da", "release-8dc25a3bd64b6a2930f0", "release-7e2e9d2d22f2da374ded", "release-43555724b981ceb9e68a", "release-a7cac7c4c4825875e376", "release-e7b0727a45ef3be68119"]) {
  const previousCache = `habits-pro-production-release:${root.pathname}:${build}`;
  for (const file of PRECACHE) previousAssets.set(new URL(`${build}-${file}`, root).href, previousCache);
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheKey);
    // All assets must install together. On a missing asset the previous worker remains active.
    await cache.addAll([...allowed].map(u => new Request(u, {cache:'reload', credentials:'omit'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data === 'habits-production-build') event.ports[0]?.postMessage(BUILD);
});
self.addEventListener('fetch', event => {
  const req=event.request,url=new URL(req.url);
  if (req.method!=='GET' || url.origin!==root.origin) return;
  const isShell=req.mode==='navigate' && [root.pathname,new URL('index.html',root).pathname].includes(url.pathname);
  if (!isShell && !allowed.has(url.href)) {
    const previousCache = previousAssets.get(url.href);
    if (!previousCache) return;
    event.respondWith((async()=>{
      const hit=await caches.match(req,{cacheName:previousCache});
      return hit || fetch(req,{credentials:'omit',cache:'no-store'});
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(cacheKey), target=isShell?shell:url;
    const hit=await cache.match(target);
    // Never cache a mutable network shell into a versioned rollout's entries.
    return hit || fetch(target,{credentials:'omit',cache:'no-store'});
  })());
});

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.title || 'عاداتي برو 🔔', {
    body: d.body || 'حان وقت عادتك',
    tag: d.tag || 'habit',
    icon: versioned('icon-192.png').href,
    badge: versioned('icon-192.png').href,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    const target = new URL(event.notification.data?.url || './', root);
    return self.clients.openWindow(target.origin===root.origin && target.pathname.startsWith(root.pathname) ? target.href : root.href);
  }));
});

// لو المتصفح جدّد/ألغى اشتراك الـ push: نبلّغ الصفحة لتعيد الاشتراك وتحفظه
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => list.forEach((c) => { try { c.postMessage({ type: 'push-resubscribe' }); } catch (e) {} })));
});
