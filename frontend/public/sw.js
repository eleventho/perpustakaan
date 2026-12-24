self.addEventListener("push", (event) => {
  let data = {};

  try {
    const hasil = event.data ? event.data.json() : {};
    data = hasil && typeof hasil === "object" ? hasil : {};
  } catch {
    data = {};
  }

  const judul =
    typeof data.judul === "string" && data.judul.trim()
      ? data.judul.trim().slice(0, 80)
      : "Pembaruan BILIK";
  const pesan =
    typeof data.pesan === "string" && data.pesan.trim()
      ? data.pesan.trim().slice(0, 180)
      : "Ada pembaruan baru di perpustakaan.";
  const tautan =
    typeof data.tautan === "string" &&
    data.tautan.startsWith("/") &&
    !data.tautan.startsWith("//")
      ? data.tautan
      : "/notifikasi";

  event.waitUntil(
    self.registration.showNotification(judul, {
      body: pesan,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: typeof data.id === "string" ? `bilik-${data.id}` : "bilik-notifikasi",
      data: { tautan },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const tautan =
    typeof event.notification.data?.tautan === "string"
      ? event.notification.data.tautan
      : "/notifikasi";
  const tujuanDiajukan = new URL(
    tautan.startsWith("/") && !tautan.startsWith("//")
      ? tautan
      : "/notifikasi",
    self.location.origin
  );
  const tujuan =
    tujuanDiajukan.origin === self.location.origin
      ? tujuanDiajukan
      : new URL("/notifikasi", self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(
      (jendela) => {
        for (const klien of jendela) {
          if (new URL(klien.url).origin !== self.location.origin) continue;
          if ("focus" in klien) {
            return klien.navigate(tujuan.href).then(() => klien.focus());
          }
        }
        return self.clients.openWindow(tujuan.href);
      }
    )
  );
});
