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
  function constancia(cont, juego, mat, resultado, puntos, op) { if (typeof H.constancia === "function") H.constancia(cont, juego, mat, resultado, puntos, op); }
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
  var ahoEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  // Selector de nivel compartido (juegos.js); si no existe, no se muestra.
  function chipsNivel(actual, alElegir, detalle) { return H.chipsNivel ? H.chipsNivel(actual, alElegir, detalle) : el("span"); }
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
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; ahorcado(); }, { facil: "con pista", medio: "pista tras 3 errores", dificil: "sin pista" }));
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
    var pistaA = el("p", "pal-pista", (ingles ? "En español: " : "Pista: ") + elegida[1]); pistaA.hidden = st.nivel !== "facil"; zona.appendChild(pistaA);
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
        if (errores === 3 && st.nivel === "medio" && pistaA.hidden && errores < MAX) { pistaA.hidden = false; msg.textContent += " Te regalo la pista."; }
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
      if (!gano && H.cuaderno) H.cuaderno([{ q: elegida[1], a: meta, e: ingles ? meta + " significa: " + elegida[1] : "", m: m.n }]);
      constancia(caja, "Ahorcado científico", m.n, gano ? "Adivinó «" + meta + "» con " + errores + " errores" : "No adivinó «" + meta + "»", gano ? MAX - errores : 0, { cupon: { id: "ahorcado", gano: gano, dif: st.nivel === "dificil", bono: errores <= 1 } });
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
  if (H.fijaNivel) H.fijaNivel.ecuacion = function (n) { ecuEstado.nivel = { facil: "Fácil", medio: "Medio", dificil: "Difícil" }[n] || "Fácil"; };
  if (H.fijaNivel) H.fijaNivel.ahorcado = function (n) { ahoEstado.nivel = n; };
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
      var tabla = el("table", "ecu-tabla"), cajaT = el("div", "ecu-tabla-caja"); cajaT.appendChild(tabla); caja.appendChild(cajaT);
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
      constancia(caja, "Balancea la ecuación (" + st.nivel + ")", "Química", sinAyuda + " de " + lista.length + " sin ayuda", sinAyuda, { cupon: { id: "ecuacion", gano: sinAyuda >= lista.length * 0.8, dif: st.nivel === "Difícil", bono: sinAyuda === lista.length } });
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
        if (H.segunda) H.segunda(caja, errores.map(function (c) { return { p: c[0], o: mz.lados, r: c[1], e: mz.regla || "", vf: mz.lados.length < 3 }; }));
        var det = el("details", "para-repasar"); det.appendChild(el("summary", null, "Para repasar: ver las respuestas (" + errores.length + ")"));
        var ul = el("ul", "clas-errores");
        errores.forEach(function (c) { ul.appendChild(el("li", null, c[0] + " → " + mz.lados[c[1]])); });
        if (H.cuaderno) H.cuaderno(errores.map(function (c) { return { q: c[0], a: mz.lados[c[1]], e: mz.regla || "", m: m.n }; }));
        det.appendChild(ul); caja.appendChild(det);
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
  var dicEstado = { modo: "texto", tema: null, nivel: "Chico", tipo: "Las dos" };
  var vozIngles = null;
  function buscaVoz() {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
    vozIngles = vs.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] || vs[0] || null;
    return vozIngles;
  }
  if (window.speechSynthesis) { buscaVoz(); speechSynthesis.onvoiceschanged = buscaVoz; }
  function habla(texto, rate) {
    if (window.RAVoz && RAVoz.di(texto, rate, function () { hablaTTS(texto, rate); })) return;
    hablaTTS(texto, rate);
  }
  function hablaTTS(texto, rate) {
    if (!window.speechSynthesis) return RAVoz.lanza();
    var u = new SpeechSynthesisUtterance(texto); u.lang = "en-US"; u.rate = rate || 0.9;
    if (vozIngles || buscaVoz()) u.voice = vozIngles;
    speechSynthesis.cancel(); RAVoz.lanza(u);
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
    var st = dicEstado, m = materia("Inglés"), DD = D.dictado || {};
    var TEMAS = Object.keys(DD.textos || DD.palabras || {}), TAM = ["Chico", "Mediano", "Largo"], TIPOS = ["Palabras", "Verbos", "Las dos"];
    if (TEMAS.indexOf(st.tema) < 0) st.tema = TEMAS[0];
    if (TAM.indexOf(st.nivel) < 0) st.nivel = TAM[0];
    if (TIPOS.indexOf(st.tipo) < 0) st.tipo = TIPOS[2];
    cabecera("Dictado en inglés", st.modo === "palabras" ? "Escucha cada palabra y escríbela en inglés." : "Escucha el texto completo y escríbelo. Puedes repetirlo todo o frase por frase.");
    panel.appendChild(chips(["📄 Texto completo", "🔤 Palabras y verbos"], st.modo === "palabras" ? "🔤 Palabras y verbos" : "📄 Texto completo", function (x) { st.modo = /Palabras/.test(x) ? "palabras" : "texto"; dictado(); }));
    panel.appendChild(el("p", "nota-reco", "Temática"));
    panel.appendChild(chips(TEMAS, st.tema, function (x) { st.tema = x; dictado(); }));
    if (st.modo === "palabras") panel.appendChild(chips(TIPOS, st.tipo, function (x) { st.tipo = x; dictado(); }));
    else { panel.appendChild(el("p", "nota-reco", "Tamaño del texto")); panel.appendChild(chips(TAM, st.nivel, function (x) { st.nivel = x; dictado(); })); }
    var caja = el("div", "quiz dic"); tema(caja, m); panel.appendChild(caja);
    if (st.modo === "palabras") dicPalabras(caja); else dicTexto(caja);
  }
  function dicTexto(caja) {
    var st = dicEstado, banco = (((D.dictado || {}).textos || {})[st.tema] || {})[st.nivel] || [];
    if (!banco.length) { caja.appendChild(el("p", "quiz-explica", "Aún no hay textos de este tamaño.")); return; }
    // No repetir el último texto que salió de esta temática y tamaño.
    var clave = st.tema + "|" + st.nivel, ult = lee("dic-ultimo", {}), op = banco.filter(function (x) { return x.t !== ult[clave]; });
    var tx = mezcla(op.length ? op : banco)[0]; ult[clave] = tx.t; guarda("dic-ultimo", ult);
    var frases = tx.t.match(/[^.!?]+[.!?]+["”]?/g) || [tx.t];
    caja.appendChild(el("p", "papa-etiqueta", st.tema + " · " + st.nivel + " · " + tx.t.split(/\s+/).length + " palabras"));
    var fila = el("div", "dic-oir"); caja.appendChild(fila);
    fila.appendChild(boton("🔊 Escuchar todo", "boton dic-grande", function () { habla(tx.t, 0.85); }));
    fila.appendChild(boton("🐢 Lento", "boton-claro dic-grande", function () { habla(tx.t, 0.55); }));
    fila.appendChild(boton("⏹ Parar", "boton-claro dic-grande", function () { RAVoz.para(); }));
    var otras = el("div"); caja.appendChild(otras);
    if (frases.length > 1) {
      otras.appendChild(el("p", "nota-reco", "Repite una frase:"));
      var fr = el("div", "dic-frases"); otras.appendChild(fr);
      frases.forEach(function (f, i) { fr.appendChild(boton(String(i + 1), "dic-frase", function () { habla(f.trim(), 0.7); })); });
    }
    var leido = false, bLee = boton("📖 No puedo oírlo: leer y escribir", "boton-claro chico", function () {
      if (leido || t.disabled) return; leido = true; RAVoz.para();
      fila.hidden = otras.hidden = bLee.hidden = true;
      caja.insertBefore(RAVoz.tapa(tx.t, f, "Lee el texto, ocúltalo y escríbelo de memoria. Puedes verlo otra vez cuando quieras; lo que ya escribiste se queda."), f);
    });
    caja.appendChild(bLee);
    var f = el("form", "dic-form"); caja.appendChild(f);
    var t = el("textarea"); t.rows = st.nivel === "Largo" ? 9 : st.nivel === "Mediano" ? 6 : 3; t.placeholder = "Escribe aquí todo lo que escuchas…";
    t.setAttribute("autocapitalize", "sentences"); t.setAttribute("autocorrect", "off"); t.spellcheck = false; t.lang = "en";
    f.appendChild(t);
    var rev = el("button", "boton", "Revisar"); rev.type = "submit"; f.appendChild(rev);
    var res = el("div"); caja.appendChild(res);
    f.onsubmit = function (e) {
      e.preventDefault();
      if (!t.value.trim()) { t.focus(); return; }
      RAVoz.para(); bLee.hidden = true;
      var tapado = caja.querySelector(".voz-tapa"); if (tapado) tapado.hidden = true;
      var c = compara(tx.t, t.value), pct = Math.round(100 * c.ok / c.total);
      t.disabled = true; rev.hidden = true;
      res.appendChild(el("p", "quiz-puntos", pct + " %"));
      res.appendChild(el("p", null, c.ok + " de " + c.total + " palabras bien escritas."));
      var p = el("p", "dic-res");
      c.partes.forEach(function (x) { p.appendChild(el("span", "dic-" + x.t, x.w)); p.appendChild(document.createTextNode(" ")); });
      res.appendChild(p);
      if (pct < 100) { res.appendChild(el("p", "dic-leyenda", "Verde: bien · Tachado: sobra o está mal escrito · Subrayado: te faltó")); res.appendChild(el("p", "dic-correcta", tx.t)); }
      if (tx.es) res.appendChild(el("p", "quiz-explica", "En español: " + tx.es));
      var rk = "texto " + st.nivel, r = lee("dic-record", {});
      if (pct > (r[rk] || 0)) { r[rk] = pct; guarda("dic-record", r); res.appendChild(el("p", "racha", "🏆 ¡Nuevo récord en textos de tamaño " + st.nivel.toLowerCase() + "!")); }
      if (pct >= 90) fiesta(); else sonido(pct >= 70 ? 660 : 220, 0.12, "sine", 0.06);
      constancia(res, "Dictado en inglés (texto " + st.nivel.toLowerCase() + (leido ? ", leído sin audio" : "") + ")", "Inglés", st.tema + ": " + pct + " % (" + c.ok + " de " + c.total + " palabras)", pct, { cupon: { id: "dictado", gano: pct >= 85, dif: st.nivel === "Largo", bono: pct >= 95 } });
      res.appendChild(boton("Otro texto", "boton", dictado));
    };
    RAVoz.siFalla(f, bLee.onclick);
    if (!leido) setTimeout(function () { if (f.isConnected && !leido) habla(tx.t, 0.85); }, 400);
  }
  function dicPalabras(caja) {
    var st = dicEstado, b = (((D.dictado || {}).palabras || {})[st.tema]) || {};
    var pool = (st.tipo !== "Verbos" ? (b.palabras || []) : []).concat(st.tipo !== "Palabras" ? (b.verbos || []) : []);
    if (!pool.length) { caja.appendChild(el("p", "quiz-explica", "Aún no hay palabras de esta temática.")); return; }
    var lista = mezcla(pool).slice(0, 10), n = 0, bien = 0, leidas = 0;
    var limpia = function (x) { return String(x).toLowerCase().replace(/[’`´]/g, "'").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim().replace(/^to /, ""); };
    var zona = el("div"); caja.appendChild(zona);
    function ronda() {
      zona.innerHTML = "";
      if (n >= lista.length) return final();
      var w = lista[n];
      zona.appendChild(el("p", "quiz-avance", (st.tipo === "Verbos" ? "Verbo " : "Palabra ") + (n + 1) + " de " + lista.length));
      var fila = el("div", "dic-oir"); zona.appendChild(fila);
      fila.appendChild(boton("🔊 Escuchar", "boton dic-grande", function () { habla(w[0], 0.8); }));
      fila.appendChild(boton("🐢 Lento", "boton-claro dic-grande", function () { habla(w[0], 0.45); }));
      var pista = el("p", "quiz-explica"); var bp = boton("💡 ¿Qué significa?", "boton-claro", function () { pista.textContent = "En español: " + w[1]; bp.hidden = true; });
      zona.appendChild(bp); zona.appendChild(pista);
      // Sin audio: se escribe a partir del significado y de la primera letra.
      var leido = false, bLee = boton("📖 No puedo oírla: escribirla por su significado", "boton-claro chico", function () {
        if (leido || inp.disabled) return; leido = true; leidas++; RAVoz.para(); fila.hidden = bp.hidden = bLee.hidden = true;
        var base = w[0].replace(/^to /i, "");
        pista.textContent = "En español: " + w[1] + ". Empieza con «" + base[0] + "» y tiene " + base.replace(/[^a-z]/gi, "").length + " letras.";
      });
      zona.appendChild(bLee);
      var f = el("form", "dic-form dic-una"); zona.appendChild(f);
      var inp = el("input"); inp.placeholder = "Escribe la palabra en inglés"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.lang = "en";
      f.appendChild(inp);
      var rev = el("button", "boton", "Revisar"); rev.type = "submit"; f.appendChild(rev);
      var res = el("div"); zona.appendChild(res);
      f.onsubmit = function (e) {
        e.preventDefault();
        if (!inp.value.trim()) { inp.focus(); return; }
        var ok = limpia(inp.value) === limpia(w[0]);
        inp.disabled = true; rev.hidden = true; bp.hidden = bLee.hidden = true; pista.textContent = "";
        if (ok) bien++;
        res.appendChild(el("p", ok ? "dic-palabra correcta" : "dic-palabra incorrecta", ok ? "✓ " + w[0] : "✗ Se escribe: " + w[0]));
        res.appendChild(el("p", "quiz-explica", "En español: " + w[1]));
        var sig = boton(n + 1 < lista.length ? "Siguiente →" : "Ver resultado", "boton", function () { n++; ronda(); });
        res.appendChild(sig); sig.focus();
      };
      RAVoz.siFalla(f, bLee.onclick);
      if (!leido) setTimeout(function () { if (f.isConnected && !leido) habla(w[0], 0.8); }, 350);
      if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) inp.focus();
    }
    function final() {
      var pct = Math.round(100 * bien / lista.length);
      zona.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length));
      zona.appendChild(el("p", null, (st.tipo === "Verbos" ? "Verbos" : "Palabras") + " bien escritas de " + st.tema.toLowerCase() + "."));
      var r = lee("dic-record", {}), rk = "palabras " + st.tipo;
      if (pct > (r[rk] || 0)) { r[rk] = pct; guarda("dic-record", r); zona.appendChild(el("p", "racha", "🏆 ¡Nuevo récord!")); }
      if (pct >= 90) fiesta();
      constancia(zona, "Dictado en inglés (" + st.tipo.toLowerCase() + ")", "Inglés", st.tema + ": " + bien + " de " + lista.length + (leidas ? " (" + leidas + " sin audio)" : ""), pct);
      zona.appendChild(boton("Otra ronda", "boton", dictado));
    }
    ronda();
  }
  if (H.fijaNivel) H.fijaNivel.dictado = function (n) { dicEstado.modo = "texto"; dicEstado.nivel = { facil: "Chico", medio: "Mediano", dificil: "Largo" }[n] || "Chico"; };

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
  function salirTrivia() { if (quitarTrivia) { quitarTrivia(); quitarTrivia = null; } document.body.classList.remove("trivia-proyecta"); }
  // Al cambiar de pantalla se deja de escuchar la sala (la nueva pantalla vuelve a conectarse si hace falta).
  window.addEventListener("hashchange", salirTrivia);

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
    // Desde el panel del docente: juegos.html#trivia/proyectar-<CLASE> abre la configuración para proyectar.
    if (/^proyectar/i.test(arg || "")) { caja.remove(); trivEstado.op = { proy: true, clase: (String(arg).split("-")[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || null }; return configurar(); }
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (cod.length === 4) {
      // Al abrir un enlace con código o al recargar: si ya estaba dentro de la sala, vuelve a ella.
      caja.appendChild(el("p", null, "Conectando con la sala " + cod + "…"));
      conectar().then(function (N) {
        return N.sala(cod).leer().then(function (s) {
          if (!caja.isConnected) return;
          if (s && s.tipo === "trivia" && s.host === N.uid) anfitrion(N, cod);
          else if (s && s.tipo === "trivia" && s.j && s.j[N.uid] && s.fase !== "fin") jugador(N, cod);
          else if (s && s.tipo === "trivia" && s.fase !== "fin" && s.clase && miClase() && miClase().c === s.clase) {
            // Alumno de la clase del docente: entra solo, con el nombre con el que entró a la clase.
            N.sala(cod).poner("j/" + N.uid, { n: miClase().n.slice(0, 20), t: Date.now() }).then(function () { if (caja.isConnected) jugador(N, cod); }).catch(formulario);
          }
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
      crea.appendChild(boton("Crear una sala (tu celular es el control)", "boton-claro", function () { trivEstado.op = {}; configurar(); }));
      crea.appendChild(boton("📺 Crear para proyectar en el salón", "boton-claro", function () { trivEstado.op = { proy: true }; configurar(); }));
    }
  }

  // ---------- Maestro: elegir preguntas y crear la sala ----------
  var trivEstado = { materia: null, reto: -1, dur: 20, op: {} };
  function miClase() { var c = lee("clase", null); return c && c.c && c.n && Date.now() - c.t < 8 * 36e5 ? c : null; }
  function configurar() {
    salirTrivia();
    var op = trivEstado.op || {};
    cabecera("Trivia en vivo: crear sala", op.proy ? "Elige las preguntas. Se verán en el proyector y los alumnos contestan en su celular." + (op.clase ? " A los alumnos de la clase " + op.clase + " les aparece sola." : "") : "Elige las preguntas. Tu celular será el control: tú avanzas y los alumnos responden en el suyo.");
    var st = trivEstado, retos = D.retos || [];
    var mats = []; retos.forEach(function (r) { if (mats.indexOf(r.materia) < 0) mats.push(r.materia); });
    if (!st.materia || mats.indexOf(st.materia) < 0) st.materia = mats.indexOf("Inglés") >= 0 ? "Inglés" : mats[0];
    if (st.materia === "Inglés" && H.bancoIngles) H.bancoIngles(function () { if (caja.isConnected) configurar(); });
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
      else { preguntas = []; deMat.forEach(function (x) { preguntas = preguntas.concat(x.r.preguntas); }); preguntas = H.saca ? H.saca(preguntas, 10) : mezcla(preguntas).slice(0, 10); titulo = st.materia; }
      var quiz = { titulo: titulo, materia: st.materia, preguntas: preguntas.map(function (q) { return { p: q.p, o: q.opciones, r: q.r, e: q.explica || "" }; }) };
      b.disabled = true; msg.textContent = "Abriendo sala…"; msg.className = "quiz-explica";
      conectar().then(function (N) {
        var intento = 0;
        (function prueba() {
          var c = ""; for (var i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
          var sala = N.sala(c);
          sala.leer().then(function (s) {
            if (s && intento++ < 5) return prueba();
            var nueva = { tipo: "trivia", host: N.uid, creado: Date.now(), fase: "espera", q: -1, dur: st.dur, quiz: quiz };
            if (op.proy) nueva.proy = true;
            if (op.clase) nueva.clase = op.clase;
            return sala.crear(nueva).then(function () {
              // Modo profe: la trivia se abre sola en el celular de los alumnos de la clase.
              var avisa = op.clase && window.RANube && window.RANube.clase && window.RANube.clase.actividad
                ? window.RANube.clase.actividad(op.clase, { juego: "trivia", sala: c, t: Date.now() }).catch(function () {}) : Promise.resolve();
              return avisa.then(function () { irSala(c); });
            });
          }).catch(function () { b.disabled = false; msg.textContent = "No se pudo abrir la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
        })();
      }).catch(function () { b.disabled = false; msg.textContent = "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    });
    caja.appendChild(b);
    caja.appendChild(boton("← Volver", "boton-claro", function () { trivia(); }));
  }
  function botonesProyeccion(caja) {
    var f = el("div", "trivia-proy-top");
    var full = boton("⛶ Pantalla completa", "boton-claro chico", function () { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); });
    f.appendChild(full); caja.appendChild(f);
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
      document.body.classList.toggle("trivia-proyecta", !!s.proy);
      if (s.proy) botonesProyeccion(caja);
      if (s.fase === "espera") { pintaEspera(s); return; }
      if (s.fase === "pregunta") {
        var q = Q[s.q];
        caja.appendChild(el("p", "quiz-avance", "Pregunta " + (s.q + 1) + " de " + Q.length + " · " + s.quiz.titulo));
        caja.appendChild(el("p", "quiz-pregunta", q.p));
        var ops = el("div", "trivia-ops"); caja.appendChild(ops);
        q.o.forEach(function (o, i) { var d = el("div", "trivia-op t" + i); d.appendChild(el("span", "trivia-forma", FORMAS[i])); d.appendChild(el("span", null, o)); ops.appendChild(d); });
        var cuenta = el("p", "trivia-reloj"); caja.appendChild(cuenta);
        var barraT = el("div", "trivia-tiempo"), rell = el("i"); barraT.appendChild(rell); caja.appendChild(barraT);
        caja.appendChild(el("p", "trivia-cuantos", respuestas(s, s.q).length + " de " + jugadores + " respondieron"));
        caja.appendChild(boton("Cerrar pregunta ya", "boton-claro", cierra));
        tFin = Date.now() + s.dur * 1000;
        var tick = function () { var r = Math.ceil((tFin - Date.now()) / 1000); cuenta.textContent = Math.max(0, r); rell.style.width = Math.max(0, (tFin - Date.now()) / (s.dur * 10)) + "%"; if (r <= 0) { clearInterval(reloj); reloj = null; cierra(); } };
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
        caja.appendChild(boton("Nueva trivia", "boton-claro", function () { trivEstado.op = { proy: !!s.proy, clase: s.clase || null }; configurar(); }));
        if (s.clase && window.RANube && window.RANube.clase) caja.appendChild(boton("Terminar: que cada quien elija su juego", "boton-claro", function () { window.RANube.clase.actividad(s.clase, null).catch(function () {}); location.href = "clase.html#" + s.clase; }));
      }
    }
    function pintaEspera(s) {
      caja.innerHTML = "";
      if (s.proy) botonesProyeccion(caja);
      var js = s.j || {}, ids = Object.keys(js);
      caja.appendChild(el("p", "papa-etiqueta", s.quiz.titulo + " · " + s.quiz.preguntas.length + " preguntas · " + s.dur + " s"));
      if (s.clase) caja.appendChild(el("p", "trivia-auto", "📲 A quienes entraron a la clase " + s.clase + " se les abre sola. Los demás: Raíces y Alas → Juegos → Trivia en vivo y este código:"));
      else caja.appendChild(el("p", null, "Que entren a Raíces y Alas → Juegos → Trivia en vivo y escriban este código:"));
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

  // ======================================================================
  // Verdadero o falso relámpago: 60 segundos, las rachas suman más.
  // ======================================================================
  var vofEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  var VOF_SEG = 60;
  function vof() {
    var st = vofEstado, m = materia(st.materia);
    VOF_SEG = { facil: 90, medio: 60, dificil: 40 }[st.nivel] || 60;
    var calma = H.calma(), recK = st.materia + (st.nivel === "medio" ? "" : "|" + st.nivel) + (calma ? "|calma" : "");
    cabecera("Verdadero o falso relámpago", (calma ? "Sin reloj: son 20 afirmaciones." : "Tienes " + VOF_SEG + " segundos.") + " Cada 3 aciertos seguidos, cada respuesta vale un punto más.");
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; vof(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; vof(); }, { facil: "90 s", medio: "60 s", dificil: "40 s" }));
    var banco = (D.vof || {})[st.materia] || [];
    var zona = el("div", "quiz vof"); tema(zona, m); panel.appendChild(zona);
    if (!banco.length) { zona.appendChild(el("p", "aviso", "Todavía no hay afirmaciones de esta materia.")); return; }
    var rec = lee("vof-record", {});
    zona.appendChild(el("p", "trivia-grande", "¿Listo?"));
    zona.appendChild(el("p", null, "Lee cada afirmación y toca Verdadero o Falso lo más rápido que puedas."));
    if (rec[recK]) zona.appendChild(el("p", "racha", "🏆 Récord en " + m.corto + ": " + rec[recK] + " puntos"));
    zona.appendChild(boton("⚡ ¡Empezar!", "boton vof-empezar", jugar));
    H.notaCalma(zona);
    function jugar() {
      zona.innerHTML = "";
      var revuelve = H.fresca || mezcla;
      var orden = revuelve(banco), i = 0, pts = 0, racha = 0, mejorRacha = 0, bien = 0, total = 0, errores = [], ocupado = false;
      var barra = el("div", "barra-juego"); tema(barra, m); zona.appendChild(barra);
      var bT = el("span"), bP = el("span"); barra.appendChild(bT); barra.appendChild(bP);
      var tiempo = el("div", "vof-tiempo"); var relleno = el("i"); tiempo.appendChild(relleno); zona.appendChild(tiempo); tiempo.hidden = calma;
      var carta = el("div", "vof-carta"); zona.appendChild(carta);
      var fb = el("p", "vof-fb"); zona.appendChild(fb);
      var bots = el("div", "vof-botones"); zona.appendChild(bots);
      var bF = boton("✗ Falso", "vof-b falso", function () { responde(false); });
      var bV = boton("✓ Verdadero", "vof-b verdadero", function () { responde(true); });
      bots.appendChild(bF); bots.appendChild(bV);
      var fin = calma ? Infinity : Date.now() + VOF_SEG * 1000;
      function pintaBarra() { bP.textContent = pts + " pts" + (racha >= 3 ? " · 🔥" + racha : ""); }
      function muestra() { if (calma && total >= 20) { clearInterval(id); return termina(); } if (i >= orden.length) { orden = revuelve(banco); i = 0; } if (H.marca) H.marca(orden[i]); carta.textContent = orden[i][0]; carta.className = "vof-carta entra"; pintaBarra(); }
      function responde(v) {
        if (ocupado || Date.now() >= fin) return;
        var a = orden[i], ok = a[1] === v; total++;
        if (ok) {
          var gana = 1 + Math.floor(racha / 3); pts += gana; racha++; bien++; mejorRacha = Math.max(mejorRacha, racha);
          fb.textContent = "+" + gana + (gana > 1 ? " 🔥" : ""); fb.className = "vof-fb ok"; carta.className = "vof-carta ok";
          sonido(620 + Math.min(racha, 10) * 35, 0.07, "sine", 0.06);
          i++; ocupado = true; setTimeout(function () { ocupado = false; muestra(); }, 220);
        } else {
          racha = 0; errores.push(a);
          fb.textContent = (a[1] ? "La anterior era verdadera. " : "La anterior era falsa. ") + a[2]; fb.className = "vof-fb mal"; carta.className = "vof-carta mal";
          sonido(190, 0.18, "triangle", 0.06); if (navigator.vibrate) navigator.vibrate(70);
          i++; ocupado = true; setTimeout(function () { ocupado = false; muestra(); }, 1500);
        }
        pintaBarra();
      }
      function tecla(e) {
        if (!zona.isConnected) return document.removeEventListener("keydown", tecla);
        var k = (e.key || "").toLowerCase();
        if (k === "v" || k === "arrowright") responde(true); else if (k === "f" || k === "arrowleft") responde(false);
      }
      document.addEventListener("keydown", tecla);
      var id = setInterval(function () {
        if (!zona.isConnected) return clearInterval(id);
        var resta = fin - Date.now();
        if (calma) { bT.textContent = Math.min(20, total + 1) + " de 20"; return; }
        bT.textContent = "⏱ " + Math.max(0, Math.ceil(resta / 1000)) + " s";
        relleno.style.width = Math.max(0, resta / (VOF_SEG * 1000) * 100) + "%";
        tiempo.classList.toggle("urgente", resta < 10000);
        if (resta <= 0) { clearInterval(id); termina(); }
      }, 100);
      muestra();
      function termina() {
        document.removeEventListener("keydown", tecla);
        zona.innerHTML = "";
        var c = el("div", "fin-juego"); tema(c, m); zona.appendChild(c);
        c.appendChild(el("p", "quiz-puntos", pts + " puntos"));
        c.appendChild(el("p", null, bien + " de " + total + " correctas · Mejor racha: " + mejorRacha));
        var r = lee("vof-record", {}), antes = r[recK] || 0;
        if (pts > antes) { r[recK] = pts; guarda("vof-record", r); c.appendChild(el("p", "racha", "🏆 ¡Nuevo récord!")); if (antes) fiesta(); }
        else c.appendChild(el("p", "racha", "🏆 Récord: " + antes + " puntos"));
        if (errores.length) {
          if (H.segunda) H.segunda(c, errores.map(function (a) { return { p: a[0], o: ["Verdadero", "Falso"], r: a[1] ? 0 : 1, e: a[2] || "", vf: true }; }));
          var det = el("details", "para-repasar"); det.appendChild(el("summary", null, "Para repasar: ver las respuestas (" + errores.length + ")"));
          var ul = el("ul", "clas-errores");
          errores.forEach(function (a) { ul.appendChild(el("li", null, a[0] + " " + (a[1] ? "Verdadera" : "Falsa") + ": " + a[2])); });
          if (H.cuaderno) H.cuaderno(errores.map(function (a) { return { q: a[0], a: a[1] ? "Verdadera" : "Falsa", e: a[2] || "", m: m.n }; }));
          det.appendChild(ul); c.appendChild(det);
        }
        constancia(c, "Verdadero o falso relámpago", m.n, pts + " puntos (" + bien + " de " + total + " correctas, racha de " + mejorRacha + ")", pts, { calma: calma, cupon: { id: "vof", gano: bien >= 10 && bien >= total * 0.8, dif: st.nivel === "dificil", bono: mejorRacha >= 10 } });
        c.appendChild(boton("Jugar otra vez", "boton", jugar));
      }
    }
  }

  // ======================================================================
  // Habla y gana: di en inglés lo que muestra la imagen (micrófono, mejor en Chrome).
  // ======================================================================
  var hablaEstado = { nivel: null };
  var limpiaEn = function (t) { return " " + String(t).toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim() + " "; };
  function hablaOk(oidos, respuestas) {
    var alts = respuestas.split("|").map(limpiaEn);
    return oidos.some(function (o) { var t = limpiaEn(o); return alts.some(function (a) { return t.indexOf(a) >= 0; }); });
  }
  var PIDE_HABLA = {
    "Palabras": "¿Qué es? Dilo en inglés. Ejemplo: dog.",
    "Colores": "Di el color y lo que es. Ejemplo: a red apple.",
    "Acciones": "¿Qué está haciendo? Dilo con -ing. Ejemplo: swimming."
  };
  function hablaGana() {
    var niveles = Object.keys(D.habla || {}), st = hablaEstado, m = materia("Inglés");
    if (niveles.indexOf(st.nivel) < 0) st.nivel = niveles[0];
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var lista = mezcla((D.habla || {})[st.nivel] || []).slice(0, 8), n = 0, estrellas = 0, escritas = 0;
    function ronda() {
      var sin = RAVoz.sinMic();
      cabecera("Habla y gana", "Mira la imagen y " + (sin ? "escríbela en inglés." : "dila en inglés con el micrófono.") + " Tienes 3 intentos; si aciertas al primero ganas 3 estrellas.");
      panel.appendChild(chips(niveles, st.nivel, function (x) { st.nivel = x; hablaGana(); }));
      if (!n) panel.appendChild(RAVoz.notaMic());
      var caja = el("div", "quiz habla"); tema(caja, m); panel.appendChild(caja);
      if (n >= lista.length) return final(caja);
      var w = lista[n], resp = w[1], principal = resp.split("|")[0], intento = 0, ayuda = false, listo = false;
      caja.appendChild(el("p", "quiz-avance", "Imagen " + (n + 1) + " de " + lista.length + " · ⭐ " + estrellas));
      var fig = el("div", "habla-fig"); fig.appendChild(H.imagen ? H.imagen(w[0], "habla-img") : el("span", "habla-img", w[0].alt)); caja.appendChild(fig);
      caja.appendChild(el("p", "habla-pide", (PIDE_HABLA[st.nivel] || "¿Qué ves? Dilo en inglés.").replace(/\bDi(lo)?\b/, function (x, lo) { return sin ? (lo ? "Escríbelo" : "Escribe") : x; })));
      var vidas = el("p", "habla-vidas"); caja.appendChild(vidas);
      var estado = el("p", "habla-estado", sin ? "Escribe la respuesta en inglés." : "Toca el micrófono y habla."); caja.appendChild(estado);
      var oido = el("p", "habla-oido"); caja.appendChild(oido);
      var acciones = el("div", "fila-botones"); caja.appendChild(acciones);
      function pintaVidas() { vidas.textContent = (sin ? "✏️" : "🎤").repeat(3 - intento) + "·".repeat(intento); }
      pintaVidas();
      var mic = null, form = null;
      if (!sin) {
        mic = el("button", "habla-mic", "🎤"); mic.type = "button"; mic.setAttribute("aria-label", "Hablar");
        caja.insertBefore(mic, estado);
        mic.onclick = escucha;
      }
      // Escribir en lugar de hablar: por elección, por ajuste o porque el navegador negó el micrófono.
      function aEscribir(aviso) {
        sin = true; if (mic) mic.hidden = true; bMic.remove();
        form = el("form", "escribe"); var inp = el("input"); inp.placeholder = "Escribe en inglés"; inp.lang = "en"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocorrect", "off"); inp.setAttribute("aria-label", "Tu respuesta en inglés"); inp.setAttribute("autocapitalize", "none");
        var b = el("button", "boton", "Revisar"); b.type = "submit"; form.appendChild(inp); form.appendChild(b); caja.insertBefore(form, estado);
        form.onsubmit = function (e) { e.preventDefault(); if (inp.value.trim()) revisa([inp.value]); inp.value = ""; };
        pintaVidas(); estado.textContent = aviso || "Escribe la respuesta en inglés.";
      }
      var bAyuda = boton("💡 Ayuda", "boton-claro", function () { ayuda = true; bAyuda.hidden = true; caja.insertBefore(el("p", "pal-pista", "En español: " + w[2]), oido); });
      var bSalta = boton("Saltar", "boton-claro", function () { if (!listo) termina(false); });
      acciones.appendChild(bAyuda); acciones.appendChild(bSalta);
      var bMic = RAVoz.botonMic(function () { if (rec) try { rec.abort(); } catch (e) {} if (sin) ronda(); else aEscribir(); });
      acciones.appendChild(bMic);
      if (sin) aEscribir();
      var rec = null;
      function escucha() {
        if (listo || rec) return;
        try { rec = new SR(); } catch (e) { estado.textContent = "No se pudo usar el micrófono."; return; }
        rec.lang = "en-US"; rec.maxAlternatives = 5; rec.interimResults = false; rec.continuous = false;
        var oyo = false;
        mic.classList.add("escuchando"); estado.textContent = "Te escucho… di la palabra en inglés.";
        rec.onresult = function (e) {
          oyo = true; var alts = [];
          for (var k = 0; k < e.results[0].length; k++) alts.push(e.results[0][k].transcript);
          revisa(alts);
        };
        rec.onerror = function (e) {
          if (listo || sin || !caja.isConnected) return;
          if (RAVoz.negado(e.error)) return aEscribir(RAVoz.errorMic(e.error) + " Escribe la respuesta.");
          estado.textContent = RAVoz.errorMic(e.error);
        };
        rec.onend = function () { rec = null; mic.classList.remove("escuchando"); if (!oyo && !listo && /Te escucho/.test(estado.textContent)) estado.textContent = "No te escuché. Toca el micrófono otra vez."; };
        try { rec.start(); } catch (e) { rec = null; mic.classList.remove("escuchando"); }
      }
      function revisa(alts) {
        if (listo) return;
        oido.textContent = (sin ? "Escribiste: «" : "Escuché: «") + alts[0] + "»";
        if (hablaOk(alts, resp)) return termina(true);
        if (w[3] && hablaOk(alts, w[3])) return termina(true, true);
        intento++; pintaVidas();
        sonido(200, 0.15, "triangle", 0.05);
        if (intento >= 3) return termina(false);
        estado.textContent = "Casi. Te quedan " + (3 - intento) + (3 - intento === 1 ? " intento." : " intentos.");
      }
      function termina(ok, aMedias) {
        listo = true; if (sin) escritas++; if (mic) mic.disabled = true; if (form) form.hidden = true; acciones.innerHTML = "";
        var e = ok ? Math.max(1, 3 - intento - (ayuda ? 1 : 0) - (aMedias ? 1 : 0)) : 0; estrellas += e;
        estado.textContent = ok ? (aMedias ? "¡Bien! Para ganar todas, di también " + (st.nivel === "Colores" ? "el color" : "la acción") + ". " : "¡Muy bien! ") + "⭐".repeat(e) : "Se dice: " + principal;
        estado.className = "habla-estado " + (ok ? "ok" : "mal");
        if (ok) { sonido(880, 0.18, "sine", 0.08); if (intento === 0 && !ayuda) fiesta(); }
        if (ok && principal) caja.insertBefore(el("p", "nota-reco", "Respuesta: " + principal.replace(/\|.*/, "") + " (" + w[2] + ")"), acciones);
        acciones.appendChild(boton("🔊 Oír", "boton-claro", function () { habla(principal, 0.85); }));
        acciones.appendChild(boton(n + 1 < lista.length ? "Siguiente →" : "Ver resultado", "boton", function () { n++; ronda(); }));
      }
    }
    function final(caja) {
      var max = lista.length * 3;
      caja.appendChild(el("p", "quiz-puntos", "⭐ " + estrellas + " / " + max));
      var r = lee("habla-record", {}), antes = r[st.nivel] || 0;
      if (estrellas > antes) { r[st.nivel] = estrellas; guarda("habla-record", r); caja.appendChild(el("p", "racha", "🏆 ¡Nuevo récord en " + st.nivel + "!")); }
      else caja.appendChild(el("p", "racha", "🏆 Récord en " + st.nivel + ": " + antes + " estrellas"));
      if (estrellas >= max * 0.8) fiesta();
      constancia(caja, "Habla y gana (" + st.nivel + ")", "Inglés", estrellas + " de " + max + " estrellas" + (escritas ? " (" + escritas + " de " + lista.length + " escritas)" : ""), estrellas);
      caja.appendChild(boton("Jugar otra vez", "boton", hablaGana));
    }
    ronda();
  }

  // ======================================================================
  // Pictionary científico en sala (salas/<CÓDIGO>, tipo "dibuja").
  // Uno dibuja en su celular y los demás adivinan desde el suyo. El creador de la sala controla los turnos.
  // ======================================================================
  var dibEstado = { materia: MATERIAS[0].n, rondas: "Todos", dur: 80 };
  var COLORES = ["#1f2430", "#e03131", "#1c7ed6", "#2b8a3e", "#f08c00", "#ffffff"];
  var GROSOR = [6, 14, 30];
  var ofusca = function (w) { try { return btoa(unescape(encodeURIComponent(w.split("").reverse().join("")))); } catch (e) { return ""; } };
  var desofusca = function (x) { try { return decodeURIComponent(escape(atob(x))).split("").reverse().join(""); } catch (e) { return ""; } };
  var normEs = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim().replace(/^(el|la|los|las|un|una|the|a|an) /, ""); };
  function dibujante(s) { return s.orden ? s.orden[s.r % s.orden.length] : null; }
  function puntosDib(s) {
    var js = s.j || {}, ac = s.ac || {}, t = {}, durMs = (s.dur || 80) * 1000;
    Object.keys(js).forEach(function (id) { t[id] = { id: id, n: js[id].n, pts: 0, ok: 0 }; });
    Object.keys(ac).forEach(function (rk) {
      var r = +rk.slice(1), quien = s.orden ? s.orden[r % s.orden.length] : null, a = ac[rk] || {};
      Object.keys(a).forEach(function (id) {
        if (!t[id] || a[id] == null) return;
        t[id].pts += 50 + Math.round(50 * Math.max(0, 1 - a[id] / durMs)); t[id].ok++;
        if (quien && t[quien]) t[quien].pts += 25;
      });
    });
    return Object.keys(t).map(function (k) { return t[k]; }).sort(function (a, b) { return b.pts - a.pts || a.n.localeCompare(b.n); });
  }
  function tablaDib(s, k) {
    var ol = el("ol", "trivia-top");
    puntosDib(s).slice(0, k).forEach(function (j) { var li = el("li"); li.appendChild(el("span", null, j.n)); li.appendChild(el("strong", null, j.pts + " pts")); ol.appendChild(li); });
    return ol;
  }
  // Letra base (sin acento; la ñ se queda) para descubrir letras como en el ahorcado.
  function baseL(c) { c = String(c).toLowerCase(); return c === "ñ" ? "ñ" : c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function patron(w, le, mostrarInicial) {
    le = le || {};
    return w.split(" ").map(function (p) { return p.split("").map(function (c, i) { var b = baseL(c); return le[b.toUpperCase()] || (mostrarInicial && i === 0) || !/[a-zñ]/.test(b) ? c.toUpperCase() : "_"; }).join(" "); }).join("   ");
  }
  // Chat de sala: corto, sin enlaces y sin groserías.
  var GROSERIA = /^(pendej|chingad|chingu|chinga|verga|cabron|culer|mamon|pinche|estupid|imbecil|mierd|ojete|fuck|shit|bitch|asshol|cunt|motherf)/;
  var GROSERIA_EXACTA = { puto: 1, puta: 1, putos: 1, putas: 1, joto: 1, jotos: 1, culo: 1, culos: 1, perra: 1, perras: 1, zorra: 1, zorras: 1, idiota: 1, idiotas: 1, marica: 1, maricon: 1, dick: 1 };
  function limpiaChat(t) {
    t = String(t || "").replace(/\s+/g, " ").trim().slice(0, 60);
    t = t.replace(/(https?:\/\/|www\.)\S*/gi, "[enlace]").replace(/\b[\w-]+\.(com|net|org|mx|io|gg|ly|me|tv|app|xyz|co|info|link)\b\S*/gi, "[enlace]");
    return t.split(" ").map(function (w) {
      var b = w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
      var b2 = w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
      return b && (GROSERIA.test(b) || GROSERIA.test(b2) || GROSERIA_EXACTA[b] || GROSERIA_EXACTA[b2]) ? "***" : w;
    }).join(" ");
  }
  function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; for (var j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
    return d[a.length][b.length];
  }
  function dice(t, w) { var a = normEs(t), b = normEs(w); return !!b && (a === b || (" " + a + " ").indexOf(" " + b + " ") >= 0); }
  function lienzo() {
    var c = el("canvas", "dib-lienzo"); c.width = c.height = 800;
    var ctx = c.getContext("2d");
    function pinta(trazos) {
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 800, 800);
      Object.keys(trazos || {}).sort().forEach(function (k) {
        var t = trazos[k]; if (!t || !t.p) return;
        var pts = t.p.split(" ").map(function (xy) { var a = xy.split(","); return [a[0] * 0.8, a[1] * 0.8]; });
        ctx.strokeStyle = t.c || "#1f2430"; ctx.lineWidth = (t.w || 6) * 0.8; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        if (pts.length === 1) ctx.lineTo(pts[0][0] + 0.1, pts[0][1]);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      });
    }
    pinta({});
    return { c: c, pinta: pinta };
  }

  function irDib(c) { if (location.hash === "#dibuja/" + c) dibuja(c); else location.hash = "dibuja/" + c; }
  function dibuja(arg) {
    salirTrivia();
    cabecera("Pictionary científico", "Cada quien en su celular: uno dibuja un concepto y los demás escriben qué es. Gana quien adivine más rápido.");
    var caja = el("div", "quiz trivia"); panel.appendChild(caja);
    if (!configFirebase() && !local && !window.RANube) { caja.appendChild(el("p", "quiz-explica", "Muy pronto: falta conectar la base de datos de las salas.")); return; }
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (cod.length === 4) {
      caja.appendChild(el("p", null, "Conectando con la sala " + cod + "…"));
      conectar().then(function (N) {
        return N.sala(cod).leer().then(function (s) {
          if (!caja.isConnected) return;
          if (s && s.tipo === "dibuja" && s.j && s.j[N.uid]) salaDib(N, cod); else formulario();
        });
      }).catch(formulario);
    } else formulario();
    function formulario() {
      if (!caja.isConnected) return;
      caja.innerHTML = "";
      caja.appendChild(el("p", "papa-etiqueta", "Entrar a una sala"));
      var f = el("form", "trivia-entrar");
      var inN = el("input"); inN.maxLength = 20; inN.placeholder = "Tu nombre"; inN.value = lee("cartas-nombre", ""); inN.autocomplete = "off";
      var inC = el("input"); inC.maxLength = 4; inC.placeholder = "Código"; inC.setAttribute("autocapitalize", "characters"); inC.autocomplete = "off"; inC.className = "trivia-cod"; inC.value = cod;
      var b = el("button", "boton", "Entrar"); b.type = "submit";
      f.appendChild(inN); f.appendChild(inC); f.appendChild(b); caja.appendChild(f);
      var msg = el("p", "quiz-explica"); caja.appendChild(msg);
      f.onsubmit = function (e) {
        e.preventDefault();
        var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (!n) return inN.focus(); if (c.length !== 4) return inC.focus();
        b.disabled = true; msg.textContent = "Buscando la sala…"; msg.className = "quiz-explica"; guarda("cartas-nombre", n);
        conectar().then(function (N) {
          var sala = N.sala(c);
          return sala.leer().then(function (s) {
            if (!s || s.tipo !== "dibuja") throw new Error("No encontré un Pictionary con el código " + c + ".");
            if (s.fase === "fin") throw new Error("Ese Pictionary ya terminó.");
            return ((s.j || {})[N.uid] ? Promise.resolve() : sala.poner("j/" + N.uid, { n: n, t: Date.now() })).then(function () { irDib(c); });
          });
        }).catch(function (err) { b.disabled = false; msg.textContent = err && /Pictionary/.test(err.message || "") ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      };
      // Crear sala
      var st = dibEstado;
      var crea = el("div", "trivia-crear"); caja.appendChild(crea);
      crea.appendChild(el("p", "papa-etiqueta", "Crear una sala"));
      crea.appendChild(chipsMaterias(st.materia, function (x) { st.materia = x; formulario(); }));
      crea.appendChild(el("p", "nota-reco", "Turnos para dibujar"));
      crea.appendChild(chips(["5", "10", "Todos"], st.rondas, function (x) { st.rondas = x; formulario(); }));
      crea.appendChild(el("p", "nota-reco", "Segundos por dibujo"));
      crea.appendChild(chips(["60", "80", "100"], String(st.dur), function (x) { st.dur = +x; formulario(); }));
      var bc = boton("Crear sala", "boton", function () {
        var n = inN.value.trim(); if (!n) { inN.focus(); msg.textContent = "Escribe tu nombre para crear la sala."; msg.className = "quiz-explica mal"; return; }
        guarda("cartas-nombre", n); bc.disabled = true;
        conectar().then(function (N) {
          var intento = 0;
          (function prueba() {
            var c = ""; for (var i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
            var sala = N.sala(c);
            sala.leer().then(function (s) {
              if (s && intento++ < 5) return prueba();
              var j = {}; j[N.uid] = { n: n, t: Date.now() };
              return sala.crear({ tipo: "dibuja", host: N.uid, creado: Date.now(), materia: st.materia, dur: st.dur, rondas: st.rondas === "Todos" ? -1 : +st.rondas, fase: "espera", r: -1, j: j }).then(function () { irDib(c); });
            }).catch(function () { bc.disabled = false; msg.textContent = "No se pudo crear la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
          })();
        }).catch(function () { bc.disabled = false; msg.textContent = "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      });
      crea.appendChild(bc);
    }
  }

  function salaDib(N, c) {
    salirTrivia();
    var sala = N.sala(c), yo = N.uid, vista = null, reloj = null, ui = {}, cierreAuto = null, constanciaHecha = false, sAct = null, ultimoMsg = 0, firmaChat = "";
    cabecera("Pictionary · Sala " + c, null);
    var caja = el("div", "quiz trivia dib"); panel.appendChild(caja);
    var quitar = sala.escuchar(function (s) {
      if (!s) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "La sala ya no existe.")); return; }
      pinta(s);
    });
    quitarTrivia = function () { quitar(); if (reloj) clearInterval(reloj); if (cierreAuto) clearTimeout(cierreAuto); };
    function cambia(fn) { return sala.transaccion(function (s) { if (!s) return s; fn(s); return s; }); }
    function siguiente(s0) {
      cambia(function (s) {
        if (s.r !== s0.r) return;
        if (s.r + 1 >= s.total) { s.fase = "fin"; return; }
        s.r++; s.fase = "elige"; s.t = null; s.g = null; s.w = null; s.len = null; s.le = null;
        // El chat guarda solo los últimos 40 mensajes.
        var ks = Object.keys(s.chat || {}).sort(); if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(function (k) { delete s.chat[k]; });
      });
    }
    function cierraTurno(r) { cambia(function (s) { if (s.r === r && (s.fase === "dibuja" || s.fase === "elige")) s.fase = "revela"; }); }
    function pinta(s) {
      sAct = s;
      var esHost = s.host === yo, quien = dibujante(s), dibujo = quien === yo, js = s.j || {};
      if (!js[yo]) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "Ya no estás en esta sala.")); return; }
      var clave = s.fase + ":" + s.r;
      if (clave !== vista) {
        vista = clave; caja.innerHTML = ""; ui = {}; firmaChat = ""; if (reloj) { clearInterval(reloj); reloj = null; } if (cierreAuto) { clearTimeout(cierreAuto); cierreAuto = null; }
        construye(s, esHost, quien, dibujo);
        if (s.fase !== "fin") chat(esHost);
      }
      actualiza(s, esHost, quien, dibujo);
      if (s.fase !== "fin") pintaChat(s, esHost, quien, dibujo);
    }
    function nombre(s, id) { return ((s.j || {})[id] || {}).n || "Alguien"; }
    function construye(s, esHost, quien, dibujo) {
      var js = s.j || {}, ids = Object.keys(js);
      if (s.fase === "espera") {
        caja.appendChild(el("p", "papa-etiqueta", s.materia + " · " + s.dur + " s por dibujo"));
        caja.appendChild(el("p", null, "Entren a Juegos → Pictionary científico con este código:"));
        caja.appendChild(el("p", "cartas-codigo", c));
        ui.cuantos = el("p", "papa-etiqueta"); caja.appendChild(ui.cuantos);
        ui.nombres = el("div", "trivia-nombres"); caja.appendChild(ui.nombres);
        if (esHost) {
          ui.empezar = boton("Empezar", "boton", function () {
            cambia(function (x) {
              if (x.fase !== "espera") return;
              var js2 = x.j || {};
              x.orden = mezcla(Object.keys(js2));
              x.total = x.rondas > 0 ? x.rondas : x.orden.length;
              x.r = 0; x.fase = "elige"; x.usadas = [];
            });
          });
          caja.appendChild(ui.empezar);
          caja.appendChild(el("p", "nota-reco", "Se necesitan al menos 2 personas. Tú también juegas."));
        } else caja.appendChild(el("div", "trivia-espera"));
        return;
      }
      if (s.fase === "elige") {
        caja.appendChild(el("p", "quiz-avance", "Turno " + (s.r + 1) + " de " + s.total));
        if (dibujo) {
          caja.appendChild(el("p", "trivia-grande", "¡Te toca dibujar!"));
          caja.appendChild(el("p", null, "Elige una palabra. Nadie más la ve."));
          var banco = ((D.dibuja || {})[s.materia] || []).filter(function (w) { return (s.usadas || []).indexOf(w) < 0; });
          if (banco.length < 3) banco = (D.dibuja || {})[s.materia] || [];
          var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
          mezcla(banco).slice(0, 3).forEach(function (w) {
            var b = el("button", "opcion dib-palabra", w);
            b.onclick = function () {
              ops.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
              cambia(function (x) {
                if (x.fase !== "elige" || x.r !== s.r) return;
                x.w = ofusca(w); x.len = w.length; x.fase = "dibuja"; x.inicio = Date.now(); x.t = null; x.g = null; x.le = null;
                x.usadas = (x.usadas || []).concat([w]);
              });
            };
            ops.appendChild(b);
          });
        } else {
          caja.appendChild(el("p", "trivia-grande", "✏️ " + nombre(s, quien) + " está eligiendo qué dibujar…"));
          caja.appendChild(el("div", "trivia-espera"));
        }
        if (esHost && !dibujo) caja.appendChild(boton("Saltar este turno", "boton-claro", function () { cierraTurno(s.r); }));
        return;
      }
      if (s.fase === "dibuja") {
        var palabra = desofusca(s.w || "");
        ui.cab = el("div", "dib-cab"); caja.appendChild(ui.cab);
        ui.reloj = el("span", "dib-reloj"); ui.cab.appendChild(ui.reloj);
        ui.quien = el("span", null, dibujo ? "Dibuja: " : "✏️ " + nombre(s, quien)); ui.cab.appendChild(ui.quien);
        if (dibujo) ui.quien.appendChild(el("strong", "dib-secreta", palabra));
        ui.patron = el("p", "dib-patron"); caja.appendChild(ui.patron);
        if (dibujo) ui.patron.title = "Así ven la palabra los demás";
        var L = lienzo(); ui.L = L; caja.appendChild(L.c);
        if (dibujo) herramientas(s, L);
        ui.t0 = Date.now();
        var fin = ui.t0 + s.dur * 1000, r = s.r;
        var tick = function () {
          var resta = fin - Date.now(), seg = Math.max(0, Math.ceil(resta / 1000));
          ui.reloj.textContent = "⏱ " + seg;
          ui.reloj.classList.toggle("urgente", seg <= 10);
          ui.patron.textContent = patron(palabra, (sAct || s).le, resta < s.dur * 500);
          if (resta <= 0) { clearInterval(reloj); reloj = null; ui.finTurno = true; if (esHost) cierraTurno(r); }
        };
        reloj = setInterval(tick, 250); tick();
        if (esHost) caja.appendChild(boton("Terminar turno", "boton-claro", function () { cierraTurno(r); }));
        return;
      }
      if (s.fase === "revela") {
        var pal = desofusca(s.w || "");
        caja.appendChild(el("p", "quiz-avance", "Turno " + (s.r + 1) + " de " + s.total));
        caja.appendChild(el("p", "trivia-grande", pal ? "Era: " + pal : "Turno saltado"));
        var L2 = lienzo(); L2.pinta(s.t); caja.appendChild(L2.c); L2.c.classList.add("chico");
        var ac = (s.ac || {})["r" + s.r] || {}, quienes = Object.keys(ac);
        caja.appendChild(el("p", "papa-etiqueta", quienes.length ? "Adivinaron: " + quienes.map(function (id) { return nombre(s, id); }).join(", ") : "Nadie adivinó esta vez."));
        caja.appendChild(tablaDib(s, 5));
        if (esHost) {
          var ultimo = s.r + 1 >= s.total;
          caja.appendChild(boton(ultimo ? "Ver podio final 🏆" : "Siguiente turno →", "boton", function () { siguiente(s); }));
          caja.appendChild(el("p", "nota-reco", "Sigue solo en 10 segundos."));
          cierreAuto = setTimeout(function () { siguiente(s); }, 10000);
        } else caja.appendChild(el("p", "nota-reco", "Espera el siguiente turno…"));
        return;
      }
      if (s.fase === "fin") {
        var t = puntosDib(s), pos = -1; t.forEach(function (j, i) { if (j.id === yo) pos = i; });
        caja.appendChild(podio(t));
        caja.appendChild(el("p", "trivia-grande", "Quedaste en " + lugar(pos) + " lugar"));
        caja.appendChild(tablaDib(s, 100));
        fiesta();
        var mio = t[pos] || { pts: 0, ok: 0 };
        if (!constanciaHecha) { constanciaHecha = true; constancia(caja, "Pictionary científico", s.materia, lugar(pos) + " lugar de " + t.length + ", adivinó " + mio.ok + ", " + mio.pts + " puntos", mio.pts); }
        caja.appendChild(boton("Salir", "boton-claro", function () { location.hash = "dibuja"; }));
      }
    }
    function actualiza(s, esHost, quien, dibujo) {
      var js = s.j || {}, ids = Object.keys(js);
      if (s.fase === "espera") {
        ui.cuantos.textContent = ids.length + (ids.length === 1 ? " persona dentro" : " personas dentro");
        ui.nombres.innerHTML = ""; ids.forEach(function (id) { ui.nombres.appendChild(el("span", "trivia-nombre", js[id].n)); });
        if (ui.empezar) ui.empezar.disabled = ids.length < 2;
        return;
      }
      if (s.fase === "dibuja") {
        if (!dibujo && ui.L) ui.L.pinta(s.t);
        var ac = (s.ac || {})["r" + s.r] || {};
        if (ac[yo] != null && !dibujo && !ui.yaDije) { ui.yaDije = true; if (ui.aviso) { ui.aviso.textContent = "¡Adivinaste! Es «" + desofusca(s.w) + "». Ya no la escribas en el chat."; ui.aviso.className = "dib-aviso ok fuerte"; } }
        // Intentos que llegan de celulares con la versión anterior del juego: el anfitrión descubre sus letras.
        if (esHost && s.g) { var pal = desofusca(s.w || ""); Object.keys(s.g).forEach(function (k) { if (gHechos[k]) return; gHechos[k] = 1; if (pal && s.g[k] && s.g[k].x) descubre(s, pal, s.g[k].x); }); }
        var faltan = ids.filter(function (id) { return id !== quien && ac[id] == null; });
        if (esHost && ids.length > 1 && !faltan.length) cierraTurno(s.r);
      }
    }
    function chat(esHost) {
      var box = el("div", "dib-chat"); caja.appendChild(box);
      var cab = el("div", "dib-chat-cab"); box.appendChild(cab);
      cab.appendChild(el("span", "papa-etiqueta", "💬 Chat de la sala"));
      if (esHost) { ui.mute = boton("🔇 Silenciar", "dib-accion dib-mute", function () { cambia(function (x) { x.silencio = !x.silencio; }); }); cab.appendChild(ui.mute); }
      ui.lista = el("div", "dib-feed dib-lista"); box.appendChild(ui.lista);
      ui.form = el("form", "dib-adivina");
      ui.inp = el("input"); ui.inp.maxLength = 60; ui.inp.autocomplete = "off"; ui.inp.setAttribute("autocapitalize", "none"); ui.inp.spellcheck = false; ui.inp.setAttribute("enterkeyhint", "send");
      var b = el("button", "boton", "Enviar"); b.type = "submit"; ui.form.appendChild(ui.inp); ui.form.appendChild(b);
      box.appendChild(ui.form);
      ui.aviso = el("p", "dib-aviso"); box.appendChild(ui.aviso);
      box.appendChild(el("p", "nota-reco", "Sin enlaces ni groserías. Máximo 60 letras."));
      ui.form.onsubmit = function (e) { e.preventDefault(); mensaje(ui.inp.value); };
    }
    function letrasDe(palabra) { var hay = {}; palabra.split("").forEach(function (ch) { var bb = baseL(ch); if (/[a-zñ]/.test(bb)) hay[bb.toUpperCase()] = 1; }); return Object.keys(hay); }
    // Como en el ahorcado. Para no regalar la palabra: cada intento descubre hasta 2 letras y nunca más de la mitad.
    function descubre(s, palabra, t) {
      var hay = letrasDe(palabra), le = s.le = s.le || {}, nuevas = 0;
      var tope = Math.max(1, Math.floor(hay.length / 2)) - Object.keys(le).length;
      String(t).split("").forEach(function (ch) { var L = baseL(ch).toUpperCase(); if (hay.indexOf(L) >= 0 && !le[L] && nuevas < 2 && nuevas < tope) { le[L] = true; nuevas++; sala.poner("le/" + L, true); } });
      return nuevas;
    }
    var gHechos = {};
    function avisa(t, cls) { if (!ui.aviso) return; ui.aviso.textContent = t; ui.aviso.className = "dib-aviso" + (cls ? " " + cls : ""); }
    function mensaje(txt) {
      var s = sAct, t = String(txt || "").trim(); if (!s || !t) return;
      var esHost = s.host === yo, dibujo = dibujante(s) === yo;
      var palabra = s.fase === "dibuja" && !ui.finTurno ? desofusca(s.w || "") : "";
      var acerte = ((s.ac || {})["r" + s.r] || {})[yo] != null;
      var adivina = !!palabra && !dibujo && !acerte;
      if (adivina && dice(t, palabra)) {
        ui.inp.value = ""; ui.yaDije = true;
        sonido(880, 0.2, "sine", 0.08);
        avisa("¡Adivinaste! Es «" + palabra + "». Ya no la escribas en el chat.", "ok fuerte");
        sala.poner("ac/r" + s.r + "/" + yo, Math.min(Date.now() - ui.t0, s.dur * 1000));
        return;
      }
      if (palabra && !adivina && dice(t, palabra)) { avisa("No escribas la palabra: los demás todavía están adivinando.", "mal"); return; }
      if (Date.now() - ultimoMsg < 2000) { avisa("Espera un segundo antes de mandar otro mensaje."); return; }
      if (adivina && normEs(palabra).length >= 4 && distancia(normEs(t), normEs(palabra)) === 1) {
        ui.inp.value = ""; ultimoMsg = Date.now(); sonido(600, 0.1, "sine", 0.05);
        avisa("¡Casi! Revisa cómo se escribe.", "ok"); return;
      }
      ui.inp.value = ""; ultimoMsg = Date.now();
      if (adivina) {
        sonido(300, 0.06, "sine", 0.04);
        // Como en el ahorcado: las letras del intento que están en la palabra se quedan descubiertas para todos.
        if (t.length <= palabra.length + 2) {
          var nuevas = descubre(s, palabra, t), tope = nuevas;
          if (!nuevas) tope = Math.max(1, Math.floor(letrasDe(palabra).length / 2)) - Object.keys(s.le || {}).length;
          avisa(nuevas ? "No es, pero descubriste " + nuevas + (nuevas === 1 ? " letra." : " letras.") : tope <= 0 ? "No es. Ya no hay más pistas: ¡fíjate en el dibujo!" : "No es. Intenta otra vez.");
        } else avisa("No es. Escribe solo la palabra para descubrir letras.");
      }
      if (s.silencio && !esHost) { if (!adivina) avisa("El anfitrión silenció el chat."); return; }
      if (!adivina) avisa("");
      sala.poner("chat/" + Date.now().toString(36) + yo.slice(0, 4), { n: nombre(s, yo), x: limpiaChat(t) });
    }
    function pintaChat(s, esHost, quien, dibujo) {
      if (!ui.lista) return;
      var ch = s.chat || {}, items = Object.keys(ch).map(function (k) { return { k: k, n: ch[k].n, x: ch[k].x, mio: k.slice(-4) === yo.slice(0, 4) }; });
      if ((s.fase === "dibuja" || s.fase === "revela") && s.inicio) {
        var ac = (s.ac || {})["r" + s.r] || {};
        Object.keys(ac).forEach(function (id) { items.push({ k: (s.inicio + ac[id]).toString(36) + "~", n: nombre(s, id), ok: true }); });
      }
      items.sort(function (a, b) { return a.k < b.k ? -1 : 1; });
      items = items.slice(-30);
      var firma = items.map(function (i) { return i.k; }).join() + (s.silencio ? "!" : "");
      if (firma !== firmaChat) {
        firmaChat = firma;
        var abajo = ui.lista.scrollHeight - ui.lista.scrollTop - ui.lista.clientHeight < 40;
        ui.lista.innerHTML = "";
        if (!items.length) ui.lista.appendChild(el("p", "vacio", "Aún no hay mensajes."));
        items.forEach(function (it) {
          if (it.ok) { ui.lista.appendChild(el("p", "ok", "✓ " + it.n + " adivinó")); return; }
          var pp = el("p", it.mio ? "mio" : null); pp.appendChild(el("strong", null, it.n + ": ")); pp.appendChild(document.createTextNode(limpiaChat(it.x))); ui.lista.appendChild(pp);
        });
        if (s.silencio) ui.lista.appendChild(el("p", "vacio", "🔇 El anfitrión silenció el chat."));
        if (abajo || !ui.bajado) { ui.lista.scrollTop = ui.lista.scrollHeight; ui.bajado = true; }
      }
      if (ui.mute) ui.mute.textContent = s.silencio ? "🔊 Activar chat" : "🔇 Silenciar";
      var adivina = s.fase === "dibuja" && !dibujo && !ui.finTurno && ((s.ac || {})["r" + s.r] || {})[yo] == null;
      ui.inp.placeholder = adivina ? "¿Qué es? Escribe tu respuesta" : (s.silencio && !esHost ? "Chat en silencio" : "Escribe un mensaje");
      ui.inp.disabled = !adivina && !!s.silencio && !esHost;
    }
    function herramientas(s, L) {
      var trazos = {}, n = 0, color = COLORES[0], grosor = GROSOR[0], actual = null, ultimoEnvio = 0, pend = null;
      if (s.t) { trazos = JSON.parse(JSON.stringify(s.t)); n = Object.keys(trazos).length; }
      L.pinta(trazos);
      var barra = el("div", "dib-herr"); caja.insertBefore(barra, L.c.nextSibling);
      COLORES.forEach(function (col) {
        var b = el("button", "dib-color" + (col === color ? " activo" : "")); b.type = "button"; b.style.background = col; b.title = col === "#ffffff" ? "Borrador" : "Color";
        if (col === "#ffffff") b.textContent = "🧽";
        b.onclick = function () { color = col; barra.querySelectorAll(".dib-color").forEach(function (x) { x.classList.remove("activo"); }); b.classList.add("activo"); };
        barra.appendChild(b);
      });
      GROSOR.forEach(function (g) {
        var b = el("button", "dib-grosor" + (g === grosor ? " activo" : "")); b.type = "button"; var p = el("i"); p.style.width = p.style.height = (g / 2 + 4) + "px"; b.appendChild(p);
        b.onclick = function () { grosor = g; barra.querySelectorAll(".dib-grosor").forEach(function (x) { x.classList.remove("activo"); }); b.classList.add("activo"); };
        barra.appendChild(b);
      });
      var und = boton("↶", "dib-accion", function () { var ks = Object.keys(trazos).sort(); if (!ks.length) return; var k = ks[ks.length - 1]; delete trazos[k]; L.pinta(trazos); sala.poner("t/" + k, null); });
      und.title = "Deshacer";
      var bor = boton("🗑️", "dib-accion", function () { trazos = {}; L.pinta(trazos); sala.poner("t", null); });
      bor.title = "Borrar todo";
      barra.appendChild(und); barra.appendChild(bor);
      function punto(e) { var r = L.c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 1000)]; }
      function envia(k) { ultimoEnvio = Date.now(); if (trazos[k]) sala.poner("t/" + k, trazos[k]); }
      L.c.addEventListener("pointerdown", function (e) {
        e.preventDefault(); try { L.c.setPointerCapture(e.pointerId); } catch (er) {}
        var k = "s" + ("000" + (n++)).slice(-4), p = punto(e);
        actual = { k: k, pts: [p] }; trazos[k] = { c: color, w: grosor, p: p.join(",") }; L.pinta(trazos);
      });
      L.c.addEventListener("pointermove", function (e) {
        if (!actual) return;
        var p = punto(e), u = actual.pts[actual.pts.length - 1];
        if (Math.abs(p[0] - u[0]) + Math.abs(p[1] - u[1]) < 6) return;
        actual.pts.push(p); trazos[actual.k].p += " " + p.join(","); L.pinta(trazos);
        if (Date.now() - ultimoEnvio > 250) envia(actual.k);
        else if (!pend) { var k = actual.k; pend = setTimeout(function () { pend = null; envia(k); }, 260); }
      });
      var suelta = function () { if (!actual) return; var k = actual.k; actual = null; envia(k); };
      L.c.addEventListener("pointerup", suelta); L.c.addEventListener("pointercancel", suelta);
    }
  }

  H.juegos.ahorcado = ahorcado;
  H.juegos.ecuacion = ecuacion;
  H.juegos.clasifica = clasifica;
  H.juegos.dictado = dictado;
  H.juegos.trivia = trivia;
  // Salas compartidas con estaticos/juegos-arcade.js (carrera en vivo).
  H.habla = habla; H.limpiaChat = limpiaChat;
  H.conectar = conectar; H.hayNube = function () { return !!(configFirebase() || local || window.RANube); }; H.LETRAS = LETRAS;
  if (H.fijaNivel) H.fijaNivel.vof = function (n) { vofEstado.nivel = n; };
  if (H.fijaMateria) H.fijaMateria.vof = function (m) { vofEstado.materia = m; };
  H.juegos.vof = vof;
  H.juegos.habla = hablaGana;
  H.juegos.dibuja = dibuja;
};
