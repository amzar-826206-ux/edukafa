const CACHE_NAME = "edukafa-offline-v2";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon1.jpg",
  "https://cdn.tailwindcss.com"
];

// Simpan setiap fail satu per satu supaya satu fail tiada tidak membatalkan semua cache
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map(async (url) => {
          try {
            const req = new Request(url, { mode: url.startsWith("http") ? "no-cors" : "same-origin" });
            const res = await fetch(req);
            if (res) await cache.put(url, res);
          } catch (e) {}
        })
      );
    })
  );
  self.skipWaiting();
});

// Padam cache versi lama apabila v2 diaktifkan
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Kendalikan permintaan semasa dalam talian & luar talian (Airplane Mode)
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // Jika pengguna membuka halaman utama semasa Airplane Mode
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          return resp;
        })
        .catch(async () => {
          return (
            (await caches.match(event.request, { ignoreSearch: true })) ||
            (await caches.match("./index.html")) ||
            (await caches.match("./"))
          );
        })
    );
    return;
  }

  // Untuk Tailwind CSS, fon & ikon: guna Cache dahulu, kemudian Rangkaian
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (resp && (resp.ok || resp.type === "opaque")) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() => cached);
    })
  );
});
