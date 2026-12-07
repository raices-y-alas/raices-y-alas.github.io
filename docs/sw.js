// Service worker de Raíces y Alas (lo genera build.py a partir de estaticos/sw-plantilla.js).
// Guarda el sitio en el teléfono para que los juegos funcionen sin internet. Las salas en línea sí necesitan internet.
var VERSION = "ra-31530c4609";
var PRECARGA = ["./", "index.html", "juegos.html", "favicon.svg", "cartas.js", "clase.js", "estilos.css", "filtros.js", "firebase.js", "juegos-arcade.css", "juegos-arcade.js", "juegos-extra.css", "juegos-extra.js", "juegos.js", "nube.js", "papa-sala.js", "juegos-img/1f30d.svg", "juegos-img/1f30e.svg", "juegos-img/1f319.svg", "juegos-img/1f321.svg", "juegos-img/1f327.svg", "juegos-img/1f32c.svg", "juegos-img/1f331.svg", "juegos-img/1f333.svg", "juegos-img/1f335.svg", "juegos-img/1f338.svg", "juegos-img/1f33b.svg", "juegos-img/1f33d.svg", "juegos-img/1f343.svg", "juegos-img/1f344.svg", "juegos-img/1f347.svg", "juegos-img/1f34a.svg", "juegos-img/1f34b.svg", "juegos-img/1f34c.svg", "juegos-img/1f34e.svg", "juegos-img/1f355.svg", "juegos-img/1f35e.svg", "juegos-img/1f373.svg", "juegos-img/1f389.svg", "juegos-img/1f392.svg", "juegos-img/1f3a4.svg", "juegos-img/1f3b5.svg", "juegos-img/1f3b8.svg", "juegos-img/1f3c3.svg", "juegos-img/1f3ca.svg", "juegos-img/1f3e0.svg", "juegos-img/1f3eb.svg", "juegos-img/1f3ed.svg", "juegos-img/1f418.svg", "juegos-img/1f41b.svg", "juegos-img/1f41d.svg", "juegos-img/1f41f.svg", "juegos-img/1f426.svg", "juegos-img/1f427.svg", "juegos-img/1f431.svg", "juegos-img/1f436.svg", "juegos-img/1f438.svg", "juegos-img/1f43a.svg", "juegos-img/1f43b.svg", "juegos-img/1f45f.svg", "juegos-img/1f483.svg", "juegos-img/1f499.svg", "juegos-img/1f4a1.svg", "juegos-img/1f4a3.svg", "juegos-img/1f4a5.svg", "juegos-img/1f4a7.svg", "juegos-img/1f4a8.svg", "juegos-img/1f4ac.svg", "juegos-img/1f4d6.svg", "juegos-img/1f4da.svg", "juegos-img/1f4f1.svg", "juegos-img/1f525.svg", "juegos-img/1f5d1.svg", "juegos-img/1f62d.svg", "juegos-img/1f634.svg", "juegos-img/1f68c.svg", "juegos-img/1f692.svg", "juegos-img/1f697.svg", "juegos-img/1f6b2.svg", "juegos-img/1f6b4.svg", "juegos-img/1f6cd.svg", "juegos-img/1f6e2.svg", "juegos-img/1f947.svg", "juegos-img/1f954.svg", "juegos-img/1f985.svg", "juegos-img/1f98b.svg", "juegos-img/1f9a0.svg", "juegos-img/1f9c2.svg", "juegos-img/1f9ca.svg", "juegos-img/1f9d1-200d-1f373.svg", "juegos-img/1f9d1-200d-1f3a4.svg", "juegos-img/1f9d7.svg", "juegos-img/1f9ea.svg", "juegos-img/1f9f2.svg", "juegos-img/1f9fc.svg", "juegos-img/1fab8.svg", "juegos-img/1fae7.svg", "juegos-img/23f0.svg", "juegos-img/2600.svg", "juegos-img/2615.svg", "juegos-img/267b.svg", "juegos-img/2696.svg", "juegos-img/2697.svg", "juegos-img/269b.svg", "juegos-img/26bd.svg", "juegos-img/26f9.svg", "juegos-img/2708.svg", "juegos-img/270d.svg", "juegos-img/270f.svg", "juegos-img/2b50.svg"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(PRECARGA); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  if (r.mode === "navigate" || /\.html$|\/$/.test(url.pathname)) {
    // Páginas: primero internet (para ver lo nuevo); si no hay señal, la copia guardada.
    e.respondWith(fetch(r).then(function (resp) {
      var copia = resp.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); return resp;
    }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || caches.match("juegos.html"); }); }));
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
