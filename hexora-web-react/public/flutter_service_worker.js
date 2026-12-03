// Retire the former Flutter offline cache after the web cutover.
// No React responses are cached by this cleanup worker.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await Promise.all(['flutter-app-cache', 'flutter-temp-cache', 'flutter-app-manifest'].map(name => caches.delete(name)));
  await self.clients.claim();
  await self.registration.unregister();
})()));
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
