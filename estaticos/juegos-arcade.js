// Juegos de acción con preguntas: Gallina al otro lado, Escuadrón del saber,
// Defensa de la Tierra, Pesca de conceptos, Carrera de autos (en vivo por sala)
// Ruleta del saber (solo o contra otra persona) y Corre, liebre (carrera sin fin de 3 carriles). Usan el banco de "retos" y de "vof" de cada materia.
// juegos.js llama a RAJuegosArcade con sus herramientas, igual que RAJuegosExtra.
window.RAJuegosArcade = function (H) {
  // Ir a una sala; si la dirección ya era esa (entró con el enlace), no hay hashchange y se fuerza.
  function vaHash(h) { if (location.hash === "#" + h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; }
  var D = H.D, el = H.el, panel = H.panel, MATERIAS = H.MATERIAS;
  var cabecera = H.cabecera, tema = H.tema, mezcla = H.mezcla, fiesta = H.fiesta, lee = H.lee, guarda = H.guarda;
  var sonido = H.sonido || function () {}, efecto = H.efecto || function () {}, logro = H.logro || function () {};
  function materia(n) { for (var i = 0; i < MATERIAS.length; i++) if (MATERIAS[i].n === n) return MATERIAS[i]; return MATERIAS[0]; }
  function constancia(cont, juego, mat, resultado, puntos, op) { if (typeof H.constancia === "function") H.constancia(cont, juego, mat, resultado, puntos, op); }
  function chipsNivel(actual, alElegir, detalle) { return H.chipsNivel ? H.chipsNivel(actual, alElegir, detalle) : el("span"); }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  // ---------- Banco de preguntas ----------
  // Los retos de Biología y Ciencias cuentan como Ecología y medio ambiente.
  var ALIAS = { "Biología": "Ecología y medio ambiente", "Ciencias": "Ecología y medio ambiente" };
  function banco(mat, op) {
    op = op || {};
    var out = [];
    (D.retos || []).forEach(function (r) {
      if ((ALIAS[r.materia] || r.materia) !== mat) return;
      r.preguntas.forEach(function (q) {
        if (op.max && q.opciones.some(function (o) { return String(o).length > op.max; })) return;
        out.push({ p: q.p, o: q.opciones.map(String), r: q.r, e: q.explica || "" });
      });
    });
    if (op.vof !== false) ((D.vof || {})[mat] || []).forEach(function (a) { out.push({ p: a[0], o: ["Verdadero", "Falso"], r: a[1] ? 0 : 1, e: a[2] || "", vf: true }); });
    return out;
  }
  // Prepara una pregunta: revuelve las opciones y, en fácil, quita una incorrecta.
  function prepara(q, nivel) {
    var idx = q.o.map(function (_, i) { return i; });
    if (!q.vf) {
      if (nivel === "facil" && idx.length > 3) { var malas = idx.filter(function (i) { return i !== q.r; }); idx.splice(idx.indexOf(malas[Math.floor(Math.random() * malas.length)]), 1); }
      idx = mezcla(idx);
    }
    return { p: q.p, o: idx.map(function (i) { return q.o[i]; }), r: idx.indexOf(q.r), e: q.e, vf: q.vf, orig: q };
  }
  // Fila de preguntas: sin repetir hasta agotar el banco (H.cola recuerda lo ya visto en este teléfono).
  function cola(lista) {
    if (H.cola) return H.cola(lista);
    var orden = mezcla(lista), i = 0;
    return function () { if (i >= orden.length) { orden = mezcla(lista); i = 0; } return orden[i++]; };
  }
  function listaRepaso(c, errores, mat) {
    if (!errores.length) return;
    // Cuaderno de errores del alumno (puntos.js).
    if (H.cuaderno) H.cuaderno(errores.map(function (q) { return { q: q.p, a: q.o[q.r], e: q.e || "", m: mat || "" }; }));
    // Primero se puede volver a intentar; la lista con las respuestas va cerrada para no decirlas antes.
    if (H.segunda) H.segunda(c, errores);
    var det = el("details", "para-repasar"); det.appendChild(el("summary", null, "Para repasar: ver las respuestas (" + Math.min(8, errores.length) + ")"));
    var ul = el("ul", "clas-errores");
    errores.slice(0, 8).forEach(function (q) { ul.appendChild(el("li", null, q.p + " → " + q.o[q.r] + (q.e ? ". " + q.e : ""))); });
    det.appendChild(ul); c.appendChild(det);
  }
  function record(clave, k, pts, c) {
    var r = lee(clave, {}), antes = r[k] || 0;
    if (pts > antes) { r[k] = pts; guarda(clave, r); c.appendChild(el("p", "racha", "🏆 ¡Nuevo récord!")); return true; }
    c.appendChild(el("p", "racha", "🏆 Récord: " + antes + " puntos"));
    return false;
  }
  function inicio(zona, m, titulo, texto, recClave, recK, alEmpezar) {
    zona.appendChild(el("p", "trivia-grande", titulo));
    zona.appendChild(el("p", null, texto));
    var rec = lee(recClave, {});
    if (rec[recK]) zona.appendChild(el("p", "racha", "🏆 Récord en " + m.corto + ": " + rec[recK] + " puntos"));
    zona.appendChild(boton("▶ ¡Empezar!", "boton vof-empezar", alEmpezar));
    H.notaCalma(zona);
  }

  // ======================================================================
  // Gallina al otro lado: cada respuesta correcta la hace cruzar una calle.
  // ======================================================================
  var GALLINA = '<svg viewBox="0 0 44 48" aria-hidden="true">' +
    '<path class="pata" d="M17 38 v7 m-3 0 h6 M26 38 v7 m-3 0 h6"/>' +
    '<path class="cola" d="M8 24 l-6 -8 l2 10 l-3 4z"/>' +
    '<ellipse class="cuerpo" cx="20" cy="28" rx="14" ry="12"/>' +
    '<path class="ala" d="M12 26 q8 -4 13 3 q-6 6 -13 -3z"/>' +
    '<circle class="cuerpo" cx="31" cy="15" r="8"/>' +
    '<path class="cresta" d="M27 8 q1 -6 4 -2 q2 -5 4 0 q3 -3 3 3 q-5 2 -11 -1z"/>' +
    '<path class="pico" d="M38 14 l6 2.5 l-6 2.5z"/>' +
    '<path class="barba" d="M36 19 q2 5 -1 6 q-2 -3 1 -6z"/>' +
    '<circle class="ojo" cx="33.5" cy="13.5" r="1.7"/></svg>';
  var COLORES_AUTO = ["#e03131", "#1c7ed6", "#f59f00", "#7048e8", "#0ca678", "#e64980", "#495057"];
  function autoSVG(color, camion) {
    if (!/^#[0-9a-f]{3,8}$/i.test(color)) color = "#e03131"; // el color puede venir de una sala: solo se acepta un color
    if (camion) return '<svg viewBox="0 0 80 32" aria-hidden="true"><rect x="2" y="4" width="52" height="22" rx="3" fill="' + color + '"/><rect x="54" y="9" width="22" height="17" rx="4" fill="#dee2e6"/><rect x="62" y="11" width="11" height="7" rx="2" fill="#a5d8ff"/><circle cx="16" cy="27" r="5" fill="#212529"/><circle cx="64" cy="27" r="5" fill="#212529"/><circle cx="16" cy="27" r="2" fill="#adb5bd"/><circle cx="64" cy="27" r="2" fill="#adb5bd"/></svg>';
    return '<svg viewBox="0 0 60 30" aria-hidden="true"><path d="M4 22 v-7 q0 -4 5 -4 h6 l7 -7 h17 l8 7 h5 q5 0 5 5 v6z" fill="' + color + '"/><path d="M24 6 h6 v6 h-12z M33 6 h5 l6 6 h-11z" fill="#d0ebff"/><rect x="51" y="14" width="4" height="3" rx="1" fill="#ffe066"/><circle cx="15" cy="23" r="5" fill="#212529"/><circle cx="45" cy="23" r="5" fill="#212529"/><circle cx="15" cy="23" r="2" fill="#adb5bd"/><circle cx="45" cy="23" r="2" fill="#adb5bd"/></svg>';
  }
  var TRONCO = '<svg viewBox="0 0 90 22" aria-hidden="true"><rect x="1" y="2" width="88" height="18" rx="9" fill="#8d5a2b"/><path d="M12 7 h30 M50 14 h28 M20 15 h14" stroke="#6b4220" stroke-width="2" stroke-linecap="round"/><ellipse cx="80" cy="11" rx="6" ry="8" fill="#c8915a"/><ellipse cx="80" cy="11" rx="3" ry="4" fill="none" stroke="#8d5a2b"/></svg>';

  var galEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  var GAL_NIV = {
    facil: { calles: 6, seg: 25, vidas: 4, atras: false },
    medio: { calles: 8, seg: 18, vidas: 3, atras: false },
    dificil: { calles: 10, seg: 12, vidas: 3, atras: true }
  };
  function gallina() {
    var st = galEstado, m = materia(st.materia), N = GAL_NIV[st.nivel] || GAL_NIV.medio;
    var recK = st.materia + "|" + st.nivel + (H.calma() ? "|calma" : "");
    cabecera("Gallina al otro lado", "Ayuda a la gallina a llegar a la granja. Cada respuesta correcta la hace cruzar una calle.");
    panel.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; gallina(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; gallina(); }, { facil: GAL_NIV.facil.calles + " calles", medio: GAL_NIV.medio.calles + " calles", dificil: GAL_NIV.dificil.calles + " y si fallas retrocede" }));
    var preguntas = banco(st.materia);
    var zona = el("div", "quiz gal"); tema(zona, m); panel.appendChild(zona);
    if (!preguntas.length) { zona.appendChild(el("p", "aviso", "Todavía no hay preguntas de esta materia.")); return; }
    inicio(zona, m, "🐔 ¿Lista para cruzar?", (H.calma() ? "Sin reloj y con " : "Tienes " + N.seg + " segundos por pregunta y ") + N.vidas + " plumas. Si fallas, se asusta y pierde una pluma" + (N.atras ? " y regresa una calle." : "."), "gal-record", recK, jugar);

    function jugar() {
      zona.innerHTML = "";
      var sig = cola(preguntas), fila = 0, vidas = N.vidas, pts = 0, bien = 0, total = 0, errores = [], t0 = Date.now(), fin = false, calma = H.calma();
      var barra = el("div", "barra-juego"); tema(barra, m); zona.appendChild(barra);
      var bV = el("span"), bA = el("span"), bP = el("span"); barra.appendChild(bV); barra.appendChild(bA); barra.appendChild(bP);
      // Tablero: franjas seguras y calles (o río) alternadas, de abajo hacia arriba.
      var ventana = el("div", "gal-ventana"); zona.appendChild(ventana);
      var mundo = el("div", "gal-mundo"); ventana.appendChild(mundo);
      var ALTO_F = 34, ALTO_C = 46, pos = [], y = 0, carriles = [];
      for (var i = 0; i <= N.calles; i++) {
        var f = el("div", "gal-franja" + (i === 0 ? " salida" : i === N.calles ? " meta" : ""));
        f.style.bottom = y + "px"; f.style.height = ALTO_F + "px";
        if (i === 0) f.appendChild(el("span", "gal-letrero", "Salida"));
        if (i === N.calles) f.innerHTML = '<span class="gal-letrero">🏡 Granja · 🌽🌽🌽</span>';
        else if (i > 0) f.appendChild(el("span", "gal-flores", "✿   ❀      ✿    ❀   ✿"));
        mundo.appendChild(f); pos.push(y + 3); y += ALTO_F;
        if (i < N.calles) {
          var rio = (i % 3 === 2), c = el("div", "gal-calle" + (rio ? " rio" : ""));
          c.style.bottom = y + "px"; c.style.height = ALTO_C + "px";
          var izq = i % 2 === 1, vel = 4.5 + Math.random() * 3.5;
          for (var k = 0; k < (rio ? 2 : 3); k++) {
            var a = el("div", (rio ? "gal-tronco" : "gal-auto") + (izq ? " izq" : ""));
            a.innerHTML = rio ? TRONCO : autoSVG(COLORES_AUTO[Math.floor(Math.random() * COLORES_AUTO.length)], !rio && Math.random() < 0.25);
            a.style.animationDuration = vel + "s"; a.style.animationDelay = (-vel * k / (rio ? 2 : 3) - Math.random()) + "s";
            c.appendChild(a);
          }
          mundo.appendChild(c); carriles.push(c); y += ALTO_C;
        }
      }
      var altoMundo = y; mundo.style.height = altoMundo + "px";
      var gal = el("div", "gal-gallina"); gal.innerHTML = GALLINA; mundo.appendChild(gal);
      function camara() {
        var vh = ventana.clientHeight || 240;
        var off = Math.max(0, Math.min(altoMundo - vh, pos[fila] - vh * 0.3));
        mundo.style.transform = "translateY(" + off + "px)";
        gal.style.bottom = pos[fila] + "px";
      }
      camara();
      var tiempo = el("div", "vof-tiempo"); var relleno = el("i"); tiempo.appendChild(relleno); zona.appendChild(tiempo); tiempo.hidden = calma;
      var preg = el("p", "quiz-pregunta"); zona.appendChild(preg);
      var ops = el("div", "quiz-opciones"); zona.appendChild(ops);
      var fb = el("p", "quiz-explica"); zona.appendChild(fb);
      var q, limite, id, contestada;
      function pinta() {
        bV.textContent = "🪶".repeat(vidas) + (N.vidas - vidas > 0 ? "·".repeat(N.vidas - vidas) : "");
        bA.textContent = "🛣️ " + fila + "/" + N.calles;
        bP.textContent = pts + " pts";
      }
      function nueva() {
        if (fin) return;
        q = prepara(sig(), st.nivel); contestada = false;
        preg.textContent = q.p; ops.innerHTML = ""; fb.textContent = ""; fb.className = "quiz-explica";
        ops.className = "quiz-opciones" + (q.vf ? " dos" : "");
        q.o.forEach(function (o, i) { ops.appendChild(boton((i + 1) + ". " + o, "opcion", function () { responde(i, this); })); });
        limite = Date.now() + N.seg * 1000; pinta();
      }
      function responde(i, b) {
        if (contestada || fin) return;
        contestada = true; total++;
        var botones = ops.querySelectorAll("button");
        botones.forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
        if (i === q.r) {
          bien++; var resta = calma ? 0 : Math.max(0, (limite - Date.now()) / 1000);
          var gana = 10 + Math.round(resta / N.seg * 10); pts += gana;
          fb.textContent = "¡Bien! +" + gana; fb.className = "quiz-explica ok";
          salta(1);
          setTimeout(function () { if (fila >= N.calles) gana_(); else nueva(); }, 900);
        } else {
          if (b) b.classList.add("incorrecta");
          errores.push(q); susto();
          fb.textContent = (i < 0 ? "Se acabó el tiempo. " : "Casi. ") + "Era: " + q.o[q.r] + ". " + H.porque(q, i) + q.e; fb.className = "quiz-explica mal";
          if (vidas <= 0) { setTimeout(pierde, 1600); return; }
          var s = boton("Seguir →", "boton", function () { s.remove(); nueva(); }); zona.appendChild(s);
        }
        pinta();
      }
      function salta(d) {
        fila = Math.max(0, Math.min(N.calles, fila + d));
        gal.classList.remove("salta", "atras"); void gal.offsetWidth; gal.classList.add(d > 0 ? "salta" : "atras");
        sonido(d > 0 ? 520 : 300, 0.08, "square", 0.05); setTimeout(function () { sonido(d > 0 ? 780 : 220, 0.08, "square", 0.05); }, 90);
        camara();
      }
      function susto() {
        vidas--;
        // Pasa un auto frente a ella y sale volando una pluma.
        var c = carriles[Math.min(fila, carriles.length - 1)];
        if (c) { var z = el("div", "gal-auto zum"); z.innerHTML = autoSVG("#e03131"); c.appendChild(z); setTimeout(function () { z.remove(); }, 900); }
        sonido(440, 0.12, "sawtooth", 0.05); setTimeout(function () { sonido(440, 0.2, "sawtooth", 0.05); }, 160);
        gal.classList.remove("susto"); void gal.offsetWidth; gal.classList.add("susto");
        var p = el("span", "gal-pluma", "🪶"); p.style.bottom = (pos[fila] + 20) + "px"; mundo.appendChild(p); setTimeout(function () { p.remove(); }, 1300);
        if (navigator.vibrate) navigator.vibrate(80);
        if (N.atras && fila > 0) setTimeout(function () { salta(-1); }, 450);
      }
      id = setInterval(function () {
        if (!zona.isConnected) return clearInterval(id);
        if (fin || contestada || calma) return;
        var resta = limite - Date.now();
        relleno.style.width = Math.max(0, resta / (N.seg * 1000) * 100) + "%";
        tiempo.classList.toggle("urgente", resta < 4000);
        if (resta <= 0) responde(-1, null);
      }, 100);
      function tecla(e) {
        if (!zona.isConnected) return document.removeEventListener("keydown", tecla);
        var n = parseInt(e.key, 10); if (n >= 1 && q && n <= q.o.length) responde(n - 1, ops.children[n - 1]);
      }
      document.addEventListener("keydown", tecla);
      function cierra() { fin = true; clearInterval(id); document.removeEventListener("keydown", tecla); }
      function gana_() {
        cierra(); pts += vidas * 15;
        gal.classList.add("baila"); fiesta(); logro("gallina");
        setTimeout(function () { final(true); }, 1400);
      }
      function pierde() { cierra(); final(false); }
      function final(llego) {
        zona.innerHTML = "";
        var c = el("div", "fin-juego"); tema(c, m); zona.appendChild(c);
        c.appendChild(el("p", "trivia-grande", llego ? "🐔🏡 ¡Llegó a la granja!" : "🐔 Se quedó en la calle " + fila + " de " + N.calles));
        c.appendChild(el("p", "quiz-puntos", pts + " puntos"));
        c.appendChild(el("p", null, bien + " de " + total + " correctas · " + mmss((Date.now() - t0) / 1000) + " min" + (llego ? " · 🪶 " + vidas + " plumas de sobra" : "")));
        record("gal-record", recK, pts, c);
        listaRepaso(c, errores, m.n);
        constancia(c, "Gallina al otro lado", m.n, (llego ? "Cruzó las " + N.calles + " calles" : "Llegó a la calle " + fila + " de " + N.calles) + " (" + bien + " de " + total + " correctas)", pts, { calma: calma, cupon: { id: "gallina", gano: llego, dif: st.nivel === "dificil", bono: bien === total } });
        c.appendChild(boton("Jugar otra vez", "boton", jugar));
      }
      nueva();
    }
  }

  // ======================================================================
  // Escuadrón del saber: junta naves y derriba muros con números.
  // Cada nave dispara sola: más naves = más disparos por segundo y el número del muro baja más rápido.
  // Las cápsulas traen naves: al tocar una sale una pregunta. Bien = el doble, mal = nada, saltar = las de la cápsula.
  // Si el muro llega a la flota, choca y se lleva tantas naves como el número que le quedaba.
  // ======================================================================
  var escEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  // naves: con cuántas empiezas; hp0 y g: número del primer muro y cuánto crece cada muro; seg: lo que tarda el muro en bajar;
  // capsula: cada cuántos segundos cae una; a y b: rango de naves de la cápsula (crece con cada muro); minas: probabilidad de mina.
  var ESC_NIV = {
    facil: { naves: 6, muros: 5, hp0: 40, g: 2.0, seg: 20, capsula: 3, a: 2, b: 4, minas: 0 },
    medio: { naves: 5, muros: 6, hp0: 45, g: 2.2, seg: 17, capsula: 3, a: 2, b: 4, minas: 0 },
    dificil: { naves: 5, muros: 7, hp0: 40, g: 2.1, seg: 18, capsula: 3, a: 2, b: 4, minas: 0.22 }
  };
  function numero(n) { return Math.max(0, Math.ceil(n)).toLocaleString("es-MX"); }
  function escuadron() {
    var st = escEstado, m = materia(st.materia), N = ESC_NIV[st.nivel] || ESC_NIV.medio;
    var recK = st.materia + "|" + st.nivel + (H.calma() ? "|calma" : "");
    cabecera("Escuadrón del saber", "Junta naves y derriba los muros con números. Entre más naves tengas, más rápido disparas.");
    panel.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; escuadron(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; escuadron(); }, { facil: ESC_NIV.facil.muros + " muros", medio: ESC_NIV.medio.muros + " muros", dificil: ESC_NIV.dificil.muros + " muros y minas" }));
    var preguntas = banco(st.materia, { max: 60 });
    var zona = el("div", "quiz esc-zona esc2"); tema(zona, m); panel.appendChild(zona);
    if (!preguntas.length) { zona.appendChild(el("p", "aviso", "Todavía no hay preguntas de esta materia.")); return; }
    var muros = []; for (var k = 0; k < N.muros; k++) muros.push(Math.round(N.hp0 * Math.pow(N.g, k)));
    inicio(zona, m, "🚀 Escuadrón listo", "Empiezas con " + N.naves + " naves. Cada nave dispara sola: entre más naves, más rápido baja el número del muro. Mueve la flota con el dedo (o las flechas) para atrapar las cápsulas 🛸. Al tocar una sale una pregunta: si aciertas, te dan el doble de naves; si fallas, no te dan nada; si la saltas, te dan las de la cápsula. Si un muro llega a tu flota, choca y te quita tantas naves como su número." + (N.minas ? " Cuidado con las minas rojas: te quitan naves." : ""), "esc-record", recK, jugar);
    var lista = el("p", "esc-muros", "Muros: " + muros.map(numero).join(" · ")); zona.appendChild(lista);

    function jugar() {
      zona.innerHTML = "";
      var sig = cola(preguntas), naves = N.naves, maxNaves = naves, pts = 0, bien = 0, mal = 0, saltadas = 0, capsulas = 0, errores = [], t0 = Date.now(), calma = H.calma();
      var fin = false, pausa = false, preguntando = false, entre = 0;
      var campo = el("div", "esc-campo esc2-campo"); zona.appendChild(campo);
      var L = lienzo(campo, 1.35, 0.72), c = L.ctx;
      var hud = el("div", "esc-hud esc2-hud"); campo.appendChild(hud);
      var hM = el("span"), hN = el("span"), hP = el("span"); hud.appendChild(hM); hud.appendChild(hN); hud.appendChild(hP);
      var bPausa = boton("⏸", "lie-pausa esc2-pausa", function () { alterna(); }); bPausa.setAttribute("aria-label", "Pausa"); campo.appendChild(bPausa);
      var aviso = el("div", "esc-aviso"); campo.appendChild(aviso);
      var velo = el("div", "lie-velo"); velo.hidden = true; campo.appendChild(velo);
      // La pregunta va en una capa fija a pantalla completa (la misma de Corre, liebre).
      var capa = el("div", "lie-pregunta"); capa.hidden = true; tema(capa, m); capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); document.body.appendChild(capa);
      function quitaCapa() { if (capa.parentNode) capa.parentNode.removeChild(capa); document.documentElement.classList.remove("lie-modal"); window.removeEventListener("hashchange", quitaCapa); }
      window.addEventListener("hashchange", quitaCapa);
      var pie = el("div", "esc-pie esc2-pie"); zona.appendChild(pie);
      var bIzq = boton("◀", "esc-flecha"), bDer = boton("▶", "esc-flecha");
      bIzq.setAttribute("aria-label", "Mover a la izquierda"); bDer.setAttribute("aria-label", "Mover a la derecha");
      var info = el("span", "esc2-info"); pie.appendChild(bIzq); pie.appendChild(info); pie.appendChild(bDer);
      try { zona.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}

      // ----- Estado -----
      var flotaX = 0.5, meta = 0.5, mueve = 0, estrellas = [], cosas = [], balas = [], chispas = [], textos = [], escombros = [];
      var muro = null, nMuro = -1, proxCapsula = 1.2, emite = 0, golpe = 0, temblor = 0, ultimaX = 0.5, restas = 0, restaT = 0;
      for (var s = 0; s < 70; s++) estrellas.push({ x: Math.random(), y: Math.random(), v: 0.04 + Math.random() * 0.12 });
      function quieto() { return fin || pausa || preguntando; }
      function flotaY() { return L.H * 0.72; }
      function muroAlto() { return Math.max(46, L.H * 0.11); }
      function formacion() {
        var n = Math.min(naves, 48), cols = Math.min(Math.max(n, 1), 8), filas = Math.ceil(n / cols);
        var tam = Math.max(9, Math.min(18, L.W / 24) - Math.max(0, filas - 2) * 1.5), sx = tam * 1.2, out = [];
        for (var i = 0; i < n; i++) {
          var f = Math.floor(i / cols), enFila = Math.min(cols, n - f * cols), cc = i - f * cols;
          out.push({ x: (cc - (enFila - 1) / 2) * sx + (f % 2 ? sx / 4 : 0), y: f * tam * 0.8 });
        }
        return { pts: out, tam: tam, ancho: Math.max(1, cols) * sx, filas: filas };
      }
      function avisa(txt, cls, ms) { aviso.textContent = txt; aviso.className = "esc-aviso ver " + cls; clearTimeout(avisa.t); avisa.t = setTimeout(function () { aviso.className = "esc-aviso"; }, ms || 1200); }
      function flota(x, y, txt, color, grande) { textos.push({ x: x, y: y, txt: txt, c: color, vida: 1, g: grande }); }
      function explota(x, y, color, n, fuerza) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = (0.5 + Math.random()) * (fuerza || 3); chispas.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, c: color }); } }
      function pinta() {
        hM.textContent = "🧱 Muro " + Math.min(nMuro + 1, N.muros) + "/" + N.muros;
        hN.textContent = "🚀 " + numero(naves);
        hP.textContent = "★ " + numero(pts);
        info.textContent = "🔥 " + numero(naves) + " disparos/s";
      }

      // ----- Muros -----
      function nuevoMuro() {
        nMuro++;
        if (nMuro >= N.muros) return termina(true);
        muro = { hp: muros[nMuro], hp0: muros[nMuro], prog: 0 };
        entre = 0; proxCapsula = 1;
        avisa("🧱 Muro " + (nMuro + 1) + ": " + numero(muro.hp0), "ok", 1400);
        sonido(330, 0.15, "square", 0.04); setTimeout(function () { sonido(260, 0.2, "square", 0.04); }, 140);
        pinta();
      }
      function muroY() { var y0 = L.H * 0.1 + muroAlto(), y1 = flotaY() - 14; return y0 + (y1 - y0) * muro.prog; } // borde de abajo
      function derriba() {
        var y = muroY(), h = muroAlto();
        pts += muro.hp0; sonido(180, 0.4, "sawtooth", 0.06); setTimeout(function () { sonido(660, 0.15, "square", 0.05); }, 120);
        for (var i = 0; i < 26; i++) escombros.push({ x: Math.random() * L.W, y: y - Math.random() * h, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 120, w: 10 + Math.random() * 18, giro: Math.random() * 6, vg: (Math.random() - 0.5) * 8, vida: 1 });
        explota(L.W / 2, y - h / 2, "#d0bfff", 30, 5);
        temblor = 0.35; if (navigator.vibrate) navigator.vibrate(40);
        avisa("💥 ¡Muro derribado! +" + numero(muro.hp0), "ok", 1400); efecto("bien");
        muro = null; entre = 1.6; pinta();
      }
      function choca() {
        var resta = Math.ceil(muro.hp), y = flotaY();
        naves = Math.max(0, naves - resta);
        explota(flotaX * L.W, y, "#ff8787", 40, 5); temblor = 0.6; efecto("mal");
        sonido(110, 0.5, "sawtooth", 0.07); if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
        muro = null; pinta();
        if (naves <= 0) { avisa("💥 El muro chocó con tu flota", "mal", 1600); fin = true; setTimeout(function () { termina(false); }, 1500); return; }
        avisa("💥 El muro chocó: −" + numero(resta) + " naves", "mal", 1600);
        entre = 1.8;
      }

      // ----- Cápsulas y minas -----
      function soltar() {
        var lado; do { lado = 0.1 + Math.random() * 0.8; } while (Math.abs(lado - ultimaX) < 0.18);
        ultimaX = lado;
        var y0 = muro ? muroY() + 22 : L.H * 0.2;
        if (flotaY() - y0 < 90) return;
        var mina = N.minas && Math.random() < N.minas;
        var v = mina ? 2 + nMuro : N.a + nMuro + Math.floor(Math.random() * (N.b + nMuro + 1 - N.a));
        cosas.push({ x: lado, y: y0, vy: (flotaY() - y0) / 3.2, v: v, mina: mina, giro: 0 });
      }
      function atrapa(o) {
        var x = o.x * L.W;
        if (o.mina) {
          naves = Math.max(0, naves - o.v); explota(x, o.y, "#ff6b6b", 22, 4); flota(x, o.y, "−" + o.v, "#ff8787", true);
          sonido(140, 0.3, "sawtooth", 0.06); if (navigator.vibrate) navigator.vibrate(60); pinta();
          if (naves <= 0) { fin = true; avisa("💥 Te quedaste sin naves", "mal"); setTimeout(function () { termina(false); }, 1300); }
          return;
        }
        explota(x, o.y, "#63e6be", 16, 3); pregunta(o.v);
      }
      function pregunta(v) {
        preguntando = true; capsulas++; mueve = 0;
        var q = prepara(sig(), st.nivel);
        sonido(880, 0.12, "sine", 0.05);
        capa.innerHTML = ""; capa.hidden = false; capa.ops = []; capa.scrollTop = 0; document.documentElement.classList.add("lie-modal");
        var caja = el("div", "lie-caja"); capa.appendChild(caja);
        caja.appendChild(el("p", "lie-poder esc2-capsula", "🛸 Cápsula con " + v + " naves"));
        caja.appendChild(el("p", "esc2-reglas", "✓ Bien: +" + (v * 2) + " · ✗ Mal: +0 · ⏭ Saltar: +" + v));
        caja.appendChild(el("p", "lie-q", q.p));
        var ops = el("div", "quiz-opciones" + (q.o.length === 2 ? " dos" : "")); caja.appendChild(ops);
        var fbp = el("p", "quiz-explica"); caja.appendChild(fbp);
        var listo = false;
        q.o.forEach(function (o, i) { var b = boton((i + 1) + ". " + o, "opcion", function () { responde(i, b); }); ops.appendChild(b); capa.ops.push(b); });
        var bSalta = boton("Saltar pregunta (+" + v + " naves) ⏭", "boton-claro chico lie-saltar", function () { if (listo) return; listo = true; saltadas++; gana(v, "⏭ +" + v); cierra(); });
        caja.appendChild(bSalta); capa.saltar = bSalta;
        function responde(i, b) {
          if (listo) return; listo = true;
          capa.ops.forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
          bSalta.remove();
          if (i === q.r) {
            bien++; fbp.textContent = "✓ ¡Correcto! Ganas el doble: +" + (v * 2) + " naves." + (q.e ? " " + q.e : ""); fbp.className = "quiz-explica ok";
            gana(v * 2, "✓ +" + (v * 2)); setTimeout(cierra, 1300);
          } else {
            mal++; b.classList.add("incorrecta"); errores.push(q);
            fbp.textContent = "✗ La respuesta era: " + q.o[q.r] + "." + (q.e ? " " + q.e : "") + " Esta vez no ganas naves."; fbp.className = "quiz-explica mal";
            caja.appendChild(boton("Seguir ▶", "boton", cierra));
          }
        }
        function cierra() {
          capa.hidden = true; capa.innerHTML = ""; capa.ops = null; capa.saltar = null; document.documentElement.classList.remove("lie-modal");
          preguntando = false;
          if (!pausa && !fin) sigue();
        }
      }
      function gana(n, txt) {
        naves += n; maxNaves = Math.max(maxNaves, naves); pinta();
        flota(flotaX * L.W, flotaY() - 30, txt, "#b2f2bb", true);
        sonido(1000, 0.1, "sine", 0.05); setTimeout(function () { sonido(1320, 0.12, "sine", 0.05); }, 90);
      }

      // ----- Controles -----
      function apunta(e) { var r = L.cv.getBoundingClientRect(); meta = Math.max(0.06, Math.min(0.94, (e.clientX - r.left) / r.width)); }
      L.cv.addEventListener("pointerdown", function (e) { e.preventDefault(); apunta(e); try { L.cv.setPointerCapture(e.pointerId); } catch (er) {} });
      L.cv.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") apunta(e); });
      function mantener(b, d) {
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); mueve = d; });
        ["pointerup", "pointerleave", "pointercancel"].forEach(function (t) { b.addEventListener(t, function () { if (mueve === d) mueve = 0; }); });
        b.setAttribute("aria-label", d < 0 ? "Izquierda" : "Derecha");
        b.addEventListener("click", function (e) { if (e.detail === 0) meta = Math.max(0.06, Math.min(0.94, meta + d * 0.12)); });
      }
      mantener(bIzq, -1); mantener(bDer, 1);
      function alterna() {
        if (fin || preguntando) return; pausa = !pausa; bPausa.textContent = pausa ? "▶" : "⏸"; velo.hidden = !pausa; velo.textContent = pausa ? "En pausa · toca ▶ para seguir" : "";
        if (!pausa) sigue();
      }
      function tecla(e) {
        if (!zona.isConnected) return quita();
        if (preguntando) {
          var n = parseInt(e.key, 10);
          if (n >= 1 && n <= 4 && capa.ops && capa.ops[n - 1]) { capa.ops[n - 1].click(); e.preventDefault(); }
          else if ((e.key === "0" || e.key === "s") && capa.saltar) { capa.saltar.click(); e.preventDefault(); }
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "a") mueve = -1; else if (e.key === "ArrowRight" || e.key === "d") mueve = 1;
        else if (e.key === "p" || e.key === "Escape") alterna(); else return;
        e.preventDefault();
      }
      function suelta(e) { if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "a" || e.key === "d") mueve = 0; }
      function oculta() { if (document.hidden && !pausa && !fin && !preguntando) alterna(); }
      function quita() { document.removeEventListener("keydown", tecla); document.removeEventListener("keyup", suelta); document.removeEventListener("visibilitychange", oculta); L.quita(); quitaCapa(); }
      document.addEventListener("keydown", tecla); document.addEventListener("keyup", suelta); document.addEventListener("visibilitychange", oculta);

      // ----- Ciclo -----
      var ultimo = performance.now();
      function sigue() { ultimo = performance.now(); requestAnimationFrame(cuadro); }
      function cuadro(ahora) {
        if (!campo.isConnected) return quita();
        var dt = Math.min(0.05, (ahora - ultimo) / 1000) * (calma ? 0.5 : 1); ultimo = ahora;
        if (quieto() && !fin) { dibuja(0); return; }
        if (mueve) meta = Math.max(0.06, Math.min(0.94, meta + mueve * dt * 1.1));
        var F = formacion(), borde = Math.min(0.45, F.ancho / 2 / L.W + 0.02);
        meta = Math.max(borde, Math.min(1 - borde, meta));
        flotaX += (meta - flotaX) * Math.min(1, dt * 10);
        var fy = flotaY(), fx = flotaX * L.W;
        if (!fin) {
          if (muro) {
            // Disparo: cada nave quita 1 por segundo al muro.
            var dano = naves * dt; muro.hp -= dano; restas += dano; restaT += dt;
            if (restaT > 0.35 && restas >= 1) { flota(L.W * (0.2 + Math.random() * 0.6), muroY() + 20, "−" + Math.floor(restas), "#ffd43b", false); restas -= Math.floor(restas); restaT = 0; }
            muro.prog += dt / N.seg;
            emite += dt * Math.min(36, 3 + naves * 0.9);
            while (emite >= 1) { emite--; if (F.pts.length) { var p = F.pts[Math.floor(Math.random() * Math.min(F.pts.length, 16))]; balas.push({ x: fx + p.x, y: fy + p.y - F.tam * 0.6 }); sonido(1500 + Math.random() * 300, 0.02, "square", 0.008); } }
            if (muro.hp <= 0) derriba();
            else if (muro.prog >= 1) choca();
            else { proxCapsula -= dt; if (proxCapsula <= 0) { proxCapsula = N.capsula * (0.8 + Math.random() * 0.4); soltar(); } }
          } else if (entre > 0) { entre -= dt; if (entre <= 0 && !fin) nuevoMuro(); }
        }
        // Balas
        var tope = muro ? muroY() : -20;
        balas = balas.filter(function (b) { b.y -= 820 * dt; if (b.y <= tope) { golpe = 0.08; if (Math.random() < 0.3) chispas.push({ x: b.x, y: tope, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, vida: 0.6, c: "#ffe066" }); return false; } return b.y > -20; });
        // Cápsulas y minas
        cosas = cosas.filter(function (o) {
          o.y += o.vy * dt; o.giro += dt * 3;
          var x = o.x * L.W, r = Math.max(16, L.W * 0.045);
          if (!fin && o.y + r > fy - F.tam && o.y - r < fy + (F.filas - 1) * F.tam * 0.8 + F.tam && Math.abs(x - fx) < F.ancho / 2 + r * 0.8) { atrapa(o); return false; }
          return o.y < L.H + 30;
        });
        dibuja(dt, F, fx, fy);
        if (!fin || chispas.length || escombros.length) requestAnimationFrame(cuadro);
      }

      // ----- Dibujo -----
      function dibuja(dt, F, fx, fy) {
        F = F || formacion(); fx = fx == null ? flotaX * L.W : fx; fy = fy == null ? flotaY() : fy;
        var W = L.W, Hh = L.H;
        c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        if (temblor > 0) { temblor -= dt; c.translate((Math.random() - 0.5) * 8 * temblor, (Math.random() - 0.5) * 8 * temblor); }
        var g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, "#0b0726"); g.addColorStop(0.6, "#121a44"); g.addColorStop(1, "#0a2a3a"); c.fillStyle = g; c.fillRect(-10, -10, W + 20, Hh + 20);
        // Nebulosa y estrellas
        c.fillStyle = "rgba(151,117,250,.10)"; c.beginPath(); c.ellipse(W * 0.25, Hh * 0.35, W * 0.4, Hh * 0.18, -0.3, 0, 7); c.fill();
        c.fillStyle = "rgba(56,217,169,.07)"; c.beginPath(); c.ellipse(W * 0.8, Hh * 0.6, W * 0.35, Hh * 0.2, 0.4, 0, 7); c.fill();
        estrellas.forEach(function (s) { s.y += s.v * dt; if (s.y > 1) { s.y = 0; s.x = Math.random(); } c.fillStyle = "rgba(255,255,230," + (0.3 + s.v * 4) + ")"; c.fillRect(s.x * W, s.y * Hh, 1.5, 1.5 + s.v * 10); });
        // Muro
        if (muro) dibujaMuro(muroY(), muro.hp / muro.hp0);
        // Escombros del muro derribado
        escombros = escombros.filter(function (e) {
          e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 380 * dt; e.giro += e.vg * dt; e.vida -= dt * 0.8;
          c.save(); c.globalAlpha = Math.max(0, e.vida); c.translate(e.x, e.y); c.rotate(e.giro); c.fillStyle = "#9775fa"; c.fillRect(-e.w / 2, -e.w / 3, e.w, e.w * 0.66); c.fillStyle = "#e5dbff"; c.fillRect(-e.w / 2, -e.w / 3, e.w, 3); c.restore();
          return e.vida > 0 && e.y < Hh + 40;
        });
        c.globalAlpha = 1;
        // Balas
        c.strokeStyle = "#ffe066"; c.lineWidth = 2; c.beginPath();
        balas.forEach(function (b) { c.moveTo(b.x, b.y); c.lineTo(b.x, b.y + 9); }); c.stroke();
        // Cápsulas y minas
        cosas.forEach(function (o) { dibujaCosa(o.x * W, o.y, Math.max(16, W * 0.045), o); });
        // Flota
        if (naves > 0) {
          var t = performance.now() / 90;
          F.pts.forEach(function (p, i) { nave(fx + p.x, fy + p.y, F.tam, (i + Math.floor(t)) % 2); });
          var etiqueta = numero(naves) + (naves > 48 ? " 🚀" : "");
          c.font = "900 " + Math.round(Math.max(16, F.tam * 1.15)) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "alphabetic";
          var ty = fy + (F.filas - 1) * F.tam * 0.8 + F.tam * 2.1;
          if (ty > Hh - 6) ty = Hh - 6;
          c.lineWidth = 4; c.strokeStyle = "#0b0726"; c.strokeText(etiqueta, fx, ty); c.fillStyle = "#b2f2bb"; c.fillText(etiqueta, fx, ty);
        }
        // Chispas y textos
        chispas = chispas.filter(function (p) { p.x += p.vx; p.y += p.vy; p.vida -= (dt || 0.016) * 1.6; c.globalAlpha = Math.max(0, p.vida); c.fillStyle = p.c; c.fillRect(p.x - 2, p.y - 2, 4, 4); return p.vida > 0; });
        textos = textos.filter(function (x) {
          x.y -= 40 * (dt || 0.016); x.vida -= (dt || 0.016) * (x.g ? 0.8 : 1.4);
          c.globalAlpha = Math.max(0, Math.min(1, x.vida * 1.5)); c.font = "900 " + (x.g ? 22 : 14) + "px system-ui, sans-serif"; c.textAlign = "center";
          c.lineWidth = 3; c.strokeStyle = "#0b0726"; c.strokeText(x.txt, x.x, x.y); c.fillStyle = x.c; c.fillText(x.txt, x.x, x.y);
          return x.vida > 0;
        });
        c.globalAlpha = 1;
        if (golpe > 0) golpe -= dt || 0;
      }
      function dibujaMuro(yb, frac) {
        var W = L.W, h = muroAlto(), y = yb - h;
        // Bloques de cristal en hileras
        var filas = 3, fh = h / filas, bw = W / 7;
        var base = frac > 0.66 ? ["#7048e8", "#9775fa"] : frac > 0.33 ? ["#ae3ec9", "#da77f2"] : ["#e8590c", "#ff922b"];
        for (var f = 0; f < filas; f++) {
          var off = f % 2 ? -bw / 2 : 0;
          for (var x = off; x < W; x += bw) {
            c.fillStyle = base[(f + Math.round(x / bw)) % 2]; c.fillRect(x + 1, y + f * fh + 1, bw - 2, fh - 2);
            c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(x + 1, y + f * fh + 1, bw - 2, 3);
          }
        }
        // Grietas conforme baja el número
        c.strokeStyle = "rgba(20,10,40,.7)"; c.lineWidth = 2;
        var grietas = frac < 0.33 ? 6 : frac < 0.66 ? 3 : 0;
        for (var i = 0; i < grietas; i++) { var gx = W * ((i * 0.37 + 0.13) % 1); c.beginPath(); c.moveTo(gx, y); c.lineTo(gx + 8, y + h * 0.4); c.lineTo(gx - 5, y + h * 0.7); c.lineTo(gx + 4, y + h); c.stroke(); }
        // Borde luminoso abajo (donde pegan las balas)
        c.fillStyle = golpe > 0 ? "#fff3bf" : "#e5dbff"; c.fillRect(0, yb - 3, W, 3);
        // Barra de lo que le queda
        c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(W * 0.2, y - 9, W * 0.6, 5); c.fillStyle = "#ffd43b"; c.fillRect(W * 0.2, y - 9, W * 0.6 * Math.max(0, frac), 5);
        // Número
        var txt = numero(muro.hp);
        c.font = "900 " + Math.round(h * 0.62) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        var tw = c.measureText(txt).width + 24;
        c.fillStyle = "rgba(11,7,38,.78)"; rRect(c, W / 2 - tw / 2, y + h * 0.12, tw, h * 0.76, 10); c.fill();
        c.fillStyle = "#fff"; c.fillText(txt, W / 2, y + h / 2 + 1);
        c.textBaseline = "alphabetic";
      }
      function dibujaCosa(x, y, r, o) {
        c.save(); c.translate(x, y);
        if (o.mina) {
          c.rotate(o.giro);
          c.fillStyle = "#c92a2a"; c.beginPath();
          for (var k = 0; k < 16; k++) { var a = k * Math.PI / 8, rr = k % 2 ? r * 0.7 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          c.fill(); c.rotate(-o.giro);
          c.fillStyle = "#ffe3e3"; c.font = "900 " + Math.round(r * 0.75) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("−" + o.v, 0, 1);
        } else {
          var brillo = 0.5 + 0.5 * Math.sin(o.giro * 1.5);
          c.fillStyle = "rgba(99,230,190," + (0.18 + 0.2 * brillo) + ")"; c.beginPath(); c.arc(0, 0, r * 1.45, 0, 7); c.fill();
          c.fillStyle = "#e6fcf5"; rRect(c, -r, -r * 0.8, r * 2, r * 1.6, r * 0.55); c.fill();
          c.lineWidth = 3; c.strokeStyle = "#12b886"; c.stroke();
          c.fillStyle = "#087f5b"; c.font = "900 " + Math.round(r * 0.8) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("+" + o.v, 0, 1);
          c.fillStyle = "#12b886"; c.font = "700 " + Math.round(r * 0.42) + "px system-ui, sans-serif"; c.fillText("?", r * 0.72, -r * 0.5);
        }
        c.restore(); c.textBaseline = "alphabetic";
      }
      function nave(x, y, s, fuego) {
        c.fillStyle = fuego ? "#ffa94d" : "#ffd43b"; c.beginPath(); c.moveTo(x - s * 0.18, y + s * 0.45); c.lineTo(x, y + s * (0.8 + 0.2 * Math.random())); c.lineTo(x + s * 0.18, y + s * 0.45); c.fill();
        c.fillStyle = "#4dabf7"; c.beginPath(); c.moveTo(x, y - s * 0.6); c.lineTo(x + s * 0.5, y + s * 0.45); c.lineTo(x, y + s * 0.28); c.lineTo(x - s * 0.5, y + s * 0.45); c.closePath(); c.fill();
        c.fillStyle = "#d0ebff"; c.beginPath(); c.moveTo(x, y - s * 0.6); c.lineTo(x + s * 0.16, y + s * 0.1); c.lineTo(x - s * 0.16, y + s * 0.1); c.fill();
        c.fillStyle = "#1864ab"; c.beginPath(); c.arc(x, y - s * 0.02, s * 0.09, 0, 7); c.fill();
      }

      function termina(gano) {
        if (termina.hecho) return; termina.hecho = true; fin = true; quita();
        var derribados = gano ? N.muros : nMuro;
        if (gano) { pts += naves; fiesta(); logro("escuadron"); }
        zona.innerHTML = "";
        var cf = el("div", "fin-juego"); tema(cf, m); zona.appendChild(cf);
        cf.appendChild(el("p", "trivia-grande", gano ? "🚀 ¡Derribaste los " + N.muros + " muros!" : "💥 Te quedaste sin naves en el muro " + (nMuro + 1)));
        cf.appendChild(el("p", "quiz-puntos", numero(pts) + " puntos"));
        cf.appendChild(el("p", null, derribados + " de " + N.muros + " muros · " + bien + " de " + (bien + mal) + " correctas" + (saltadas ? " · " + saltadas + " saltadas" : "") + " · " + (gano ? numero(naves) + " naves al final · " : "") + "flota más grande: " + numero(maxNaves) + " · " + mmss((Date.now() - t0) / 1000) + " min"));
        record("esc-record", recK, pts, cf);
        listaRepaso(cf, errores, m.n);
        constancia(cf, "Escuadrón del saber", m.n, (gano ? "Derribó los " + N.muros + " muros con " + naves + " naves" : "Derribó " + derribados + " de " + N.muros + " muros") + " (" + bien + " de " + (bien + mal) + " correctas)", pts, { calma: calma, cupon: { id: "escuadron", gano: gano, dif: st.nivel === "dificil", bono: false } });
        cf.appendChild(boton("Jugar otra vez", "boton", jugar));
      }
      termina.hecho = false;
      pinta();
      nuevoMuro();
      sigue();
    }
  }

  // ---------- Herramientas de lienzo ----------
  function lienzo(campo, prop, maxAlto) {
    var cv = el("canvas"); campo.appendChild(cv);
    var L = { cv: cv, ctx: cv.getContext("2d"), W: 0, H: 0, dpr: 1 };
    L.medida = function () {
      L.W = campo.clientWidth; L.H = Math.round(Math.min(Math.max(L.W * prop, 360), window.innerHeight * (maxAlto || 0.62), 640));
      campo.style.height = L.H + "px"; L.dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = L.W * L.dpr; cv.height = L.H * L.dpr; cv.style.width = L.W + "px"; cv.style.height = L.H + "px";
    };
    L.medida(); window.addEventListener("resize", L.medida);
    L.quita = function () { window.removeEventListener("resize", L.medida); };
    return L;
  }
  function lineas(c, txt, maxW) {
    var pal = String(txt).split(" "), out = [], act = "";
    pal.forEach(function (w) { var prueba = act ? act + " " + w : w; if (c.measureText(prueba).width > maxW && act) { out.push(act); act = w; } else act = prueba; });
    if (act) out.push(act);
    return out;
  }
  function rRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function panelPregunta(zona) {
    var cab = el("div", "esc-cab"); zona.appendChild(cab);
    var n = el("span", "esc-num"), p = el("p", "esc-pregunta"); cab.appendChild(n); cab.appendChild(p);
    return { num: n, preg: p };
  }

  // ======================================================================
  // Defensa de la Tierra: dispara al meteorito con la respuesta correcta.
  // ======================================================================
  var defEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  var DEF_NIV = { facil: { seg: 16, escudos: 5, acel: 0.04 }, medio: { seg: 12, escudos: 3, acel: 0.06 }, dificil: { seg: 9, escudos: 3, acel: 0.08 } };
  function defensa() {
    var st = defEstado, m = materia(st.materia), N = DEF_NIV[st.nivel] || DEF_NIV.medio, recK = st.materia + "|" + st.nivel + (H.calma() ? "|calma" : "");
    cabecera("Defensa de la Tierra", "Caen meteoritos con respuestas. Toca el que tiene la respuesta correcta (o teclea su número) para destruirlo antes de que choque.");
    panel.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; defensa(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; defensa(); }, { facil: "5 escudos", medio: "3 escudos", dificil: "más rápido" }));
    var preguntas = banco(st.materia, { max: 34 });
    var zona = el("div", "quiz esc-zona def"); tema(zona, m); panel.appendChild(zona);
    if (!preguntas.length) { zona.appendChild(el("p", "aviso", "Todavía no hay preguntas de esta materia.")); return; }
    inicio(zona, m, "🌎 ¡Defiende la Tierra!", "Tienes " + N.escudos + " escudos. Pierdes uno si disparas al meteorito equivocado o si el correcto llega al suelo. " + (H.calma() ? "Los meteoritos te esperan antes de llegar al suelo." : "Cada oleada cae un poco más rápido.") + " ¿Cuántas aguantas?", "def-record", recK, jugar);

    function jugar() {
      zona.innerHTML = "";
      var sig = cola(preguntas), ola = 0, escudos = N.escudos, pts = 0, bien = 0, errores = [], t0 = Date.now(), fin = false, pausa = true, calma = H.calma();
      var P = panelPregunta(zona);
      var campo = el("div", "esc-campo"); zona.appendChild(campo);
      var L = lienzo(campo, 1.2), c = L.ctx;
      var hud = el("div", "esc-hud"); campo.appendChild(hud);
      var hE = el("span"), hP = el("span"); hud.appendChild(hE); hud.appendChild(hP);
      var aviso = el("div", "esc-aviso"); campo.appendChild(aviso);
      var fb = el("p", "quiz-explica"); zona.appendChild(fb);
      var q, mets = [], rayos = [], chispas = [], estrellas = [], vel = 1, temblor = 0;
      for (var s = 0; s < 80; s++) estrellas.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.3 });
      function suelo() { return L.H * 0.86; }
      function avisa(txt, cls) { aviso.textContent = txt; aviso.className = "esc-aviso ver " + cls; clearTimeout(avisa.t); avisa.t = setTimeout(function () { aviso.className = "esc-aviso"; }, 1100); }
      function explota(x, y, color, n) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = 1 + Math.random() * 4; chispas.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, c: color }); } }
      function nueva() {
        if (escudos <= 0) return termina();
        ola++; q = prepara(sig(), st.nivel); vel = 1 + (ola - 1) * N.acel;
        P.num.textContent = "Oleada " + ola; P.preg.textContent = q.p;
        fb.textContent = ""; fb.className = "quiz-explica";
        var k = q.o.length, ancho = L.W / k;
        c.font = "800 14px system-ui, sans-serif";
        mets = q.o.map(function (o, i) {
          var r = Math.min(ancho * 0.44, 62);
          return { i: i, txt: o, x: ancho * (i + 0.5), y: r * 0.6 + Math.random() * L.H * 0.1, r: r, giro: Math.random() * 6, vivo: true, lin: lineas(c, (i + 1) + ". " + o, ancho * 0.84 - 14) };
        });
        pausa = false;
      }
      function dispara(e) {
        if (pausa || fin) return;
        var rc = L.cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top, mejor = null, d = 1e9;
        mets.forEach(function (mt) { if (!mt.vivo) return; var dd = Math.hypot(mt.x - x, mt.y - y); if (dd < mt.r * 1.25 && dd < d) { d = dd; mejor = mt; } });
        if (!mejor) return;
        tira(mejor);
      }
      function tira(mt) { rayos.push({ x: mt.x, y: mt.y, vida: 1 }); sonido(900, 0.08, "square", 0.04); golpe(mt); }
      // Con teclado: el número que trae cada meteorito.
      function tecla(e) {
        if (!campo.isConnected) return document.removeEventListener("keydown", tecla);
        if (pausa || fin || e.ctrlKey || e.altKey || e.metaKey) return;
        var mt = mets[parseInt(e.key, 10) - 1]; if (mt && mt.vivo) tira(mt);
      }
      document.addEventListener("keydown", tecla);
      L.cv.addEventListener("pointerdown", function (e) { e.preventDefault(); dispara(e); });
      function golpe(mt) {
        mt.vivo = false;
        if (mt.i === q.r) {
          bien++; var gana = 50 + Math.round(Math.max(0, 1 - mt.y / suelo()) * 50) + (ola - 1) * 5; pts += gana;
          explota(mt.x, mt.y, "#ffd43b", 34); avisa("+" + gana, "ok"); efecto("bien");
          mets.forEach(function (o) { if (o.vivo) { o.vivo = false; explota(o.x, o.y, "#adb5bd", 10); } });
          pausa = true; setTimeout(nueva, 900);
        } else {
          explota(mt.x, mt.y, "#ff8787", 18); pierde("Ese no era");
        }
      }
      function pierde(txt) {
        escudos = Math.max(0, escudos - 1); temblor = 0.4; avisa("🛡️ −1 · " + txt, "mal"); efecto("mal");
        if (errores.indexOf(q) < 0) errores.push(q);
        if (escudos <= 0) { pausa = true; fb.textContent = "Era: " + q.o[q.r] + ". " + q.e; fb.className = "quiz-explica mal"; setTimeout(termina, 1600); }
      }
      var ultimo = performance.now();
      function cuadro(ahora) {
        if (!campo.isConnected) return L.quita();
        var dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
        if (!pausa && !fin) {
          mets.forEach(function (mt) {
            if (!mt.vivo) return;
            mt.y += (suelo() / N.seg) * vel * dt * (calma ? 0.4 : 1); mt.giro += dt * 0.8;
            // Sin prisa: el meteorito se queda flotando y espera la respuesta.
            if (calma) mt.y = Math.min(mt.y, suelo() * 0.72 - mt.r * 0.6);
            if (mt.y + mt.r * 0.6 >= suelo()) {
              mt.vivo = false; explota(mt.x, suelo(), "#ffa94d", 26);
              if (mt.i === q.r) {
                pierde("Llegó al suelo");
                if (escudos > 0) { pausa = true; fb.textContent = "Era: " + q.o[q.r] + ". " + q.e; fb.className = "quiz-explica mal"; mets.forEach(function (o) { o.vivo = false; }); var b = boton("Siguiente oleada →", "boton", function () { b.remove(); nueva(); }); zona.appendChild(b); }
              }
            }
          });
        }
        pinta(dt);
        hE.textContent = "🛡️ " + escudos; hP.textContent = "★ " + pts;
        if (!fin) requestAnimationFrame(cuadro);
      }
      function pinta(dt) {
        c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        if (temblor > 0) { temblor -= dt; c.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8); }
        var g = c.createLinearGradient(0, 0, 0, L.H); g.addColorStop(0, "#03040f"); g.addColorStop(1, "#1a1240"); c.fillStyle = g; c.fillRect(-10, -10, L.W + 20, L.H + 20);
        estrellas.forEach(function (s) { c.fillStyle = "rgba(255,255,255," + (0.4 + s.r / 3) + ")"; c.fillRect(s.x * L.W, s.y * L.H, s.r, s.r); });
        // La Tierra
        var sy = suelo(), R = L.W * 1.4;
        var gt = c.createRadialGradient(L.W / 2, sy + R, R * 0.9, L.W / 2, sy + R, R); gt.addColorStop(0, "#1971c2"); gt.addColorStop(1, "#4dabf7");
        c.fillStyle = gt; c.beginPath(); c.arc(L.W / 2, sy + R, R, 0, 7); c.fill();
        c.fillStyle = "#40c057"; [[0.15, 0.06, 0.12], [0.55, 0.04, 0.18], [0.85, 0.08, 0.1]].forEach(function (k) { c.beginPath(); c.ellipse(L.W * k[0], sy + L.H * k[1], L.W * k[2], L.H * 0.035, 0, 0, 7); c.fill(); });
        // Escudo
        c.strokeStyle = "rgba(116,192,252," + (0.25 + 0.12 * escudos) + ")"; c.lineWidth = 3 + escudos; c.beginPath(); c.arc(L.W / 2, sy + R, R + 10, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
        // Cañón
        var cx = L.W / 2, cy = sy + 6; c.fillStyle = "#ced4da"; rRect(c, cx - 22, cy - 6, 44, 18, 8); c.fill(); c.fillStyle = "#868e96"; c.fillRect(cx - 5, cy - 22, 10, 18);
        // Rayos
        rayos = rayos.filter(function (r) { c.strokeStyle = "rgba(255,236,153," + r.vida + ")"; c.lineWidth = 4 * r.vida; c.beginPath(); c.moveTo(cx, cy - 22); c.lineTo(r.x, r.y); c.stroke(); r.vida -= dt * 4; return r.vida > 0; });
        // Meteoritos
        mets.forEach(function (mt) {
          if (!mt.vivo) return;
          c.save(); c.translate(mt.x, mt.y);
          var cola = c.createLinearGradient(0, -mt.r * 2.4, 0, 0); cola.addColorStop(0, "rgba(255,146,43,0)"); cola.addColorStop(1, "rgba(255,146,43,.55)");
          c.fillStyle = cola; c.beginPath(); c.moveTo(-mt.r * 0.8, 0); c.lineTo(0, -mt.r * 2.4); c.lineTo(mt.r * 0.8, 0); c.fill();
          c.save(); c.rotate(mt.giro); c.fillStyle = "#7a5c48"; c.beginPath();
          for (var k = 0; k < 9; k++) { var a = k * Math.PI * 2 / 9, rr = mt.r * (0.86 + ((k * 7) % 4) / 20); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          c.fill(); c.fillStyle = "#5f4636"; c.beginPath(); c.arc(mt.r * 0.35, mt.r * 0.3, mt.r * 0.16, 0, 7); c.arc(-mt.r * 0.4, -mt.r * 0.25, mt.r * 0.12, 0, 7); c.fill(); c.restore();
          c.font = "800 14px system-ui, sans-serif"; var lh = 16, alto = mt.lin.length * lh + 8, ancho = 0;
          mt.lin.forEach(function (l) { ancho = Math.max(ancho, c.measureText(l).width); });
          c.fillStyle = "rgba(255,255,255,.93)"; rRect(c, -ancho / 2 - 7, -alto / 2, ancho + 14, alto, 8); c.fill();
          c.fillStyle = "#212529"; c.textAlign = "center"; c.textBaseline = "middle";
          mt.lin.forEach(function (l, j) { c.fillText(l, 0, -alto / 2 + 4 + lh / 2 + j * lh); });
          c.restore();
        });
        chispas = chispas.filter(function (p) { p.x += p.vx; p.y += p.vy; p.vida -= dt * 1.6; c.globalAlpha = Math.max(0, p.vida); c.fillStyle = p.c; c.fillRect(p.x - 2, p.y - 2, 4, 4); return p.vida > 0; });
        c.globalAlpha = 1;
      }
      function termina() {
        if (fin) return; fin = true; L.quita();
        zona.innerHTML = "";
        var cj = el("div", "fin-juego"); tema(cj, m); zona.appendChild(cj);
        cj.appendChild(el("p", "trivia-grande", "🌎 Aguantaste " + (ola - 1) + (ola - 1 === 1 ? " oleada" : " oleadas")));
        cj.appendChild(el("p", "quiz-puntos", pts + " puntos"));
        cj.appendChild(el("p", null, bien + " meteoritos correctos · " + mmss((Date.now() - t0) / 1000) + " min"));
        if (record("def-record", recK, pts, cj)) fiesta();
        if (bien >= 10) logro("defensa");
        listaRepaso(cj, errores, m.n);
        constancia(cj, "Defensa de la Tierra", m.n, "Aguantó " + (ola - 1) + " oleadas (" + bien + " correctas)", pts, { calma: calma, cupon: { id: "defensa", gano: ola - 1 >= 5, dif: st.nivel === "dificil", bono: ola - 1 >= 8 } });
        cj.appendChild(boton("Jugar otra vez", "boton", jugar));
      }
      nueva();
      requestAnimationFrame(function (a) { ultimo = a; cuadro(a); });
    }
  }

  // ======================================================================
  // Pesca de conceptos: baja el anzuelo hasta el pez con la respuesta.
  // ======================================================================
  var pesEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  var PES_NIV = { facil: { seg: 120, vel: 0.6 }, medio: { seg: 90, vel: 0.85 }, dificil: { seg: 60, vel: 1.15 } };
  var COLORES_PEZ = ["#ff922b", "#f06595", "#20c997", "#fab005", "#845ef7"];
  function pesca() {
    var st = pesEstado, m = materia(st.materia), N = PES_NIV[st.nivel] || PES_NIV.medio, recK = st.materia + "|" + st.nivel + (H.calma() ? "|calma" : "");
    cabecera("Pesca de conceptos", "Mueve la lancha, toca el agua para bajar el anzuelo y pesca el pez que trae la respuesta correcta.");
    panel.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; pesca(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; pesca(); }, { facil: "2 min", medio: "90 s", dificil: "60 s" }));
    var preguntas = banco(st.materia, { max: 30 });
    var zona = el("div", "quiz esc-zona pes"); tema(zona, m); panel.appendChild(zona);
    if (!preguntas.length) { zona.appendChild(el("p", "aviso", "Todavía no hay preguntas de esta materia.")); return; }
    inicio(zona, m, "🎣 ¡A pescar!", H.calma() ? "Sin reloj: van 15 peces, uno por pregunta, y nadan más despacio. ¿Cuántos sacas bien?" : "Tienes " + mmss(N.seg) + " minutos. Cada pez correcto suma puntos; si pescas uno equivocado pierdes 5 segundos. ¿Cuántos sacas?", "pes-record", recK, jugar);

    function jugar() {
      zona.innerHTML = "";
      var sig = cola(preguntas), num = 0, pts = 0, bien = 0, mal = 0, errores = [], fin = false, calma = H.calma(), finT = calma ? Infinity : Date.now() + N.seg * 1000;
      var P = panelPregunta(zona);
      var campo = el("div", "esc-campo"); zona.appendChild(campo);
      var L = lienzo(campo, 1.15), c = L.ctx;
      var hud = el("div", "esc-hud"); campo.appendChild(hud);
      var hT = el("span"), hP = el("span"); hud.appendChild(hT); hud.appendChild(hP);
      var aviso = el("div", "esc-aviso"); campo.appendChild(aviso);
      var pie = el("div", "esc-pie"); zona.appendChild(pie);
      var bI = boton("◀", "esc-flecha"), bL = boton("🎣 Lanzar", "esc-turbo"), bD = boton("▶", "esc-flecha");
      pie.appendChild(bI); pie.appendChild(bL); pie.appendChild(bD);
      var fb = el("p", "quiz-explica"); zona.appendChild(fb);
      var q, peces = [], lanchaX = 0.5, meta = 0.5, mueve = 0, anz = { y: 0, est: "arriba", pez: null }, burbujas = [], t = 0;
      function agua() { return L.H * 0.2; }
      function avisa(txt, cls) { aviso.textContent = txt; aviso.className = "esc-aviso ver " + cls; clearTimeout(avisa.t); avisa.t = setTimeout(function () { aviso.className = "esc-aviso"; }, 1100); }
      function nueva() {
        if (calma && num >= 15) return termina();
        num++; q = prepara(sig(), st.nivel);
        P.num.textContent = "Pez " + num; P.preg.textContent = q.p;
        var k = q.o.length, alto = (L.H - agua() - 30) / k;
        c.font = "800 13px system-ui, sans-serif";
        var filas = mezcla(q.o.map(function (_, i) { return i; }));
        peces = q.o.map(function (o, i) {
          var lin = lineas(c, o, L.W * 0.32), ancho = 0; lin.forEach(function (l) { ancho = Math.max(ancho, c.measureText(l).width); });
          var dir = Math.random() < 0.5 ? -1 : 1;
          return { i: i, lin: lin, w: Math.max(80, ancho + 46), h: Math.max(34, lin.length * 15 + 16), y: agua() + 24 + alto * (filas[i] + 0.5), x: Math.random() * L.W, dir: dir, v: (35 + Math.random() * 35) * N.vel * (calma ? 0.4 : 1), col: COLORES_PEZ[i % COLORES_PEZ.length], vivo: true };
        });
      }
      function lanza() { if (anz.est === "arriba" && !fin) { anz.est = "baja"; anz.x = lanchaX * L.W; sonido(500, 0.08, "sine", 0.05); } }
      function apunta(e) { var r = L.cv.getBoundingClientRect(); meta = Math.max(0.06, Math.min(0.94, (e.clientX - r.left) / r.width)); }
      var arrastre = 0;
      L.cv.addEventListener("pointerdown", function (e) { e.preventDefault(); arrastre = e.clientX; apunta(e); try { L.cv.setPointerCapture(e.pointerId); } catch (er) {} });
      L.cv.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") apunta(e); });
      L.cv.addEventListener("pointerup", function (e) { var r = L.cv.getBoundingClientRect(); if (e.clientY - r.top > agua() || Math.abs(e.clientX - arrastre) < 12) lanza(); });
      function mantener(b, d) {
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); mueve = d; });
        ["pointerup", "pointerleave", "pointercancel"].forEach(function (x) { b.addEventListener(x, function () { if (mueve === d) mueve = 0; }); });
        b.setAttribute("aria-label", d < 0 ? "Izquierda" : "Derecha");
        b.addEventListener("click", function (e) { if (e.detail === 0) meta = Math.max(0.06, Math.min(0.94, meta + d * 0.12)); });
      }
      mantener(bI, -1); mantener(bD, 1); bL.onclick = lanza;
      function tecla(e) {
        if (!zona.isConnected) return quitaTeclas();
        if (e.key === "ArrowLeft") { mueve = -1; e.preventDefault(); } else if (e.key === "ArrowRight") { mueve = 1; e.preventDefault(); } else if (e.key === " " || e.key === "ArrowDown") { lanza(); e.preventDefault(); }
      }
      function suelta(e) { if (e.key === "ArrowLeft" || e.key === "ArrowRight") mueve = 0; }
      function quitaTeclas() { document.removeEventListener("keydown", tecla); document.removeEventListener("keyup", suelta); L.quita(); }
      document.addEventListener("keydown", tecla); document.addEventListener("keyup", suelta);
      function sacado(p) {
        if (p.i === q.r) {
          bien++; var gana = 100; pts += gana; avisa("¡Correcto! +" + gana, "ok"); efecto("bien");
          fb.textContent = q.e ? "✓ " + q.e : ""; fb.className = "quiz-explica ok";
        } else {
          mal++; finT -= 5000; errores.push(q); avisa(calma ? "Ese no era" : "−5 s", "mal"); efecto("mal");
          fb.textContent = "Ese pez decía «" + q.o[p.i] + "». La respuesta era: " + q.o[q.r] + ". " + H.porque(q, p.i) + q.e; fb.className = "quiz-explica mal";
        }
        nueva();
      }
      var ultimo = performance.now();
      function cuadro(ahora) {
        if (!campo.isConnected) return quitaTeclas();
        var dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora; t += dt;
        var resta = finT - Date.now();
        if (resta <= 0 && !fin) return termina();
        if (mueve) meta = Math.max(0.06, Math.min(0.94, meta + mueve * dt * 0.8));
        if (anz.est === "arriba") lanchaX += (meta - lanchaX) * Math.min(1, dt * 6);
        peces.forEach(function (p) {
          if (anz.pez === p) return;
          p.x += p.dir * p.v * dt;
          if (p.x > L.W + p.w / 2) p.x = -p.w / 2; if (p.x < -p.w / 2) p.x = L.W + p.w / 2;
        });
        var vel = L.H * 0.9;
        if (anz.est === "baja") {
          anz.y += vel * dt;
          var ay = agua() + anz.y;
          for (var i = 0; i < peces.length; i++) { var p = peces[i]; if (Math.abs(p.x - anz.x) < p.w / 2 && Math.abs(p.y - ay) < p.h / 2) { anz.pez = p; anz.est = "sube"; sonido(300, 0.1, "triangle", 0.06); break; } }
          if (ay > L.H - 10) anz.est = "sube";
        } else if (anz.est === "sube") {
          anz.y -= vel * 1.1 * dt;
          if (anz.pez) { anz.pez.y = agua() + anz.y; anz.pez.x = anz.x; }
          if (anz.y <= 0) { anz.y = 0; anz.est = "arriba"; var pz = anz.pez; anz.pez = null; if (pz) sacado(pz); }
        }
        if (Math.random() < dt * 3) burbujas.push({ x: Math.random() * L.W, y: L.H, r: 2 + Math.random() * 3 });
        pinta(dt);
        hT.textContent = calma ? num + " de 15" : "⏱ " + mmss(resta / 1000); hP.textContent = "🐟 " + bien + " · ★ " + pts;
        if (!fin) requestAnimationFrame(cuadro);
      }
      function pinta(dt) {
        c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        var ag = agua();
        var cielo = c.createLinearGradient(0, 0, 0, ag); cielo.addColorStop(0, "#a5d8ff"); cielo.addColorStop(1, "#e7f5ff"); c.fillStyle = cielo; c.fillRect(0, 0, L.W, ag);
        c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(L.W * 0.88, ag * 0.3, 16, 0, 7); c.fill();
        var mar = c.createLinearGradient(0, ag, 0, L.H); mar.addColorStop(0, "#22b8cf"); mar.addColorStop(1, "#0b4f6c"); c.fillStyle = mar; c.fillRect(0, ag, L.W, L.H - ag);
        c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 2; c.beginPath();
        for (var x = 0; x <= L.W; x += 8) c.lineTo(x, ag + Math.sin(x / 18 + t * 2) * 3); c.stroke();
        // Algas
        c.strokeStyle = "#2f9e44"; c.lineWidth = 5; c.lineCap = "round";
        for (var a = 0; a < 7; a++) { var ax = L.W * (a + 0.5) / 7; c.beginPath(); c.moveTo(ax, L.H); c.quadraticCurveTo(ax + Math.sin(t + a) * 10, L.H - 30, ax + Math.sin(t * 1.3 + a) * 6, L.H - 50 - (a % 3) * 12); c.stroke(); }
        burbujas = burbujas.filter(function (b) { b.y -= 40 * dt; c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.stroke(); return b.y > ag; });
        // Peces
        peces.forEach(function (p) {
          c.save(); c.translate(p.x, p.y); var d = anz.pez === p ? 1 : p.dir;
          c.fillStyle = p.col;
          c.beginPath(); c.moveTo(-d * p.w / 2, 0); c.lineTo(-d * (p.w / 2 + 16), -12); c.lineTo(-d * (p.w / 2 + 16), 12); c.closePath(); c.fill();
          c.beginPath(); c.ellipse(0, 0, p.w / 2, p.h / 2, 0, 0, 7); c.fill();
          c.fillStyle = "#fff"; c.beginPath(); c.arc(d * (p.w / 2 - 12), -p.h * 0.18, 5, 0, 7); c.fill(); c.fillStyle = "#212529"; c.beginPath(); c.arc(d * (p.w / 2 - 11), -p.h * 0.18, 2.4, 0, 7); c.fill();
          c.fillStyle = "rgba(255,255,255,.92)"; var tw = p.w - 40, th = p.lin.length * 15 + 6; rRect(c, -tw / 2 - d * 6, -th / 2, tw, th, 6); c.fill();
          c.fillStyle = "#212529"; c.font = "800 13px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
          p.lin.forEach(function (l, j) { c.fillText(l, -d * 6, -th / 2 + 3 + 7.5 + j * 15); });
          c.restore();
        });
        // Lancha y caña
        var lx = anz.est === "arriba" ? lanchaX * L.W : anz.x, ly = ag - 4;
        c.fillStyle = "#c2703d"; c.beginPath(); c.moveTo(lx - 34, ly - 12); c.lineTo(lx + 34, ly - 12); c.lineTo(lx + 24, ly + 6); c.lineTo(lx - 24, ly + 6); c.closePath(); c.fill();
        c.fillStyle = "#ffe066"; c.beginPath(); c.arc(lx - 8, ly - 26, 8, 0, 7); c.fill(); c.fillStyle = "#1c7ed6"; c.fillRect(lx - 15, ly - 19, 14, 8);
        c.strokeStyle = "#5c3d00"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(lx - 4, ly - 16); c.lineTo(lx + 22, ly - 40); c.stroke();
        c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1; c.beginPath(); c.moveTo(lx + 22, ly - 40); c.lineTo(lx + 22, ag + anz.y + 2); c.stroke();
        c.strokeStyle = "#dee2e6"; c.lineWidth = 2.5; c.beginPath(); c.arc(lx + 18, ag + anz.y + 4, 5, 0, Math.PI); c.stroke();
        if (anz.est === "arriba") { anz.x = lx + 22; }
      }
      function termina() {
        if (fin) return; fin = true; quitaTeclas();
        zona.innerHTML = "";
        var cj = el("div", "fin-juego"); tema(cj, m); zona.appendChild(cj);
        cj.appendChild(el("p", "trivia-grande", "🎣 Pescaste " + bien + (bien === 1 ? " pez correcto" : " peces correctos")));
        cj.appendChild(el("p", "quiz-puntos", pts + " puntos"));
        cj.appendChild(el("p", null, mal + (mal === 1 ? " pez equivocado" : " peces equivocados")));
        if (record("pes-record", recK, pts, cj)) fiesta();
        if (bien >= 10) logro("pesca");
        listaRepaso(cj, errores, m.n);
        constancia(cj, "Pesca de conceptos", m.n, bien + " correctos y " + mal + " equivocados", pts, { calma: calma, cupon: { id: "pesca", gano: bien >= 10 && mal <= 2, dif: st.nivel === "dificil", bono: bien >= 15 } });
        cj.appendChild(boton("Jugar otra vez", "boton", jugar));
      }
      nueva();
      requestAnimationFrame(function (a) { ultimo = a; cuadro(a); });
    }
  }

  // ======================================================================
  // Carrera de autos: cada acierto avanza; 3 seguidos dan turbo. En vivo
  // por sala (varios celulares) o de práctica contra la computadora.
  // ======================================================================
  var carEstado = { materia: MATERIAS[0].n, nivel: "medio", meta: 12 };
  var CAR_COLORES = ["#e03131", "#1c7ed6", "#f59f00", "#7048e8", "#0ca678", "#e64980", "#495057", "#fd7e14", "#15aabf", "#82c91e"];
  var quitarCarrera = null;
  function salirCarrera() { if (quitarCarrera) { quitarCarrera(); quitarCarrera = null; } }
  window.addEventListener("hashchange", salirCarrera);
  function pista(jugadores, meta, yo, maxCarriles) {
    var ordenados = jugadores.slice().sort(function (a, b) { return b.p - a.p || (a.f || 9e15) - (b.f || 9e15); });
    var ver = ordenados;
    if (maxCarriles && ordenados.length > maxCarriles) {
      ver = ordenados.slice(0, maxCarriles - 1);
      var mio = ordenados.filter(function (j) { return j.id === yo; })[0];
      ver.push(mio && ver.indexOf(mio) < 0 ? mio : ordenados[maxCarriles - 1]);
    }
    var d = el("div", "car-pista");
    ver.forEach(function (j) {
      var f = el("div", "car-carril" + (j.id === yo ? " yo" : ""));
      f.appendChild(el("span", "car-nombre", (ordenados.indexOf(j) + 1) + ". " + j.n));
      var auto = el("div", "car-auto" + (j.turbo ? " turbo" : "") + (j.ahogado ? " ahogado" : ""));
      auto.innerHTML = autoSVG(j.c || "#e03131");
      auto.style.left = "calc((100% - 3.8rem) * " + Math.min(1, j.p / meta).toFixed(3) + ")";
      f.appendChild(auto);
      if (j.f) f.appendChild(el("span", "car-bandera", "🏁"));
      d.appendChild(f);
    });
    return d;
  }
  // Panel de preguntas del jugador: avisa con alAvanzar(pasos, turbo) y alFallar().
  function tablero(cont, st, alAvanzar, alFallar) {
    var sig = cola(banco(st.materia)), racha = 0, bloqueado = false;
    var caja = el("div", "car-preguntas"); cont.appendChild(caja);
    var preg = el("p", "quiz-pregunta"), ops = el("div", "quiz-opciones"), fb = el("p", "quiz-explica"), estado = el("p", "car-estado");
    caja.appendChild(estado); caja.appendChild(preg); caja.appendChild(ops); caja.appendChild(fb);
    var q;
    function nueva() {
      q = prepara(sig(), st.nivel); preg.textContent = q.p; ops.innerHTML = "";
      ops.className = "quiz-opciones" + (q.vf ? " dos" : "");
      q.o.forEach(function (o, i) { ops.appendChild(boton(o, "opcion", function () { responde(i, this); })); });
      estado.textContent = racha >= 2 ? "🔥 Un acierto más y tienes TURBO" : "";
    }
    function responde(i, b) {
      if (bloqueado) return; bloqueado = true;
      ops.querySelectorAll("button").forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
      if (i === q.r) {
        racha++; var turbo = racha >= 3; if (turbo) racha = 0;
        fb.textContent = turbo ? "⚡ ¡TURBO! +3" : "¡Bien! +1"; fb.className = "quiz-explica ok";
        sonido(turbo ? 880 : 660, turbo ? 0.3 : 0.1, turbo ? "sawtooth" : "sine", 0.05);
        alAvanzar(turbo ? 3 : 1, turbo, q);
        setTimeout(function () { bloqueado = false; if (caja.isConnected) nueva(); }, turbo ? 900 : 450);
      } else {
        racha = 0; b.classList.add("incorrecta"); alFallar(q);
        var s = 3; fb.className = "quiz-explica mal";
        var tick = function () { fb.textContent = "Motor ahogado " + s + "… Era: " + q.o[q.r] + ". " + q.e; if (s-- <= 0) { bloqueado = false; if (caja.isConnected) nueva(); } else setTimeout(tick, 1000); };
        sonido(110, 0.4, "sawtooth", 0.05); tick();
      }
    }
    nueva();
    return { para: function () { bloqueado = true; caja.remove(); } };
  }

  function carrera(arg) {
    salirCarrera();
    var st = carEstado, m = materia(st.materia);
    cabecera("Carrera de autos", "Cada respuesta correcta avanza tu auto. Tres seguidas te dan turbo. Si fallas, el motor se ahoga 3 segundos.");
    var caja = el("div", "quiz car"); tema(caja, m); panel.appendChild(caja);
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (cod.length === 4 && H.conectar) {
      caja.appendChild(el("p", null, "Conectando con la sala " + cod + "…"));
      H.conectar().then(function (N) {
        return N.sala(cod).leer().then(function (s) {
          if (!caja.isConnected) return;
          if (s && s.tipo === "carrera" && s.host === N.uid) salaCarrera(N, cod, true);
          else if (s && s.tipo === "carrera" && s.j && s.j[N.uid]) salaCarrera(N, cod, false);
          else menu();
        });
      }).catch(menu);
    } else menu();
    function menu() {
      if (!caja.isConnected) return;
      caja.innerHTML = "";
      caja.appendChild(el("p", "papa-etiqueta", "🏎️ Entrar a una carrera"));
      var f = el("form", "trivia-entrar");
      var inN = el("input"); inN.maxLength = 20; inN.placeholder = "Tu nombre"; inN.value = lee("cartas-nombre", ""); inN.autocomplete = "off";
      var inC = el("input"); inC.maxLength = 4; inC.placeholder = "Código"; inC.className = "trivia-cod"; inC.autocomplete = "off"; inC.setAttribute("autocapitalize", "characters"); inC.value = cod;
      var b = el("button", "boton", "Entrar"); b.type = "submit";
      f.appendChild(inN); f.appendChild(inC); f.appendChild(b); caja.appendChild(f);
      var msg = el("p", "quiz-explica"); caja.appendChild(msg);
      f.onsubmit = function (e) {
        e.preventDefault();
        var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (!n) return inN.focus(); if (c.length !== 4) return inC.focus();
        if (!H.conectar || !H.hayNube()) { msg.textContent = "Muy pronto: falta conectar la base de datos de las salas."; msg.className = "quiz-explica mal"; return; }
        b.disabled = true; msg.textContent = "Buscando la sala…"; msg.className = "quiz-explica"; guarda("cartas-nombre", n);
        H.conectar().then(function (N) {
          var sala = N.sala(c);
          return sala.leer().then(function (s) {
            if (!s || s.tipo !== "carrera") throw new Error("No encontré una carrera con el código " + c + ".");
            if (s.fase === "fin") throw new Error("Esa carrera ya terminó.");
            var n0 = Object.keys(s.j || {}).length;
            return (s.j && s.j[N.uid] ? Promise.resolve() : sala.poner("j/" + N.uid, { n: n, c: CAR_COLORES[n0 % CAR_COLORES.length], p: 0 })).then(function () { vaHash("carrera/" + c); });
          });
        }).catch(function (err) { b.disabled = false; msg.textContent = err && /carrera/.test(err.message || "") ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      };
      caja.appendChild(el("p", "papa-etiqueta", "Practicar solo"));
      caja.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; carrera(); }));
      caja.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; carrera(); }, { facil: "rivales lentos", medio: "", dificil: "rivales veloces" }));
      caja.appendChild(boton("🏁 Carrera contra la computadora", "boton", practica));
      var crea = el("div", "trivia-crear"); caja.appendChild(crea);
      crea.appendChild(el("p", "papa-etiqueta", "¿Eres maestro?"));
      crea.appendChild(el("p", "nota-reco", "Abre una sala, proyecta tu pantalla y que cada alumno entre con el código. Gana quien llegue primero a la meta."));
      crea.appendChild(boton("Crear una carrera", "boton-claro", crear));
    }
    function crear() {
      caja.innerHTML = "";
      caja.appendChild(el("p", "papa-etiqueta", "Materia"));
      caja.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; m = materia(n); tema(caja, m); crear(); }));
      caja.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; crear(); }));
      caja.appendChild(el("p", "papa-etiqueta", "Largo de la pista"));
      var largos = [[8, "Corta (8)"], [12, "Media (12)"], [20, "Larga (20)"]], fila = el("div", "chips");
      largos.forEach(function (x) { var b = el("button", "chip" + (st.meta === x[0] ? " activo" : ""), x[1]); b.onclick = function () { st.meta = x[0]; crear(); }; fila.appendChild(b); });
      caja.appendChild(fila);
      var msg = el("p", "quiz-explica"); caja.appendChild(msg);
      var b = boton("Abrir sala", "boton", function () {
        if (!H.conectar || !H.hayNube()) { msg.textContent = "Muy pronto: falta conectar la base de datos de las salas."; msg.className = "quiz-explica mal"; return; }
        b.disabled = true; msg.textContent = "Abriendo sala…";
        H.conectar().then(function (N) {
          var intento = 0;
          (function prueba() {
            var c = ""; for (var i = 0; i < 4; i++) c += H.LETRAS[Math.floor(Math.random() * H.LETRAS.length)];
            var sala = N.sala(c);
            sala.leer().then(function (s) {
              if (s && intento++ < 5) return prueba();
              return sala.crear({ tipo: "carrera", host: N.uid, creado: Date.now(), fase: "espera", meta: st.meta, materia: st.materia, nivel: st.nivel }).then(function () { vaHash("carrera/" + c); });
            }).catch(function () { b.disabled = false; msg.textContent = "No se pudo abrir la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
          })();
        }).catch(function () { b.disabled = false; msg.textContent = "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      });
      caja.appendChild(b);
      caja.appendChild(boton("← Volver", "boton-claro", menu));
    }
    // Práctica: tres rivales de la computadora.
    function practica() {
      caja.innerHTML = "";
      var meta = 12, t0 = Date.now(), fin = false, bien = 0, errores = [];
      var vel = { facil: 0.1, medio: 0.15, dificil: 0.22 }[st.nivel] || 0.17, calma = H.calma();
      if (calma) vel *= 0.35;
      var js = [{ id: "yo", n: lee("cartas-nombre", "") || "Tú", c: "#e03131", p: 0 }, { id: "b1", n: "Cometa", c: "#1c7ed6", p: 0 }, { id: "b2", n: "Neutrón", c: "#f59f00", p: 0 }, { id: "b3", n: "Ajolote", c: "#0ca678", p: 0 }];
      var vista = el("div"); caja.appendChild(vista);
      var semaforo = el("p", "car-semaforo", "🔴🔴🔴"); caja.appendChild(semaforo);
      function pinta() { vista.innerHTML = ""; vista.appendChild(pista(js, meta, "yo")); }
      pinta();
      var cuenta = 3, tab = null, id = null;
      var arranque = setInterval(function () {
        cuenta--; semaforo.textContent = cuenta > 0 ? "🔴".repeat(cuenta) + "⚫".repeat(3 - cuenta) : "🟢 ¡Arranca!";
        sonido(cuenta > 0 ? 440 : 880, 0.2, "square", 0.05);
        if (cuenta <= 0) { clearInterval(arranque); empieza(); }
      }, 800);
      quitarCarrera = function () { clearInterval(arranque); if (id) clearInterval(id); };
      function empieza() {
        t0 = Date.now();
        tab = tablero(caja, st, function (pasos, turbo) {
          bien++; js[0].p = Math.min(meta, js[0].p + pasos); js[0].turbo = turbo; setTimeout(function () { js[0].turbo = false; }, 900); revisa();
        }, function (q) { errores.push(q); js[0].ahogado = true; setTimeout(function () { js[0].ahogado = false; }, 3000); });
        id = setInterval(function () {
          if (!caja.isConnected) return clearInterval(id);
          js.slice(1).forEach(function (b, i) { if (!b.f) { b.p = Math.min(meta, b.p + vel * (0.4 + Math.random() * 1.2) * (1 + i * 0.12)); if (b.p >= meta) b.f = Date.now(); } });
          pinta(); revisa();
        }, 500);
      }
      function revisa() {
        if (fin) return;
        if (js[0].p >= meta && !js[0].f) js[0].f = Date.now();
        if (js[0].f || js.slice(1).every(function (b) { return b.f; })) {
          fin = true; clearInterval(id); if (tab) tab.para(); pinta();
          var lugar = js.slice().sort(function (a, b) { return (a.f || 9e15) - (b.f || 9e15) || b.p - a.p; }).indexOf(js[0]) + 1;
          var c = el("div", "fin-juego"); tema(c, m); caja.appendChild(c);
          c.appendChild(el("p", "trivia-grande", lugar === 1 ? "🏆 ¡Ganaste la carrera!" : "🏁 Llegaste en " + lugar + ".º lugar"));
          c.appendChild(el("p", null, bien + " respuestas correctas · " + mmss((Date.now() - t0) / 1000) + " min"));
          if (lugar === 1) { fiesta(); logro("carrera"); }
          semaforo.textContent = "";
          listaRepaso(c, errores, m.n);
          constancia(c, "Carrera de autos", m.n, "Lugar " + lugar + " de 4 contra la computadora (" + bien + " correctas)", Math.max(0, 5 - lugar), { calma: calma, cupon: { id: "carrera", gano: lugar === 1, dif: st.nivel === "dificil", bono: !errores.length } });
          c.appendChild(boton("Otra carrera", "boton", practica));
          c.appendChild(boton("← Menú de la carrera", "boton-claro", function () { carrera(); }));
        }
      }
    }
    // En vivo por sala: el maestro proyecta la pista y cada alumno responde en su celular.
    function salaCarrera(N, c, esHost) {
      salirCarrera();
      var sala = N.sala(c), tab = null, ultimo = null, faseVista = null, bien = 0, errores = [], terminoYo = false, enviando = false;
      caja.innerHTML = "";
      var cabeza = el("div"), vista = el("div"), zonaJ = el("div"); caja.appendChild(cabeza); caja.appendChild(vista); caja.appendChild(zonaJ);
      var quitar = sala.escuchar(function (s) {
        if (!s) { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "La sala ya no existe.")); return; }
        ultimo = s; pinta(s);
      });
      quitarCarrera = function () { quitar(); if (tab) tab.para(); };
      function lista(s) { var js = s.j || {}; return Object.keys(js).map(function (id) { var j = js[id]; return { id: id, n: j.n, c: j.c, p: j.p || 0, f: j.f, turbo: j.tb && Date.now() - j.tb < 1500 }; }); }
      function pinta(s) {
        st.materia = s.materia || st.materia; st.nivel = s.nivel || st.nivel; m = materia(st.materia); tema(caja, m);
        var js = lista(s);
        vista.innerHTML = ""; vista.appendChild(pista(js, s.meta, N.uid, esHost ? 0 : 6));
        if (s.fase !== faseVista) {
          faseVista = s.fase; cabeza.innerHTML = ""; zonaJ.innerHTML = "";
          if (s.fase === "espera") {
            if (esHost) {
              cabeza.appendChild(el("p", "papa-etiqueta", m.corto + " · pista de " + s.meta));
              cabeza.appendChild(el("p", null, "Que entren a Raíces y Alas → Juegos → Carrera de autos y escriban este código:"));
              cabeza.appendChild(el("p", "cartas-codigo", c));
              var bE = boton("🏁 Arrancar carrera", "boton", function () { sala.transaccion(function (x) { if (!x) return x; x.fase = "carrera"; x.t = Date.now(); return x; }); });
              zonaJ.appendChild(bE);
            } else cabeza.appendChild(el("p", "trivia-grande", "Sala " + c + " · esperando la salida…"));
          } else if (s.fase === "carrera") {
            cabeza.appendChild(el("p", "car-semaforo", "🟢 ¡En carrera! Meta: " + s.meta));
            if (esHost) zonaJ.appendChild(boton("Terminar carrera", "boton-claro", function () { sala.transaccion(function (x) { if (!x) return x; x.fase = "fin"; return x; }); }));
            else if (!terminoYo) {
              tab = tablero(zonaJ, st, function (pasos, turbo) {
                bien++;
                var yo = (ultimo.j || {})[N.uid] || {}, p = Math.min(s.meta, (yo.p || 0) + pasos);
                sala.poner("j/" + N.uid + "/p", p);
                if (turbo) sala.poner("j/" + N.uid + "/tb", Date.now());
                if (p >= s.meta && !enviando) { enviando = true; sala.poner("j/" + N.uid + "/f", Date.now()); }
              }, function (q) { errores.push(q); });
            }
          } else if (s.fase === "fin") { if (tab) { tab.para(); tab = null; } final(s); }
        }
        if (s.fase === "carrera") {
          var yo = js.filter(function (j) { return j.id === N.uid; })[0];
          if (yo && yo.f && !terminoYo) { terminoYo = true; if (tab) { tab.para(); tab = null; } zonaJ.innerHTML = ""; zonaJ.appendChild(el("p", "trivia-grande ok", "🏁 ¡Llegaste a la meta! Espera a los demás.")); }
          var todos = js.length && js.every(function (j) { return j.f; });
          if (esHost && todos) sala.transaccion(function (x) { if (!x) return x; x.fase = "fin"; return x; });
        }
      }
      function final(s) {
        var js = lista(s).sort(function (a, b) { return (a.f || 9e15) - (b.f || 9e15) || b.p - a.p; });
        var cj = el("div", "fin-juego"); tema(cj, m); zonaJ.appendChild(cj);
        cj.appendChild(el("p", "trivia-grande", "🏆 Podio"));
        var ol = el("ol", "trivia-top");
        js.forEach(function (j, i) { var li = el("li"); li.appendChild(el("span", null, (i < 3 ? ["🥇", "🥈", "🥉"][i] + " " : "") + j.n)); li.appendChild(el("strong", null, j.f ? mmss((j.f - s.t) / 1000) : j.p + "/" + s.meta)); ol.appendChild(li); });
        cj.appendChild(ol); fiesta();
        if (!esHost) {
          var lugar = js.map(function (j) { return j.id; }).indexOf(N.uid) + 1;
          if (lugar === 1) logro("carrera");
          listaRepaso(cj, errores, m.n);
          constancia(cj, "Carrera de autos", m.n, "Lugar " + lugar + " de " + js.length + " en la sala " + c + " (" + bien + " correctas)", bien);
        } else cj.appendChild(boton("Nueva carrera", "boton", function () { location.hash = "carrera"; }));
      }
    }
  }

  // ======================================================================
  // Ruleta del saber: eliges la temática, giras la ruleta y respondes.
  // Dos aciertos en una categoría dan su semilla; gana quien junte todas.
  // Solo (con 3 corazones) o contra otra persona pasando el celular.
  // ======================================================================
  var rulEstado = { tema: "Todas", nivel: "medio", modo: "solo", nombres: ["", ""] };
  var RUL_NIV = { facil: 25, medio: 18, dificil: 12 };
  var RUL_ICO = { "Desarrollo Sustentable": "🌎", "Química": "⚗️", "Ecología y medio ambiente": "🍃", "Inglés": "💬" };
  var RUL_COL = ["#2b8a3e", "#5f3dc4", "#0b7285", "#d9480f", "#c2255c", "#e67700", "#1971c2"];
  var POR_SEMILLA = 2;
  // Categorías de la ruleta según la temática elegida.
  function categorias(tema) {
    var out = [];
    if (tema === "Todas") {
      MATERIAS.forEach(function (m) { var b = banco(m.n); if (b.length) out.push({ n: m.corto, ico: RUL_ICO[m.n] || "⭐", c: m.c, b: b, mat: m.n }); });
    } else {
      (D.retos || []).forEach(function (r) {
        if ((ALIAS[r.materia] || r.materia) !== tema) return;
        out.push({ n: r.titulo, ico: "📘", b: r.preguntas.map(function (q) { return { p: q.p, o: q.opciones.map(String), r: q.r, e: q.explica || "" }; }), mat: tema });
      });
      var vf = banco(tema).filter(function (q) { return q.vf; });
      if (vf.length) out.push({ n: "Verdadero o falso", ico: "⚖️", b: vf, mat: tema });
      out.forEach(function (c, i) { c.c = RUL_COL[i % RUL_COL.length]; });
    }
    return out;
  }
  function ruletaSVG(cats) {
    var n = cats.length + 1, a = 360 / n, R = 100, s = '<svg viewBox="-110 -110 220 220" aria-hidden="true"><g class="rul-giro">';
    var todos = cats.concat([{ n: "Comodín", ico: "🎲", c: "#f59f00" }]);
    todos.forEach(function (c, i) {
      var a0 = (i * a - 90) * Math.PI / 180, a1 = ((i + 1) * a - 90) * Math.PI / 180, am = ((i + 0.5) * a - 90) * Math.PI / 180;
      s += '<path d="M0 0 L' + (R * Math.cos(a0)).toFixed(2) + ' ' + (R * Math.sin(a0)).toFixed(2) + ' A' + R + ' ' + R + ' 0 ' + (a > 180 ? 1 : 0) + ' 1 ' + (R * Math.cos(a1)).toFixed(2) + ' ' + (R * Math.sin(a1)).toFixed(2) + 'Z" fill="' + c.c + '" stroke="#fff" stroke-width="2"/>';
      s += '<text x="' + (66 * Math.cos(am)).toFixed(2) + '" y="' + (66 * Math.sin(am)).toFixed(2) + '" font-size="22" text-anchor="middle" dominant-baseline="central">' + c.ico + '</text>';
    });
    s += '</g><circle r="20" fill="#fff" stroke="#dee2e6" stroke-width="3"/><text y="1" font-size="18" text-anchor="middle" dominant-baseline="central">🌱</text></svg>';
    return s;
  }
  function ruleta() {
    var st = rulEstado;
    cabecera("Ruleta del saber", "Elige la temática y gira la ruleta. Con " + POR_SEMILLA + " aciertos en una categoría ganas su semilla 🌱. Gana quien junte todas.");
    var caja = el("div", "quiz rul"); panel.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "Temática"));
    var fila = el("div", "chips");
    ["Todas"].concat(MATERIAS.map(function (m) { return m.n; })).forEach(function (t) {
      var b = el("button", "chip" + (st.tema === t ? " activo" : ""), t === "Todas" ? "🎡 Todas las materias" : (RUL_ICO[t] || "") + " " + materia(t).corto);
      b.onclick = function () { st.tema = t; ruleta(); }; fila.appendChild(b);
    });
    caja.appendChild(fila);
    // Inglés usa el banco del libro: se baja si falta y la pantalla se vuelve a dibujar.
    if (st.tema === "Inglés" && H.bancoIngles) H.bancoIngles(function () { if (caja.isConnected) ruleta(); });
    var cats = categorias(st.tema);
    caja.appendChild(el("p", "nota-reco", "Categorías: " + cats.map(function (c) { return c.ico + " " + c.n; }).join(" · ") + " · 🎲 Comodín (tú eliges)"));
    caja.appendChild(el("p", "papa-etiqueta", "Nivel"));
    caja.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; ruleta(); }, { facil: RUL_NIV.facil + " s", medio: RUL_NIV.medio + " s", dificil: RUL_NIV.dificil + " s" }));
    caja.appendChild(el("p", "papa-etiqueta", "¿Contra quién?"));
    var modos = el("div", "chips");
    [["solo", "🙋 Contra mí mismo"], ["duo", "🤝 Contra otra persona"]].forEach(function (x) {
      var b = el("button", "chip" + (st.modo === x[0] ? " activo" : ""), x[1]); b.onclick = function () { st.modo = x[0]; ruleta(); }; modos.appendChild(b);
    });
    caja.appendChild(modos);
    var ins = [];
    if (st.modo === "duo") {
      caja.appendChild(el("p", "nota-reco", "Se juega en un solo celular: cuando alguien falla, le pasa el celular al otro."));
      var f = el("div", "rul-nombres");
      [0, 1].forEach(function (i) { var inp = el("input"); inp.maxLength = 16; inp.placeholder = "Jugador " + (i + 1); inp.value = st.nombres[i] || (i === 0 ? lee("cartas-nombre", "") : ""); inp.autocomplete = "off"; ins.push(inp); f.appendChild(inp); });
      caja.appendChild(f);
    } else {
      var rec = lee("rul-record", {})[st.tema + "|" + st.nivel];
      caja.appendChild(el("p", "nota-reco", "Tienes 3 corazones: cada error te quita uno." + (rec ? " 🏆 Tu récord: " + rec + " puntos." : "")));
    }
    if (cats.length < 2) { caja.appendChild(el("p", "aviso", "Todavía no hay suficientes preguntas de esta temática.")); return; }
    caja.appendChild(boton("🎡 ¡A jugar!", "boton vof-empezar", function () {
      if (st.modo === "duo") st.nombres = ins.map(function (x, i) { return x.value.trim() || "Jugador " + (i + 1); });
      ruletaJuego(cats);
    }));
  }
  function ruletaJuego(cats) {
    var st = rulEstado, seg = RUL_NIV[st.nivel] || 18, duo = st.modo === "duo", t0 = Date.now();
    var colas = cats.map(function (c) { return cola(c.b); });
    var js = (duo ? st.nombres : [lee("cartas-nombre", "") || "Tú"]).map(function (n) { return { n: n, sem: cats.map(function () { return 0; }), bien: 0, mal: 0 }; });
    var turno = 0, vidas = 3, giro = 0, errores = [], fin = false;
    var temaM = st.tema === "Todas" ? null : materia(st.tema);
    cabecera("Ruleta del saber", st.tema === "Todas" ? "Todas las materias" : st.tema);
    var caja = el("div", "quiz rul"); if (temaM) tema(caja, temaM); panel.appendChild(caja);
    var marcador = el("div", "rul-marcador"); caja.appendChild(marcador);
    var zona = el("div", "rul-zona"); caja.appendChild(zona);
    function semillas(j) { return j.sem.filter(function (x) { return x >= POR_SEMILLA; }).length; }
    function pintaMarcador() {
      marcador.innerHTML = "";
      js.forEach(function (j, k) {
        var d = el("div", "rul-jugador" + (k === turno ? " turno" : ""));
        d.appendChild(el("strong", null, (duo && k === turno ? "▶ " : "") + j.n));
        var fila = el("div", "rul-semillas");
        cats.forEach(function (c, i) {
          var s = el("span", "rul-semilla" + (j.sem[i] >= POR_SEMILLA ? " ganada" : j.sem[i] ? " media" : ""), c.ico);
          s.title = c.n; s.style.setProperty("--sc", c.c); fila.appendChild(s);
        });
        d.appendChild(fila);
        d.appendChild(el("span", "rul-dato", semillas(j) + "/" + cats.length + " 🌱" + (duo ? "" : " · " + "❤️".repeat(vidas) + "🤍".repeat(3 - vidas))));
        marcador.appendChild(d);
      });
    }
    function girar() {
      zona.innerHTML = ""; pintaMarcador();
      var j = js[turno];
      if (duo) zona.appendChild(el("p", "trivia-grande", "Turno de " + j.n));
      var rueda = el("div", "rul-rueda"); rueda.innerHTML = ruletaSVG(cats) + '<span class="rul-flecha">▼</span>'; zona.appendChild(rueda);
      var g = rueda.querySelector(".rul-giro"); g.style.transform = "rotate(" + giro + "deg)";
      var bG = boton("🎡 Girar", "boton vof-empezar", function () {
        bG.disabled = true;
        var n = cats.length + 1, a = 360 / n, i = Math.floor(Math.random() * n);
        var objetivo = 360 - (i * a + a / 2 + (Math.random() - 0.5) * a * 0.7);
        giro = giro - (giro % 360) + 360 * 5 + objetivo;
        void g.getBoundingClientRect(); g.style.transform = "rotate(" + giro + "deg)";
        var tics = 0, id = setInterval(function () { sonido(700 + (tics++ % 2) * 200, 0.03, "square", 0.03); if (tics > 22) clearInterval(id); }, 120);
        setTimeout(function () { if (!caja.isConnected) return; if (i === cats.length) comodin(); else pregunta(i); }, 3300);
      });
      zona.appendChild(bG);
    }
    function comodin() {
      zona.innerHTML = "";
      zona.appendChild(el("p", "trivia-grande", "🎲 ¡Comodín! Elige la categoría"));
      var ops = el("div", "quiz-opciones"); zona.appendChild(ops);
      cats.forEach(function (c, i) {
        var hecho = js[turno].sem[i] >= POR_SEMILLA;
        var b = boton(c.ico + " " + c.n + (hecho ? " ✓" : ""), "opcion", function () { pregunta(i); }); b.disabled = hecho; ops.appendChild(b);
      });
    }
    function pregunta(i) {
      var c = cats[i], j = js[turno];
      // Si ya tiene esa semilla, la pregunta cuenta para otra que le falte.
      zona.innerHTML = ""; tema(zona, materia(c.mat));
      var etiqueta = el("p", "rul-cat", c.ico + " " + c.n); etiqueta.style.setProperty("--sc", c.c); zona.appendChild(etiqueta);
      if (j.sem[i] >= POR_SEMILLA) zona.appendChild(el("p", "nota-reco", "Ya tienes esta semilla: si aciertas, cuenta para la que te falte."));
      var q = prepara(colas[i](), st.nivel), resp = false;
      var tiempo = el("div", "vof-tiempo"); var rel = el("i"); tiempo.appendChild(rel); zona.appendChild(tiempo);
      zona.appendChild(el("p", "quiz-pregunta", q.p));
      var ops = el("div", "quiz-opciones" + (q.vf ? " dos" : "")); zona.appendChild(ops);
      var fb = el("p", "quiz-explica"); zona.appendChild(fb);
      q.o.forEach(function (o, k) { ops.appendChild(boton(o, "opcion", function () { contesta(k, this); })); });
      var limite = Date.now() + seg * 1000, calma = H.calma(); tiempo.hidden = calma;
      var id = calma ? null : setInterval(function () {
        if (!zona.isConnected || resp) return clearInterval(id);
        var r = limite - Date.now(); rel.style.width = Math.max(0, r / (seg * 1000) * 100) + "%"; tiempo.classList.toggle("urgente", r < 4000);
        if (r <= 0) { clearInterval(id); contesta(-1, null); }
      }, 100);
      function contesta(k, b) {
        if (resp) return; resp = true;
        ops.querySelectorAll("button").forEach(function (x, n) { x.disabled = true; if (n === q.r) x.classList.add("correcta"); });
        var sigB;
        if (k === q.r) {
          j.bien++;
          var dest = j.sem[i] < POR_SEMILLA ? i : j.sem.findIndex(function (x) { return x < POR_SEMILLA; });
          j.sem[dest]++;
          var gano = j.sem[dest] === POR_SEMILLA;
          fb.textContent = (gano ? "🌱 ¡Ganaste la semilla de " + cats[dest].n + "! " : "¡Correcto! ") + q.e; fb.className = "quiz-explica ok";
          if (gano) fiesta();
          pintaMarcador();
          if (semillas(j) >= cats.length) { setTimeout(function () { final(j); }, 1500); return; }
          sigB = boton("🎡 Girar otra vez", "boton", girar);
        } else {
          if (b) b.classList.add("incorrecta");
          j.mal++; errores.push(q);
          fb.textContent = (k < 0 ? "Se acabó el tiempo. " : "Casi. ") + "Era: " + q.o[q.r] + ". " + H.porque(q, k) + q.e; fb.className = "quiz-explica mal";
          if (!duo) {
            vidas--; pintaMarcador();
            if (vidas <= 0) { setTimeout(function () { final(null); }, 1800); return; }
            sigB = boton("🎡 Girar otra vez", "boton", girar);
          } else {
            var otro = js[1 - turno];
            sigB = boton("📱 Pasa el celular a " + otro.n, "boton", function () { turno = 1 - turno; girar(); });
          }
        }
        zona.appendChild(sigB); sigB.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
    function final(ganador) {
      if (fin) return; fin = true;
      zona.innerHTML = ""; pintaMarcador();
      var c = el("div", "fin-juego"); if (temaM) tema(c, temaM); zona.appendChild(c);
      var mat = temaM ? temaM.n : "Varias materias", tiempoTxt = mmss((Date.now() - t0) / 1000) + " min";
      if (duo) {
        c.appendChild(el("p", "trivia-grande", "🏆 ¡Ganó " + ganador.n + "!"));
        js.forEach(function (j) { c.appendChild(el("p", null, j.n + ": " + semillas(j) + "/" + cats.length + " semillas · " + j.bien + " correctas")); });
        c.appendChild(el("p", null, "⏱ " + tiempoTxt));
        fiesta(); logro("ruleta");
        listaRepaso(c, errores, mat);
        constancia(c, "Ruleta del saber (2 jugadores)", mat, "Ganó " + ganador.n + " a " + js[ganador === js[0] ? 1 : 0].n + " (" + semillas(js[0]) + " a " + semillas(js[1]) + " semillas)", ganador.bien, { calma: H.calma() });
      } else {
        var j = js[0], pts = j.bien * 100 + (ganador ? vidas * 150 + 300 : 0);
        c.appendChild(el("p", "trivia-grande", ganador ? "🌳 ¡Juntaste todas las semillas!" : "💔 Te quedaste sin corazones"));
        c.appendChild(el("p", "quiz-puntos", pts + " puntos"));
        c.appendChild(el("p", null, semillas(j) + "/" + cats.length + " semillas · " + j.bien + " correctas · " + j.mal + " errores · " + tiempoTxt));
        if (record("rul-record", st.tema + "|" + st.nivel, pts, c) || ganador) fiesta();
        if (ganador) logro("ruleta");
        listaRepaso(c, errores, mat);
        constancia(c, "Ruleta del saber", mat, semillas(j) + " de " + cats.length + " semillas (" + j.bien + " correctas, " + j.mal + " errores)", pts, { calma: H.calma(), cupon: { id: "ruleta", gano: !!ganador, dif: st.nivel === "dificil", bono: j.mal === 0 } });
      }
      c.appendChild(boton("Jugar otra vez", "boton", function () { ruletaJuego(cats); }));
      c.appendChild(boton("Cambiar temática", "boton-claro", ruleta));
    }
    girar();
  }

  // ---------- Duelo 1 contra 1: los dos responden las mismas 10 preguntas, cada quien en su celular ----------
  // Sala en salas/<CÓDIGO> con tipo "duelo": { m, q: [preguntas], cr, t, j: { uid: { n, i, ok, ms, f } } }
  var dueEstado = { materia: MATERIAS[0].n }, dueQuita = null;
  function salirDuelo() { if (dueQuita) { dueQuita(); dueQuita = null; } }
  function miNombreDuelo() { var c = lee("cuenta", null); return (c && c.n) || lee("cartas-nombre", ""); }
  function duelo(arg) {
    salirDuelo();
    var st = dueEstado, m = materia(st.materia);
    cabecera("⚔️ Duelo 1 contra 1", "Reta a un compañero: los dos responden las mismas 10 preguntas, cada quien en su celular. Gana quien acierte más; si empatan, el más rápido.");
    var caja = el("div", "quiz duelo"); tema(caja, m); panel.appendChild(caja);
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (!H.conectar || !H.hayNube()) { caja.appendChild(el("p", null, "Muy pronto: falta conectar la base de datos de las salas.")); return; }
    if (cod.length === 4) {
      caja.appendChild(el("p", null, "Conectando con el duelo " + cod + "…"));
      H.conectar().then(function (N) { return N.sala(cod).leer().then(function (s) { if (s && s.tipo === "duelo" && s.j && s.j[N.uid]) enSala(N, cod); else menu(); }); }).catch(menu);
    } else menu();
    function menu() {
      if (!caja.isConnected) return;
      caja.innerHTML = "";
      var inN = el("input"); inN.maxLength = 20; inN.placeholder = "Tu nombre"; inN.value = miNombreDuelo(); inN.autocomplete = "off";
      caja.appendChild(inN);
      caja.appendChild(el("p", "papa-etiqueta", "Crear un duelo"));
      caja.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; duelo(); }));
      caja.appendChild(boton("⚔️ Crear duelo y pasarle el código", "boton", function () {
        var n = inN.value.trim(); if (!n) return inN.focus(); guarda("cartas-nombre", n);
        var lista = banco(st.materia, { max: 60 }); if (lista.length < 10) lista = lista.concat(banco(st.materia));
        var q = (H.saca ? H.saca(lista, 10) : mezcla(lista).slice(0, 10)).map(function (x) { var p = prepara(x, "medio"); return { p: p.p, o: p.o, r: p.r, e: p.e || "" }; });
        var A = "ABCDEFGHJKLMNPQRSTUVWXYZ", c = ""; for (var i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
        H.conectar().then(function (N) {
          var j = {}; j[N.uid] = { n: n, i: 0, ok: 0, ms: 0 };
          return N.sala(c).crear({ tipo: "duelo", m: st.materia, q: q, cr: N.uid, t: Date.now(), j: j });
        }).then(function () { vaHash("duelo/" + c); }).catch(function () { H.aviso && H.aviso("No se pudo crear el duelo. Revisa tu internet."); });
      }));
      caja.appendChild(el("p", "papa-etiqueta", "Entrar al duelo de un compañero"));
      var f = el("form", "trivia-entrar"), inC = el("input"), b = el("button", "boton", "Entrar"); b.type = "submit";
      inC.maxLength = 4; inC.placeholder = "Código"; inC.className = "trivia-cod"; inC.autocomplete = "off"; inC.setAttribute("autocapitalize", "characters"); if (cod.length === 4) inC.value = cod;
      f.appendChild(inC); f.appendChild(b); caja.appendChild(f);
      var msg = el("p", "quiz-explica"); caja.appendChild(msg);
      f.onsubmit = function (e) {
        e.preventDefault();
        var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
        if (!n) return inN.focus(); if (c.length !== 4) return inC.focus();
        b.disabled = true; guarda("cartas-nombre", n); msg.textContent = "Buscando el duelo…"; msg.className = "quiz-explica";
        H.conectar().then(function (N) {
          var sala = N.sala(c);
          return sala.leer().then(function (s) {
            if (!s || s.tipo !== "duelo") throw new Error("No encontré un duelo con el código " + c + ".");
            var ids = Object.keys(s.j || {});
            if (!s.j[N.uid] && ids.length >= 2) throw new Error("Ese duelo ya tiene a sus dos jugadores.");
            return (s.j[N.uid] ? Promise.resolve() : sala.poner("j/" + N.uid, { n: n, i: 0, ok: 0, ms: 0 })).then(function () { vaHash("duelo/" + c); });
          });
        }).catch(function (err) { b.disabled = false; msg.textContent = err && /duelo/.test(err.message || "") ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      };
    }
    function enSala(N, c) {
      var sala = N.sala(c), s = null, yo = N.uid, preg = -1, t0 = 0, tq = 0, constHecha = false, errores = [], respondiendo = false;
      var marcador = el("div", "duelo-marcador"), zona = el("div");
      caja.innerHTML = ""; caja.appendChild(marcador); caja.appendChild(zona);
      dueQuita = sala.escuchar(function (v) { if (!caja.isConnected) return salirDuelo(); s = v; if (s) pinta(); });
      function rival() { var k = Object.keys(s.j || {}).filter(function (x) { return x !== yo; })[0]; return k ? s.j[k] : null; }
      function pinta() {
        var me = s.j[yo], r = rival();
        marcador.innerHTML = "";
        [[me, "Tú"], [r, "Rival"]].forEach(function (x) {
          var d = el("div", "duelo-jug" + (x[0] && x[0].f ? " fin" : ""));
          d.appendChild(el("strong", null, x[0] ? x[0].n : "Esperando…"));
          d.appendChild(el("span", null, x[0] ? (x[0].ok || 0) + " ✓ · " + (x[0].i || 0) + "/10" : x[1]));
          var br = el("div", "cuenta-barra"), ll = el("span"); ll.style.width = (x[0] ? 10 * (x[0].i || 0) : 0) + "%"; br.appendChild(ll); d.appendChild(br);
          marcador.appendChild(d);
        });
        if (!r) {
          if (zona.dataset.v !== "espera") { zona.dataset.v = "espera"; zona.innerHTML = ""; zona.appendChild(el("p", "trivia-grande", c)); zona.appendChild(el("p", null, "Pásale este código a tu compañero. Empieza cuando entre.")); }
          return;
        }
        if (me.f && r.f) return final(me, r);
        if (me.f) { if (zona.dataset.v !== "espera2") { zona.dataset.v = "espera2"; zona.innerHTML = ""; zona.appendChild(el("p", "trivia-grande", "⏳")); zona.appendChild(el("p", null, "Terminaste. Esperando a " + r.n + "…")); } return; }
        if (preg !== (me.i || 0) && !respondiendo) pregunta(me.i || 0);
      }
      function pregunta(i) {
        preg = i; zona.dataset.v = "q" + i; zona.innerHTML = "";
        if (!t0) t0 = Date.now(); tq = Date.now();
        var q = s.q[i];
        zona.appendChild(el("p", "papa-etiqueta", "Pregunta " + (i + 1) + " de " + s.q.length));
        zona.appendChild(el("p", "quiz-pregunta", q.p));
        var ops = el("div", "quiz-opciones"); zona.appendChild(ops);
        var fb = el("p", "quiz-explica"); zona.appendChild(fb);
        q.o.forEach(function (o, k) {
          var bt = el("button", "opcion", o);
          bt.onclick = function () {
            if (respondiendo) return; respondiendo = true;
            var ok = k === q.r; bt.classList.add(ok ? "correcta" : "incorrecta");
            if (!ok) { ops.children[q.r].classList.add("correcta"); errores.push({ p: q.p, o: q.o, r: q.r, e: q.e }); }
            fb.textContent = ok ? "¡Bien!" : "Era: " + q.o[q.r] + ". " + q.e; fb.className = "quiz-explica " + (ok ? "ok" : "mal");
            var me = s.j[yo], nuevo = { n: me.n, i: i + 1, ok: (me.ok || 0) + (ok ? 1 : 0), ms: Date.now() - t0 };
            if (i + 1 >= s.q.length) nuevo.f = Date.now();
            setTimeout(function () { respondiendo = false; sala.poner("j/" + yo, nuevo); }, ok ? 500 : 1400);
          };
          ops.appendChild(bt);
        });
      }
      function final(me, r) {
        if (zona.dataset.v === "fin") return; zona.dataset.v = "fin"; zona.innerHTML = "";
        salirDuelo();
        var gano = me.ok > r.ok || (me.ok === r.ok && me.ms < r.ms), empate = me.ok === r.ok && me.ms === r.ms;
        var c2 = el("div", "fin-juego"); tema(c2, materia(s.m)); zona.appendChild(c2);
        c2.appendChild(el("p", "trivia-grande", empate ? "🤝 ¡Empate!" : gano ? "🏆 ¡Ganaste el duelo!" : "⚔️ Ganó " + r.n));
        c2.appendChild(el("p", null, "Tú: " + me.ok + " de 10 en " + mmss(me.ms / 1000) + " · " + r.n + ": " + r.ok + " de 10 en " + mmss(r.ms / 1000)));
        if (gano) fiesta();
        listaRepaso(c2, errores, s.m);
        if (!constHecha) { constHecha = true; constancia(c2, "Duelo 1 contra 1 vs. " + r.n, s.m, (gano ? "Ganó" : empate ? "Empató" : "Perdió") + " " + me.ok + " a " + r.ok, me.ok); }
        c2.appendChild(boton("⚔️ Otro duelo", "boton", function () { location.hash = "duelo"; }));
      }
    }
  }

  // ======================================================================
  // Corre, liebre: carrera libre y sin fin de 3 carriles por la sierra.
  // Se esquivan nopales, piedras y ramas y se juntan semillas. Al tocar un
  // poder, el juego se pausa con una pregunta: bien = el poder dura el doble
  // y los puntos valen x2 mientras dure; mal = dura la mitad; saltar = normal.
  // Diseño propio (liebre del semidesierto).
  // ======================================================================
  var liebreEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  var LIE_NIV = {
    facil: { v0: 6, vmax: 15, acel: 0.15, vidas: 4, obst: 0.45 },
    medio: { v0: 7, vmax: 19, acel: 0.22, vidas: 3, obst: 0.6 },
    dificil: { v0: 8.5, vmax: 23, acel: 0.3, vidas: 3, obst: 0.8 }
  };
  var LIE_GANA = 8, LIE_BONO = 12, LIE_DURA = 10;
  var PODERES = {
    iman: { ico: "🧲", n: "Imán", d: "atrae las semillas de los 3 carriles" },
    escudo: { ico: "🛡️", n: "Escudo", d: "los obstáculos no te quitan vidas" },
    resorte: { ico: "🦘", n: "Súper salto", d: "saltas tan alto que pasas sobre todo" },
    doble: { ico: "🌻", n: "Cosecha doble", d: "cada semilla vale el doble" }
  };
  function liebre() {
    var st = liebreEstado, m = materia(st.materia), N = LIE_NIV[st.nivel] || LIE_NIV.medio, recK = st.materia + "|" + st.nivel + (H.calma() ? "|calma" : "");
    cabecera("Corre, liebre", "Carrera libre por la sierra. Esquiva, junta semillas y gana poderes respondiendo preguntas.");
    panel.appendChild(H.chipsMaterias(st.materia, function (n) { st.materia = n; liebre(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; liebre(); }, { facil: "4 vidas, más lento", medio: "3 vidas", dificil: "más rápido y más obstáculos" }));
    var preguntas = banco(st.materia, { max: 60 });
    var zona = el("div", "quiz esc-zona lie"); tema(zona, m); panel.appendChild(zona);
    if (!preguntas.length) { zona.appendChild(el("p", "aviso", "Todavía no hay preguntas de esta materia.")); return; }
    inicio(zona, m, "🐇 ¡A correr!", "Desliza el dedo (o usa las flechas): ← → cambias de carril, ↑ saltas las piedras y ↓ te agachas bajo las ramas. A los nopales solo se les esquiva. Toca un poder (🧲 🛡️ 🦘 🌻) y el juego se pausa con una pregunta: si aciertas, el poder dura el doble y tus puntos valen x2; si fallas, dura la mitad; si la saltas, dura lo normal. Tienes " + N.vidas + " vidas.", "lie-record", recK, jugar);
    var lp = el("ul", "lie-poderes"); zona.appendChild(lp);
    Object.keys(PODERES).forEach(function (k) { lp.appendChild(el("li", null, PODERES[k].ico + " " + PODERES[k].n + ": " + PODERES[k].d + ".")); });

    function jugar() {
      zona.innerHTML = "";
      var sig = cola(preguntas), bien = 0, mal = 0, saltadas = 0, errores = [], pts = 0, semillas = 0, dist = 0, fin = false, pausa = false, preguntando = false, calma = H.calma();
      var vidas = N.vidas, v = N.v0, t = 0, inv = 0, activos = {}, mult = 0;
      var campo = el("div", "esc-campo lie-campo"); zona.appendChild(campo);
      var L = lienzo(campo, 1.35, 0.72), c = L.ctx;
      var hud = el("div", "esc-hud lie-hud"); campo.appendChild(hud);
      var hV = el("span"), hP = el("span"); hud.appendChild(hV); hud.appendChild(hP);
      var barra = el("div", "lie-activos"); campo.appendChild(barra);
      var bPausa = boton("⏸", "lie-pausa", function () { alterna(); }); campo.appendChild(bPausa);
      var aviso = el("div", "esc-aviso"); campo.appendChild(aviso);
      var velo = el("div", "lie-velo"); velo.hidden = true; campo.appendChild(velo);
      // La pregunta va en una capa fija a pantalla completa (fuera del juego) para que no se apachurre en celulares chicos.
      var capa = el("div", "lie-pregunta"); capa.hidden = true; tema(capa, m); capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); document.body.appendChild(capa);
      function quitaCapa() { if (capa.parentNode) capa.parentNode.removeChild(capa); document.documentElement.classList.remove("lie-modal"); window.removeEventListener("hashchange", quitaCapa); }
      window.addEventListener("hashchange", quitaCapa);
      var pie = el("div", "esc-pie lie-pie"); zona.appendChild(pie);
      // Botones de control: responden al tocar (pointerdown) y también con teclado (Enter).
      function control(txt, etiqueta, f) {
        var b = boton(txt, "esc-flecha", function (e) { if (!e || e.detail === 0) f(); });
        b.setAttribute("aria-label", etiqueta);
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); f(); });
        pie.appendChild(b);
      }
      control("◀", "Carril de la izquierda", function () { carril(-1); }); control("⤒", "Saltar", function () { salta(); });
      control("⤓", "Agacharse", function () { agacha(); }); control("▶", "Carril de la derecha", function () { carril(1); });
      try { zona.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}

      // Mundo: z = distancia hacia adelante (en unidades), x = carril −1, 0, 1.
      var LEJOS = 80, CAM = 6, objetos = [], deco = [], polvo = [], proxObst = 22, proxPoder = 25;
      var jug = { x: 0, meta: 0, y: 0, vy: 0, agacha: 0, golpe: 0 };
      function quieto() { return fin || pausa || preguntando; }
      function avisa(txt, cls) { aviso.textContent = txt; aviso.className = "esc-aviso ver " + cls; clearTimeout(avisa.t); avisa.t = setTimeout(function () { aviso.className = "esc-aviso"; }, 1100); }
      function carril(d) { if (quieto()) return; jug.meta = Math.max(-1, Math.min(1, jug.meta + d)); sonido(d < 0 ? 420 : 480, 0.05, "triangle", 0.04); }
      function salta() { if (quieto() || jug.y > 0.01) return; jug.vy = activos.resorte ? 9.5 : 6.2; jug.agacha = 0; sonido(600, 0.1, "square", 0.04); }
      function agacha() { if (quieto()) return; jug.agacha = 0.75; if (jug.y > 0) jug.vy = Math.min(jug.vy, -8); sonido(260, 0.08, "triangle", 0.04); }
      function alterna() {
        if (fin || preguntando) return; pausa = !pausa; bPausa.textContent = pausa ? "▶" : "⏸"; velo.hidden = !pausa; velo.textContent = pausa ? "En pausa · toca ▶ para seguir" : "";
        if (!pausa) sigue();
      }
      function sigue() { ultimo = performance.now(); requestAnimationFrame(cuadro); }
      // Gestos en el lienzo
      var ini = null;
      L.cv.addEventListener("pointerdown", function (e) { e.preventDefault(); ini = { x: e.clientX, y: e.clientY, hecho: false }; try { L.cv.setPointerCapture(e.pointerId); } catch (er) {} });
      L.cv.addEventListener("pointermove", function (e) {
        if (!ini || ini.hecho) return; var dx = e.clientX - ini.x, dy = e.clientY - ini.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return; ini.hecho = true;
        if (Math.abs(dx) > Math.abs(dy)) carril(dx > 0 ? 1 : -1); else if (dy < 0) salta(); else agacha();
      });
      L.cv.addEventListener("pointerup", function (e) {
        if (ini && !ini.hecho) { var r = L.cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width; if (fx < 0.33) carril(-1); else if (fx > 0.67) carril(1); else salta(); }
        ini = null;
      });
      function tecla(e) {
        if (!zona.isConnected) return quita();
        if (preguntando) { var n = parseInt(e.key, 10); if (n >= 1 && n <= 4 && capa.ops && capa.ops[n - 1]) { capa.ops[n - 1].click(); e.preventDefault(); } return; }
        var k = e.key;
        if (k === "ArrowLeft" || k === "a") carril(-1); else if (k === "ArrowRight" || k === "d") carril(1);
        else if (k === "ArrowUp" || k === " " || k === "w") salta(); else if (k === "ArrowDown" || k === "s") agacha();
        else if (k === "p" || k === "Escape") alterna(); else return;
        e.preventDefault();
      }
      function oculta() { if (document.hidden && !pausa && !fin && !preguntando) alterna(); }
      function quita() { document.removeEventListener("keydown", tecla); document.removeEventListener("visibilitychange", oculta); L.quita(); quitaCapa(); }
      document.addEventListener("keydown", tecla); document.addEventListener("visibilitychange", oculta);

      // Poder + pregunta: el juego se detiene hasta que responda o la salte.
      function poder(tipo) {
        preguntando = true;
        var P = PODERES[tipo], q = prepara(sig(), st.nivel);
        sonido(880, 0.12, "sine", 0.05);
        capa.innerHTML = ""; capa.hidden = false; capa.ops = []; capa.scrollTop = 0; document.documentElement.classList.add("lie-modal");
        var caja = el("div", "lie-caja"); capa.appendChild(caja);
        caja.appendChild(el("p", "lie-poder", P.ico + " " + P.n + " · " + P.d));
        caja.appendChild(el("p", "lie-q", q.p));
        var ops = el("div", "quiz-opciones" + (q.o.length === 2 ? " dos" : "")); caja.appendChild(ops);
        var fbp = el("p", "quiz-explica"); caja.appendChild(fbp);
        var listo = false;
        q.o.forEach(function (o, i) {
          var b = boton((i + 1) + ". " + o, "opcion", function () { responde(i, b); }); ops.appendChild(b); capa.ops.push(b);
        });
        var bSalta = boton("Saltar pregunta (dura lo normal) ⏭", "boton-claro chico lie-saltar", function () { if (listo) return; listo = true; saltadas++; activa(tipo, 1, false); cierra(); });
        caja.appendChild(bSalta);
        function responde(i, b) {
          if (listo) return; listo = true;
          capa.ops.forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
          bSalta.remove();
          if (i === q.r) {
            bien++; fbp.textContent = "✓ ¡Correcto! " + P.n + " dura el doble y tus puntos valen x2." + (q.e ? " " + q.e : ""); fbp.className = "quiz-explica ok";
            activa(tipo, 2, true); setTimeout(cierra, 1300);
          } else {
            mal++; b.classList.add("incorrecta"); errores.push(q);
            fbp.textContent = "✗ La respuesta era: " + q.o[q.r] + "." + (q.e ? " " + q.e : "") + " " + P.n + " dura la mitad."; fbp.className = "quiz-explica mal";
            activa(tipo, 0.5, false);
            caja.appendChild(boton("Seguir corriendo ▶", "boton", cierra));
          }
        }
        function cierra() {
          capa.hidden = true; capa.innerHTML = ""; capa.ops = null; document.documentElement.classList.remove("lie-modal");
          preguntando = false; inv = Math.max(inv, 1); avisa("¡Ya!", "ok");
          if (!pausa && !fin) sigue();
        }
      }
      function activa(tipo, factor, x2) {
        var dura = LIE_DURA * factor;
        activos[tipo] = { fin: t + dura, total: dura };
        if (x2) mult = Math.max(mult, t + dura);
      }
      function pinta_activos() {
        barra.innerHTML = "";
        if (mult > t) barra.appendChild(el("span", "lie-x2", "x2"));
        Object.keys(activos).forEach(function (k) {
          var a = activos[k], s = el("span", "lie-activo"); s.appendChild(document.createTextNode(PODERES[k].ico + " " + Math.ceil(a.fin - t) + " s"));
          var b = el("i"); b.style.width = Math.max(0, 100 * (a.fin - t) / a.total) + "%"; s.appendChild(b); barra.appendChild(s);
        });
      }
      function suma(p) { pts += p * (mult > t ? 2 : 1); }

      function pega(txt, o) {
        if (activos.escudo) { if (o) { o.roto = true; for (var i = 0; i < 10; i++) polvo.push({ x: o.x, z: 0.3, y: 0.4, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 3, vida: 0.8, col: "#74c0fc" }); } avisa("🛡️ ¡Escudo!", "ok"); sonido(700, 0.1, "triangle", 0.05); return; }
        if (inv > 0) return;
        vidas--; inv = 1.6; jug.golpe = 0.5; efecto("mal");
        sonido(180, 0.25, "sawtooth", 0.06); avisa(txt, "mal");
        if (navigator.vibrate) try { navigator.vibrate(120); } catch (e) {}
        if (vidas <= 0) setTimeout(termina, 600);
      }

      // Generación del camino
      function generaObst(z) {
        var libres = mezcla([-1, 0, 1]), n = Math.random() < N.obst * 0.45 ? 2 : 1;
        for (var i = 0; i < n; i++) {
          var r = Math.random(), tipo = r < 0.4 ? "piedra" : r < 0.7 ? "rama" : "nopal";
          objetos.push({ tipo: tipo, x: libres[i], z: z });
        }
        var lx = libres[2];
        if (Math.random() < 0.75) for (var s = 0; s < 5; s++) objetos.push({ tipo: "semilla", x: lx, z: z + 3 + s * 1.6 });
        if (vidas < N.vidas && Math.random() < 0.05) objetos.push({ tipo: "vida", x: n === 1 ? libres[1] : lx, z: z + 6 });
      }
      function generaPoder(z) {
        var tipos = Object.keys(PODERES).filter(function (k) { return !activos[k]; });
        if (!tipos.length) return;
        var x = [-1, 0, 1][Math.floor(Math.random() * 3)];
        objetos = objetos.filter(function (o) { return !(Math.abs(o.z - z) < 5 && o.tipo !== "semilla"); });
        objetos.push({ tipo: "poder", p: tipos[Math.floor(Math.random() * tipos.length)], x: x, z: z });
      }
      for (var i = 0; i < 30; i++) deco.push({ lado: i % 2 ? 1 : -1, z: Math.random() * LEJOS, tipo: Math.random() < 0.5 ? "maguey" : Math.random() < 0.6 ? "nopalito" : "roca", d: 2.4 + Math.random() * 2.5 });

      // Proyección
      function hz() { return L.H * 0.34; }
      function piso() { return L.H * 0.93; }
      function esc(z) { return CAM / (Math.max(z, -CAM * 0.9) + CAM); }
      function sx(x, z) { return L.W / 2 + x * L.W * 0.3 * esc(z); }
      function sy(z) { return hz() + (piso() - hz()) * esc(z); }

      var ultimo = performance.now();
      function cuadro(ahora) {
        if (!campo.isConnected) return quita();
        if (pausa || preguntando || fin) return;
        var dt = Math.min(0.05, (ahora - ultimo) / 1000) * (calma ? 0.5 : 1); ultimo = ahora; t += dt;
        var antes = Math.floor(v / 3);
        v = Math.min(N.vmax, v + N.acel * dt);
        if (Math.floor(v / 3) > antes) { avisa(v >= N.vmax ? "🔥 ¡Velocidad máxima!" : "⚡ ¡Más rápido!", "ok"); sonido(520, 0.08, "square", 0.04); setTimeout(function () { sonido(780, 0.1, "square", 0.04); }, 90); }
        var dz = v * dt; dist += dz; suma(dz);
        jug.x += (jug.meta - jug.x) * Math.min(1, dt * 14);
        if (jug.y > 0 || jug.vy > 0) { jug.vy -= 16 * dt; jug.y = Math.max(0, jug.y + jug.vy * dt); if (jug.y === 0) jug.vy = 0; }
        jug.agacha = Math.max(0, jug.agacha - dt); jug.golpe = Math.max(0, jug.golpe - dt); inv = Math.max(0, inv - dt);
        Object.keys(activos).forEach(function (k) { if (activos[k].fin <= t) { delete activos[k]; avisa(PODERES[k].ico + " se acabó", ""); } });
        proxObst -= dz; if (proxObst <= 0) { generaObst(LEJOS); proxObst = 7 + (1 - N.obst) * 14 + Math.random() * 8; }
        proxPoder -= dz; if (proxPoder <= 0) { generaPoder(LEJOS); proxPoder = 70 + Math.random() * 40; }
        var carrilJ = Math.round(jug.x), toca = null;
        objetos.forEach(function (o) {
          o.z -= dz;
          if (o.toca || o.roto) return;
          if (activos.iman && o.tipo === "semilla" && o.z < 10) o.x += (jug.x - o.x) * Math.min(1, dt * 6);
          if (Math.abs(o.z) > 0.7) return;
          var mismo = o.tipo === "semilla" && activos.iman ? Math.abs(o.x - jug.x) < 0.6 : o.x === carrilJ && Math.abs(jug.x - carrilJ) <= 0.35;
          if (!mismo) return;
          if (o.tipo === "semilla") { o.toca = true; semillas += activos.doble ? 2 : 1; suma(activos.doble ? 20 : 10); sonido(1200 + (semillas % 5) * 80, 0.04, "sine", 0.03); return; }
          if (o.tipo === "vida") { o.toca = true; if (vidas < N.vidas) { vidas++; avisa("+1 vida", "ok"); sonido(880, 0.15, "sine", 0.05); } return; }
          if (o.tipo === "poder") { o.toca = true; toca = o.p; return; }
          if (activos.resorte && jug.y > 0.45) return;
          if (o.tipo === "piedra" && jug.y > 0.45) return;
          if (o.tipo === "rama" && jug.agacha > 0) return;
          o.toca = true; pega(o.tipo === "nopal" ? "¡Auch, un nopal!" : o.tipo === "piedra" ? "¡Tropezaste!" : "¡Una rama!", o);
        });
        objetos = objetos.filter(function (o) { return o.z > -CAM * 0.8 && !o.roto && !(o.toca && (o.tipo === "semilla" || o.tipo === "vida" || o.tipo === "poder")); });
        deco.forEach(function (d) { d.z -= dz; if (d.z < -2) { d.z += LEJOS + 2; d.d = 2.4 + Math.random() * 2.5; } });
        if (Math.random() < dt * 14 && jug.y === 0) polvo.push({ x: jug.x + (Math.random() - 0.5) * 0.3, z: -0.2, y: 0.1, vx: (Math.random() - 0.5), vy: 0.6 + Math.random(), vida: 0.6, col: "#d9b38c" });
        polvo = polvo.filter(function (p) { p.x += p.vx * dt * 0.3; p.y += p.vy * dt; p.vy -= 4 * dt; p.vida -= dt; return p.vida > 0; });
        pinta();
        hV.textContent = "❤️ " + Math.max(0, vidas);
        hP.textContent = Math.round(v * 3.6) + " km/h · " + Math.floor(dist) + " m · 🌱" + semillas + " · ★" + Math.floor(pts);
        pinta_activos();
        if (toca) { poder(toca); return; }
        if (!fin) requestAnimationFrame(cuadro);
      }

      // Dibujo
      function pinta() {
        c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        var W = L.W, Hh = L.H, h0 = hz();
        // Con el sitio en modo oscuro la carrera es de noche.
        var noche = document.documentElement.classList.contains("oscuro");
        var cielo = c.createLinearGradient(0, 0, 0, h0); cielo.addColorStop(0, noche ? "#141a3a" : "#4dabf7"); cielo.addColorStop(1, noche ? "#3b2f6b" : "#ffe8cc"); c.fillStyle = cielo; c.fillRect(0, 0, W, h0 + 1);
        if (noche) {
          c.fillStyle = "rgba(255,255,255,.8)"; for (var e = 0; e < 26; e++) c.fillRect((e * 0.6180339 % 1) * W, (e * 0.7548777 % 1) * h0 * 0.8, 1.6, 1.6);
          c.fillStyle = "#f1f3f5"; c.beginPath(); c.arc(W * 0.8, h0 * 0.35, 16, 0, 7); c.fill(); c.fillStyle = "#141a3a"; c.beginPath(); c.arc(W * 0.8 + 7, h0 * 0.35 - 4, 14, 0, 7); c.fill();
        } else { c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(W * 0.8, h0 * 0.35, 18, 0, 7); c.fill(); }
        // Nubes y sierra (se desplazan despacio)
        c.fillStyle = noche ? "rgba(180,190,230,.25)" : "rgba(255,255,255,.85)";
        [[0.15, 0.25], [0.5, 0.15], [0.9, 0.3]].forEach(function (n, i) { var x = ((n[0] * W - dist * 0.4 * (i + 1)) % (W + 120) + W + 120) % (W + 120) - 60; c.beginPath(); c.ellipse(x, n[1] * h0, 28, 9, 0, 0, 7); c.ellipse(x + 18, n[1] * h0 - 6, 18, 9, 0, 0, 7); c.fill(); });
        function sierra(col, alto, fase, vel) {
          c.fillStyle = col; c.beginPath(); c.moveTo(0, h0);
          for (var x = 0; x <= W; x += 10) { var u = (x + dist * vel) / 60 + fase; c.lineTo(x, h0 - alto * (0.55 + 0.25 * Math.sin(u) + 0.2 * Math.sin(u * 2.3 + 1))); }
          c.lineTo(W, h0); c.closePath(); c.fill();
        }
        sierra(noche ? "#2b2552" : "#b197fc", Hh * 0.13, 0, 0.3); sierra(noche ? "#3d2a22" : "#9c6644", Hh * 0.08, 2, 0.8);
        // Suelo
        var suelo = c.createLinearGradient(0, h0, 0, Hh); suelo.addColorStop(0, noche ? "#5c4a2e" : "#e9c46a"); suelo.addColorStop(1, noche ? "#7a5a3a" : "#d4a373"); c.fillStyle = suelo; c.fillRect(0, h0, W, Hh - h0);
        // Camino
        var zf = LEJOS, zn = -CAM * 0.5;
        c.fillStyle = noche ? "#8a6240" : "#c08552"; c.beginPath(); c.moveTo(sx(-1.6, zf), sy(zf)); c.lineTo(sx(1.6, zf), sy(zf)); c.lineTo(sx(1.6, zn), sy(zn)); c.lineTo(sx(-1.6, zn), sy(zn)); c.closePath(); c.fill();
        // Franjas que se mueven
        for (var k = 0; k < 22; k++) {
          var z1 = k * 4 - (dist % 8), z2 = z1 + 2; if (z1 > zf) continue;
          c.fillStyle = "rgba(0,0,0,.06)"; c.beginPath(); c.moveTo(sx(-1.6, z1), sy(z1)); c.lineTo(sx(1.6, z1), sy(z1)); c.lineTo(sx(1.6, z2), sy(z2)); c.lineTo(sx(-1.6, z2), sy(z2)); c.closePath(); if (k % 2 === 0) c.fill();
        }
        c.strokeStyle = "rgba(255,248,220,.75)"; c.lineWidth = 2; c.setLineDash([10, 14]); c.lineDashOffset = dist * 8;
        [-0.5, 0.5].forEach(function (x) { c.beginPath(); c.moveTo(sx(x, zf), sy(zf)); c.lineTo(sx(x, zn), sy(zn)); c.stroke(); });
        c.setLineDash([]);
        // Todo lo que está en el camino, de lejos a cerca
        var lista = objetos.concat(deco.map(function (d) { return { tipo: d.tipo, x: d.lado * d.d, z: d.z, deco: true }; }));
        lista.sort(function (a, b) { return b.z - a.z; });
        var jugDibujada = false;
        lista.forEach(function (o) {
          if (!jugDibujada && o.z < 0.2) { dibujaLiebre(); jugDibujada = true; }
          if (o.z > LEJOS) return;
          var s = esc(o.z), x = sx(o.x, o.z), y = sy(o.z), u = L.W * 0.3 * s;
          c.globalAlpha = Math.min(1, (LEJOS - o.z) / 12);
          dibuja(o, x, y, u, s);
          c.globalAlpha = 1;
        });
        if (!jugDibujada) dibujaLiebre();
        polvo.forEach(function (p) { var s = esc(p.z), x = sx(p.x, p.z), y = sy(p.z) - p.y * L.W * 0.3 * s * 0.5; c.globalAlpha = Math.max(0, p.vida); c.fillStyle = p.col; c.fillRect(x - 3, y - 3, 6, 6); });
        c.globalAlpha = 1;
      }
      function dibuja(o, x, y, u, s) {
        if (o.tipo === "maguey") {
          c.fillStyle = "#5c940d";
          for (var i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x - u * 0.06, y); c.quadraticCurveTo(x + i * u * 0.1, y - u * 0.3, x + i * u * 0.16, y - u * (0.5 - Math.abs(i) * 0.08)); c.lineTo(x + u * 0.06, y); c.fill(); }
        } else if (o.tipo === "nopalito" || o.tipo === "nopal") {
          var g = o.tipo === "nopal" ? 0.55 : 0.4;
          c.fillStyle = o.tipo === "nopal" ? "#2f9e44" : "#40c057";
          c.beginPath(); c.ellipse(x, y - u * g * 0.45, u * g * 0.32, u * g * 0.48, 0, 0, 7); c.fill();
          c.beginPath(); c.ellipse(x - u * g * 0.32, y - u * g * 0.95, u * g * 0.2, u * g * 0.3, -0.5, 0, 7); c.fill();
          c.beginPath(); c.ellipse(x + u * g * 0.3, y - u * g * 1.05, u * g * 0.2, u * g * 0.32, 0.4, 0, 7); c.fill();
          if (o.tipo === "nopal") { c.fillStyle = "#e64980"; c.beginPath(); c.arc(x + u * g * 0.3, y - u * g * 1.4, u * 0.04, 0, 7); c.fill(); c.fillStyle = "#fff9db"; for (var e = 0; e < 6; e++) c.fillRect(x + Math.cos(e * 2.1) * u * g * 0.2 - 1, y - u * g * (0.3 + (e % 3) * 0.2), 2, 2); }
        } else if (o.tipo === "roca") {
          c.fillStyle = "#adb5bd"; c.beginPath(); c.ellipse(x, y - u * 0.08, u * 0.18, u * 0.1, 0, Math.PI, 0); c.fill();
        } else if (o.tipo === "piedra") {
          c.fillStyle = "#868e96"; c.beginPath(); c.moveTo(x - u * 0.3, y); c.lineTo(x - u * 0.22, y - u * 0.18); c.lineTo(x - u * 0.02, y - u * 0.26); c.lineTo(x + u * 0.2, y - u * 0.2); c.lineTo(x + u * 0.3, y); c.closePath(); c.fill();
          c.fillStyle = "#adb5bd"; c.beginPath(); c.moveTo(x - u * 0.2, y - u * 0.16); c.lineTo(x - u * 0.02, y - u * 0.24); c.lineTo(x + u * 0.05, y - u * 0.12); c.closePath(); c.fill();
        } else if (o.tipo === "rama") {
          var alto = u * 0.55;
          c.strokeStyle = "#6f4518"; c.lineWidth = Math.max(2, u * 0.05); c.lineCap = "round";
          c.beginPath(); c.moveTo(x - u * 0.42, y); c.lineTo(x - u * 0.4, y - alto); c.moveTo(x + u * 0.42, y); c.lineTo(x + u * 0.4, y - alto); c.stroke();
          c.lineWidth = Math.max(3, u * 0.09); c.beginPath(); c.moveTo(x - u * 0.46, y - alto); c.quadraticCurveTo(x, y - alto - u * 0.08, x + u * 0.46, y - alto + u * 0.02); c.stroke();
          c.fillStyle = "#74b816"; for (var h = -2; h <= 2; h++) { c.beginPath(); c.ellipse(x + h * u * 0.18, y - alto + u * 0.05, u * 0.06, u * 0.03, h, 0, 7); c.fill(); }
        } else if (o.tipo === "semilla") {
          var by = y - u * 0.15 - Math.sin(t * 6 + o.z) * u * 0.03;
          c.fillStyle = "#8d5524"; c.beginPath(); c.ellipse(x, by, u * 0.05, u * 0.065, 0, 0, 7); c.fill();
          c.fillStyle = "#51cf66"; c.beginPath(); c.ellipse(x - u * 0.035, by - u * 0.08, u * 0.04, u * 0.02, -0.6, 0, 7); c.ellipse(x + u * 0.035, by - u * 0.08, u * 0.04, u * 0.02, 0.6, 0, 7); c.fill();
        } else if (o.tipo === "vida") {
          var vy = y - u * 0.25 - Math.sin(t * 4) * u * 0.04, r = u * 0.07;
          c.fillStyle = "#f03e3e"; c.beginPath(); c.moveTo(x, vy + r * 1.3); c.bezierCurveTo(x - r * 2, vy, x - r, vy - r * 1.3, x, vy - r * 0.4); c.bezierCurveTo(x + r, vy - r * 1.3, x + r * 2, vy, x, vy + r * 1.3); c.fill();
        } else if (o.tipo === "poder") {
          var py = y - u * 0.32 - Math.sin(t * 4 + o.z) * u * 0.05, pr = u * 0.17;
          var g = c.createRadialGradient(x, py, pr * 0.2, x, py, pr * 1.6); g.addColorStop(0, "rgba(255,244,140,.9)"); g.addColorStop(1, "rgba(255,244,140,0)");
          c.fillStyle = g; c.beginPath(); c.arc(x, py, pr * 1.6, 0, 7); c.fill();
          c.fillStyle = "#fff"; c.strokeStyle = "#f59f00"; c.lineWidth = Math.max(1.5, u * 0.02); c.beginPath(); c.arc(x, py, pr, 0, 7); c.fill(); c.stroke();
          c.font = Math.max(8, pr * 1.2) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#000";
          c.fillText(PODERES[o.p].ico, x, py + pr * 0.06);
          c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.ellipse(x, y, pr * 0.8, pr * 0.2, 0, 0, 7); c.fill();
        }
      }
      // La liebre, vista desde atrás: orejas largas de puntas negras, cola blanca.
      function dibujaLiebre() {
        if (inv > 0 && Math.floor(t * 12) % 2 === 0 && !fin) return;
        var u = L.W * 0.3, x = sx(jug.x, 0), y0 = sy(0), salto = jug.y * u * 0.28;
        var paso = Math.sin(t * 18), bajo = jug.agacha > 0, tam = u * 0.42;
        // Sombra
        c.fillStyle = "rgba(0,0,0,.18)"; c.beginPath(); c.ellipse(x, y0, tam * 0.45 * (1 - jug.y * 0.08), tam * 0.1, 0, 0, 7); c.fill();
        c.save(); c.translate(x, y0 - salto - (jug.y === 0 ? Math.abs(paso) * tam * 0.04 : 0));
        var inclina = (jug.meta - jug.x) * 0.5; c.rotate(inclina * 0.4);
        if (jug.golpe > 0) c.rotate(Math.sin(t * 40) * 0.15);
        var aplasta = bajo ? 0.6 : 1; c.scale(1, aplasta);
        // Patas traseras
        c.fillStyle = "#8d6e53";
        c.beginPath(); c.ellipse(-tam * 0.2, -tam * 0.06 + (jug.y === 0 ? paso * tam * 0.04 : 0), tam * 0.12, tam * 0.07, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(tam * 0.2, -tam * 0.06 - (jug.y === 0 ? paso * tam * 0.04 : 0), tam * 0.12, tam * 0.07, 0, 0, 7); c.fill();
        // Cuerpo
        c.fillStyle = "#b08968"; c.beginPath(); c.ellipse(0, -tam * 0.38, tam * 0.3, tam * 0.33, 0, 0, 7); c.fill();
        c.fillStyle = "#c9a27e"; c.beginPath(); c.ellipse(0, -tam * 0.45, tam * 0.2, tam * 0.2, 0, 0, 7); c.fill();
        // Cola
        c.fillStyle = "#fff"; c.beginPath(); c.arc(0, -tam * 0.2, tam * 0.1, 0, 7); c.fill();
        // Cabeza
        c.fillStyle = "#a47551"; c.beginPath(); c.ellipse(0, -tam * 0.78, tam * 0.19, tam * 0.17, 0, 0, 7); c.fill();
        // Orejas
        var oreja = bajo ? 0.9 : 0.15 + Math.sin(t * 9) * 0.05;
        [-1, 1].forEach(function (lado) {
          c.save(); c.translate(lado * tam * 0.09, -tam * 0.9); c.rotate(lado * oreja);
          c.fillStyle = "#a47551"; c.beginPath(); c.ellipse(0, -tam * 0.28, tam * 0.075, tam * 0.3, 0, 0, 7); c.fill();
          c.fillStyle = "#e8a598"; c.beginPath(); c.ellipse(0, -tam * 0.26, tam * 0.035, tam * 0.22, 0, 0, 7); c.fill();
          c.fillStyle = "#343a40"; c.beginPath(); c.ellipse(0, -tam * 0.53, tam * 0.06, tam * 0.07, 0, Math.PI, 0); c.fill();
          c.restore();
        });
        c.restore();
        if (activos.escudo) { c.strokeStyle = "rgba(116,192,252," + (0.6 + Math.sin(t * 8) * 0.25) + ")"; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y0 - salto - tam * 0.5, tam * 0.55, tam * 0.75, 0, 0, 7); c.stroke(); }
      }


      function termina() {
        if (fin) return; fin = true; quita();
        capa.hidden = true;
        zona.innerHTML = "";
        var cj = el("div", "fin-juego"); tema(cj, m); zona.appendChild(cj);
        var metros = Math.floor(dist), total = Math.floor(pts);
        cj.appendChild(el("p", "trivia-grande", "🐇 Corriste " + metros + " metros"));
        cj.appendChild(el("p", "quiz-puntos", total + " puntos"));
        cj.appendChild(el("p", null, "🌱 " + semillas + " semillas · ✓ " + bien + " de " + (bien + mal) + " preguntas" + (saltadas ? " · " + saltadas + " saltadas" : "")));
        var gano = bien >= LIE_GANA;
        if (!gano) cj.appendChild(el("p", "constancia-dato", "Meta: " + LIE_GANA + " preguntas correctas en una carrera."));
        if (record("lie-record", recK, total, cj)) fiesta();
        if (bien >= LIE_GANA) logro("liebre");
        listaRepaso(cj, errores, m.n);
        constancia(cj, "Corre, liebre", m.n, metros + " m y " + bien + " de " + (bien + mal) + " preguntas correctas", total, { calma: calma, cupon: { id: "liebre", gano: gano, dif: st.nivel === "dificil", bono: bien >= LIE_BONO } });
        cj.appendChild(boton("Correr otra vez", "boton", jugar));
      }
      requestAnimationFrame(function (a) { ultimo = a; cuadro(a); });
    }
  }

  window.addEventListener("hashchange", salirDuelo);
  H.juegos.liebre = liebre;
  if (H.fijaMateria) H.fijaMateria.liebre = function (n) { liebreEstado.materia = n; };
  if (H.fijaNivel) H.fijaNivel.liebre = function (n) { liebreEstado.nivel = n; };
  H.juegos.duelo = duelo;
  H.juegos.ruleta = ruleta;
  if (H.fijaMateria) H.fijaMateria.ruleta = function (n) { rulEstado.tema = n; };
  if (H.fijaNivel) H.fijaNivel.ruleta = function (n) { rulEstado.nivel = n; };
  H.juegos.gallina = gallina;
  H.juegos.escuadron = escuadron;
  H.juegos.defensa = defensa;
  H.juegos.pesca = pesca;
  H.juegos.carrera = carrera;
  if (H.fijaMateria) { H.fijaMateria.defensa = function (n) { defEstado.materia = n; }; H.fijaMateria.pesca = function (n) { pesEstado.materia = n; }; H.fijaMateria.carrera = function (n) { carEstado.materia = n; }; }
  if (H.fijaNivel) { H.fijaNivel.defensa = function (n) { defEstado.nivel = n; }; H.fijaNivel.pesca = function (n) { pesEstado.nivel = n; }; H.fijaNivel.carrera = function (n) { carEstado.nivel = n; }; }
  if (H.fijaMateria) { H.fijaMateria.gallina = function (n) { galEstado.materia = n; }; H.fijaMateria.escuadron = function (n) { escEstado.materia = n; }; }
  if (H.fijaNivel) { H.fijaNivel.gallina = function (n) { galEstado.nivel = n; }; H.fijaNivel.escuadron = function (n) { escEstado.nivel = n; }; }
};
