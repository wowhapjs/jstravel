/* App shell only: never intercept API, photo, map tile or other-site requests. */
'use strict';
const PREFIX='jstravel-202612-shell-',CACHE=PREFIX+'offline1';
const SCOPE=new URL(self.registration.scope);
const SHELL=new URL('./',SCOPE).href;
const ASSETS=__ASSETS__;
const URLS=new Set(ASSETS.map(p=>new URL(p,SCOPE).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll([...URLS].map(u=>new Request(u,{cache:'reload'})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==SCOPE.origin||!u.pathname.startsWith(SCOPE.pathname))return;
 if(r.mode==='navigate'&&(u.pathname===SCOPE.pathname||u.pathname===SCOPE.pathname+'index.html')){
  event.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(SHELL))||fetch(r);})());return;
 }
 if(URLS.has(u.href)){
  event.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(r))||fetch(r);})());
 }
});
