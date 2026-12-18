/*
 * Keeps a complete copy of the app on the device, so it opens offline. scripts/build-web.mjs fills in the two
 * values below. Each version gets its own copy, downloaded in full before it's used, so versions never mix.
 * Nothing the person enters is ever stored here.
 */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `fitbritt-app-${VERSION}`;
const PREFIX = 'fitbritt-app-';
/** Exercise clips, kept apart from the app so they survive updates. Their names change whenever a clip does. */
const MEDIA = 'fitbritt-media';

async function download() {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async (path) => {
    const r = await fetch(path, { cache: 'reload' });
    // A missing file can come back as a web page. Saving that in place of code would break the app.
    if (!r.ok || r.redirected || (path !== '/' && (r.headers.get('content-type') || '').includes('text/html'))) throw new Error(`Couldn't download ${path}`);
    await cache.put(path, r);
  }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(download().catch(async (e) => { await caches.delete(CACHE); throw e; }));
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'activate') self.skipWaiting();
  // Over the top of the old files, so a download that fails leaves them as they were.
  if (type === 'refill') event.waitUntil(download().then(() => event.ports[0].postMessage('done'), () => event.ports[0].postMessage('failed')));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // The last version stays until the next update, for any tab still using it.
    const old = (await caches.keys()).filter((n) => n.startsWith(PREFIX) && n !== CACHE);
    await Promise.all(old.slice(0, -1).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/version.json' || url.pathname === '/sw.js') return;
  if (url.pathname.startsWith('/media/exercises/')) { event.respondWith(media(request, url.pathname)); return; }
  if (request.mode === 'navigate') {
    // Every screen is the same page, always from the same version as the code it loads.
    event.respondWith((async () => (await (await caches.open(CACHE)).match('/')) || fetch(request))());
    return;
  }
  event.respondWith((async () => (await (await caches.open(CACHE)).match(url.pathname)) || (await caches.match(url.pathname)) || fetch(request))());
});

/**
 * Clips are saved whole the first time they're shown, then served from here, offline too. Safari asks for video
 * in pieces, so a request for part of a clip gets just that part of the saved copy.
 */
async function media(request, path) {
  const cache = await caches.open(MEDIA);
  let full = await cache.match(path);
  if (!full) {
    const r = await fetch(path).catch(() => null);
    if (!r || r.status !== 200) return r || new Response('', { status: 504, statusText: 'Offline' });
    await cache.put(path, r.clone()).catch(() => {});
    full = r;
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range) return full;
  const body = await full.arrayBuffer();
  const size = body.byteLength;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': full.headers.get('content-type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

// ── Reminders ──────────────────────────────────────────────────────────────
/** Looks up the words on this device. The server only sent a key. See src/services/notifications.web.ts. */
function lookUp(key) {
  return new Promise((resolve) => {
    const open = indexedDB.open('fitbritt-push');
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => resolve(undefined);
    open.onsuccess = () => {
      const db = open.result;
      const get = db.transaction('push').objectStore('push').get('items');
      get.onsuccess = () => { db.close(); resolve((get.result || {})[key] || null); };
      get.onerror = () => { db.close(); resolve(undefined); };
    };
    setTimeout(() => resolve(undefined), 3000);
  });
}

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let key = '';
    try { key = String(event.data.json().key); } catch { /* shown without its words */ }
    const n = await lookUp(key);
    // iPhones turn reminders off if one arrives and shows nothing, so there's always something to show.
    const body = n ? n.text : n === null ? 'That one’s already taken care of.' : 'You have a reminder.';
    await self.registration.showNotification(n ? n.title : 'FitBritt', {
      body, tag: n ? n.id : 'fitbritt', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { key: n ? key : null }, actions: n ? n.actions : [],
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { key } = event.notification.data || {};
  const url = key ? `/reminder?key=${key}${event.action ? `&do=${event.action}` : ''}` : '/';
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) { await self.clients.openWindow(url); return; }
    await open.focus().catch(() => undefined);
    open.postMessage({ type: 'open', url });
  })());
});
