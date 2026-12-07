// Service worker de Raíces y Alas (lo genera build.py a partir de estaticos/sw-plantilla.js).
// Guarda el sitio en el teléfono para que los juegos (y lo ya visitado) funcionen sin internet. Las salas en línea sí necesitan internet.
// Con la app instalada: cada vez que se publica, build.py cambia VERSION, el navegador baja este archivo nuevo,
// se activa solo (skipWaiting) y borra la copia vieja. instalar.js ofrece recargar si la página estaba abierta.
var VERSION = "ra-__VERSION__";
var PRECARGA = __PRECARGA__;
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(PRECARGA); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  // Audios: el navegador los pide por partes (Range); se dejan pasar directo a internet.
  if (/\.(mp3|ogg|oga|wav)$/i.test(url.pathname)) return;
  if (r.mode === "navigate" || /\.html$|\/$/.test(url.pathname)) {
    // Páginas: primero internet (para ver lo nuevo); si no hay señal, la copia guardada.
    e.respondWith(fetch(r).then(function (resp) {
      var copia = resp.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); return resp;
    }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || caches.match("sin-conexion.html"); }); }));
    return;
  }
  // Archivos (CSS, JS, imágenes, diccionarios): la copia guardada de ESA versión (?v=...); si no está, se descarga y se guarda.
  // Solo sin internet se usa una copia de otra versión, para no mezclar archivos viejos con páginas nuevas.
  e.respondWith(caches.match(r).then(function (m) {
    return m || fetch(r).then(function (resp) {
      if (resp.ok) { var copia = resp.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); }
      return resp;
    }).catch(function () { return caches.match(r, { ignoreSearch: true }); });
  }));
});
