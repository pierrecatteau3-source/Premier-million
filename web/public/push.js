/* Les notifications, ajoutées au service worker de l'appli. Le message arrive chiffré, le navigateur l'ouvre. */
self.addEventListener("push", (event) => {
  const { title, body, open, tag } = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(title ?? "Premier Million", { body, tag, icon: "/icone-192.png", data: { open } }));
});

/* Touchée, elle ramène l'appli devant, ou l'ouvre au bon endroit */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const open = event.notification.data?.open ?? "";
  event.waitUntil(
    (async () => {
      const [page] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!page) return self.clients.openWindow(`/?ouvrir=${encodeURIComponent(open)}`);
      await page.focus();
      page.postMessage({ open });
    })(),
  );
});
