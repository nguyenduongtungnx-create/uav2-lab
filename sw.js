const prefix='uav2:'+self.registration.scope+':', cache=prefix+'7248dae1652ce0c1-gemini3';
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(["drone.svg","icon.svg","index.html","robots.txt","assets/Bench3D-B0bvnkA_.js","assets/gemini-client.js","assets/gemini.css","assets/index-BfLzKLgd-gemini.js","assets/index-tyrffBCw.css","assets/inter-cyrillic-ext-wght-normal-msQlbvh4.woff2","assets/inter-cyrillic-wght-normal-2agz58b6.woff2","assets/inter-greek-ext-wght-normal-B3KD7d9_.woff2","assets/inter-greek-wght-normal-Cya7PFu9.woff2","assets/inter-latin-ext-wght-normal-D1UEuuI2.woff2","assets/inter-latin-wght-normal-B-_oQOMI.woff2","assets/inter-vietnamese-wght-normal-DhWuCktV.woff2","assets/InteractiveLab-Bq2w48wy.css","assets/InteractiveLab-CJTBA50P.js"])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cache).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope)){
    // These are immutable same-origin build files. Vite preview sets Vary: Origin
    // differently on module requests and on precache requests.
    e.respondWith(caches.open(cache).then(c=>c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreVary:true})).then(hit=>hit||fetch(e.request)))
  }
});