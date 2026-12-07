// Más juegos de Raíces y Alas: ahorcado científico, balancea la ecuación, clasifica rápido,
// dictado en inglés y trivia en vivo por sala. juegos.js llama a RAJuegosExtra con sus
// herramientas (el, panel, cabecera, materias, etc.) y aquí se agregan los juegos nuevos.
window.RAJuegosExtra = function (H) {
  var D = H.D, el = H.el, panel = H.panel, MATERIAS = H.MATERIAS;
  var cabecera = H.cabecera, tema = H.tema, mezcla = H.mezcla, fiesta = H.fiesta, lee = H.lee, guarda = H.guarda;
  var sonido = H.sonido || function () {};
  var mmss = function (ms) { var s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };
  function materia(n) { for (var i = 0; i < MATERIAS.length; i++) if (MATERIAS[i].n === n) return MATERIAS[i]; return { n: n, corto: n, c: "#7b4bd6", c2: "#b197fc" }; }
  // Constancia al terminar (la agrega el registro de clase cuando existe).
  function constancia(cont, juego, mat, resultado, puntos) { if (typeof H.constancia === "function") H.constancia(cont, juego, mat, resultado, puntos); }
  function chips(lista, actual, alElegir, cls) {
    var f = el("div", "chips " + (cls || ""));
    lista.forEach(function (x) {
      var b = el("button", "chip" + (x === actual ? " activo" : ""), x);
      b.onclick = function () { alElegir(x); }; f.appendChild(b);
    });
    return f;
  }
  function chipsMaterias(actual, alElegir) {
    if (H.chipsMaterias) return H.chipsMaterias(actual, alElegir);
    return chips(MATERIAS.map(function (m) { return m.n; }), actual, alElegir);
  }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  var baseLetra = function (ch) { ch = ch.toUpperCase(); return ch === "Ñ" ? "Ñ" : ch.normalize("NFD").replace(/[̀-ͯ]/g, ""); };

  // ======================================================================
  // Ahorcado científico: una planta pierde una hoja por cada error.
  // ======================================================================
  var ahoEstado = { materia: MATERIAS[0].n };
  var PLANTA = '<svg viewBox="0 0 120 150" aria-hidden="true">' +
    '<g class="flor"><circle cx="60" cy="14" r="7"/><circle cx="71" cy="22" r="7"/><circle cx="67" cy="35" r="7"/><circle cx="53" cy="35" r="7"/><circle cx="49" cy="22" r="7"/><circle class="centro" cx="60" cy="25" r="6"/></g>' +
    '<path class="tallo" d="M60 118 C57 95 63 72 59 30"/>' +
    [[100, -1], [88, 1], [76, -1], [64, 1], [52, -1], [40, 1]].map(function (h, i) {
      var cx = 60 + h[1] * 13;
      return '<ellipse class="hoja h' + i + '" cx="' + cx + '" cy="' + h[0] + '" rx="13" ry="5.5" transform="rotate(' + (h[1] * -28) + ' ' + cx + ' ' + h[0] + ')"/>';
    }).join("") +
    '<rect class="maceta-borde" x="33" y="114" width="54" height="10" rx="3"/><path class="maceta" d="M37 124 h46 l-6 24 h-34z"/></svg>';
  function ahorcado() {
    var st = ahoEstado, m = materia(st.materia), ingles = st.materia === "Inglés";
    cabecera("Ahorcado científico", "Adivina el término letra por letra. Cada error le quita una hoja a la planta: tienes 6.");
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; ahorcado(); }));
    var banco = (D.ahorcado || {})[st.materia] || [];
    if (!banco.length) { panel.appendChild(el("p", "aviso", "Todavía no hay palabras de esta materia.")); return; }
    var vistas = lee("aho-vistas-" + st.materia, []);
    var libres = banco.filter(function (x) { return vistas.indexOf(x[0]) < 0; });
    if (!libres.length) { libres = banco; vistas = []; }
    var elegida = libres[Math.floor(Math.random() * libres.length)], meta = elegida[0];
    vistas.push(meta); guarda("aho-vistas-" + st.materia, vistas);
    var stats = lee("aho-stats", { ganadas: 0, racha: 0 });
    var letrasMeta = meta.split("").filter(function (c) { return /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(c); });
    var barra = el("div", "barra-juego"); tema(barra, m);
    barra.appendChild(el("span", null, letrasMeta.length + " letras · " + m.corto));
    barra.appendChild(el("span", null, "🔥 Racha: " + stats.racha));
    panel.appendChild(barra);
    var zona = el("div", "aho"); tema(zona, m); panel.appendChild(zona);
    var planta = el("div", "aho-planta"); planta.innerHTML = PLANTA; zona.appendChild(planta);
    var vidas = el("p", "aho-vidas"); zona.appendChild(vidas);
    var pal = el("div", "aho-palabra"); zona.appendChild(pal);
    var casillas = [];
    meta.split(" ").forEach(function (w) {
      var g = el("span", "aho-grupo");
      w.split("").forEach(function (ch) {
        var esLetra = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(ch);
        var c = el("span", esLetra ? "aho-letra" : "aho-signo", esLetra ? "" : ch);
        if (esLetra) casillas.push({ n: c, ch: ch.toUpperCase(), b: baseLetra(ch) });
        g.appendChild(c);
      });
      pal.appendChild(g);
    });
    zona.appendChild(el("p", "pal-pista", (ingles ? "En español: " : "Pista: ") + elegida[1]));
    var msg = el("p", "pal-msg"); zona.appendChild(msg);
    var MAX = 6, errores = 0, usadas = {}, terminado = false, teclas = {};
    function pintaVidas() { vidas.textContent = "🍃".repeat(MAX - errores) + "🍂".repeat(errores); }
    pintaVidas();
    var teclado = el("div", "pal-teclado"); zona.appendChild(teclado);
    ["QWERTYUIOP", "ASDFGHJKLÑ", "ZXCVBNM"].forEach(function (fila) {
      var f = el("div", "pal-tfila");
      fila.split("").forEach(function (L) { var t = el("button", "tecla", L); t.type = "button"; t.onclick = function () { probar(L); }; teclas[L] = t; f.appendChild(t); });
      teclado.appendChild(f);
    });
    function tecladoFisico(e) {
      if (!zona.isConnected) return document.removeEventListener("keydown", tecladoFisico);
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = baseLetra(e.key || "");
      if (/^[A-ZÑ]$/.test(k)) { e.preventDefault(); probar(k); }
    }
    document.addEventListener("keydown", tecladoFisico);
    function probar(L) {
      if (terminado || usadas[L]) return;
      usadas[L] = 1;
      var hay = casillas.filter(function (c) { return c.b === L; });
      if (hay.length) {
        teclas[L].classList.add("bien"); sonido(740, 0.08, "sine", 0.06);
        hay.forEach(function (c) { c.n.textContent = c.ch; c.n.classList.add("revela"); });
        msg.textContent = "";
        if (casillas.every(function (c) { return c.n.textContent; })) fin(true);
      } else {
        teclas[L].classList.add("no"); sonido(180, 0.15, "triangle", 0.06);
        var hoja = planta.querySelector(".h" + (MAX - 1 - errores)); if (hoja) hoja.classList.add("cae");
        errores++; pintaVidas();
        msg.textContent = errores < MAX ? "No está la " + L + "." : "";
        if (errores >= MAX) fin(false);
      }
    }
    function fin(gano) {
      terminado = true; teclado.hidden = true;
      casillas.forEach(function (c) { if (!c.n.textContent) { c.n.textContent = c.ch; c.n.classList.add("faltaba"); } });
      stats.racha = gano ? stats.racha + 1 : 0; if (gano) stats.ganadas++; guarda("aho-stats", stats);
      planta.classList.add(gano ? "florece" : "marchita");
      var caja = el("div", "fin-juego"); tema(caja, m);
      caja.appendChild(el("p", "quiz-puntos", gano ? (errores === 0 ? "¡Perfecto!" : "¡Lo salvaste!") : "Era: " + meta));
      caja.appendChild(el("p", null, (gano ? "Adivinaste con " + errores + (errores === 1 ? " error. " : " errores. ") : "") + meta + (ingles ? " = " : ": ") + elegida[1]));
      caja.appendChild(el("p", "racha", "🔥 Racha: " + stats.racha + " · Ganadas: " + stats.ganadas));
      constancia(caja, "Ahorcado científico", m.n, gano ? "Adivinó «" + meta + "» con " + errores + " errores" : "No adivinó «" + meta + "»", gano ? MAX - errores : 0);
      caja.appendChild(boton("Otra palabra", "boton", ahorcado));
      zona.appendChild(caja);
      if (gano) { fiesta(); sonido(880, 0.25, "sine", 0.08); }
      caja.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // ======================================================================
  // Balancea la ecuación química
  // ======================================================================
  function atomos(f) {
    var pila = [{}], i = 0;
    function num() { var s = ""; while (i < f.length && /[0-9]/.test(f[i])) s += f[i++]; return s ? +s : 1; }
    function suma(o, k, n) { o[k] = (o[k] || 0) + n; }
    while (i < f.length) {
      var ch = f[i];
      if (ch === "(") { pila.push({}); i++; }
      else if (ch === ")") { i++; var n = num(), g = pila.pop(); for (var k in g) suma(pila[pila.length - 1], k, g[k] * n); }
      else if (/[A-Z]/.test(ch)) { var s = ch; i++; while (i < f.length && /[a-z]/.test(f[i])) s += f[i++]; suma(pila[pila.length - 1], s, num()); }
      else i++;
    }
    return pila[0];
  }
  function formula(f) { // H2SO4 -> H₂SO₄: los números de una fórmula van como subíndice
    var s = el("span", "ecu-formula");
    (f.match(/\d+|[^\d]+/g) || []).forEach(function (x) { s.appendChild(/\d/.test(x) ? el("sub", null, x) : document.createTextNode(x)); });
    return s;
  }
  function mcd(a, b) { return b ? mcd(b, a % b) : a; }
  var ecuEstado = { nivel: "Fácil" };
  function ecuacion() {
    var st = ecuEstado, m = materia("Química"), NIVELES = ["Fácil", "Medio", "Difícil"];
    var todas = D.ecuaciones || [];
    var lista = mezcla(todas.filter(function (e) { return e.nivel === st.nivel; })).slice(0, 5);
    var n = 0, sinAyuda = 0;
    function ronda() {
      cabecera("Balancea la ecuación", "Sube o baja los coeficientes hasta que haya los mismos átomos de cada elemento en los dos lados.");
      panel.appendChild(chips(NIVELES, st.nivel, function (x) { st.nivel = x; ecuacion(); }));
      var caja = el("div", "quiz ecu"); tema(caja, m); panel.appendChild(caja);
      if (n >= lista.length) return final(caja);
      var e = lista[n], esp = e.r.concat(e.p), coef = esp.map(function () { return 1; });
      var at = esp.map(atomos), revisiones = 0, ayuda = false, resuelta = false;
      caja.appendChild(el("p", "quiz-avance", "Ecuación " + (n + 1) + " de " + lista.length));
      caja.appendChild(el("p", "quiz-pregunta", e.nombre));
      var fila = el("div", "ecu-fila"); caja.appendChild(fila);
      var cajas = [];
      esp.forEach(function (f, i) {
        if (i === e.r.length) fila.appendChild(el("span", "ecu-flecha", "→"));
        else if (i > 0) fila.appendChild(el("span", "ecu-mas", "+"));
        var p = el("div", "ecu-pieza");
        var up = el("button", "ecu-btn", "▲"); up.type = "button"; up.setAttribute("aria-label", "Subir coeficiente de " + f);
        var c = el("span", "ecu-coef", "1");
        var dn = el("button", "ecu-btn", "▼"); dn.type = "button"; dn.setAttribute("aria-label", "Bajar coeficiente de " + f);
        up.onclick = function () { if (resuelta) return; coef[i] = Math.min(12, coef[i] + 1); pinta(); sonido(520 + coef[i] * 30, 0.04, "sine", 0.04); };
        dn.onclick = function () { if (resuelta) return; coef[i] = Math.max(1, coef[i] - 1); pinta(); sonido(520 + coef[i] * 30, 0.04, "sine", 0.04); };
        c.onclick = up.onclick;
        p.appendChild(up); p.appendChild(c); p.appendChild(dn); p.appendChild(formula(f));
        fila.appendChild(p); cajas.push(c);
      });
      var tabla = el("table", "ecu-tabla"); caja.appendChild(tabla);
      var fb = el("p", "quiz-explica"); caja.appendChild(fb);
      var acciones = el("div", "fila-botones"); caja.appendChild(acciones);
      var revisa = boton("Revisar", "boton", revisar), sol = boton("Ver solución", "boton-claro", verSol);
      sol.hidden = true; acciones.appendChild(revisa); acciones.appendChild(sol);
      function cuenta() {
        var L = {}, R = {}, orden = [];
        at.forEach(function (a, i) {
          var lado = i < e.r.length ? L : R;
          for (var k in a) { if (orden.indexOf(k) < 0) orden.push(k); lado[k] = (lado[k] || 0) + a[k] * coef[i]; }
        });
        return { L: L, R: R, orden: orden };
      }
      function pinta() {
        cajas.forEach(function (c, i) { c.textContent = coef[i]; c.classList.toggle("uno", coef[i] === 1); });
        var x = cuenta();
        tabla.innerHTML = "<thead><tr><th>Elemento</th><th>Reactivos</th><th>Productos</th></tr></thead>";
        var tb = el("tbody");
        x.orden.forEach(function (k) {
          var tr = el("tr", x.L[k] === x.R[k] ? "igual" : "dif");
          tr.appendChild(el("td", null, k)); tr.appendChild(el("td", null, String(x.L[k] || 0))); tr.appendChild(el("td", null, String(x.R[k] || 0)));
          tb.appendChild(tr);
        });
        tabla.appendChild(tb);
      }
      function revisar() {
        var x = cuenta(), mal = x.orden.filter(function (k) { return x.L[k] !== x.R[k]; });
        revisiones++;
        if (!mal.length) {
          var g = coef.reduce(mcd);
          if (g > 1) { fb.textContent = "Está balanceada, pero todos los coeficientes se pueden dividir entre " + g + ". Usa los números más pequeños."; fb.className = "quiz-explica"; return; }
          resuelta = true; if (!ayuda) sinAyuda++;
          fb.textContent = "¡Balanceada! " + (e.dato || ""); fb.className = "quiz-explica ok";
          sonido(880, 0.2, "sine", 0.08);
          acciones.innerHTML = "";
          acciones.appendChild(boton(n + 1 < lista.length ? "Siguiente →" : "Ver resultado", "boton", function () { n++; ronda(); }));
          return;
        }
        fb.textContent = "Todavía no. " + mal.map(function (k) { return k + ": hay " + x.L[k] + " a la izquierda y " + x.R[k] + " a la derecha"; }).join("; ") + ". Cambia solo los números grandes de adelante (coeficientes), nunca los pequeños de abajo."; fb.className = "quiz-explica mal";
        sonido(200, 0.12, "triangle", 0.05);
        if (revisiones >= 2) sol.hidden = false;
      }
      function verSol() { ayuda = true; coef = (e.sol || coef).slice(); pinta(); revisar(); }
      pinta();
    }
    function final(caja) {
      caja.appendChild(el("p", "quiz-puntos", sinAyuda + " / " + lista.length));
      caja.appendChild(el("p", null, sinAyuda === lista.length ? "¡Todas sin ayuda! Ya dominas el nivel " + st.nivel + "." : "Balanceaste " + sinAyuda + " sin ver la solución."));
      var r = lee("ecu-record", {}); if (sinAyuda > (r[st.nivel] || 0)) { r[st.nivel] = sinAyuda; guarda("ecu-record", r); }
      if (sinAyuda === lista.length) fiesta();
      constancia(caja, "Balancea la ecuación (" + st.nivel + ")", "Química", sinAyuda + " de " + lista.length + " sin ayuda", sinAyuda);
      caja.appendChild(boton("Otra ronda", "boton", ecuacion));
      if (st.nivel !== "Difícil") caja.appendChild(boton("Subir de nivel", "boton-claro", function () { st.nivel = NIVELES[NIVELES.indexOf(st.nivel) + 1]; ecuacion(); }));
    }
    ronda();
  }

  // ======================================================================
  // Clasifica rápido: desliza la tarjeta a la izquierda o a la derecha.
  // ======================================================================
  function clasifica(arg) {
    var mazos = D.clasifica || [];
    var k = arg != null && mazos[+arg] ? +arg : null;
    if (k == null) {
      cabecera("Clasifica rápido", "Desliza cada tarjeta hacia su categoría. Gana precisión y velocidad.");
      var rec = lee("clas-record", {});
      var lista = el("div", "clas-mazos"); panel.appendChild(lista);
      mazos.forEach(function (mz, i) {
        var mm = materia(mz.materia), a = el("a", "clas-mazo"); a.href = "#clasifica/" + i; tema(a, mm);
        a.appendChild(el("strong", null, mz.titulo));
        a.appendChild(el("span", null, mm.corto + " · " + mz.lados[0] + " ← → " + mz.lados[1]));
        if (rec[mz.titulo]) a.appendChild(el("span", "clas-rec", "🏆 " + rec[mz.titulo].b + "/" + rec[mz.titulo].t + " en " + mmss(rec[mz.titulo].ms)));
        lista.appendChild(a);
      });
      return;
    }
    var mz = mazos[k], m = materia(mz.materia);
    cabecera(mz.titulo, "Arrastra la tarjeta o toca el botón del lado correcto.");
    var cartas = mezcla(mz.tarjetas).slice(0, 15), n = 0, bien = 0, errores = [], racha = 0, t0 = null;
    var barra = el("div", "barra-juego"); tema(barra, m); panel.appendChild(barra);
    var bAv = el("span"), bOk = el("span"); barra.appendChild(bAv); barra.appendChild(bOk);
    var mesa = el("div", "clas-mesa"); tema(mesa, m); panel.appendChild(mesa);
    var izq = el("div", "clas-lado izq"), der = el("div", "clas-lado der");
    izq.appendChild(el("b", null, "←")); izq.appendChild(el("span", null, mz.lados[0]));
    der.appendChild(el("b", null, "→")); der.appendChild(el("span", null, mz.lados[1]));
    mesa.appendChild(izq); mesa.appendChild(der);
    var pila = el("div", "clas-pila"); mesa.appendChild(pila);
    var fb = el("p", "clas-fb"); panel.appendChild(fb);
    var botones = el("div", "clas-botones"); panel.appendChild(botones);
    botones.appendChild(boton("← " + mz.lados[0], "boton clas-b", function () { decide(0); }));
    botones.appendChild(boton(mz.lados[1] + " →", "boton clas-b", function () { decide(1); }));
    var actual = null, ocupado = false;
    function pinta() { bAv.textContent = "Tarjeta " + Math.min(n + 1, cartas.length) + " de " + cartas.length; bOk.textContent = "✓ " + bien + (racha >= 3 ? " · 🔥" + racha : ""); }
    function nueva() {
      pinta(); pila.innerHTML = "";
      if (n >= cartas.length) return final();
      actual = el("div", "clas-carta", cartas[n][0]); pila.appendChild(actual);
      if (n + 1 < cartas.length) pila.insertBefore(el("div", "clas-carta atras"), actual);
      arrastre(actual);
    }
    function arrastre(c) {
      var x0 = null, dx = 0;
      c.addEventListener("pointerdown", function (e) { if (ocupado) return; x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); c.classList.add("arrastra"); if (!t0) t0 = Date.now(); });
      c.addEventListener("pointermove", function (e) {
        if (x0 == null) return; dx = e.clientX - x0;
        c.style.transform = "translateX(" + dx + "px) rotate(" + dx / 14 + "deg)";
        izq.classList.toggle("activo", dx < -40); der.classList.toggle("activo", dx > 40);
      });
      var suelta = function () {
        if (x0 == null) return; x0 = null; c.classList.remove("arrastra");
        izq.classList.remove("activo"); der.classList.remove("activo");
        if (Math.abs(dx) > Math.min(90, pila.clientWidth * 0.25)) decide(dx < 0 ? 0 : 1);
        else c.style.transform = "";
      };
      c.addEventListener("pointerup", suelta); c.addEventListener("pointercancel", suelta);
    }
    function decide(lado) {
      if (ocupado || !actual || n >= cartas.length) return;
      if (!t0) t0 = Date.now();
      ocupado = true;
      var carta = cartas[n], ok = carta[1] === lado, c = actual;
      c.style.transform = "translateX(" + (lado ? 140 : -140) + "%) rotate(" + (lado ? 24 : -24) + "deg)";
      c.classList.add("sale", ok ? "ok" : "mal");
      if (ok) { bien++; racha++; fb.textContent = racha >= 3 ? "¡Racha de " + racha + "!" : "¡Bien!"; fb.className = "clas-fb ok"; sonido(660 + Math.min(racha, 8) * 40, 0.08, "sine", 0.06); }
      else { racha = 0; errores.push(carta); fb.textContent = carta[0] + " va en: " + mz.lados[carta[1]]; fb.className = "clas-fb mal"; sonido(190, 0.18, "triangle", 0.06); if (navigator.vibrate) navigator.vibrate(80); }
      setTimeout(function () { n++; ocupado = false; nueva(); }, ok ? 320 : 900);
    }
    function final() {
      var ms = Date.now() - (t0 || Date.now());
      botones.hidden = true; mesa.hidden = true; fb.textContent = "";
      var caja = el("div", "fin-juego"); tema(caja, m); panel.appendChild(caja);
      caja.appendChild(el("p", "quiz-puntos", bien + " / " + cartas.length));
      caja.appendChild(el("p", null, "Tiempo: " + mmss(ms)));
      var rec = lee("clas-record", {}), r = rec[mz.titulo];
      if (!r || bien > r.b || (bien === r.b && ms < r.ms)) { rec[mz.titulo] = { b: bien, t: cartas.length, ms: ms }; guarda("clas-record", rec); caja.appendChild(el("p", "racha", "🏆 ¡Nuevo récord!")); }
      else caja.appendChild(el("p", "racha", "🏆 Récord: " + r.b + "/" + r.t + " en " + mmss(r.ms)));
      if (errores.length) {
        caja.appendChild(el("p", "papa-etiqueta", "Para repasar"));
        var ul = el("ul", "clas-errores");
        errores.forEach(function (c) { ul.appendChild(el("li", null, c[0] + " → " + mz.lados[c[1]])); });
        caja.appendChild(ul);
        if (mz.regla) caja.appendChild(el("p", "quiz-explica", "Recuerda: " + mz.regla));
      } else fiesta();
      constancia(caja, "Clasifica rápido: " + mz.titulo, m.n, bien + " de " + cartas.length + " correctas en " + mmss(ms), bien);
      caja.appendChild(boton("Jugar otra vez", "boton", function () { clasifica(k); }));
      caja.appendChild(boton("Otro tema", "boton-claro", function () { location.hash = "clasifica"; }));
    }
    nueva();
  }

  // ======================================================================
  // Dictado en inglés: escucha la frase y escríbela.
  // ======================================================================
  var dicEstado = { nivel: "Básico" };
  var vozIngles = null;
  function buscaVoz() {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
    vozIngles = vs.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] || vs[0] || null;
    return vozIngles;
  }
  if (window.speechSynthesis) { buscaVoz(); speechSynthesis.onvoiceschanged = buscaVoz; }
  function habla(texto, rate) {
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(texto); u.lang = "en-US"; u.rate = rate || 0.9;
    if (vozIngles || buscaVoz()) u.voice = vozIngles;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  function palabrasDe(t) {
    return t.toLowerCase().replace(/[’`´]/g, "'").replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean);
  }
  function compara(meta, escrito) { // alineación por subsecuencia común más larga
    var a = palabrasDe(meta), b = palabrasDe(escrito), dp = [];
    for (var i = 0; i <= a.length; i++) { dp.push([]); for (var j = 0; j <= b.length; j++) dp[i].push(0); }
    for (i = a.length - 1; i >= 0; i--) for (j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var out = [], ok = 0; i = 0; j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ w: a[i], t: "ok" }); ok++; i++; j++; }
      else if (i < a.length && j < b.length && dp[i + 1][j + 1] === dp[i][j]) { out.push({ w: b[j], t: "sobra" }); out.push({ w: a[i], t: "falta" }); i++; j++; }
      else if (j < b.length && (i >= a.length || dp[i][j + 1] >= dp[i + 1][j])) { out.push({ w: b[j], t: "sobra" }); j++; }
      else { out.push({ w: a[i], t: "falta" }); i++; }
    }
    return { partes: out, ok: ok, total: a.length };
  }
  function dictado() {
    var st = dicEstado, m = materia("Inglés"), NIVELES = Object.keys(D.dictado || {});
    if (NIVELES.indexOf(st.nivel) < 0) st.nivel = NIVELES[0];
    var lista = mezcla((D.dictado || {})[st.nivel] || []).slice(0, 6), n = 0, suma = 0, total = 0;
    function ronda() {
      cabecera("Dictado en inglés", "Escucha la frase y escríbela tal cual. Puedes oírla las veces que quieras.");
      panel.appendChild(chips(NIVELES, st.nivel, function (x) { st.nivel = x; dictado(); }));
      var caja = el("div", "quiz dic"); tema(caja, m); panel.appendChild(caja);
      if (!window.speechSynthesis) { caja.appendChild(el("p", "quiz-explica mal", "Tu navegador no puede leer en voz alta. Prueba en Chrome.")); return; }
      if (n >= lista.length) return final(caja);
      var fr = lista[n];
      caja.appendChild(el("p", "quiz-avance", "Frase " + (n + 1) + " de " + lista.length));
      var fila = el("div", "dic-oir"); caja.appendChild(fila);
      var veces = 0;
      fila.appendChild(boton("🔊 Escuchar", "boton dic-grande", function () { veces++; habla(fr[0], 0.9); }));
      fila.appendChild(boton("🐢 Lento", "boton-claro dic-grande", function () { veces++; habla(fr[0], 0.55); }));
      var f = el("form", "dic-form"); caja.appendChild(f);
      var t = el("textarea"); t.rows = 3; t.placeholder = "Escribe aquí lo que escuchas…";
      t.setAttribute("autocapitalize", "sentences"); t.setAttribute("autocorrect", "off"); t.spellcheck = false; t.lang = "en";
      f.appendChild(t);
      var rev = el("button", "boton", "Revisar"); rev.type = "submit"; f.appendChild(rev);
      var res = el("div"); caja.appendChild(res);
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : rev.click(); } });
      f.onsubmit = function (e) {
        e.preventDefault();
        if (!t.value.trim()) { t.focus(); return; }
        var c = compara(fr[0], t.value), pct = Math.round(100 * c.ok / c.total);
        suma += c.ok; total += c.total; t.disabled = true; rev.hidden = true;
        var p = el("p", "dic-res");
        c.partes.forEach(function (x) { p.appendChild(el("span", "dic-" + x.t, x.w)); p.appendChild(document.createTextNode(" ")); });
        res.appendChild(el("p", "papa-etiqueta", pct === 100 ? "¡Perfecto!" : pct + " % de las palabras"));
        res.appendChild(p);
        if (pct < 100) {
          res.appendChild(el("p", "dic-leyenda", "Verde: bien · Tachado: sobra o está mal escrito · Subrayado: te faltó"));
          res.appendChild(el("p", "dic-correcta", fr[0]));
        }
        res.appendChild(el("p", "quiz-explica", "En español: " + fr[1]));
        sonido(pct === 100 ? 880 : pct >= 70 ? 660 : 220, 0.12, "sine", 0.06);
        res.appendChild(boton(n + 1 < lista.length ? "Siguiente →" : "Ver resultado", "boton", function () { n++; ronda(); }));
      };
      setTimeout(function () { habla(fr[0], 0.9); }, 350);
      if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) t.focus();
    }
    function final(caja) {
      var pct = total ? Math.round(100 * suma / total) : 0;
      caja.appendChild(el("p", "quiz-puntos", pct + " %"));
      caja.appendChild(el("p", null, suma + " de " + total + " palabras bien escritas."));
      var r = lee("dic-record", {}); if (pct > (r[st.nivel] || 0)) { r[st.nivel] = pct; guarda("dic-record", r); caja.appendChild(el("p", "racha", "🏆 ¡Nuevo récord en " + st.nivel + "!")); }
      else caja.appendChild(el("p", "racha", "🏆 Récord en " + st.nivel + ": " + r[st.nivel] + " %"));
      if (pct >= 90) fiesta();
      constancia(caja, "Dictado en inglés (" + st.nivel + ")", "Inglés", pct + " % (" + suma + " de " + total + " palabras)", pct);
      caja.appendChild(boton("Otro dictado", "boton", dictado));
    }
    ronda();
  }

  // ======================================================================
  // Trivia en vivo por sala (Firebase: salas/<CÓDIGO>, tipo "trivia").
  // El maestro crea la sala y avanza las preguntas; cada alumno responde en su celular.
  // Con ?local=1 la sala vive en este navegador (para probar con varias pestañas).
  // ======================================================================
  var LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  var local = /[?&]local=1/.test(location.search);
  var clon = function (o) { return JSON.parse(JSON.stringify(o)); };
  var conexion = null;
  function configFirebase() { return window.RA_FIREBASE || D.firebase || null; }
  function ponEn(obj, ruta, valor) { var p = ruta.split("/"), o = obj; for (var i = 0; i < p.length - 1; i++) { if (!o[p[i]] || typeof o[p[i]] !== "object") o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = valor; return obj; }
  function backendLocal() {
    var id = sessionStorage.getItem("ra-trivia-id") || ("l" + Math.random().toString(36).slice(2, 9));
    sessionStorage.setItem("ra-trivia-id", id);
    var canal = new BroadcastChannel("ra-trivia");
    return {
      uid: id,
      sala: function (c) {
        var k = "ra-sala-" + c;
        var leer = function () { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; };
        var avisa = function () { canal.postMessage(c); setTimeout(function () { canal.dispatchEvent(new MessageEvent("message", { data: c })); }); };
        return {
          leer: function () { return Promise.resolve(leer()); },
          crear: function (s) { localStorage.setItem(k, JSON.stringify(s)); avisa(); return Promise.resolve(); },
          poner: function (ruta, v) { var s = leer(); if (!s) return Promise.reject(new Error("no existe")); localStorage.setItem(k, JSON.stringify(ponEn(s, ruta, v))); avisa(); return Promise.resolve(); },
          escuchar: function (cb) { var f = function (e) { if (e.data === c) cb(leer()); }; canal.addEventListener("message", f); setTimeout(function () { cb(leer()); }); return function () { canal.removeEventListener("message", f); }; },
          transaccion: function (fn) { var r = fn(leer()); if (r != null) { localStorage.setItem(k, JSON.stringify(r)); avisa(); } return Promise.resolve(r != null); }
        };
      }
    };
  }
  function conectar() {
    if (conexion) return conexion;
    if (local) return (conexion = Promise.resolve(backendLocal()));
    conexion = new Promise(function (ok, mal) {
      var listo = function (N) {
        var F = N.F, db = N.db;
        ok({
          uid: N.uid,
          sala: function (cod) {
            var r = F.ref(db, "salas/" + cod);
            return {
              leer: function () { return F.get(r).then(function (x) { return x.val(); }); },
              crear: function (s) { return F.set(r, s); },
              // Cada alumno escribe solo su parte; si las reglas no lo permiten, se usa una transacción de la sala.
              poner: function (ruta, v) {
                return F.set(F.ref(db, "salas/" + cod + "/" + ruta), v).catch(function () {
                  return F.runTransaction(r, function (s) { return s === null ? null : ponEn(s, ruta, v); });
                });
              },
              escuchar: function (cb) { return F.onValue(r, function (x) { cb(x.val()); }); },
              transaccion: function (fn) { return F.runTransaction(r, function (s) { if (s === null) return null; return fn(s); }).then(function (x) { return x.committed; }); }
            };
          }
        });
      };
      if (window.RANube && window.RANube.conectar) return window.RANube.conectar().then(listo).catch(mal);
      var cfg = configFirebase();
      if (!cfg) return mal(new Error("sin configuración"));
      var inicia = function () {
        var F = window.RAFirebase, app = F.initializeApp(cfg), db = F.getDatabase(app);
        F.signInAnonymously(F.getAuth(app)).then(function (c) { listo({ uid: c.user.uid, F: F, db: db }); }).catch(mal);
      };
      if (window.RAFirebase) return inicia();
      var sc = document.createElement("script");
      sc.src = (window.RA_BASE || "") + "firebase.js"; sc.onload = inicia; sc.onerror = function () { mal(new Error("sin conexión")); };
      document.head.appendChild(sc);
    });
    conexion.catch(function () { conexion = null; });
    return conexion;
  }
  var FORMAS = ["▲", "◆", "●", "■"];
  var DUR_OPC = [15, 20, 30];
  var quitarTrivia = null;
  function salirTrivia() { if (quitarTrivia) { quitarTrivia(); quitarTrivia = null; } }
  window.addEventListener("hashchange", function () { if (location.hash.indexOf("#trivia") !== 0) salirTrivia(); });

  function puntos(ms, durMs) { return 500 + Math.round(500 * Math.max(0, 1 - ms / durMs)); }
  function revelada(s, qi) { return qi < s.q || (qi === s.q && (s.fase === "resultado" || s.fase === "fin")); }
  function tablaPuntos(s) {
    var Q = s.quiz.preguntas, durMs = s.dur * 1000, js = s.j || {};
    return Object.keys(js).map(function (id) {
      var j = js[id], pts = 0, ok = 0, r = j.r || {};
      Object.keys(r).forEach(function (k) {
        var qi = +k.slice(1), a = r[k];
        if (!a || !Q[qi] || !revelada(s, qi)) return;
        if (a.o === Q[qi].r) { ok++; pts += puntos(a.ms, durMs); }
      });
      return { id: id, n: j.n, pts: pts, ok: ok };
    }).sort(function (a, b) { return b.pts - a.pts || a.n.localeCompare(b.n); });
  }
  function lugar(i) { return (i + 1) + (i === 0 ? ".er" : i === 1 ? ".º" : i === 2 ? ".er" : ".º"); }
  function respuestas(s, qi) { var js = s.j || {}; return Object.keys(js).map(function (id) { return (js[id].r || {})["q" + qi]; }).filter(Boolean); }

  function irSala(c) { if (location.hash === "#trivia/" + c) trivia(c); else location.hash = "trivia/" + c; }
  function trivia(arg) {
    salirTrivia();
    cabecera("Trivia en vivo", "El maestro abre una sala y todos responden al mismo tiempo desde su celular. Gana quien acierte más y más rápido.");
    var caja = el("div", "quiz trivia"); panel.appendChild(caja);
    if (!configFirebase() && !local && !window.RANube) { caja.appendChild(el("p", "quiz-explica", "Muy pronto: falta conectar la base de datos de las salas.")); return; }
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (cod.length === 4) {
      // Al abrir un enlace con código o al recargar: si ya estaba dentro de la sala, vuelve a ella.
      caja.appendChild(el("p", null, "Conectando con la sala " + cod + "…"));
      conectar().then(function (N) {
        return N.sala(cod).leer().then(function (s) {
          if (!caja.isConnected) return;
          if (s && s.tipo === "trivia" && s.host === N.uid) anfitrion(N, cod);
          else if (s && s.tipo === "trivia" && s.j && s.j[N.uid] && s.fase !== "fin") jugador(N, cod);
          else formulario();
        });
      }).catch(formulario);
    } else formulario();
    function formulario() {
      if (!caja.isConnected) return;
      caja.innerHTML = "";
      var nombre = lee("cartas-nombre", "");
      caja.appendChild(el("p", "papa-etiqueta", "Entrar a una sala"));
      var f = el("form", "trivia-entrar");
      var inN = el("input"); inN.maxLength = 20; inN.placeholder = "Tu nombre"; inN.value = nombre; inN.autocomplete = "off";
      var inC = el("input"); inC.maxLength = 4; inC.placeholder = "Código"; inC.setAttribute("autocapitalize", "characters"); inC.autocomplete = "off"; inC.className = "trivia-cod";
      inC.value = cod;
      var b = el("button", "boton", "Entrar"); b.type = "submit";
      f.appendChild(inN); f.appendChild(inC); f.appendChild(b); caja.appendChild(f);
      var msg = el("p", "quiz-explica"); caja.appendChild(msg);
      f.onsubmit = function (e) {
        e.preventDefault();
        var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (!n) return inN.focus();
        if (c.length !== 4) return inC.focus();
        b.disabled = true; msg.textContent = "Buscando la sala…"; msg.className = "quiz-explica";
        guarda("cartas-nombre", n);
        conectar().then(function (N) {
          var sala = N.sala(c);
          return sala.leer().then(function (s) {
            if (!s || s.tipo !== "trivia") throw new Error("No encontré una trivia con el código " + c + ".");
            if (s.fase === "fin") throw new Error("Esa trivia ya terminó.");
            var yo = (s.j || {})[N.uid];
            return (yo ? Promise.resolve() : sala.poner("j/" + N.uid, { n: n, t: Date.now() })).then(function () { irSala(c); });
          });
        }).catch(function (err) { b.disabled = false; msg.textContent = err && err.message && /trivia/.test(err.message) ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      };
      var crea = el("div", "trivia-crear"); caja.appendChild(crea);
      crea.appendChild(el("p", "papa-etiqueta", "¿Eres maestro?"));
      crea.appendChild(boton("Crear una sala", "boton-claro", function () { configurar(); }));
    }
  }

  // ---------- Maestro: elegir preguntas y crear la sala ----------
  var trivEstado = { materia: null, reto: -1, dur: 20 };
  function configurar() {
    salirTrivia();
    cabecera("Trivia en vivo: crear sala", "Elige las preguntas. Tu celular será el control: tú avanzas y los alumnos responden en el suyo.");
    var st = trivEstado, retos = D.retos || [];
    var mats = []; retos.forEach(function (r) { if (mats.indexOf(r.materia) < 0) mats.push(r.materia); });
    if (!st.materia || mats.indexOf(st.materia) < 0) st.materia = mats[0];
    var caja = el("div", "quiz trivia"); panel.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "Materia"));
    caja.appendChild(chips(mats, st.materia, function (x) { st.materia = x; st.reto = -1; configurar(); }));
    caja.appendChild(el("p", "papa-etiqueta", "Preguntas"));
    var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
    var deMat = retos.map(function (r, i) { return { r: r, i: i }; }).filter(function (x) { return x.r.materia === st.materia; });
    var total = deMat.reduce(function (a, x) { return a + x.r.preguntas.length; }, 0);
    var elegir = function (i) { st.reto = i; configurar(); };
    var todas = el("button", "opcion" + (st.reto === -1 ? " correcta" : ""), "Todas de " + st.materia + " (" + Math.min(10, total) + " al azar)");
    todas.onclick = function () { elegir(-1); }; ops.appendChild(todas);
    deMat.forEach(function (x) { var o = el("button", "opcion" + (st.reto === x.i ? " correcta" : ""), x.r.titulo + " (" + x.r.preguntas.length + ")"); o.onclick = function () { elegir(x.i); }; ops.appendChild(o); });
    caja.appendChild(el("p", "papa-etiqueta", "Segundos por pregunta"));
    caja.appendChild(chips(DUR_OPC.map(String), String(st.dur), function (x) { st.dur = +x; configurar(); }));
    var msg = el("p", "quiz-explica"); caja.appendChild(msg);
    var b = boton("Abrir sala", "boton", function () {
      var preguntas, titulo;
      if (st.reto >= 0) { preguntas = retos[st.reto].preguntas; titulo = retos[st.reto].titulo; }
      else { preguntas = []; deMat.forEach(function (x) { preguntas = preguntas.concat(x.r.preguntas); }); preguntas = mezcla(preguntas).slice(0, 10); titulo = st.materia; }
      var quiz = { titulo: titulo, materia: st.materia, preguntas: preguntas.map(function (q) { return { p: q.p, o: q.opciones, r: q.r, e: q.explica || "" }; }) };
      b.disabled = true; msg.textContent = "Abriendo sala…"; msg.className = "quiz-explica";
      conectar().then(function (N) {
        var intento = 0;
        (function prueba() {
          var c = ""; for (var i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
          var sala = N.sala(c);
          sala.leer().then(function (s) {
            if (s && intento++ < 5) return prueba();
            return sala.crear({ tipo: "trivia", host: N.uid, creado: Date.now(), fase: "espera", q: -1, dur: st.dur, quiz: quiz }).then(function () { irSala(c); });
          }).catch(function () { b.disabled = false; msg.textContent = "No se pudo abrir la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
        })();
      }).catch(function () { b.disabled = false; msg.textContent = "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    });
    caja.appendChild(b);
    caja.appendChild(boton("← Volver", "boton-claro", function () { trivia(); }));
  }

  // ---------- Maestro: controlar la partida ----------
  function anfitrion(N, c) {
    salirTrivia();
    var sala = N.sala(c), reloj = null, ultimo = null, tFin = 0;
    cabecera("Trivia en vivo · Sala " + c, null);
    var caja = el("div", "quiz trivia anfitrion"); panel.appendChild(caja);
    function cambia(fn) { return sala.transaccion(function (s) { if (!s) return s; fn(s); return s; }); }
    function empieza(qi) { cambia(function (s) { s.q = qi; s.fase = "pregunta"; s.t = Date.now(); }); }
    function cierra() { cambia(function (s) { if (s.fase === "pregunta") s.fase = "resultado"; }); }
    var quitar = sala.escuchar(function (s) {
      if (!s) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "La sala ya no existe.")); return; }
      ultimo = s; pinta(s);
    });
    quitarTrivia = function () { quitar(); if (reloj) clearInterval(reloj); };
    var faseVista = null;
    function pinta(s) {
      var jugadores = Object.keys(s.j || {}).length, Q = s.quiz.preguntas;
      var clave = s.fase + ":" + s.q;
      if (s.fase === "pregunta") {
        var resp = respuestas(s, s.q).length;
        if (clave === faseVista) { var cu = caja.querySelector(".trivia-cuantos"); if (cu) cu.textContent = resp + " de " + jugadores + " respondieron"; if (resp >= jugadores && jugadores > 0) cierra(); return; }
      } else if (clave === faseVista && s.fase === "espera") { pintaEspera(s); return; }
      faseVista = clave; caja.innerHTML = ""; if (reloj) { clearInterval(reloj); reloj = null; }
      if (s.fase === "espera") { pintaEspera(s); return; }
      if (s.fase === "pregunta") {
        var q = Q[s.q];
        caja.appendChild(el("p", "quiz-avance", "Pregunta " + (s.q + 1) + " de " + Q.length + " · " + s.quiz.titulo));
        caja.appendChild(el("p", "quiz-pregunta", q.p));
        var ops = el("div", "trivia-ops"); caja.appendChild(ops);
        q.o.forEach(function (o, i) { var d = el("div", "trivia-op t" + i); d.appendChild(el("span", "trivia-forma", FORMAS[i])); d.appendChild(el("span", null, o)); ops.appendChild(d); });
        var cuenta = el("p", "trivia-reloj"); caja.appendChild(cuenta);
        caja.appendChild(el("p", "trivia-cuantos", respuestas(s, s.q).length + " de " + jugadores + " respondieron"));
        caja.appendChild(boton("Cerrar pregunta ya", "boton-claro", cierra));
        tFin = Date.now() + s.dur * 1000;
        var tick = function () { var r = Math.ceil((tFin - Date.now()) / 1000); cuenta.textContent = Math.max(0, r); if (r <= 0) { clearInterval(reloj); reloj = null; cierra(); } };
        reloj = setInterval(tick, 250); tick();
        return;
      }
      if (s.fase === "resultado") {
        var q2 = Q[s.q], rs = respuestas(s, s.q), conteo = [0, 0, 0, 0];
        rs.forEach(function (a) { if (a.o >= 0 && a.o < 4) conteo[a.o]++; });
        caja.appendChild(el("p", "quiz-avance", "Pregunta " + (s.q + 1) + " de " + Q.length));
        caja.appendChild(el("p", "quiz-pregunta", q2.p));
        var barras = el("div", "trivia-barras"); caja.appendChild(barras);
        var maxC = Math.max.apply(null, conteo.concat([1]));
        q2.o.forEach(function (o, i) {
          var fila = el("div", "trivia-barra t" + i + (i === q2.r ? " correcta" : ""));
          fila.appendChild(el("span", "trivia-forma", FORMAS[i]));
          fila.appendChild(el("span", "trivia-barra-txt", o + (i === q2.r ? " ✓" : "")));
          var bb = el("span", "trivia-barra-n", String(conteo[i])); bb.style.setProperty("--p", (conteo[i] / maxC * 100) + "%");
          fila.appendChild(bb); barras.appendChild(fila);
        });
        if (q2.e) caja.appendChild(el("p", "quiz-explica ok", q2.e));
        caja.appendChild(top(s, 5));
        var ultima = s.q + 1 >= Q.length;
        caja.appendChild(boton(ultima ? "Ver podio final 🏆" : "Siguiente pregunta →", "boton", function () {
          if (ultima) cambia(function (x) { x.fase = "fin"; }); else empieza(s.q + 1);
        }));
        return;
      }
      if (s.fase === "fin") {
        var t = tablaPuntos(s);
        caja.appendChild(podio(t));
        caja.appendChild(top(s, 100));
        fiesta();
        caja.appendChild(boton("Descargar resultados (Excel)", "boton", function () { descargar(s, c); }));
        caja.appendChild(boton("Nueva trivia", "boton-claro", function () { configurar(); }));
      }
    }
    function pintaEspera(s) {
      caja.innerHTML = "";
      var js = s.j || {}, ids = Object.keys(js);
      caja.appendChild(el("p", "papa-etiqueta", s.quiz.titulo + " · " + s.quiz.preguntas.length + " preguntas · " + s.dur + " s"));
      caja.appendChild(el("p", null, "Que entren a Raíces y Alas → Juegos → Trivia en vivo y escriban este código:"));
      caja.appendChild(el("p", "cartas-codigo", c));
      var enl = location.href.split("#")[0].replace(/[?&]local=1/, "") + "#trivia/" + c;
      if (navigator.share) caja.appendChild(boton("Compartir enlace", "boton-claro", function () { navigator.share({ text: "Entra a la trivia: código " + c, url: enl }).catch(function () {}); }));
      caja.appendChild(el("p", "papa-etiqueta", ids.length + (ids.length === 1 ? " alumno dentro" : " alumnos dentro")));
      var ul = el("div", "trivia-nombres");
      ids.forEach(function (id) { ul.appendChild(el("span", "trivia-nombre", js[id].n)); });
      caja.appendChild(ul);
      var b = boton("Empezar", "boton", function () { empieza(0); });
      b.disabled = !ids.length; caja.appendChild(b);
    }
  }
  function top(s, k) {
    var t = tablaPuntos(s), ol = el("ol", "trivia-top");
    t.slice(0, k).forEach(function (j) { var li = el("li"); li.appendChild(el("span", null, j.n)); li.appendChild(el("strong", null, j.pts + " pts")); ol.appendChild(li); });
    if (!t.length) ol.appendChild(el("li", null, "Nadie respondió."));
    return ol;
  }
  function podio(t) {
    var d = el("div", "trivia-podio");
    [1, 0, 2].forEach(function (i) {
      var j = t[i]; if (!j) return;
      var col = el("div", "podio-col p" + (i + 1));
      col.appendChild(el("span", "podio-nombre", j.n));
      col.appendChild(el("span", "podio-pts", j.pts + " pts"));
      col.appendChild(el("span", "podio-base", ["🥇", "🥈", "🥉"][i]));
      d.appendChild(col);
    });
    return d;
  }
  function descargar(s, c) {
    var t = tablaPuntos(s), n = s.quiz.preguntas.length;
    var filas = [["Lugar", "Nombre", "Puntos", "Aciertos", "Preguntas", "Trivia", "Fecha"]];
    var fecha = new Date(s.creado || Date.now()).toLocaleString("es-MX");
    t.forEach(function (j, i) { filas.push([i + 1, j.n, j.pts, j.ok, n, s.quiz.titulo, fecha]); });
    var csv = "﻿" + filas.map(function (f) { return f.map(function (v) { v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
    var a = el("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "trivia-" + c + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Alumno ----------
  function jugador(N, c) {
    salirTrivia();
    var sala = N.sala(c), vista = null, tVio = 0, reloj = null, constanciaHecha = false;
    cabecera("Trivia en vivo · Sala " + c, null);
    var caja = el("div", "quiz trivia"); panel.appendChild(caja);
    var quitar = sala.escuchar(function (s) {
      if (!s) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "La sala ya no existe.")); return; }
      pinta(s);
    });
    quitarTrivia = function () { quitar(); if (reloj) clearInterval(reloj); };
    function pinta(s) {
      var yo = (s.j || {})[N.uid], clave = s.fase + ":" + s.q;
      if (!yo) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "Ya no estás en esta sala.")); return; }
      if (clave === vista) return;
      vista = clave; caja.innerHTML = ""; if (reloj) { clearInterval(reloj); reloj = null; }
      var Q = s.quiz.preguntas;
      if (s.fase === "espera") {
        caja.appendChild(el("p", "trivia-grande", "¡Ya estás dentro, " + yo.n + "!"));
        caja.appendChild(el("p", null, "Espera a que tu maestro empiece. " + s.quiz.titulo + " · " + Q.length + " preguntas."));
        caja.appendChild(el("div", "trivia-espera"));
        return;
      }
      if (s.fase === "pregunta") {
        var q = Q[s.q], ya = (yo.r || {})["q" + s.q];
        caja.appendChild(el("p", "quiz-avance", "Pregunta " + (s.q + 1) + " de " + Q.length));
        caja.appendChild(el("p", "quiz-pregunta", q.p));
        if (ya) { caja.appendChild(el("p", "trivia-grande", "Respuesta enviada ✓")); caja.appendChild(el("p", null, "Espera a que se cierre la pregunta.")); return; }
        var cuenta = el("p", "trivia-reloj"); caja.appendChild(cuenta);
        var ops = el("div", "trivia-ops"); caja.appendChild(ops);
        tVio = Date.now();
        var fin = tVio + s.dur * 1000, mandado = false;
        q.o.forEach(function (o, i) {
          var b = el("button", "trivia-op t" + i); b.type = "button";
          b.appendChild(el("span", "trivia-forma", FORMAS[i])); b.appendChild(el("span", null, o));
          b.onclick = function () {
            if (mandado) return; mandado = true;
            var ms = Math.min(Date.now() - tVio, s.dur * 1000);
            ops.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
            b.classList.add("elegida"); sonido(660, 0.08, "sine", 0.06);
            sala.poner("j/" + N.uid + "/r/q" + s.q, { o: i, ms: ms }).then(function () {
              if (reloj) { clearInterval(reloj); reloj = null; }
              cuenta.textContent = "Respuesta enviada ✓"; cuenta.className = "trivia-grande";
            }).catch(function () { mandado = false; ops.querySelectorAll("button").forEach(function (x) { x.disabled = false; }); cuenta.textContent = "No se envió. Toca otra vez."; });
          };
          ops.appendChild(b);
        });
        var tick = function () {
          var r = Math.ceil((fin - Date.now()) / 1000); cuenta.textContent = "⏱ " + Math.max(0, r);
          if (r <= 0) { clearInterval(reloj); reloj = null; if (!mandado) { mandado = true; ops.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); cuenta.textContent = "¡Se acabó el tiempo!"; } }
        };
        reloj = setInterval(tick, 250); tick();
        return;
      }
      var t = tablaPuntos(s), pos = -1; t.forEach(function (j, i) { if (j.id === N.uid) pos = i; });
      var mio = t[pos] || { pts: 0, ok: 0 };
      if (s.fase === "resultado") {
        var q2 = Q[s.q], a = (yo.r || {})["q" + s.q], acerto = a && a.o === q2.r;
        caja.appendChild(el("p", "trivia-grande " + (acerto ? "ok" : "mal"), acerto ? "¡Correcto! +" + puntos(a.ms, s.dur * 1000) : a ? "Incorrecto" : "No respondiste"));
        caja.appendChild(el("p", "quiz-explica" + (acerto ? " ok" : ""), "Respuesta: " + q2.o[q2.r] + (q2.e ? ". " + q2.e : "")));
        caja.appendChild(el("p", "papa-etiqueta", "Vas en " + lugar(pos) + " lugar con " + mio.pts + " puntos"));
        caja.appendChild(el("p", "nota-reco", "Espera la siguiente pregunta…"));
        if (acerto) sonido(880, 0.15, "sine", 0.07); else sonido(200, 0.18, "triangle", 0.05);
        return;
      }
      if (s.fase === "fin") {
        caja.appendChild(podio(t));
        caja.appendChild(el("p", "trivia-grande", "Quedaste en " + lugar(pos) + " lugar"));
        caja.appendChild(el("p", null, mio.pts + " puntos · " + mio.ok + " de " + Q.length + " correctas"));
        if (pos >= 0 && pos < 3) fiesta();
        if (!constanciaHecha) { constanciaHecha = true; constancia(caja, "Trivia en vivo: " + s.quiz.titulo, s.quiz.materia, lugar(pos) + " lugar de " + t.length + ", " + mio.ok + " de " + Q.length + " correctas, " + mio.pts + " puntos", mio.pts); }
        caja.appendChild(boton("Salir", "boton-claro", function () { location.hash = "trivia"; }));
      }
    }
  }

  if (H.fijaMateria) H.fijaMateria.ahorcado = function (m) { ahoEstado.materia = m; };
  H.juegos.ahorcado = ahorcado;
  H.juegos.ecuacion = ecuacion;
  H.juegos.clasifica = clasifica;
  H.juegos.dictado = dictado;
  H.juegos.trivia = trivia;
};
