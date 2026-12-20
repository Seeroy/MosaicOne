// shows the critical notifications the hub pushes when Telegram cannot (spec §9.4)
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    message = {};
  }
  // a push must always show something, a browser takes a silent one for abuse
  event.waitUntil(
    self.registration.showNotification(String(message.title ?? "MosaicOne"), {
      body: String(message.body ?? ""),
      tag: message.id,
      icon: "/icon.svg",
      data: { path: message.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = String(event.notification.data?.path ?? "");
  // only a path of the hub itself is ever opened
  const path = wanted.startsWith("/") && !wanted.startsWith("//") ? wanted : "/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(path);
      await open.focus();
      return open.navigate(path).catch(() => self.clients.openWindow(path));
    }),
  );
});
