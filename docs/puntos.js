// Puntos para la calificación: cuenta opcional de alumno (clave + PIN), cupones al ganar en difícil y racha diaria.
// Sin cuenta todo funciona igual que antes. La conexión está en nube.js (RANube.puntos).
// Reglas del docente: cupones de 1 a 3 puntos, tope de 10 puntos de cupones por parcial; racha: 1 punto cada 10 días seguidos.
(function () {
  var REGLAS = { mision: 3, cada: 10, tope: 10, porDia: 3 };
  // Juegos que dan cupón: [nombre, puntos base, qué hay que lograr en difícil, bono de +1]
  var TABLA = {
    memorama: ["Memorama", 1, "Completarlo en difícil", "+1 si tardas menos de 2 min"],
    sopa: ["Sopa de letras", 1, "Completarla en difícil", "+1 si tardas menos de 5 min"],
    palabra: ["Palabra secreta", 1, "Adivinarla en difícil", "+1 en 3 intentos o menos"],
    ahorcado: ["Ahorcado científico", 1, "Adivinarlo en difícil", "+1 con un error o ninguno"],
    ordena: ["Ordena la oración", 1, "80 % o más en difícil", "+1 si todas bien"],
    escribe: ["Escribe en inglés", 1, "80 % o más en difícil", "+1 si todas bien"],
    vof: ["Verdadero o falso relámpago", 1, "10 correctas o más (80 %) en difícil", "+1 con racha de 10"],
    defensa: ["Defensa de la Tierra", 1, "Aguantar 5 oleadas en difícil", "+1 con 8 oleadas"],
    pesca: ["Pesca de conceptos", 1, "10 peces correctos y 2 errores o menos en difícil", "+1 con 15 peces"],
    verbos: ["Repaso de verbos", 1, "80 % o más en el repaso de 20 verbos", "+1 con 100 %"],
    ecuacion: ["Balancea la ecuación", 2, "80 % sin ayuda en difícil", "+1 si todas sin ayuda"],
    gallina: ["Gallina al otro lado", 2, "Llegar a la granja en difícil", "+1 sin errores"],
    escuadron: ["Escuadrón del saber", 2, "Misión cumplida en difícil", "+1 con 5 naves o más"],
    carrera: ["Carrera de autos", 2, "1.er lugar contra la computadora en difícil", ""],
    ruleta: ["Ruleta del saber", 2, "Juntar todas las semillas en difícil (1 jugador)", "+1 sin errores"],
    dictado: ["Dictado en inglés", 2, "85 % o más en un texto largo", "+1 con 95 %"],
    repaso: ["Examen de nivel de inglés", 1, "Aprobar B1 (1 punto), B2 (2) o C1 y C2 (3)", ""]
  };
  var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function nube() { return window.RANube && window.RANube.puntos; }
  function ahora() { return nube() ? nube().ahora() : Date.now(); }
  // Día en hora del centro de México (UTC−6, sin horario de verano).
  function dia(t) { return new Date((t == null ? ahora() : t) - 216e5).toISOString().slice(0, 10); }
  function diaAntes(k, n) { return new Date(Date.parse(k + "T00:00:00Z") - (n == null ? 1 : n) * 864e5).toISOString().slice(0, 10); }
  function valor(c) { return Math.min(3, (c.base || (TABLA[c.id] || [0, 1])[1]) + (c.bono ? 1 : 0)); }
  function codigoNuevo() {
    var r = new Uint32Array(6), s = "";
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(r); else for (var i = 0; i < 6; i++) r[i] = Math.floor(Math.random() * 1e9);
    for (var k = 0; k < 6; k++) s += A[r[k] % 32];
    return s;
  }
  // Un día cuenta si se terminaron 3 juegos y el registro se hizo ese mismo día (hora del servidor).
  function cumplido(dias, k) { var d = dias && dias[k]; return !!(d && d.j >= REGLAS.mision && dia(d.t) === k); }
  function racha(dias, hoyK) {
    hoyK = hoyK || dia();
    var k = cumplido(dias, hoyK) ? hoyK : diaAntes(hoyK), actual = 0;
    while (cumplido(dias, k)) { actual++; k = diaAntes(k); }
    var claves = Object.keys(dias || {}).filter(function (x) { return cumplido(dias, x); }).sort(), mejor = 0, corrida = 0, prev = null;
    claves.forEach(function (x) { corrida = prev && diaAntes(x) === prev ? corrida + 1 : 1; mejor = Math.max(mejor, corrida); prev = x; });
    var hoy = dias && dias[hoyK] && dia(dias[hoyK].t) === hoyK ? dias[hoyK].j : 0;
    return { actual: actual, mejor: Math.max(mejor, actual), hoy: hoy, total: claves.length, puntos: Math.floor(actual / REGLAS.cada) };
  }
  // Revisa los cupones con las reglas del docente: en el parcial actual, 3 por día como máximo, uno por juego al día y tope de 10 puntos.
  function revisa(cupones, parcial) {
    var desde = parcial && parcial.desde || 0, suma = 0, porDia = {}, lista = [];
    Object.keys(cupones || {}).forEach(function (k) { var c = cupones[k]; if (c && c.t) lista.push(Object.assign({ k: k }, c)); });
    lista.sort(function (a, b) { return a.t - b.t; });
    lista.forEach(function (c) {
      var d = dia(c.t), pd = porDia[d] = porDia[d] || { n: 0, ids: {} };
      c.dia = d; c.cuenta = 0;
      if (c.t < desde) { c.motivo = "De un parcial anterior"; return; }
      if (pd.ids[c.id]) { c.motivo = "Ya había cupón de este juego ese día"; return; }
      if (pd.n >= REGLAS.porDia) { c.motivo = "Ya llevaba " + REGLAS.porDia + " cupones ese día"; return; }
      if (suma >= REGLAS.tope) { c.motivo = "Ya llegó al tope de " + REGLAS.tope + " puntos"; return; }
      pd.n++; pd.ids[c.id] = 1; c.cuenta = Math.min(c.p, REGLAS.tope - suma); suma += c.cuenta;
      if (c.cuenta < c.p) c.motivo = "Solo cuentan " + c.cuenta + " para no pasar el tope";
    });
    return { lista: lista, suma: suma, porDia: porDia };
  }

  var base = {
    REGLAS: REGLAS, TABLA: TABLA, dia: dia, diaAntes: diaAntes, racha: racha, revisa: revisa, valor: valor, cumplido: cumplido,
    // Clave corta de alumno: hasta 4 letras del nombre + 2 números (por ejemplo ANA27). No se repite entre grupos.
    clave: function (nombre, usadas) {
      var limpia = String(nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z ]/g, "");
      var nom = (limpia.split(" ").filter(function (x) { return x.length >= 2; })[0] || "AL").slice(0, 4);
      for (var i = 0; i < 300; i++) { var c = nom + ("0" + (10 + Math.floor(Math.random() * 90))).slice(-2); if (!usadas[c]) return c; }
      for (var j = 10; j < 100; j++) { var c2 = nom.slice(0, 3) + "X" + j; if (!usadas[c2]) return c2; }
      return nom.slice(0, 2) + Math.floor(Math.random() * 90 + 10);
    }
  };

  // Parte del alumno (Juegos). H trae las herramientas de juegos.js.
  window.RAPuntos = function (H) {
    var el = H.el, lee = H.lee, guarda = H.guarda;
    function cuenta() { return lee("cuenta", null); }
    var cola = Promise.resolve();
    // Al terminar cualquier juego con sesión: suma a la misión del día y guarda la constancia en la cuenta.
    function registra(d) {
      var c = cuenta(); if (!c || !nube()) return;
      cola = cola.then(function () {
        var k = dia();
        return nube().misDias(c.c).then(function (dias) {
          var antes = dias && dias[k] && dia(dias[k].t) === k ? dias[k].j : 0, j = antes + 1;
          return nube().dia(c.c, k, j).then(function () {
            dias = dias || {}; dias[k] = { j: j, t: ahora() };
            guarda("cuenta-hoy", { d: k, j: j, r: racha(dias, k).actual });
            if (j === REGLAS.mision) H.aviso("🔥 ¡Misión de hoy cumplida! Racha: " + racha(dias, k).actual + " días");
            barra();
          });
        }).then(function () { return nube().constancia(c.c, d); });
      }).catch(function () {});
    }
    function nodoCupon(cls) { return el("div", "cupon " + (cls || "")); }
    // Cupón al final de la constancia. info = { id, gano, dif, bono, base }
    function cupon(info, juego) {
      if (!info || !info.gano || !TABLA[info.id]) return null;
      var c = cuenta(), p = valor(info);
      if (!info.dif) { var n0 = nodoCupon("pista"); n0.appendChild(el("p", null, "💡 Si lo ganas en difícil, este juego da un cupón de " + valor({ id: info.id, base: info.base }) + (valor({ id: info.id, base: info.base }) === 1 ? " punto" : " puntos") + (c ? "." : " (con tu clave de alumno).") )); return n0; }
      if (!c) {
        var n1 = nodoCupon("pista");
        n1.appendChild(el("p", null, "🎟 ¡Lo ganaste en difícil! Con tu clave de alumno te habrías llevado un cupón de " + p + (p === 1 ? " punto." : " puntos.")));
        var a = el("a", "boton-claro chico", "Entrar con mi clave"); a.href = "#puntos"; n1.appendChild(a);
        return n1;
      }
      var n = nodoCupon("cargando"); n.appendChild(el("p", null, "🎟 Preparando tu cupón…"));
      function intenta() {
        n.className = "cupon cargando"; n.innerHTML = ""; n.appendChild(el("p", null, "🎟 Preparando tu cupón…"));
        // En fila con los demás registros, para que dos cupones seguidos respeten los límites.
        var paso = cola.then(function () { return Promise.all([nube().parcial(), nube().misCupones(c.c)]); }).then(function (r) {
          var parcial = r[0], mios = r[1] || {}, rev = revisa(mios, parcial), hoyK = dia(), pd = rev.porDia[hoyK] || { n: 0, ids: {} };
          if (pd.ids[info.id]) throw { aviso: "Hoy ya ganaste un cupón de este juego. Prueba otro juego o vuelve mañana." };
          if (pd.n >= REGLAS.porDia) throw { aviso: "Hoy ya juntaste " + REGLAS.porDia + " cupones, el máximo por día. Vuelve mañana." };
          if (rev.suma >= REGLAS.tope) throw { aviso: "Ya tienes los " + REGLAS.tope + " puntos de cupones de este parcial. ¡Felicidades!" };
          var vale = Math.min(p, REGLAS.tope - rev.suma), k = codigoNuevo();
          return nube().cupon(c.c, k, { id: info.id, j: String(juego).slice(0, 80), p: vale, par: parcial && parcial.n || "" })
            .then(function (d) { return { k: k, d: d, suma: rev.suma + vale }; });
        });
        cola = paso.catch(function () {});
        paso.then(function (x) {
          n.className = "cupon ok"; n.innerHTML = "";
          n.appendChild(el("p", "cupon-titulo", "🎟 Cupón de " + x.d.p + (x.d.p === 1 ? " punto" : " puntos")));
          n.appendChild(el("p", "cupon-codigo", x.k));
          n.appendChild(el("p", null, c.n + (c.g ? " · " + c.g : "") + " · " + new Date(x.d.t).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })));
          n.appendChild(el("p", "constancia-dato", "Llevas " + x.suma + " de " + REGLAS.tope + " puntos de cupones en este parcial. Tu maestro lo comprueba con el código."));
          H.efecto && H.efecto("gana");
        }).catch(function (e) {
          n.innerHTML = "";
          if (e && e.aviso) { n.className = "cupon pista"; n.appendChild(el("p", null, "🎟 " + e.aviso)); return; }
          n.className = "cupon mal";
          n.appendChild(el("p", null, "No se pudo guardar el cupón. Revisa tu internet."));
          var b = el("button", "boton-claro chico", "Intentar otra vez"); b.onclick = intenta; n.appendChild(b);
        });
      }
      intenta();
      return n;
    }

    // Formulario para entrar con clave y PIN.
    function formEntrar(cont, alEntrar) {
      cont.innerHTML = "";
      var f = el("form", "clase-form cuenta-form"), msg = el("p", "quiz-explica");
      var k = el("input"); k.placeholder = "Tu clave (ej. ANA27)"; k.maxLength = 6; k.setAttribute("autocapitalize", "characters"); k.autocomplete = "off";
      var b = el("button", "boton", "Siguiente"); b.type = "submit";
      f.appendChild(k); f.appendChild(b); cont.appendChild(f); cont.appendChild(msg);
      k.focus();
      f.onsubmit = function (e) {
        e.preventDefault();
        var clave = k.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!clave) return k.focus();
        b.disabled = true; msg.className = "quiz-explica"; msg.textContent = "Buscando tu clave…";
        nube().cuenta(clave).then(function (a) {
          b.disabled = false;
          if (!a) { msg.className = "quiz-explica mal"; msg.textContent = "No existe la clave " + clave + ". Revísala con tu maestro."; return; }
          pidePin(cont, clave, a, alEntrar);
        }).catch(function () { b.disabled = false; msg.className = "quiz-explica mal"; msg.textContent = "No se pudo conectar. Revisa tu internet."; });
      };
    }
    function pidePin(cont, clave, a, alEntrar) {
      cont.innerHTML = "";
      var primera = !a.p;
      cont.appendChild(el("p", null, "Hola, " + a.n + "." + (primera ? " Es tu primera vez: elige un PIN de 4 números y no se lo digas a nadie." : " Escribe tu PIN.")));
      var f = el("form", "clase-form cuenta-form"), msg = el("p", "quiz-explica");
      var pin = function (ph) { var i = el("input"); i.type = "password"; i.inputMode = "numeric"; i.maxLength = 4; i.placeholder = ph; i.autocomplete = primera ? "new-password" : "current-password"; return i; };
      var p1 = pin("PIN de 4 números"), p2 = primera ? pin("Repite tu PIN") : null;
      var b = el("button", "boton", primera ? "Guardar y entrar" : "Entrar"); b.type = "submit";
      f.appendChild(p1); if (p2) f.appendChild(p2); f.appendChild(b); cont.appendChild(f); cont.appendChild(msg);
      var otra = el("button", "boton-claro chico", "← Otra clave"); otra.type = "button"; otra.onclick = function () { formEntrar(cont, alEntrar); }; cont.appendChild(otra);
      p1.focus();
      f.onsubmit = function (e) {
        e.preventDefault();
        if (!/^[0-9]{4}$/.test(p1.value)) { msg.className = "quiz-explica mal"; msg.textContent = "El PIN son 4 números."; return p1.focus(); }
        if (p2 && p2.value !== p1.value) { msg.className = "quiz-explica mal"; msg.textContent = "Los dos PIN no son iguales."; return p2.focus(); }
        b.disabled = true; msg.className = "quiz-explica"; msg.textContent = "Entrando…";
        nube().entrar(clave, p1.value, primera).then(function () {
          guarda("cuenta", { c: clave, n: a.n, g: a.g || "" }); guarda("cartas-nombre", a.n);
          H.aviso("👋 ¡Hola, " + a.n + "! Ya ganas cupones y llevas tu racha.");
          barra(); if (alEntrar) alEntrar();
        }).catch(function () {
          b.disabled = false; msg.className = "quiz-explica mal";
          msg.textContent = primera ? "No se pudo guardar el PIN. Puede que alguien ya lo haya elegido: pídele a tu maestro que lo restablezca." : "PIN incorrecto. Si lo olvidaste, tu maestro puede restablecerlo.";
          p1.value = ""; p1.focus();
        });
      };
    }
    function salir() { var c = cuenta(); guarda("cuenta", null); guarda("cuenta-hoy", null); if (c && nube()) nube().salir(c.c).catch(function () {}); barra(); }

    // Franja en el menú de Juegos.
    var revisada = false;
    function barra() {
      var cont = document.getElementById("juegos-cuenta"); if (!cont) return;
      cont.innerHTML = "";
      if (!nube() || (!window.RA_FIREBASE && !window.RANube.local)) { cont.hidden = true; return; }
      var c = cuenta();
      if (!c) {
        cont.className = "juegos-cuenta";
        var a = el("a", "boton-claro", "👤 Entrar con mi clave de alumno (opcional)"); a.href = "#puntos";
        cont.appendChild(a); return;
      }
      cont.className = "juegos-cuenta activa";
      var h = lee("cuenta-hoy", null), hoyK = dia(), j = h && h.d === hoyK ? h.j : 0;
      cont.appendChild(el("span", null, "👤 " + c.n));
      var rr = h ? h.r : 0; cont.appendChild(el("span", null, "🔥 " + rr + (rr === 1 ? " día" : " días")));
      cont.appendChild(el("span", null, "🎯 Hoy " + Math.min(j, REGLAS.mision) + "/" + REGLAS.mision));
      var l = el("a", "boton-claro chico", "🎟 Mis puntos"); l.href = "#puntos"; cont.appendChild(l);
      if (!revisada) {
        revisada = true;
        // Si el docente restableció el PIN, este celular ya no tiene sesión.
        nube().sigoDentro(c.c).then(function (si) { if (!si) { guarda("cuenta", null); H.aviso("Tu sesión se cerró. Vuelve a entrar con tu clave."); barra(); return; }
          return nube().misDias(c.c).then(function (dias) { var r = racha(dias); guarda("cuenta-hoy", { d: dia(), j: r.hoy, r: r.actual }); if (!h || h.r !== r.actual || j !== r.hoy) barra(); }); }).catch(function () {});
      }
    }

    // Página «Mis puntos» (#puntos).
    function pagina() {
      H.cabecera("Mis puntos", "Con tu clave de alumno ganas cupones al pasar juegos en difícil y llevas tu racha diaria. Tu maestro los ve en su panel.");
      var panel = H.panel, c = cuenta();
      if (!c) {
        var caja = el("div", "cuenta-caja"); panel.appendChild(caja);
        caja.appendChild(el("p", null, "Entrar es opcional: sin clave puedes jugar igual. Tu maestro te da tu clave; la primera vez eliges un PIN de 4 números."));
        var f = el("div"); caja.appendChild(f);
        formEntrar(f, pagina);
        reglas(panel); return;
      }
      var cab = el("div", "cuenta-caja");
      cab.appendChild(el("p", "cuenta-nombre", "👤 " + c.n));
      cab.appendChild(el("p", "constancia-dato", (c.g ? c.g + " · " : "") + "Clave " + c.c));
      var s = el("button", "boton-claro chico", "Salir de mi cuenta"); s.onclick = function () { salir(); pagina(); }; cab.appendChild(s);
      panel.appendChild(cab);
      var cuerpo = el("div"); panel.appendChild(cuerpo);
      cuerpo.appendChild(el("p", "nota-reco", "Cargando tus puntos…"));
      Promise.all([nube().misDias(c.c), nube().misCupones(c.c), nube().parcial()]).then(function (r) {
        cuerpo.innerHTML = "";
        var dias = r[0] || {}, ra = racha(dias), rev = revisa(r[1], r[2]);
        guarda("cuenta-hoy", { d: dia(), j: ra.hoy, r: ra.actual }); barra();
        // Misión del día
        var m = el("div", "cuenta-caja");
        m.appendChild(el("h3", null, "🎯 Misión de hoy"));
        m.appendChild(el("p", null, ra.hoy >= REGLAS.mision ? "¡Cumplida! Tu racha sigue viva." : "Termina " + REGLAS.mision + " juegos hoy (cualquiera cuenta). Llevas " + ra.hoy + "."));
        var bar = el("div", "cuenta-barra"), lleno = el("span"); lleno.style.width = Math.min(100, 100 * ra.hoy / REGLAS.mision) + "%"; bar.appendChild(lleno); m.appendChild(bar);
        cuerpo.appendChild(m);
        // Racha
        var rc = el("div", "progreso-resumen");
        [["🔥", ra.actual, ra.actual === 1 ? "día seguido" : "días seguidos"], ["🏔️", ra.mejor, "mejor racha"], ["⭐", ra.puntos, ra.puntos === 1 ? "punto de racha" : "puntos de racha"], ["🎟", rev.suma + "/" + REGLAS.tope, "puntos de cupones"]].forEach(function (x) {
          var d = el("div", "progreso-dato"); d.appendChild(el("span", "progreso-ico", x[0])); d.appendChild(el("strong", null, String(x[1]))); d.appendChild(el("span", null, x[2])); rc.appendChild(d);
        });
        cuerpo.appendChild(rc);
        cuerpo.appendChild(el("p", "nota-reco", "Cada " + REGLAS.cada + " días seguidos = 1 punto. " + (ra.actual ? "Te faltan " + (REGLAS.cada - ra.actual % REGLAS.cada) + " días para el siguiente." : "Cumple la misión hoy para empezar tu racha.")));
        var cal = el("div", "cuenta-cal"), hoyK = dia();
        for (var i = 27; i >= 0; i--) {
          var k = diaAntes(hoyK, i), ok = cumplido(dias, k);
          var dd = el("span", "cuenta-dia" + (ok ? " ok" : "") + (k === hoyK ? " hoy" : ""), String(+k.slice(8)));
          dd.title = k; cal.appendChild(dd);
        }
        cuerpo.appendChild(el("h3", null, "Mis últimos 28 días"));
        cuerpo.appendChild(cal);
        // Cupones
        cuerpo.appendChild(el("h3", null, "🎟 Mis cupones" + (r[2] && r[2].n ? " · " + r[2].n : "")));
        var lista = rev.lista.filter(function (x) { return x.motivo !== "De un parcial anterior"; }).reverse();
        if (!lista.length) cuerpo.appendChild(el("p", "nota-reco", "Todavía no tienes cupones en este parcial. Gana un juego en difícil para llevarte uno."));
        var ul = el("ul", "historial");
        lista.forEach(function (x) {
          var li = el("li"); li.appendChild(el("strong", null, x.k + " · " + x.p + (x.p === 1 ? " punto" : " puntos")));
          li.appendChild(el("span", null, x.j));
          li.appendChild(el("span", "constancia-dato", new Date(x.t).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" }) + (x.c ? " · ✓ Canjeado" : "") + (x.motivo ? " · " + x.motivo : "")));
          ul.appendChild(li);
        });
        cuerpo.appendChild(ul);
        reglas(cuerpo);
      }).catch(function () { cuerpo.innerHTML = ""; cuerpo.appendChild(el("p", "quiz-explica mal", "No se pudieron cargar tus puntos. Revisa tu internet.")); });
    }
    function reglas(cont) {
      var d = el("details", "cuenta-reglas"); d.appendChild(el("summary", null, "¿Cómo se ganan los cupones?"));
      d.appendChild(el("p", null, "Gana el juego en 🔴 difícil y la constancia te da un cupón con código. Máximo " + REGLAS.porDia + " cupones al día, uno por juego, y " + REGLAS.tope + " puntos de cupones por parcial. Enséñale tus cupones a tu maestro."));
      var t = el("table", "tabla-clase"), th = el("tr");
      ["Juego", "Lo que tienes que lograr", "Puntos"].forEach(function (x) { th.appendChild(el("th", null, x)); }); t.appendChild(th);
      Object.keys(TABLA).forEach(function (k) { var x = TABLA[k], tr = el("tr"); tr.appendChild(el("td", null, x[0])); tr.appendChild(el("td", null, x[2])); tr.appendChild(el("td", null, k === "repaso" ? "1 a 3" : x[1] + (x[3] ? " (" + x[3] + ")" : ""))); t.appendChild(tr); });
      d.appendChild(t); cont.appendChild(d);
    }
    return { cuenta: cuenta, registra: registra, cupon: cupon, barra: barra, pagina: pagina };
  };
  Object.keys(base).forEach(function (k) { window.RAPuntos[k] = base[k]; });
})();
