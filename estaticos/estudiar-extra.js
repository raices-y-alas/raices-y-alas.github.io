/* Material extra de Estudiar (solo inglés por ahora):
   - estudiar/gramatica.html: guía de gramática por tema (filtro por nivel, buscador y 🔊 en ejemplos).
   - estudiar/tarjetas.html: tarjetas de repaso y listas de vocabulario con audio, por capítulo del libro.
     Datos en window.TARJETAS (build.py, desde contenido/libro-ingles.yaml).
     Se guarda solo en el teléfono, en "ra-tarjetas": { ult: {cap, mazo, dir}, sabe: { "cap-mazo": [claves] } }.
   Las preguntas de opción (.es-op) las resuelve estudiar.js. El audio usa la grabación (RAVoz) si existe
   y si no, la voz del navegador en inglés. */
(function () {
  "use strict";
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function sinAcentos(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function el(tag, cls, txt) { var x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; }
  function lento() { try { var d = JSON.parse(localStorage.getItem("ra-estudiar") || "{}"); return (d.dif || []).indexOf("ingles") >= 0; } catch (e) { return false; } }

  // ---------- Voz ----------
  var s = window.speechSynthesis;
  function vozEn() {
    if (!s) return null;
    var vs = s.getVoices();
    return vs.filter(function (v) { return /^en[-_](US|GB)/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0];
  }
  function navegador(txt, rate) {
    if (!s) return RAVoz.lanza();
    var v = vozEn(), u = new SpeechSynthesisUtterance(txt);
    u.lang = v ? v.lang : "en-US"; if (v) u.voice = v; u.rate = rate; s.cancel(); RAVoz.lanza(u);
  }
  function di(txt) {
    var rate = lento() ? 0.7 : 0.9;
    if (window.RAVoz && RAVoz.di(txt, rate, function () { navegador(txt, rate); })) return;
    navegador(txt, rate);
  }
  if (s && s.getVoices().length === 0 && s.addEventListener) s.addEventListener("voiceschanged", function () {});
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-di]");
    if (b) { e.preventDefault(); di(b.dataset.di); }
  });

  if ($(".gr-pagina")) gramatica();
  if ($("#tj-app")) tarjetas();

  // ---------- Guía de gramática ----------
  function gramatica() {
    var temas = $$(".gr-tema"), indice = $$(".gr-indice a"), nivel = "", q = $("#gr-buscar"), vacio = $("#gr-vacio");
    function filtra() {
      var t = sinAcentos(q.value.trim()), vistos = 0;
      temas.forEach(function (a) {
        var ok = (!nivel || a.dataset.nivel === nivel) && (!t || sinAcentos(a.textContent).indexOf(t) >= 0);
        a.hidden = !ok; if (ok) vistos++;
      });
      indice.forEach(function (a) { var art = document.getElementById(a.getAttribute("href").slice(1)); a.parentNode.hidden = art ? art.hidden : false; });
      vacio.hidden = vistos > 0;
    }
    $$(".gr-nivel").forEach(function (b) {
      b.addEventListener("click", function () {
        nivel = b.dataset.nivel;
        $$(".gr-nivel").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        filtra();
      });
    });
    q.addEventListener("input", filtra);
    // Si llegan con #tema, se abre ese tema aunque haya filtros.
    if (location.hash) { var a = document.getElementById(location.hash.slice(1)); if (a) a.hidden = false; }
  }

  // ---------- Tarjetas de repaso ----------
  function tarjetas() {
    var T = window.TARJETAS || { caps: [] }, app = $("#tj-app");
    var CLAVE = "ra-tarjetas";
    function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
    function guarda(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
    var d0 = lee(), ult = d0.ult || {};
    var porN = {}; T.caps.forEach(function (c) { porN[c.n] = c; });
    var est = { cap: porN[ult.cap] ? ult.cap : T.caps[0].n, mazo: ult.mazo || "v", dir: ult.dir || "en", vista: "tarjetas" };
    var m = /cap-(\d+)/.exec(location.hash); if (m && porN[+m[1]]) est.cap = +m[1];
    if (/lista/.test(location.hash)) est.vista = "lista";

    var selCap = $("#tj-cap"), zona = $("#tj-zona"), progreso = $("#tj-progreso");
    selCap.value = String(est.cap);
    var cola = [], actual = null, volteada = false;

    function mazoDe(c, mz) {
      // Cada tarjeta: {k (clave para guardar), f (frente), a (audio del frente), r (reverso: [principal, extra]), ra (audio del reverso), e (emoji)}
      if (mz === "v") return (c.v || []).map(function (x) {
        return est.dir === "en" ? { k: x[0], f: x[0], a: x[0], r: [x[1], ""], e: x[2] || "" } : { k: x[0], f: x[1], r: [x[0], ""], ra: x[0], e: x[2] || "" };
      });
      if (mz === "vb") return (c.vb || []).map(function (x) {
        var formas = x[0] + " · " + x[1] + " · " + x[2];
        return est.dir === "en" ? { k: x[0], f: x[0], a: x[0], r: [x[3], formas], ra: formas.replace(/ · /g, ", ") } : { k: x[0], f: x[3], r: [formas, "forma base · pasado · participio"], ra: formas.replace(/ · /g, ", ") };
      });
      return (c.o || []).map(function (x) { return { k: x[0], f: x[0] + ".", a: x[0], r: ["¿Por qué se dice así?", x[1]], fr: true }; });
    }
    function claveGuardar() { return est.cap + "-" + est.mazo; }
    function sabidas() { return (lee().sabe || {})[claveGuardar()] || []; }
    function marcaSabe(k, si) {
      var d = lee(); d.sabe = d.sabe || {}; var l = d.sabe[claveGuardar()] || [], i = l.indexOf(k);
      if (si && i < 0) l.push(k); if (!si && i >= 0) l.splice(i, 1);
      d.sabe[claveGuardar()] = l; guarda(d);
    }
    function recuerda() { var d = lee(); d.ult = { cap: est.cap, mazo: est.mazo, dir: est.dir }; guarda(d); }
    function revuelve(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    function pintaControles() {
      $$("[data-mazo]").forEach(function (b) {
        var c = porN[est.cap], n = b.dataset.mazo === "v" ? (c.v || []).length : b.dataset.mazo === "vb" ? (c.vb || []).length : (c.o || []).length;
        b.setAttribute("aria-pressed", b.dataset.mazo === est.mazo ? "true" : "false");
        b.disabled = n === 0;
        $("small", b).textContent = n ? n + "" : "—";
      });
      if (porN[est.cap] && !mazoDe(porN[est.cap], est.mazo).length) { est.mazo = "v"; return pintaControles(); }
      $$("[data-dir]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.dir === est.dir ? "true" : "false"); b.disabled = est.mazo === "o"; });
      $$("[data-vista]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.vista === est.vista ? "true" : "false"); });
      var c = porN[est.cap];
      $("#tj-tema").textContent = c.curso + " · " + c.nivel + " · " + c.tema;
      var pdf = $("#tj-pdf"); if (c.pdf) { pdf.href = "../material/" + c.pdf; pdf.hidden = false; } else pdf.hidden = true;
      $("#tj-clase").href = c.clase ? c.clase + ".html" : "../estudiar.html";
    }

    function empieza(soloDificiles) {
      var c = porN[est.cap], todas = mazoDe(c, est.mazo), ya = sabidas();
      cola = revuelve(todas.filter(function (t) { return soloDificiles ? ya.indexOf(t.k) < 0 : ya.indexOf(t.k) < 0; }));
      if (!cola.length && !soloDificiles) cola = [];
      recuerda();
      pinta();
    }
    function cuenta() {
      var total = mazoDe(porN[est.cap], est.mazo).length, ya = sabidas().length;
      progreso.innerHTML = "";
      var barra = el("span", "tj-barra"), dentro = el("span"); dentro.style.width = (total ? Math.round(ya * 100 / total) : 0) + "%"; barra.appendChild(dentro);
      progreso.appendChild(barra);
      progreso.appendChild(el("span", "tj-cuenta", ya + " de " + total + " ya te las sabes"));
    }

    function pinta() {
      pintaControles(); cuenta();
      zona.innerHTML = "";
      if (est.vista === "lista") return pintaLista();
      if (!cola.length) return pintaFin();
      actual = cola[0]; volteada = false;
      var carta = el("div", "tj-carta" + (actual.fr ? " tj-frase" : ""));
      carta.setAttribute("role", "button"); carta.tabIndex = 0;
      carta.setAttribute("aria-label", "Tarjeta. Toca para voltearla.");
      var frente = el("div", "tj-cara tj-frente");
      if (actual.e) frente.appendChild(el("span", "tj-emoji", actual.e));
      var pf = el("p", "tj-palabra", actual.f); if (actual.a) pf.lang = "en"; frente.appendChild(pf);
      frente.appendChild(el("p", "tj-pista", "Toca para voltear"));
      var atras = el("div", "tj-cara tj-atras"); atras.hidden = true;
      var p1 = el("p", "tj-palabra", actual.r[0]); if (actual.ra && !actual.fr && est.dir !== "en") p1.lang = "en"; atras.appendChild(p1);
      if (actual.r[1]) { var p2 = el("p", "tj-extra", actual.r[1]); if (est.mazo === "vb" && est.dir === "en") p2.lang = "en"; atras.appendChild(p2); }
      carta.appendChild(frente); carta.appendChild(atras);
      function voltea() {
        volteada = !volteada; frente.hidden = volteada; atras.hidden = !volteada;
        carta.classList.toggle("volteada", volteada);
        botones.hidden = !volteada;
        if (volteada && actual.ra) di(actual.ra);
      }
      carta.addEventListener("click", voltea);
      carta.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); voltea(); } });
      zona.appendChild(carta);
      var oir = el("div", "tj-oir");
      if (actual.a) { var bo = el("button", "boton-claro", "🔊 Escuchar"); bo.type = "button"; bo.dataset.di = actual.a; oir.appendChild(bo); }
      zona.appendChild(oir);
      var botones = el("div", "tj-botones"); botones.hidden = true;
      var otra = el("button", "tj-otra", "😅 Otra vez"), sabe = el("button", "tj-sabe", "✅ Ya me la sé");
      otra.type = sabe.type = "button";
      otra.addEventListener("click", function () { var t = cola.shift(); cola.splice(Math.min(3, cola.length), 0, t); pinta(); });
      sabe.addEventListener("click", function () { marcaSabe(cola.shift().k, true); pinta(); });
      botones.appendChild(otra); botones.appendChild(sabe);
      zona.appendChild(botones);
      zona.appendChild(el("p", "tj-quedan", "Quedan " + cola.length + " tarjetas en este repaso."));
    }
    function pintaFin() {
      var total = mazoDe(porN[est.cap], est.mazo).length;
      var fin = el("div", "es-fin");
      fin.appendChild(el("p", "es-emoji", "🎉"));
      fin.appendChild(el("h2", null, "¡Ya te sabes las " + total + "!"));
      fin.appendChild(el("p", null, "Vuelve en unos días para ver si todavía las recuerdas. Repasar después de un tiempo es lo que hace que no se olviden."));
      var otra = el("button", "boton", "Repasar todas otra vez"); otra.type = "button";
      otra.addEventListener("click", function () { var d = lee(); if (d.sabe) delete d.sabe[claveGuardar()]; guarda(d); empieza(); });
      fin.appendChild(otra);
      zona.appendChild(fin);
    }
    function pintaLista() {
      var c = porN[est.cap], tabla = el("table", "tj-lista"), cab = el("tr");
      var cols = est.mazo === "vb" ? ["", "Forma base", "Pasado", "Participio", "Español"] : est.mazo === "o" ? ["", "Frase", "¿Por qué?"] : ["", "Inglés", "Español"];
      cols.forEach(function (t) { cab.appendChild(el("th", null, t)); });
      var thead = el("thead"); thead.appendChild(cab); tabla.appendChild(thead);
      var tb = el("tbody"), ya = sabidas();
      var filas = est.mazo === "vb" ? c.vb : est.mazo === "o" ? c.o : c.v;
      (filas || []).forEach(function (x) {
        var tr = el("tr"); if (ya.indexOf(x[0]) >= 0) tr.className = "tj-ya";
        var td0 = el("td"), b = el("button", "es-di", "🔊"); b.type = "button";
        b.dataset.di = est.mazo === "vb" ? x[0] + ", " + x[1] + ", " + x[2] : x[0];
        b.setAttribute("aria-label", "Escuchar: " + x[0]); td0.appendChild(b); tr.appendChild(td0);
        if (est.mazo === "vb") { [x[0], x[1], x[2]].forEach(function (t) { var td = el("td", "tj-en", t); td.lang = "en"; tr.appendChild(td); }); tr.appendChild(el("td", null, x[3])); }
        else if (est.mazo === "o") { var tdf = el("td", "tj-en", x[0] + "."); tdf.lang = "en"; tr.appendChild(tdf); tr.appendChild(el("td", null, x[1])); }
        else { var tde = el("td", "tj-en", (x[2] ? x[2] + " " : "") + x[0]); tde.lang = "en"; tr.appendChild(tde); tr.appendChild(el("td", null, x[1])); }
        tb.appendChild(tr);
      });
      tabla.appendChild(tb);
      var envoltura = el("div", "tj-lista-caja"); envoltura.appendChild(tabla);
      zona.appendChild(envoltura);
      zona.appendChild(el("p", "nota-reco", "Las palabras en verde ya las marcaste como sabidas. Toca 🔊 para oír cada una."));
    }

    selCap.addEventListener("change", function () { est.cap = +selCap.value; history.replaceState(null, "", "#cap-" + est.cap); empieza(); });
    $$("[data-mazo]").forEach(function (b) { b.addEventListener("click", function () { est.mazo = b.dataset.mazo; empieza(); }); });
    $$("[data-dir]").forEach(function (b) { b.addEventListener("click", function () { est.dir = b.dataset.dir; empieza(); }); });
    $$("[data-vista]").forEach(function (b) { b.addEventListener("click", function () { est.vista = b.dataset.vista; pinta(); }); });
    $("#tj-reinicia").addEventListener("click", function () {
      var d = lee(); if (d.sabe) delete d.sabe[claveGuardar()]; guarda(d); empieza();
    });
    app.hidden = false;
    empieza();
  }
})();
