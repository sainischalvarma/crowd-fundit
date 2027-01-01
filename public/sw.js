const version='crowdfundit-offline-v1';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.add('/offline.html')));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>
    key.startsWith('crowdfundit-offline-')&&key!==version).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||request.mode!=='navigate'||url.origin!==self.location.origin||
    url.pathname.startsWith('/api'))return;
  event.respondWith(fetch(request).catch(()=>caches.open(version).then(cache=>cache.match('/offline.html'))));
});

self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('CrowdFundIt',{
    body:'Open your inbox to see what changed.',icon:'/icon-192.png',tag:'crowdfundit-update'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/inbox'));
});
