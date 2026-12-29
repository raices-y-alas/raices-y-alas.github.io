/* Menú desplegable y panel de accesibilidad de todo el sitio.
   Los ajustes se guardan en el teléfono en "ra-ajustes" (los mismos que usa Juegos):
   letra (false | true | "xl"), tema (claro | oscuro | auto), contraste, lectura,
   enlaces, sonido, anim, sinmic (escribir en vez de hablar), sinaudio (leer en vez de escuchar), sinpremios (sin logros, nivel ni XP) y facil (false | "atk" | "od": lectura fácil con Atkinson u OpenDyslexic). El script del <head> los aplica antes de pintar la página. */
(function () {
  "use strict";
  var h = document.documentElement;
  var CLAVE = "ra-ajustes";
  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(a) { try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch (e) {} }

  function aplica() {
    var a = lee();
    var oscuro = a.tema === "oscuro" || (a.tema === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    h.classList.toggle("oscuro", !!oscuro);
    h.classList.toggle("letra-grande", a.letra === true);
    h.classList.toggle("letra-xl", a.letra === "xl");
    h.classList.toggle("contraste", !!a.contraste);
    h.classList.toggle("lectura", !!a.lectura);
    h.classList.toggle("facil", !!a.facil);
    h.classList.toggle("facil-od", a.facil === "od");
    h.classList.toggle("enlaces-sub", !!a.enlaces);
    var quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.classList.toggle("sin-anim", a.anim === false);
    h.classList.toggle("anima", a.anim !== false && !quieto);
    try { document.dispatchEvent(new CustomEvent("ra-ajustes", { detail: a })); } catch (e) {}
  }

  // ---------- Paneles: solo uno abierto a la vez ----------
  var abiertos = [];
  function panel(boton, caja, alAbrir) {
    if (!boton || !caja) return null;
    function cierra(enfoca) {
      if (caja.hidden) return;
      caja.hidden = true; boton.setAttribute("aria-expanded", "false"); boton.classList.remove("activo");
      if (enfoca) boton.focus();
    }
    function abre() {
      abiertos.forEach(function (p) { if (p !== obj) p.cierra(); });
      if (alAbrir) alAbrir();
      caja.hidden = false; boton.setAttribute("aria-expanded", "true"); boton.classList.add("activo");
      var primero = caja.querySelector("a, button"); if (primero) primero.focus({ preventScroll: true });
    }
    var obj = { abre: abre, cierra: cierra, caja: caja, boton: boton };
    boton.addEventListener("click", function (e) { e.stopPropagation(); if (caja.hidden) abre(); else cierra(); });
    // Si el foco sale del panel con Tab (a otra parte de la página), se cierra para no tapar el contenido.
    caja.addEventListener("focusout", function (e) { var d = e.relatedTarget; if (d && !caja.contains(d) && !boton.contains(d)) cierra(); });
    abiertos.push(obj);
    return obj;
  }
  document.addEventListener("click", function (e) {
    if (!document.documentElement.contains(e.target)) return; // el botón se redibujó dentro del panel
    abiertos.forEach(function (p) { if (!p.caja.hidden && !p.caja.contains(e.target) && !p.boton.contains(e.target)) p.cierra(); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") abiertos.forEach(function (p) { if (!p.caja.hidden) p.cierra(true); });
  });

  // ---------- Menú ----------
  var menuPanel = document.getElementById("menu-panel");
  panel(document.getElementById("boton-menu"), menuPanel);
  // Marca la página actual en el menú
  var aqui = location.pathname.replace(/\/$/, "/index.html");
  document.querySelectorAll(".barra nav a, .menu-panel a, .accesos a").forEach(function (a) {
    var ruta = a.pathname.replace(/\/$/, "/index.html");
    if (ruta === aqui) { a.setAttribute("aria-current", "page"); return; }
    // Dentro de una sección (una clase de Estudiar, un trabajo, un autor) se marca la sección.
    var dentro = [["/estudiar/", "/estudiar.html"], ["/trabajos/", "/trabajos.html"], ["/autores/", "/trabajos.html"], ["/trabajo.html", "/trabajos.html"]];
    if (dentro.some(function (x) { return aqui.indexOf(x[0]) >= 0 && ruta.slice(-x[1].length) === x[1]; })) a.setAttribute("aria-current", "true");
  });

  // «Instalar la app» dentro del menú (instalar.js carga después; se agrega al terminar de cargar)
  document.addEventListener("DOMContentLoaded", function () {
    var grupos = menuPanel && menuPanel.querySelectorAll(".menu-grupo");
    if (!grupos || !grupos.length || !window.RAInstalar || h.classList.contains("en-app")) return;
    var b = document.createElement("a"); b.href = "#"; b.className = "menu-instalar";
    b.innerHTML = '<span class="menu-ico" aria-hidden="true">📲</span><span><strong>Instalar la app</strong><small>Ícono en tu celular y sin internet</small></span>';
    b.onclick = function (e) { e.preventDefault(); window.RAInstalar.instalar(); };
    grupos[Math.max(0, grupos.length - 2)].appendChild(b);
  });

  // ---------- Leer en voz alta ----------
  var leyendo = false;
  function textoParaLeer() {
    var sel = window.getSelection && String(window.getSelection()).trim();
    if (sel) return sel;
    var main = document.querySelector("main"); if (!main) return "";
    var copia = main.cloneNode(true);
    copia.querySelectorAll("script, style, nav, button, .no-leer, [aria-hidden='true']").forEach(function (n) { n.remove(); });
    return copia.innerText || copia.textContent || "";
  }
  function trozos(t) {
    var out = [], frases = t.replace(/\s+/g, " ").match(/[^.!?¿¡]+[.!?]*|\S+/g) || [], act = "";
    frases.forEach(function (f) { if ((act + f).length > 220) { if (act) out.push(act); act = f; } else act += f; });
    if (act.trim()) out.push(act);
    return out;
  }
  function leer(boton) {
    var s = window.speechSynthesis;
    if (!s) { boton.textContent = "Tu navegador no puede leer en voz alta"; return; }
    if (leyendo) { s.cancel(); leyendo = false; pinta(); return; }
    var partes = trozos(textoParaLeer()); if (!partes.length) return;
    var voces = s.getVoices(), voz = voces.filter(function (v) { return /^es[-_]MX/i.test(v.lang); })[0] || voces.filter(function (v) { return /^es/i.test(v.lang); })[0];
    s.cancel(); leyendo = true;
    partes.forEach(function (p, i) {
      var u = new SpeechSynthesisUtterance(p); u.lang = voz ? voz.lang : "es-MX"; if (voz) u.voice = voz; u.rate = 0.95;
      if (i === partes.length - 1) u.onend = u.onerror = function () { leyendo = false; pinta(); };
      s.speak(u);
    });
    pinta();
  }
  window.addEventListener("pagehide", function () { if (leyendo && window.speechSynthesis) speechSynthesis.cancel(); });

  // ---------- Panel de accesibilidad ----------
  var cajaAcc = document.getElementById("panel-acc");
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function grupo(k, titulo, opciones, actual, alElegir) {
    var g = el("div", "acc-grupo"), p = el("p", "acc-titulo", titulo), fila = el("div", "acc-opciones");
    fila.setAttribute("role", "group"); fila.setAttribute("aria-label", titulo);
    opciones.forEach(function (o) {
      var b = el("button", "acc-op" + (o[0] === actual ? " activo" : ""));
      b.type = "button"; b.dataset.k = k; b.innerHTML = o[1]; b.setAttribute("aria-pressed", o[0] === actual ? "true" : "false");
      b.onclick = function () { alElegir(o[0]); };
      fila.appendChild(b);
    });
    g.appendChild(p); g.appendChild(fila); return g;
  }
  function interruptor(k, icono, texto, detalle, valor, alCambiar) {
    var b = el("button", "acc-switch" + (valor ? " activo" : ""));
    b.type = "button"; b.dataset.k = k; b.setAttribute("role", "switch"); b.setAttribute("aria-checked", valor ? "true" : "false");
    b.innerHTML = '<span class="acc-ico" aria-hidden="true">' + icono + '</span><span class="acc-txt"><strong>' + texto + "</strong><small>" + detalle + '</small></span><span class="acc-perilla" aria-hidden="true"></span>';
    b.onclick = function () { alCambiar(!valor); };
    return b;
  }
  function cambia(k, v) {
    var a = lee(); a[k] = v; guarda(a); aplica();
    if (k === "sinmic") try { sessionStorage.removeItem("ra-sin-mic"); } catch (e) {}
    if (k === "sonido" && v) pitido();
    try { document.dispatchEvent(new CustomEvent("ra-ajuste", { detail: { k: k, v: v } })); } catch (e) {}
    pinta(k);
  }
  function pitido() {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      var c = new C(), o = c.createOscillator(), g = c.createGain();
      o.frequency.value = 660; g.gain.value = 0.06; o.connect(g); g.connect(c.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.18); o.stop(c.currentTime + 0.2);
    } catch (e) {}
  }
  function pinta(enfoca) {
    if (!cajaAcc) return;
    var a = lee();
    cajaAcc.innerHTML = "";
    var cab = el("div", "acc-cabecera");
    cab.appendChild(el("h2", null, "Accesibilidad"));
    var x = el("button", "acc-cerrar", "✕"); x.type = "button"; x.setAttribute("aria-label", "Cerrar");
    x.onclick = function () { acc && acc.cierra(true); };
    cab.appendChild(x);
    cajaAcc.appendChild(cab);
    cajaAcc.appendChild(el("p", "acc-nota", "Se guarda en este teléfono y vale para todo el sitio."));

    cajaAcc.appendChild(grupo("letra", "Tamaño de letra",
      [[false, '<span style="font-size:.9em">A</span> Normal'], [true, '<span style="font-size:1.1em">A</span> Grande'], ["xl", '<span style="font-size:1.3em">A</span> Muy grande']],
      a.letra || false, function (v) { cambia("letra", v); }));
    cajaAcc.appendChild(grupo("facil", "Lectura fácil (letra más clara y con más espacio)",
      [[false, "Apagada"], ["atk", '<span style="font-family:\'Atkinson Hyperlegible\'">Aa</span> Clara'], ["od", '<span style="font-family:OpenDyslexic">Aa</span> Dislexia']],
      a.facil || false, function (v) { cambia("facil", v); }));
    cajaAcc.appendChild(grupo("tema", "Colores de pantalla",
      [["claro", "☀️ Claro"], ["oscuro", "🌙 Oscuro"], ["auto", "🌓 Auto"]],
      a.tema || "claro", function (v) { cambia("tema", v); }));

    var lista = el("div", "acc-lista");
    lista.appendChild(interruptor("contraste", "🔳", "Alto contraste", "Colores más fuertes y bordes marcados", !!a.contraste, function (v) { cambia("contraste", v); }));
    lista.appendChild(interruptor("lectura", "📖", "Lectura cómoda", "Más espacio entre letras y renglones", !!a.lectura, function (v) { cambia("lectura", v); }));
    lista.appendChild(interruptor("enlaces", "🔗", "Subrayar enlaces", "Para distinguir dónde se puede tocar", !!a.enlaces, function (v) { cambia("enlaces", v); }));
    lista.appendChild(interruptor("sonido", "🔊", "Sonidos", "Efectos al acertar o fallar en los juegos", a.sonido !== false, function (v) { cambia("sonido", v); }));
    lista.appendChild(interruptor("calma", "⏳", "Sin prisa en los juegos", "Quita el reloj o va más despacio (las salas en vivo sí llevan tiempo)", !!a.calma, function (v) { cambia("calma", v); }));
    lista.appendChild(interruptor("sinmic", "✍️", "Sin micrófono", "En Inglés escribes en lugar de hablar", !!a.sinmic, function (v) { cambia("sinmic", v); }));
    lista.appendChild(interruptor("sinaudio", "📖", "Sin audio", "En Inglés lees en lugar de escuchar", !!a.sinaudio, function (v) { cambia("sinaudio", v); }));
    lista.appendChild(interruptor("sinpremios", "🍃", "Sin premios", "Oculta logros, nivel y XP; tu avance se sigue guardando", !!a.sinpremios, function (v) { cambia("sinpremios", v); }));
    lista.appendChild(interruptor("anim", "✨", "Animaciones", "Movimientos y transiciones de la página", a.anim !== false, function (v) { cambia("anim", v); }));
    cajaAcc.appendChild(lista);

    var pie = el("div", "acc-pie");
    var bl = el("button", "acc-accion" + (leyendo ? " activo" : ""), leyendo ? "⏹ Detener lectura" : "🗣️ Leer en voz alta");
    bl.type = "button"; bl.title = "Lee la página, o solo el texto que selecciones";
    bl.onclick = function () { leer(bl); };
    var br = el("button", "acc-accion", "↺ Restablecer"); br.type = "button";
    br.onclick = function () { guarda({}); aplica(); pinta(); };
    pie.appendChild(bl); pie.appendChild(br);
    cajaAcc.appendChild(pie);

    if (typeof enfoca === "string") {
      var foco = cajaAcc.querySelector('[data-k="' + enfoca + '"].activo, .acc-switch[data-k="' + enfoca + '"]');
      if (foco) foco.focus({ preventScroll: true });
    }
  }
  var acc = panel(document.getElementById("boton-acc"), cajaAcc, function () { pinta(); });

  // Si el teléfono cambia de claro a oscuro y el modo es automático
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", aplica);
  }
  // Otra pestaña cambió los ajustes
  window.addEventListener("storage", function (e) { if (e.key === CLAVE) { aplica(); if (cajaAcc && !cajaAcc.hidden) pinta(); } });

  // «Saltar al contenido»: se mueve el foco sin tocar la dirección (varias secciones usan #algo para abrir cosas).
  var salta = document.querySelector(".saltar"), cont = document.getElementById("contenido");
  if (salta && cont) salta.addEventListener("click", function (e) { e.preventDefault(); cont.focus(); });

  window.RAAcc = { cambia: function (k, v) { var a = lee(); a[k] = v; guarda(a); aplica(); if (cajaAcc && !cajaAcc.hidden) pinta(); }, abre: function () { if (acc) setTimeout(function () { acc.abre(); window.scrollTo({ top: 0 }); }, 0); }, aplica: aplica, lee: lee };
})();
