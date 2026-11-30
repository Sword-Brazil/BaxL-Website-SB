// Service worker do app instalado (PWA). Não guarda páginas nem dados: o site é privado e sempre
// vem da rede. Sem internet, a navegação mostra a página "sem conexão" em vez do erro do navegador.
const CACHE = "mff-offline-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/brand/logo.png", "/brand/logo-favicon.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

// Notificações externas (Web Push): o servidor manda { title, body, url, tag }.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Sword Brasil", {
      body: data.body || "",
      icon: "/pwa/logo-192.png",
      badge: "/pwa/logo-192.png",
      tag: data.tag,
      data: { url: data.url || "/" },
    }),
  );
});

// Tocar na notificação: volta para uma aba aberta do site (na página do aviso) ou abre uma nova.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    // Só abas controladas por este service worker: navigate() falha nas outras (ex.: depois de um
    // Ctrl+Shift+R). Se falhar mesmo assim, abre uma aba nova em vez de não fazer nada.
    self.clients
      .matchAll({ type: "window" })
      .then((list) => {
        const open = list.find((c) => c.url.startsWith(self.location.origin));
        if (open) return open.navigate(url).then((c) => (c || open).focus());
        return self.clients.openWindow(url);
      })
      .catch(() => self.clients.openWindow(url)),
  );
});
