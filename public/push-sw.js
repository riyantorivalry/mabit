self.addEventListener('push', (event) =>
  event.waitUntil(
    (async () => {
      try {
        const p = event.data.json();
        const response = await fetch(p.resolveUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: p.id, token: p.token }),
          cache: 'no-store',
        });
        if (response.status !== 200) return;
        const message = await response.json();
        if (!message.path?.startsWith('/e/')) return;
        await self.registration.showNotification(message.title, {
          body: message.body,
          tag: p.id,
          icon: '/push-icon.svg',
          data: { path: message.path },
        });
      } catch {
        /* A missing freshness check must never reveal a cached ranking. */
      }
    })(),
  ),
);
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const path = event.notification.data?.path;
      if (!path?.startsWith('/e/')) return;
      const url = new URL(path, self.location.origin);
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const existing = windows.find(
        (w) => new URL(w.url).origin === url.origin,
      );
      if (existing) {
        await existing.navigate(url.href);
        await existing.focus();
      } else await self.clients.openWindow(url.href);
    })(),
  );
});
