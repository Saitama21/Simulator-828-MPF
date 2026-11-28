const CACHE='828d-v4-pwa-6';
const CORE=['./','./index.html','./manifest.webmanifest','./turning.html','./turning.js'];
const ICONS=['./1A8FD424-437E-43DF-940F-0C5725A193A5.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([...CORE,...ICONS]);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('828d-v4-pwa-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin||!r.url.startsWith(self.registration.scope))return;event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(r);if(response.ok)await cache.put(r,response.clone());return response;}catch(error){const cached=await cache.match(r);if(cached)return cached;if(r.mode==='navigate'){const home=await cache.match('./index.html');if(home)return home;}return Response.error();}})());});
