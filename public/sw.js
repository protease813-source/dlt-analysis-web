'use strict';
const CACHE = 'dlt-pages-v3-20261226-ratio33';
const APP = ['./', './index.html', './scripts/dlt-engine.js', './scripts/dlt-ui.js', './scripts/auto-combo-v3.js?v=span-v32', './scripts/dlt-ratio-v33.js?v=ratio33', './scripts/auto-combo-v3-ui.js?v=ratio33', './scripts/combo-v3.js', './scripts/combo-v3-ui.js', './styles.css', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => (n.startsWith('dlt-pages-v2-')||n.startsWith('dlt-pages-v3-')) && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(response => {
    if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));}
    return response;
  }).catch(async()=> {
    const cached=await caches.match(event.request);
    if(cached){if(new URL(event.request.url).pathname.endsWith('/data/history.json')){const headers=new Headers(cached.headers);headers.set('X-DLT-Offline','1');return new Response(cached.body,{status:cached.status,headers});}return cached;}
    if(event.request.mode==='navigate') return (await caches.match('./index.html')) || Response.error();
    return Response.error();
  }));
});
