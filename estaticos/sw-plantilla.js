// Service worker de Raíces y Alas (lo genera build.py a partir de estaticos/sw-plantilla.js).
// Guarda el sitio en el teléfono para que los juegos (y lo ya visitado) funcionen sin internet. Las salas en línea sí necesitan internet.
// Con la app instalada: cada vez que se publica, build.py cambia VERSION, el navegador baja este archivo nuevo,
// se activa solo (skipWaiting) y borra la copia vieja. instalar.js ofrece recargar si la página estaba abierta.
// Para no gastar datos, al actualizar solo se descarga lo que cambió: lo demás se pasa de la copia vieja a la nueva
// (cada archivo lleva su huella en ARCHIVOS y la copia guarda las suyas en "__huellas__").
var VERSION = "ra-__VERSION__";
var PAGINAS = __PAGINAS__;
var ARCHIVOS = __ARCHIVOS__;
var HUELLAS = "__huellas__";
var PREGUNTAS = __PREGUNTAS__; // bancos del libro de inglés: se bajan al usarse; aquí solo se conservan los que ya estaban
var ESPERA_PAGINA = 4000; // con señal muy lenta, a los 4 s se muestra la copia guardada (si hay)

function huellasViejas() {
  return caches.keys().then(function (ks) {
    var viejas = ks.filter(function (k) { return k !== VERSION && k.indexOf("ra-") === 0; });
    return Promise.all(viejas.map(function (k) {
      return caches.open(k).then(function (c) {
        return c.match(HUELLAS).then(function (m) { return m ? m.json() : {}; }).catch(function () { return {}; })
          .then(function (h) { return { c: c, h: h }; });
      });
    }));
  });
}

self.addEventListener("install", function (e) {
  e.waitUntil(Promise.all([caches.open(VERSION), huellasViejas()]).then(function (res) {
    var nueva = res[0], viejas = res[1];
    function reusa(u) {
      // Busca el mismo archivo con la misma huella en una copia vieja; las imágenes de juegos-img no cambian nunca.
      var cand = viejas.filter(function (v) { return v.h[u] === ARCHIVOS[u] || u.indexOf("juegos-img/") === 0; });
      return cand.reduce(function (p, v) {
        return p.then(function (m) { return m || v.c.match(u); });
      }, Promise.resolve(null));
    }
    var tareas = PAGINAS.map(function (u) { return nueva.add(u); });
    PREGUNTAS.forEach(function (u) {
      tareas.push(viejas.reduce(function (p, v) { return p.then(function (m) { return m || v.c.match(u); }); }, Promise.resolve(null))
        .then(function (m) { if (m) return nueva.put(u, m); }).catch(function () {}));
    });
    Object.keys(ARCHIVOS).forEach(function (u) {
      tareas.push(reusa(u).then(function (m) { return m ? nueva.put(u, m) : nueva.add(u); }));
    });
    return Promise.all(tareas).then(function () {
      return nueva.put(HUELLAS, new Response(JSON.stringify(ARCHIVOS), { headers: { "Content-Type": "application/json" } }));
    });
  }).then(function () { return self.skipWaiting(); }));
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
    // Páginas: primero internet (para ver lo nuevo). Sin señal, la copia guardada; con señal muy lenta,
    // también la copia guardada tras ESPERA_PAGINA (y la de internet se guarda para la próxima vez).
    var red = fetch(r).then(function (resp) {
      if (resp.ok) { var copia = resp.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); }
      return resp;
    });
    var guardada = function () { return caches.match(r, { ignoreSearch: true }); };
    e.respondWith(new Promise(function (listo) {
      var hecho = false;
      var fin = function (x) { if (!hecho) { hecho = true; listo(x); } };
      var reloj = setTimeout(function () { guardada().then(function (m) { if (m) fin(m); }); }, ESPERA_PAGINA);
      red.then(function (resp) { clearTimeout(reloj); fin(resp); }).catch(function () {
        clearTimeout(reloj);
        guardada().then(function (m) { fin(m || caches.match("sin-conexion.html")); });
      });
    }));
    e.waitUntil(red.catch(function () {}));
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
