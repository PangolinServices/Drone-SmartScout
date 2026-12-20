import { version } from '$app/env';
import { immutable, assets, prerendered } from '$app/manifest';
const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'smartscout-';
const cacheName = prefix + version;
const manifest = [...immutable, ...assets, ...prerendered];
const paths = [...new Set(['/', ...manifest.map(({ path }) => new URL(path, worker.registration.scope).pathname)])];

worker.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(paths)));
});
worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      }
      await worker.clients.claim();
    })(),
  );
});
worker.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== worker.location.origin ||
    !paths.includes(url.pathname)
  )
    return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(url.pathname)) ?? fetch(request)),
  );
});
