// Lets the site be installed as an app and open without a connection. Built into /sw.js by vite.config.ts, which
// fills in VERSION from the build's file names so each deploy gets a fresh cache.
const VERSION = '__VERSION__';
// The page, new with each version.
const CACHE = `batnab-${VERSION}`;
// The built files (code, styles, fonts): named by their content, so one that didn't change between two versions is the
// same file. Kept across versions while the new one still uses it, so a deploy downloads only what changed (React,
// Firebase and the fonts, a few hundred KB, stay); the rest is let go.
const FILES = 'batnab-files';
const CURRENT = new Set(JSON.parse('__FILES__'));
// pdf.js's worker and fonts (/pdfjs/, not named by their content): the latest from the network, the kept copy offline.
const PDFJS = 'batnab-pdfjs';
// How long a page waits for the network before the saved copy is shown (ms).
const SLOW = 2500;
// A built file's name without its content hash: the same piece of the site from one version to the next.
const stem = (p) => p.replace(/-[\w-]{8}(\.[a-z0-9]+)$/i, '$1');

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const files = await caches.open(FILES);
      for (const k of await caches.keys()) {
        if (!k.startsWith('batnab-') || k === CACHE || k === FILES || k === PDFJS) continue;
        // A cache of an older version (from before the files were kept apart): what this one still uses moves over.
        const old = await caches.open(k);
        for (const req of await old.keys())
          if (CURRENT.has(new URL(req.url).pathname)) {
            const hit = await old.match(req);
            if (hit) await files.put(req, hit);
          }
        await caches.delete(k);
      }
      // What was used before (a book's reader, say) comes again in its new version, so it opens offline after a deploy
      // too, not only once it has been used again with the internet.
      const used = new Set();
      for (const req of await files.keys()) {
        const p = new URL(req.url).pathname;
        if (!CURRENT.has(p)) {
          used.add(stem(p));
          await files.delete(req);
        }
      }
      await self.clients.claim();
      const again = [...CURRENT].filter((p) => used.has(stem(p)));
      for (let i = 0; i < again.length; i += 4)
        await Promise.all(
          again.slice(i, i + 4).map(async (p) => {
            if (await files.match(p)) return;
            const response = await fetch(p).catch(() => null);
            if (response?.ok && !(response.headers.get('content-type') || '').includes('text/html')) await files.put(p, response);
          }),
        );
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Firebase, fonts and anything else from other sites go straight to the network.
  if (url.origin !== self.location.origin) return;
  // The iPhone profile (/batnab.mobileconfig) is a download for the phone to install, not a page: left to the browser. So is
  // the season's opening, a video: it is fetched a part at a time, which this cache can't keep and the browser's own can.
  if (/\.(mobileconfig|mp4)$/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    // Pages: the latest from the network; the saved copy when offline, or when the network is slow to answer (a phone
    // on a weak signal would show a blank screen meanwhile). What comes later is kept for the next visit.
    let saving = Promise.resolve();
    const fresh = fetch(request).then((response) => {
      // Only the page itself is kept for opening without a connection (a file opened by its link is not the page).
      if (response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
        const copy = response.clone();
        saving = caches
          .open(CACHE)
          .then((cache) => cache.put('/', copy))
          .catch(() => {});
      }
      return response;
    });
    // (Kept alive until the copy is saved, even when the saved one was shown.)
    event.waitUntil(fresh.then(() => saving).catch(() => {}));
    // A file opened by its link (it has an extension) is never answered with the page.
    const page = !/\.[a-z0-9]+$/i.test(url.pathname);
    event.respondWith(
      caches.match('/').then((saved) => {
        if (!saved || !page) return fresh.catch(() => saved || Response.error());
        return new Promise((resolve) => {
          const slow = setTimeout(() => resolve(saved), SLOW);
          fresh.then(
            (response) => (clearTimeout(slow), resolve(response)),
            () => (clearTimeout(slow), resolve(saved)),
          );
        });
      }),
    );
    return;
  }

  if (url.pathname.startsWith('/pdfjs/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !(response.headers.get('content-type') || '').includes('text/html')) {
            const copy = response.clone();
            caches.open(PDFJS).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, {cacheName: PDFJS}).then((hit) => hit || Response.error())),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    // Built files carry a content hash in their name, so a saved copy never goes stale.
    event.respondWith(
      caches.match(request, {cacheName: FILES}).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            // A file from an older version is gone and the server answers with the page instead: never keep that.
            if (response.ok && !(response.headers.get('content-type') || '').includes('text/html')) {
              const copy = response.clone();
              caches.open(FILES).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

// A notification tapped (lib/notifications.ts): to the site, on the page it is about.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const href = event.notification.data?.href || '/';
  event.waitUntil(
    self.clients.matchAll({type: 'window'}).then((list) => {
      // An open page goes there itself (the site's own navigation: nothing unsaved lost); otherwise a new window.
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (!open) return self.clients.openWindow(href);
      open.postMessage({type: 'batnab-open', href});
      return open.focus().catch(() => {});
    }),
  );
});

// A notification sent while the site is closed (lib/push.ts, scripts/push.mjs): Firebase Cloud Messaging brings it as
// data, shown here (a phone stops sending to a site that gets one and shows nothing). The same tag as the site's own
// (lib/notifications.ts) replaces it instead of saying it twice.
self.addEventListener('push', (event) => {
  let d = {};
  try {
    const j = event.data ? event.data.json() : {};
    d = j.data || j.notification || j;
  } catch {
    d = {body: event.data ? event.data.text() : ''};
  }
  const href = typeof d.href === 'string' && d.href.startsWith('/') ? d.href : '/';
  event.waitUntil(
    self.registration.showNotification(d.title || 'Batnab', {
      body: d.body || 'Шинэ мэдэгдэл байна',
      tag: d.tag || undefined,
      // (The evening's reminder in the place of an earlier one still there: heard, not swapped in silence.)
      renotify: d.tag === 'remind',
      icon: '/icons/icon-192.png',
      data: {href},
    }),
  );
});
