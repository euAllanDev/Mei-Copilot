// Service worker do Copiloto do MEI: avisos (push) e instalação.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = { titulo: "Copiloto do MEI", corpo: "", url: "/inicio" };
  try { d = { ...d, ...e.data.json() }; } catch {}
  e.waitUntil(self.registration.showNotification(d.titulo, {
    body: d.corpo,
    icon: "/icons/icone-192.png",
    badge: "/icons/icone-192.png",
    data: { url: d.url },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/inicio";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if ("focus" in c) { c.navigate(url); return c.focus(); }
      }
      return self.clients.openWindow(url);
    }),
  );
});

// Necessário para o navegador oferecer "instalar"
self.addEventListener("fetch", () => {});
