/* sw.js — Mahdieh Planner Service Worker */
const CACHE_NAME = 'mahdieh-planner-v1';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/persian-date.js',
  './js/prayer-times.js',
  './manifest.json'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});

/* Push Notification Handler */
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : { title: 'Mahdieh Planner', body: 'یادآوری' };
  e.waitUntil(
    self.registration.showNotification(data.title || 'Mahdieh ✨', {
      body: data.body || '',
      icon: './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
      vibrate: [200, 100, 200],
      tag: data.tag || 'reminder',
      renotify: true,
      data: data
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(clientList => {
      if (clientList.length > 0) return clientList[0].focus();
      return clients.openWindow('./');
    })
  );
});

/* Background Sync for Prayer Time Alarms */
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SCHEDULE_PRAYER') {
    const { prayerName, prayerTime, delay } = e.data;
    setTimeout(() => {
      self.registration.showNotification(`🕌 اذان ${prayerName}`, {
        body: `وقت نماز: ${prayerTime}`,
        icon: './icons/icon-192x192.png',
        badge: './icons/icon-72x72.png',
        vibrate: [300, 150, 300, 150, 300],
        tag: `prayer-${prayerName}`,
        requireInteraction: true
      });
    }, delay);
  }
});
