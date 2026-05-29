/* =============================================
   SÈNÈKURA — Service Worker v1.0
   PWA Offline Support
   ============================================= */

const CACHE_NAME = 'senekura-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/variables.css',
  '/css/base.css',
  '/css/layout.css',
  '/css/components.css',
  '/js/data.js',
  '/js/utils.js',
  '/js/partials.js',
  '/pages/shop.html',
  '/pages/auto.html',
  '/pages/auto-detail.html',
  '/pages/auto-sell.html',
  '/pages/delivery.html',
  '/pages/services.html',
  '/pages/analytics.html',
  '/pages/ai.html',
  '/pages/orders.html',
  '/pages/cart.html',
  '/pages/notifications.html',
  '/pages/search.html',
  '/pages/profile.html',
  '/pages/settings.html',
  'https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800;900&family=DM+Sans:wght@400;500;600;700&display=swap',
];

// Install — cache static assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch — Cache First strategy for static, Network First for API
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Cache First for static assets
  if (url.origin === location.origin || url.hostname === 'fonts.googleapis.com') {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
          }
          return response;
        }).catch(() => {
          // Offline fallback for HTML pages
          if (request.headers.get('Accept')?.includes('text/html')) {
            return caches.match('/index.html');
          }
        });
      })
    );
    return;
  }

  // Network First for external resources
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

// Background Sync — queue failed requests
self.addEventListener('sync', event => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncOrders());
  }
});

async function syncOrders() {
  const db = await openDB();
  const pendingOrders = await db.getAll('pending-orders');
  for (const order of pendingOrders) {
    try {
      await fetch('/api/orders', { method: 'POST', body: JSON.stringify(order) });
      await db.delete('pending-orders', order.id);
    } catch (e) { /* retry next sync */ }
  }
}

// Push Notifications
self.addEventListener('push', event => {
  const data = event.data?.json() || {};
  const options = {
    body: data.body || 'Nouvelle notification Sènèkura',
    icon: '/assets/icon-192.png',
    badge: '/assets/badge-72.png',
    vibrate: [100, 50, 100],
    data: { url: data.url || '/' },
    actions: [
      { action: 'voir', title: 'Voir', icon: '/assets/action-view.png' },
      { action: 'fermer', title: 'Fermer' },
    ],
  };
  event.waitUntil(
    self.registration.showNotification(data.title || 'Sènèkura', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'voir' || !event.action) {
    event.waitUntil(
      clients.openWindow(event.notification.data?.url || '/')
    );
  }
});
