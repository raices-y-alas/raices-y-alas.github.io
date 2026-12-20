// Presencia en clase (va en todas las páginas). Si el alumno entró con el código de clase (ra-clase, desde Juegos),
// le avisa al docente en qué sección está, cuánto tiempo lleva y cuántas veces sale de la página:
// clases/<C>/alumnos/<uid>/v = { p: sección, u: dirección, a: 1 a la vista | 0 fuera, t: último aviso, e: entró a esta sección,
//   h: salió a las, x: salidas, xs: segundos fuera, xc: salidas rápidas (< 25 s), f: pérdidas de foco (ventana flotante,
//   pantalla dividida), cp: copió, pe: pegó, rj: saltos del reloj del celular, s: [[sección, segundos]] (las 5 con más tiempo) }.
// Son señales, no pruebas: el panel lo dice así. También pone el acceso 🧑‍🏫 al panel en el menú si este celular es del docente.
(function () {
  var yo = document.currentScript, base = (yo && yo.getAttribute("data-base")) || "";
  var lee = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var guarda = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var enPanel = /clase\.html$/.test(location.pathname);

  // Acceso directo al panel del docente (se marca al entrar con Google en clase.html).
  function accesoDocente() {
    if (enPanel || !lee("ra-docente", null) || document.getElementById("menu-docente")) return;
    var nav = document.querySelector(".menu"), acc = document.getElementById("boton-acc");
    if (!nav) return;
    var a = document.createElement("a");
    a.id = "menu-docente"; a.className = "menu-icono menu-docente"; a.href = base + "clase.html";
    a.title = "Panel del docente"; a.setAttribute("aria-label", "Panel del docente"); a.textContent = "🧑‍🏫";
    nav.insertBefore(a, acc || null);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", accesoDocente); else accesoDocente();
  if (enPanel) return;

  var HORAS = 8, LATIDO = 30000, RAPIDA = 25;
  function clase() { var c = lee("ra-clase", null); return c && c.c && c.n && Date.now() - c.t < HORAS * 36e5 ? c : null; }
  function nube() {
    if (window.RANube) return Promise.resolve(window.RANube);
    if (!window.RA_FIREBASE) { var fb = yo && yo.getAttribute("data-fb"); try { window.RA_FIREBASE = fb ? JSON.parse(fb) : null; } catch (e) {} }
    // App Check: sin la clave, Firebase rechaza lo que se manda desde las páginas que no son Juegos.
    if (!window.RA_APPCHECK) window.RA_APPCHECK = (yo && yo.getAttribute("data-ac")) || null;
    if (!window.RA_FIREBASE && !/[?&]local=1/.test(location.search)) return Promise.reject(new Error("sin configuración"));
    if (!window.RA_BASE) window.RA_BASE = base;
    return new Promise(function (ok, mal) {
      var sc = document.createElement("script"); sc.src = base + "nube.js";
      sc.onload = function () { window.RANube ? ok(window.RANube) : mal(new Error("no")); }; sc.onerror = mal;
      document.head.appendChild(sc);
    });
  }
  function ahora() { return window.RANube && window.RANube.ahora ? window.RANube.ahora() : Date.now(); }
  function etiqueta() {
    var t = document.title.replace(/\s·\s[^·]*$/, "").trim() || "Inicio";
    var h = decodeURIComponent(location.hash.slice(1).split("/")[0] || "");
    if (h && /juegos\.html$/.test(location.pathname)) {
      var s = document.querySelector(".juego-" + (window.CSS && CSS.escape ? CSS.escape(h) : h) + " strong");
      t = "Juegos · " + (s ? s.textContent : h);
    } else if (h && /laboratorio|estudiar|cuentos|situaciones|tecnicas|glosario/.test(location.pathname)) t += " · " + h.replace(/-/g, " ");
    return t.slice(0, 60);
  }
  function direccion() { return ((location.pathname.replace(/^.*\/(?=estudiar\/|autores\/|trabajos\/)/, "").replace(/^.*\//, "") || "index.html") + location.hash).slice(0, 60); }

  var cl = null, est = null, quien = "", seccion = "", entro = 0, oculto = 0, foco = 0, tVis = 0, ultimoEnvio = 0, pend = null;
  var reloj0 = { d: Date.now(), p: performance.now() };
  function estado(c) {
    var e = lee("rap-presencia", null);
    if (!e || e.c !== c) e = { c: c, x: 0, xs: 0, xc: 0, f: 0, cp: 0, pe: 0, rj: 0, sec: {} };
    return e;
  }
  function cuenta() {
    // Suma el tiempo a la vista a la sección actual (con performance.now, que no cambia si mueven la hora del celular).
    var p = performance.now();
    if (!document.hidden && tVis) est.sec[seccion] = Math.round((est.sec[seccion] || 0) + (p - tVis) / 1000);
    tVis = document.hidden ? 0 : p;
    // Reloj irregular: la hora del celular avanzó distinto que el reloj interno (la cambiaron a mano).
    var dd = Date.now() - reloj0.d, dp = p - reloj0.p;
    if (Math.abs(dd - dp) > 120000) est.rj++;
    reloj0 = { d: Date.now(), p: p };
  }
  function datos() {
    var s = Object.keys(est.sec).map(function (k) { return [k, est.sec[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    return { p: seccion, u: direccion(), a: document.hidden ? 0 : 1, t: ahora(), e: entro, h: document.hidden ? oculto : 0,
      x: est.x, xs: Math.round(est.xs), xc: est.xc, f: est.f, cp: est.cp, pe: est.pe, rj: est.rj, s: s };
  }
  function envia(ya) {
    if (!cl) return;
    if (!ya) { if (!pend) pend = setTimeout(function () { pend = null; envia(true); }, 1500); return; }
    if (pend) { clearTimeout(pend); pend = null; }
    cuenta(); guarda("rap-presencia", est); ultimoEnvio = Date.now();
    var d = datos(), c = cl.c, n = cl.n;
    nube().then(function (N) { return N.clase.vista && N.clase.vista(c, n, d); }).catch(function () {});
  }
  function cambiaSeccion() {
    var nueva = etiqueta();
    if (nueva === seccion) return;
    cuenta(); seccion = nueva; entro = ahora(); envia(true);
  }
  function empieza() {
    est = estado(cl.c);
    var t = lee("rap-oculto", 0); localStorage.removeItem("rap-oculto");
    if (t && Date.now() - t > 3000 && Date.now() - t < 36e5) salida((Date.now() - t) / 1000); seccion = etiqueta(); entro = ahora(); tVis = document.hidden ? 0 : performance.now();
    envia(true);
  }
  function revisa() {
    var c = clase(), clave = c ? c.c + "|" + c.n : "";
    if (clave === quien) return;
    quien = clave; cl = c;
    if (c) empieza();
  }
  // Etiqueta de los juegos: se lee después de que juegos.js pinta el menú.
  setTimeout(revisa, 1200);
  setInterval(function () { revisa(); if (cl && !document.hidden && Date.now() - ultimoEnvio >= LATIDO - 500) envia(true); }, 5000);
  window.addEventListener("hashchange", function () { if (cl) setTimeout(cambiaSeccion, 300); });
  // Salidas: al ocultarse la página se anota la hora (rap-oculto). Si vuelve a verse, o si abre otra página del sitio
  // más de 3 s después, cuenta como salida; si es solo el paso de una página a otra, no cuenta.
  function salida(seg) { est.x++; est.xs += seg; if (seg < RAPIDA) est.xc++; }
  document.addEventListener("visibilitychange", function () {
    if (!cl) return;
    if (document.hidden) { cuenta(); oculto = ahora(); guarda("rap-oculto", Date.now()); envia(true); }
    else {
      var t = lee("rap-oculto", 0); localStorage.removeItem("rap-oculto");
      if (t) salida((Date.now() - t) / 1000);
      oculto = 0; tVis = performance.now(); envia(true);
    }
  });
  // Pérdida de foco sin salir de la página: ventana flotante, burbuja de chat o pantalla dividida (cuenta si dura más de 2 s).
  window.addEventListener("blur", function () { if (cl && !document.hidden) foco = performance.now(); });
  window.addEventListener("focus", function () { if (cl && foco && !document.hidden && performance.now() - foco > 2000) { est.f++; envia(); } foco = 0; });
  document.addEventListener("copy", function () { if (cl) { est.cp++; envia(); } });
  document.addEventListener("paste", function () { if (cl) { est.pe++; envia(); } });
  window.addEventListener("pagehide", function () { if (cl) { cuenta(); guarda("rap-presencia", est); } });
})();
