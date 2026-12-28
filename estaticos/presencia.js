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

  // Historial de nombres de este celular (rap-nombres = [[nombre, hora], …], los últimos 10). Se anota cada vez que se guarda
  // un nombre distinto (ra-cartas-nombre, ra-clase o ra-cuenta, desde cualquier página) y va al docente en v.nm, para que vea
  // si alguien cambió de nombre en clase. «Borrar mi progreso» no lo borra.
  function sinAcentos(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  var setItem0 = Storage.prototype.setItem;
  function anotaNombre(n) {
    n = String(n || "").trim().slice(0, 40); if (!n) return;
    var l = lee("rap-nombres", []); if (!Array.isArray(l)) l = [];
    var u = l[l.length - 1]; if (u && sinAcentos(u[0]) === sinAcentos(n)) return;
    l.push([n, Date.now()]);
    try { setItem0.call(localStorage, "rap-nombres", JSON.stringify(l.slice(-10))); } catch (e) {}
    if (l.length > 1) setTimeout(function () { if (cl) envia(); }, 0); // en clase, el docente lo ve al momento
  }
  function nombreDe(k, v) {
    try { var x = JSON.parse(v); return k === "ra-cartas-nombre" ? x : x && x.n; } catch (e) { return ""; }
  }
  Storage.prototype.setItem = function (k, v) {
    setItem0.apply(this, arguments);
    try { if (this === window.localStorage && (k === "ra-cartas-nombre" || k === "ra-clase" || k === "ra-cuenta")) anotaNombre(nombreDe(k, v)); } catch (e) {}
  };
  // La primera vez, el nombre que ya tenía.
  if (!lee("rap-nombres", null)) { var n0 = (lee("ra-cuenta", null) || {}).n || (lee("ra-clase", null) || {}).n || lee("ra-cartas-nombre", ""); if (n0) anotaNombre(n0); }
  window.RANombres = { lista: function () { return lee("rap-nombres", []) || []; }, anota: anotaNombre };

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
    if (!e || e.c !== c) e = { c: c, ini: Date.now(), x: 0, xs: 0, xc: 0, f: 0, cp: 0, pe: 0, rj: 0, sec: {}, b: 0, n: 0, iv: [], j: 0, er: [], of: 0, os: 0, ay: 0 };
    ["b", "n", "j", "of", "os", "ay"].forEach(function (k) { e[k] = e[k] || 0; }); e.iv = e.iv || []; e.er = e.er || []; e.ini = e.ini || Date.now();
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
    var iv = est.iv.slice(-10).sort(function (a, b) { return a - b; }), md = iv.length >= 4 ? iv[Math.floor(iv.length / 2)] : 0;
    var d = { p: seccion, u: direccion(), a: document.hidden ? 0 : 1, t: ahora(), e: entro, h: document.hidden ? oculto : 0,
      x: est.x, xs: Math.round(est.xs), xc: est.xc, f: est.f, cp: est.cp, pe: est.pe, rj: est.rj, s: s,
      ia: ultimoToque, r: { n: est.n, b: est.b, md: md, u: ultimaResp }, j: est.j, of: est.of, os: Math.round(est.os), ay: est.ay || 0 };
    if (bateria) { d.bt = bateria.n; d.cg = bateria.c ? 1 : 0; }
    var cx = navigator.connection; if (cx && cx.effectiveType) d.red = cx.effectiveType;
    if (est.er.length) d.er = est.er.slice(-12);
    var nm = lee("rap-nombres", []); if (Array.isArray(nm) && nm.length > 1) d.nm = nm.slice(-6);
    return d;
  }
  function envia(ya) {
    if (!cl) return;
    if (!ya) { if (!pend) pend = setTimeout(function () { pend = null; envia(true); }, 1500); return; }
    if (pend) { clearTimeout(pend); pend = null; }
    cuenta(); guarda("rap-presencia", est); ultimoEnvio = Date.now(); resumenClase();
    var d = datos(), c = cl.c, ahoraCl = clase(), n = (ahoraCl && ahoraCl.c === c && ahoraCl.n) || cl.n;
    nube().then(function (N) { return N.clase.vista && N.clase.vista(c, n, d); }).catch(function () {});
  }
  function cambiaSeccion() {
    var nueva = etiqueta();
    if (nueva === seccion) return;
    cuenta(); seccion = nueva; entro = ahora(); envia(true);
  }
  // Al salir, o cuando el docente cierra la clase, se deja de escuchar y de mandar presencia, y se borra la clase del teléfono.
  var quitarAb = null;
  function termina(aviso) {
    var c = cl; if (!c) return;
    if (pend) { clearTimeout(pend); pend = null; }
    cuenta(); guarda("rap-presencia", est); resumenClase();
    cl = null; quien = ""; quitaWidget(); cierraCapa();
    try { localStorage.removeItem("ra-clase"); localStorage.removeItem("rap-oculto"); } catch (e) {}
    document.dispatchEvent(new CustomEvent("ra-clase-fin"));
    if (aviso) avisoFin(c.c);
  }
  function avisoFin(c) {
    var n = nodo("div", "clase-fin-aviso"); n.setAttribute("role", "status");
    n.appendChild(nodo("span", null, "🏁 La clase " + c + " terminó. Tu maestro ya no ve lo que haces."));
    var x = nodo("button", "boton-claro chico", "Entendido"); x.type = "button"; x.onclick = function () { n.remove(); }; n.appendChild(x);
    document.body.appendChild(n);
  }
  function vigilaCierre() {
    if (quitarAb) { quitarAb(); quitarAb = null; }
    var c = cl.c;
    nube().then(function (N) {
      if (!cl || cl.c !== c || !N.clase.escucharAbierta) return;
      quitarAb = N.clase.escucharAbierta(c, function (si) { if (!si && cl && cl.c === c) termina(true); });
    }).catch(function () {});
  }
  document.addEventListener("ra-clase", function () { revisa(); });
  function empieza() {
    est = estado(cl.c);
    widget(); escuchaYo(); vigilaCierre();
    var t = lee("rap-oculto", 0); localStorage.removeItem("rap-oculto");
    if (t && Date.now() - t > 3000 && Date.now() - t < 36e5) salida((Date.now() - t) / 1000); seccion = etiqueta(); entro = ahora(); tVis = document.hidden ? 0 : performance.now();
    envia(true);
  }
  function revisa() {
    var c = clase(), clave = c ? c.c + "|" + c.n : "";
    if (clave === quien) return;
    quien = clave; cl = c;
    if (c) empieza(); else quitaWidget();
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

  // ---------- Inactividad: último toque, tecla o desplazamiento (si vuelve después de 2 min, avisa de inmediato) ----------
  var ultimoToque = Date.now(), ultimaResp = 0;
  function toque() { var antes = ultimoToque; ultimoToque = ahora(); if (cl && ultimoToque - antes > 110000) envia(); }
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) { window.addEventListener(ev, toque, { passive: true, capture: true }); });

  // ---------- Batería y conexión: para distinguir celular apagado o sin internet de «se salió» ----------
  var bateria = null;
  if (navigator.getBattery) navigator.getBattery().then(function (b) {
    var lee2 = function () { bateria = { n: Math.round(b.level * 100), c: b.charging }; };
    lee2(); b.addEventListener("levelchange", lee2); b.addEventListener("chargingchange", function () { lee2(); envia(); });
  }).catch(function () {});
  var sinRed = 0;
  window.addEventListener("offline", function () { if (cl) { sinRed = performance.now(); est.of++; guarda("rap-presencia", est); } });
  window.addEventListener("online", function () { if (cl && sinRed) { est.os += (performance.now() - sinRed) / 1000; sinRed = 0; envia(true); } });

  // ---------- Ritmo de respuestas y errores (los avisan juegos.js y puntos.js) ----------
  var tResp = 0;
  document.addEventListener("ra-respuesta", function (e) {
    var p = performance.now();
    if (cl) { est.n++; if (e.detail && e.detail.ok) est.b++; if (tResp && p - tResp < 300000) { est.iv.push(Math.round(p - tResp)); est.iv = est.iv.slice(-20); } ultimaResp = ahora(); envia(); }
    tResp = p;
  });
  window.addEventListener("hashchange", function () { tResp = 0; });
  document.addEventListener("ra-errores", function (e) {
    if (!cl) return;
    (e.detail || []).forEach(function (x) { if (x && x.q) est.er.push([String(x.q).slice(0, 90), String(x.a || "").slice(0, 60)]); });
    est.er = est.er.slice(-12); envia();
  });
  document.addEventListener("ra-juego", function () { if (cl) { est.j++; envia(); } });

  // ---------- Resumen de cada clase en el teléfono (para «Mi avance» del alumno) ----------
  function resumenClase() {
    if (!cl || !est) return;
    var l = lee("rap-avance-clases", []), act = 0;
    Object.keys(est.sec).forEach(function (k) { act += est.sec[k]; });
    var r = { c: cl.c, t: est.ini, act: act, x: est.x, b: est.b, n: est.n, j: est.j, dur: Math.round((Date.now() - est.ini) / 1000) };
    var i = -1; l.forEach(function (x, k) { if (x.c === r.c && Math.abs(x.t - r.t) < 12 * 36e5) i = k; });
    if (i >= 0) l[i] = r; else l.push(r);
    guarda("rap-avance-clases", l.slice(-30));
  }

  // ---------- Lo que manda el docente: llamar, ir a una sección, preguntar cómo van, atender la mano ----------
  var quitarYo = null, yoDatos = null;
  function visto(k, t) { var v = lee("rap-visto", {}); if (v.c !== cl.c) v = { c: cl.c }; if (v[k] && v[k] >= t) return true; v[k] = t; guarda("rap-visto", v); return false; }
  function escuchaYo() {
    if (quitarYo) { quitarYo(); quitarYo = null; }
    var c = cl.c;
    nube().then(function (N) {
      if (!cl || cl.c !== c || !N.clase.escucharYo) return;
      quitarYo = N.clase.escucharYo(c, function (a) {
        yoDatos = a || {}; pintaWidget();
        if (a && a.llama && a.llama.t && !visto("llama", a.llama.t)) avisoLlama(a.llama);
        if (a && a.ir && a.ir.t && !visto("ir", a.ir.t)) avisoIr(a.ir);
        if (a && a.pide && a.pide.t && !visto("pide", a.pide.t)) avisoPide();
      });
    }).catch(function () {});
  }
  function yoManda(d) { var c = cl; return nube().then(function (N) { return N.clase.yo(c.c, c.n, d); }); }
  function capa(cls) {
    var v = document.querySelector(".clase-capa"); if (v) v.remove();
    var f = document.createElement("div"); f.className = "clase-capa " + (cls || ""); f.setAttribute("role", "dialog"); f.setAttribute("aria-modal", "true"); f.setAttribute("aria-label", "Aviso de tu maestro"); f.tabIndex = -1; setTimeout(function () { var b = f.querySelector("button"); (b || f).focus(); }, 50);
    var c = document.createElement("div"); c.className = "clase-capa-caja"; f.appendChild(c); document.body.appendChild(f);
    return c;
  }
  function nodo(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function cierraCapa() { var v = document.querySelector(".clase-capa"); if (v) v.remove(); }
  function avisoLlama(l) {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    var c = capa("llama");
    c.appendChild(nodo("p", "clase-capa-ico", "📣"));
    c.appendChild(nodo("p", "clase-capa-tit", "Tu maestro te llama"));
    c.appendChild(nodo("p", null, l.m || "Regresa a la actividad de la clase."));
    var b = nodo("button", "boton", l.u ? "Ir a la actividad" : "Voy");
    b.onclick = function () { cierraCapa(); yoManda({ vl: ahora() }).catch(function () {}); if (l.u && direccion() !== l.u) location.href = base + l.u; };
    c.appendChild(b);
  }
  function avisoIr(r) {
    var c = capa("ir"), seg = 4;
    c.appendChild(nodo("p", "clase-capa-ico", "🚀"));
    c.appendChild(nodo("p", "clase-capa-tit", "Tu maestro los manda a"));
    c.appendChild(nodo("p", "clase-capa-donde", r.p || r.u));
    var cu = nodo("p", "nota-reco"); c.appendChild(cu);
    var b = nodo("button", "boton", "Ir ahora"); c.appendChild(b);
    var va = function () { clearInterval(id); cierraCapa(); if (direccion() !== r.u) location.href = base + r.u; };
    b.onclick = va;
    var id = setInterval(function () { seg--; cu.textContent = "Te llevamos en " + seg + " s…"; if (seg <= 0) va(); }, 1000); cu.textContent = "Te llevamos en " + seg + " s…";
  }
  var CARAS = [[3, "😀", "Le entiendo"], [2, "😐", "Más o menos"], [1, "😕", "No le entiendo"]];
  function caras(cont, alElegir) {
    var f = nodo("div", "clase-caras");
    CARAS.forEach(function (x) {
      var b = nodo("button", "clase-cara" + (yoDatos && yoDatos.cm && yoDatos.cm.v === x[0] ? " activa" : "")); b.type = "button";
      b.appendChild(nodo("span", null, x[1])); b.appendChild(nodo("small", null, x[2]));
      b.onclick = function () { yoManda({ cm: { v: x[0], t: ahora() } }).then(alElegir).catch(function () {}); };
      f.appendChild(b);
    });
    cont.appendChild(f);
  }
  function avisoPide() {
    var c = capa("pide");
    c.appendChild(nodo("p", "clase-capa-tit", "¿Cómo vas con el tema?"));
    c.appendChild(nodo("p", "nota-reco", "Contesta con sinceridad: solo lo ve tu maestro."));
    caras(c, cierraCapa);
    var b = nodo("button", "boton-claro chico", "Después"); b.onclick = cierraCapa; c.appendChild(b);
  }

  // ---------- Botón flotante de la clase: pedir ayuda, cómo vas y mi avance ----------
  var wid = null;
  function quitaWidget() { if (wid) { wid.remove(); wid = null; } if (quitarYo) { quitarYo(); quitarYo = null; } if (quitarAb) { quitarAb(); quitarAb = null; } }
  function widget() {
    if (wid) return;
    wid = nodo("div", "clase-flota");
    document.body.appendChild(wid); pintaWidget();
  }
  var abierto = false;
  function pintaWidget() {
    if (!wid || !cl) return;
    wid.innerHTML = "";
    var mano = yoDatos && yoDatos.mano;
    var b = nodo("button", "clase-flota-boton" + (mano ? " mano" : ""), mano ? "✋" : "🏫"); b.type = "button";
    b.setAttribute("aria-label", "Clase: pedir ayuda y cómo vas"); b.setAttribute("aria-expanded", abierto ? "true" : "false");
    b.onclick = function () { abierto = !abierto; pintaWidget(); };
    wid.appendChild(b);
    if (!abierto) return;
    var p = nodo("div", "clase-flota-panel"); wid.appendChild(p);
    p.appendChild(nodo("p", "clase-flota-tit", "🏫 Clase " + cl.c + " · " + cl.n));
    var bm = nodo("button", "boton" + (mano ? " mano-arriba" : ""), mano ? "✋ Ya pediste ayuda · Bajar la mano" : "✋ Necesito ayuda");
    bm.onclick = function () { bm.disabled = true; if (!mano) est.ay++; yoManda({ mano: mano ? null : { t: ahora() } }).catch(function () { bm.disabled = false; }); };
    p.appendChild(bm);
    p.appendChild(nodo("p", "clase-flota-sub", "¿Cómo vas con el tema?"));
    caras(p, function () {});
    var av = nodo("a", "clase-flota-link", "📈 Mi avance"); av.href = base + "juegos.html#avance"; p.appendChild(av);
    var sal = nodo("button", "boton-claro chico", "Salir de la clase"); sal.type = "button"; sal.onclick = function () { abierto = false; termina(false); }; p.appendChild(sal);
    var nt = nodo("small", "clase-flota-nota", "Tu maestro ve en qué sección estás mientras estés en clase. Al salir o cuando la cierre, deja de verlo. ");
    var pv = nodo("a", null, "Qué se guarda"); pv.href = base + "privacidad.html"; nt.appendChild(pv); p.appendChild(nt);
  }
})();
