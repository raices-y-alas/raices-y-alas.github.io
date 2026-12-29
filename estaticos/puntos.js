// Puntos para la calificación: cuenta opcional de alumno (clave + PIN), cupones al ganar en difícil y racha diaria.
// Sin cuenta todo funciona igual que antes. La conexión está en nube.js (RANube.puntos).
// Reglas del docente: cupones de 1 a 3 puntos (Raíces en Juego da 5), tope de 10 puntos de cupones por parcial; racha: 1 punto cada 10 días seguidos.
(function () {
  var REGLAS = { mision: 3, cada: 10, tope: 10, porDia: 3 };
  // Juegos que dan cupón: [nombre, puntos base, qué hay que lograr en difícil, bono de +1]
  // Puntos según lo difícil que es ganar cada juego en difícil (el bono nunca pasa de 3).
  var TABLA = {
    memorama: ["Memorama", 1, "Completarlo en difícil (10 parejas)", "+1 si tardas menos de 2 min"],
    sopa: ["Sopa de letras", 1, "Completarla en difícil", "+1 si tardas menos de 5 min"],
    ordena: ["Ordena la oración", 1, "80 % o más en difícil", "+1 si todas bien"],
    verbos: ["Repaso de verbos", 1, "80 % o más en el repaso de 20 verbos", "+1 con 100 %"],
    palabra: ["Palabra secreta", 2, "Adivinarla en difícil (sin pista)", "+1 en 3 intentos o menos"],
    ahorcado: ["Ahorcado científico", 2, "Adivinarlo en difícil (sin pista)", "+1 con un error o ninguno"],
    escribe: ["Escribe en inglés", 2, "80 % o más en difícil (un intento)", "+1 si todas bien"],
    vof: ["Verdadero o falso relámpago", 2, "10 correctas o más (80 %) en 40 s", "+1 con racha de 10"],
    pesca: ["Pesca de conceptos", 2, "10 peces correctos y 2 errores o menos en difícil", "+1 con 15 peces"],
    defensa: ["Defensa de la Tierra", 2, "Aguantar 5 oleadas en difícil", "+1 con 8 oleadas"],
    liebre: ["Corre, liebre", 2, "8 preguntas correctas en una carrera en difícil", "+1 con 12"],
    carrera: ["Carrera de autos", 2, "1.er lugar contra la computadora en difícil", "+1 sin errores"],
    ecuacion: ["Balancea la ecuación", 3, "80 % sin ayuda en difícil", ""],
    gallina: ["Gallina al otro lado", 3, "Llegar a la granja en difícil (si fallas retrocedes)", ""],
    escuadron: ["Escuadrón del saber", 3, "Derribar los 7 muros en difícil", ""],
    ruleta: ["Ruleta del saber", 3, "Juntar todas las semillas en difícil (1 jugador)", ""],
    dictado: ["Dictado en inglés", 3, "85 % o más en un texto largo", ""],
    frase: ["Phrasal verb del día", 1, "6 de 6 en el mini reto en difícil", "+1 con racha de 7 días"],
    repaso: ["Examen de nivel de inglés", 2, "Aprobar B1 (2 puntos) o B2, C1 y C2 (3)", ""],
    // El quinto dato es el máximo del cupón (los demás juegos dan hasta 3). Lo decidió el docente.
    tablero: ["Raíces en Juego", 5, "Ganar en difícil contra la computadora o contra 2 personas o más", "", 5]
  };
  var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function nube() { return window.RANube && window.RANube.puntos; }
  function ahora() { return nube() ? nube().ahora() : Date.now(); }
  // Día en hora del centro de México (UTC−6, sin horario de verano).
  function dia(t) { return new Date((t == null ? ahora() : t) - 216e5).toISOString().slice(0, 10); }
  function diaAntes(k, n) { return new Date(Date.parse(k + "T00:00:00Z") - (n == null ? 1 : n) * 864e5).toISOString().slice(0, 10); }
  function valor(c) { var t = TABLA[c.id] || [0, 1]; return Math.min(t[4] || 3, (c.base || t[1]) + (c.bono ? 1 : 0)); }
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
  // Correcciones del docente en un cupón: hs/<fecha> = { q: anula | vuelve, m: motivo, t }. Vale la última; todas quedan en el historial.
  function cambiosCupon(c) { var h = c && c.hs || {}; return Object.keys(h).map(function (k) { return h[k]; }).filter(function (x) { return x && x.t; }).sort(function (a, b) { return a.t - b.t; }); }
  // Código del cupón según el alumno y lo que ganó (juego y día, o misión): la misma entrega siempre da el mismo código, y la base
  // no deja escribir dos veces en el mismo lugar aunque se reclame a la vez en dos celulares.
  function codigoDe(txt) {
    var s = "";
    for (var v = 0; v < 2; v++) {
      var h = v ? 5381 : 2166136261; txt = String(txt);
      for (var i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), v ? 33554467 : 16777619) >>> 0;
      h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0;
      for (var k = 0; k < 3; k++) s += A[(h >>> (5 * k)) % 32];
    }
    return s;
  }
  // Revisa los cupones con las reglas del docente: en el parcial actual, 3 por día como máximo, uno por juego al día y tope de 10 puntos.
  function revisa(cupones, parcial) {
    var desde = parcial && parcial.desde || 0, suma = 0, porDia = {}, lista = [];
    Object.keys(cupones || {}).forEach(function (k) { var c = cupones[k]; if (c && c.t) lista.push(Object.assign({ k: k }, c)); });
    lista.sort(function (a, b) { return a.t - b.t; });
    lista.forEach(function (c) {
      var d = dia(c.t), pd = porDia[d] = porDia[d] || { n: 0, ids: {} }, u = cambiosCupon(c).pop();
      c.dia = d; c.cuenta = 0;
      if (u && u.q === "anula") { c.anulado = true; c.motivo = "Anulado por tu maestro: " + u.m; return; }
      if (c.id === "ajuste") {
        if (c.t < desde) { c.motivo = "De un parcial anterior"; return; }
        c.cuenta = Math.min(c.p, Math.max(0, REGLAS.tope - suma)); suma += c.cuenta;
        if (c.cuenta < c.p) c.motivo = c.cuenta ? "Solo cuentan " + c.cuenta + " para no pasar el tope" : "Ya llegó al tope de " + REGLAS.tope + " puntos";
        return;
      }
      if (c.t < desde) { c.motivo = "De un parcial anterior"; return; }
      if (pd.ids[c.id]) { c.motivo = "Ya había cupón de este juego ese día"; return; }
      if (pd.n >= REGLAS.porDia) { c.motivo = "Ya llevaba " + REGLAS.porDia + " cupones ese día"; return; }
      if (suma >= REGLAS.tope) { c.motivo = "Ya llegó al tope de " + REGLAS.tope + " puntos"; return; }
      pd.n++; pd.ids[c.id] = 1; c.cuenta = Math.min(c.p, REGLAS.tope - suma); suma += c.cuenta;
      if (c.cuenta < c.p) c.motivo = "Solo cuentan " + c.cuenta + " para no pasar el tope";
    });
    return { lista: lista, suma: suma, porDia: porDia };
  }

  // Libro de inglés: un capítulo se domina al ganar 3 juegos distintos con ese capítulo elegido.
  var DOMINA = 3;
  function capitulos(cons) {
    var caps = {};
    Object.keys(cons || {}).forEach(function (k) {
      var x = cons[k]; if (!x || x.cap == null) return;
      var c = caps[x.cap] = caps[x.cap] || { juegos: 0, ganados: {}, ult: 0 };
      c.juegos++; c.ult = Math.max(c.ult, x.t || 0);
      if (x.ok) c.ganados[String(x.j).replace(/\s*\(.*$/, "")] = 1;
    });
    Object.keys(caps).forEach(function (n) { var c = caps[n]; c.distintos = Object.keys(c.ganados).length; c.domina = c.distintos >= DOMINA; });
    return caps;
  }
  // Nivel de inglés: exámenes de nivel aprobados (primero y más alto).
  var NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];
  function nivel(cons) {
    var ex = [];
    Object.keys(cons || {}).forEach(function (k) {
      var x = cons[k], m = x && /^Examen de nivel (A1|A2|B1|B2|C1|C2)/.exec(x.j || "");
      if (m) ex.push({ n: m[1], ok: /^Aprobó/.test(x.r || ""), t: x.t || 0, r: x.r });
    });
    ex.sort(function (a, b) { return a.t - b.t; });
    var ok = ex.filter(function (e) { return e.ok; }), alto = null;
    ok.forEach(function (e) { if (!alto || NIVELES.indexOf(e.n) > NIVELES.indexOf(alto.n)) alto = e; });
    return { examenes: ex, primero: ok[0] || null, alto: alto };
  }
  // Misiones semanales que pone el docente. tipo: juegos | cap | materia | dificil
  var TIPOS_MISION = { juegos: "Terminar juegos", cap: "Juegos de un capítulo del libro", materia: "Juegos de una materia", dificil: "Ganar juegos en difícil" };
  function textoMision(m) {
    var n = m.n + (m.n === 1 ? " juego" : " juegos");
    return m.tipo === "cap" ? "Termina " + n + " del capítulo " + m.v + " del libro de inglés" : m.tipo === "materia" ? "Termina " + n + " de " + m.v : m.tipo === "dificil" ? "Gana " + n + " en difícil" : "Termina " + n + " esta semana";
  }
  function avanceMision(m, cons) {
    var n = 0;
    Object.keys(cons || {}).forEach(function (k) {
      var x = cons[k]; if (!x || x.t < m.desde || x.t >= m.hasta) return;
      if (m.tipo === "cap" && String(x.cap) !== String(m.v)) return;
      if (m.tipo === "materia" && x.m !== m.v) return;
      if (m.tipo === "dificil" && !(x.ok && x.dif)) return;
      n++;
    });
    return Math.min(n, m.n);
  }
  function misionesPara(misiones, g, t) {
    t = t || ahora();
    return Object.keys(misiones || {}).map(function (k) { return Object.assign({ id: k }, misiones[k]); })
      .filter(function (m) { return m.desde <= t && t < m.hasta && (!m.g || m.g === g); })
      .sort(function (a, b) { return a.hasta - b.hasta; });
  }
  // Repaso espaciado del cuaderno: si lo sabe, sube de caja y vuelve en 1, 3, 7, 14 y 30 días; a la 6.ª vez se da por aprendido.
  var CAJAS = [1, 3, 7, 14, 30];
  function pendientes(cuad, hoyK) { hoyK = hoyK || dia(); return Object.keys(cuad || {}).filter(function (k) { return (cuad[k].p || "0") <= hoyK; }); }

  // Tienda cosmética: se paga con semillas 🌱 que salen de jugar (no tocan la calificación).
  // [id, tipo (av avatar | co color | ti título), valor, nombre, costo]
  var TIENDA = [
    ["av-semilla", "av", "🌱", "Semilla", 0], ["av-libro", "av", "📘", "Libro", 0], ["av-estrella", "av", "⭐", "Estrella", 0],
    ["av-zorro", "av", "🦊", "Zorro", 30], ["av-buho", "av", "🦉", "Búho", 30], ["av-tortuga", "av", "🐢", "Tortuga", 30],
    ["av-pulpo", "av", "🐙", "Pulpo", 50], ["av-dino", "av", "🦖", "Dinosaurio", 50], ["av-hongo", "av", "🍄", "Hongo", 50],
    ["av-nopal", "av", "🌵", "Nopal", 60], ["av-mariposa", "av", "🦋", "Mariposa monarca", 70], ["av-cohete", "av", "🚀", "Cohete", 80],
    ["av-matraz", "av", "🧪", "Matraz", 80], ["av-adn", "av", "🧬", "ADN", 100], ["av-planeta", "av", "🪐", "Planeta", 120], ["av-corona", "av", "👑", "Corona", 200],
    ["co-verde", "co", "#2b8a3e", "Verde bosque", 0], ["co-morado", "co", "#7048e8", "Morado", 20], ["co-azul", "co", "#1971c2", "Azul", 20],
    ["co-naranja", "co", "#e8590c", "Naranja", 20], ["co-rosa", "co", "#d6336c", "Rosa", 40], ["co-turquesa", "co", "#0c8599", "Turquesa", 40],
    ["co-noche", "co", "linear-gradient(135deg,#364fc7,#862e9c)", "Noche estrellada", 100], ["co-oro", "co", "linear-gradient(135deg,#e67700,#fcc419)", "Dorado", 150],
    ["ti-aprendiz", "ti", "Aprendiz", "Aprendiz", 0], ["ti-curioso", "ti", "Mente curiosa", "Mente curiosa", 25], ["ti-explorador", "ti", "Explorador del saber", "Explorador del saber", 40],
    ["ti-cientifico", "ti", "Pequeño gran científico", "Pequeño gran científico", 60], ["ti-poliglota", "ti", "Políglota en camino", "Políglota en camino", 80],
    ["ti-imparable", "ti", "Imparable", "Imparable", 120], ["ti-leyenda", "ti", "Leyenda de Raíces y Alas", "Leyenda de Raíces y Alas", 250]
  ];
  function articulo(id) { for (var i = 0; i < TIENDA.length; i++) if (TIENDA[i][0] === id) return TIENDA[i]; return null; }
  // Semillas: 1 por juego terminado con cuenta, +2 si se ganó en difícil, +5 por día con la misión cumplida. Menos lo gastado.
  // Desde el 30/12/2026 el mismo juego da semillas 3 veces al día como máximo; lo de antes se queda como estaba.
  var SEMILLAS = { veces: 3, desde: Date.UTC(2026, 11, 30, 6) };
  function semillas(cons, dias, tienda) {
    var g = 0, gast = 0, veces = {};
    Object.keys(cons || {}).sort(function (a, b) { return ((cons[a] || {}).t || 0) - ((cons[b] || {}).t || 0); }).forEach(function (k) {
      var x = cons[k]; if (!x) return;
      if (x.t >= SEMILLAS.desde) { var v = dia(x.t) + "|" + String(x.j).replace(/\s*\(.*$/, ""); veces[v] = (veces[v] || 0) + 1; if (veces[v] > SEMILLAS.veces) return; }
      g += 1; if (x.ok && x.dif) g += 2; });
    Object.keys(dias || {}).forEach(function (k) { if (cumplido(dias, k)) g += 5; });
    Object.keys(tienda || {}).forEach(function (k) { gast += (tienda[k] && tienda[k].c) || 0; });
    return { ganadas: g, gastadas: gast, saldo: g - gast };
  }
  // Logros de la cuenta (se calculan con lo guardado en la nube).
  var LOGROS = [
    ["racha7", "🔥", "Una semana", "7 días seguidos con la misión cumplida", function (s) { return s.mejor >= 7; }],
    ["racha30", "🌋", "Un mes imparable", "30 días seguidos", function (s) { return s.mejor >= 30; }],
    ["racha100", "💯", "Cien días", "100 días seguidos", function (s) { return s.mejor >= 100; }],
    ["juegos50", "🎮", "Jugador constante", "50 juegos terminados con tu cuenta", function (s) { return s.juegos >= 50; }],
    ["juegos200", "🏆", "Maratonista", "200 juegos terminados", function (s) { return s.juegos >= 200; }],
    ["dificil10", "🔴", "Sin miedo", "10 juegos ganados en difícil", function (s) { return s.dificil >= 10; }],
    ["cap1", "📖", "Primer capítulo", "Dominar un capítulo del libro", function (s) { return s.caps >= 1; }],
    ["cap7", "📚", "Lector de fondo", "Dominar 7 capítulos", function (s) { return s.caps >= 7; }],
    ["cap28", "🎓", "Libro completo", "Dominar los 28 capítulos", function (s) { return s.caps >= 28; }],
    ["b1", "🗣️", "Ya me defiendo", "Aprobar el examen B1", function (s) { return s.nivel >= 2; }],
    ["b2", "🌍", "Inglés fluido", "Aprobar el examen B2", function (s) { return s.nivel >= 3; }],
    ["cupones", "🎟", "Cazador de cupones", "Llegar al tope de cupones en un parcial", function (s) { return s.tope; }],
    ["mision", "🗓", "Misión cumplida", "Reclamar el cupón de una misión semanal", function (s) { return s.misiones >= 1; }]
  ];
  function datosLogros(dias, cons, cups, parcial) {
    var ra = racha(dias), nv = nivel(cons), caps = capitulos(cons), dif = 0, mis = 0;
    Object.keys(cons || {}).forEach(function (k) { if (cons[k] && cons[k].ok && cons[k].dif) dif++; });
    Object.keys(cups || {}).forEach(function (k) { if (cups[k] && cups[k].mi) mis++; });
    return { mejor: ra.mejor, juegos: Object.keys(cons || {}).length, dificil: dif, caps: Object.keys(caps).filter(function (n) { return caps[n].domina; }).length,
      nivel: nv.alto ? NIVELES.indexOf(nv.alto.n) : -1, tope: revisa(cups, parcial).suma >= REGLAS.tope, misiones: mis };
  }
  function logros(s) { return LOGROS.map(function (l) { return { id: l[0], ico: l[1], n: l[2], d: l[3], ok: !!l[4](s) }; }); }
  function avatar(perfil) {
    var av = articulo(perfil && perfil.av), co = articulo(perfil && perfil.co);
    return { ico: av ? av[2] : "🌱", fondo: co ? co[2] : "#2b8a3e", titulo: perfil && articulo(perfil.ti) ? articulo(perfil.ti)[2] : "Aprendiz" };
  }

  function idError(q) { var h = 2166136261; q = String(q); for (var i = 0; i < q.length; i++) { h ^= q.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return "e" + h.toString(36); }

  var base = {
    REGLAS: REGLAS, DOMINA: DOMINA, TIENDA: TIENDA, semillas: semillas, logros: logros, datosLogros: datosLogros, avatar: avatar, TIPOS_MISION: TIPOS_MISION, textoMision: textoMision, avanceMision: avanceMision, misionesPara: misionesPara, capitulos: capitulos, nivel: nivel, idError: idError, TABLA: TABLA, dia: dia, diaAntes: diaAntes, racha: racha, revisa: revisa, valor: valor, cumplido: cumplido, cambiosCupon: cambiosCupon, codigoDe: codigoDe, codigoNuevo: codigoNuevo,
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
            if (j === REGLAS.mision) { var ra = racha(dias, k).actual; H.aviso("🔥 ¡Misión de hoy cumplida! Racha: " + ra + (ra === 1 ? " día" : " días")); }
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
      return emite(c, info.id, p, juego, null);
    }
    // Crea el cupón en la nube respetando los límites. mi = id de misión semanal (un cupón por misión).
    function emite(c, id, p, juego, mi) {
      var n = nodoCupon("cargando");
      function intenta() {
        n.className = "cupon cargando"; n.innerHTML = ""; n.appendChild(el("p", null, "🎟 Preparando tu cupón…"));
        // En fila con los demás registros, para que dos cupones seguidos respeten los límites.
        var paso = cola.then(function () { return Promise.all([nube().parcial(), nube().misCupones(c.c)]); }).then(function (r) {
          var parcial = r[0], mios = r[1] || {}, rev = revisa(mios, parcial), hoyK = dia(), pd = rev.porDia[hoyK] || { n: 0, ids: {} };
          if (mi && Object.keys(mios).some(function (k) { return mios[k] && mios[k].mi === mi; })) throw { aviso: "Ya reclamaste el cupón de esta misión." };
          if (pd.ids[id]) throw { aviso: mi ? "Hoy ya reclamaste un cupón de misión. Reclama este mañana." : "Hoy ya ganaste un cupón de este juego. Prueba otro juego o vuelve mañana." };
          if (pd.n >= REGLAS.porDia) throw { aviso: "Hoy ya juntaste " + REGLAS.porDia + " cupones, el máximo por día. Vuelve mañana." };
          if (rev.suma >= REGLAS.tope) throw { aviso: "Ya tienes los " + REGLAS.tope + " puntos de cupones de este parcial. ¡Felicidades!" };
          var vale = Math.min(p, REGLAS.tope - rev.suma), k = codigoDe(c.c + "|" + (mi ? "mision|" + mi : id + "|" + hoyK)), d = { id: id, j: String(juego).slice(0, 80), p: vale, par: parcial && parcial.n || "" };
          if (mi) d.mi = mi;
          return nube().cupon(c.c, k, d).then(function (d) { return { k: k, d: d, suma: rev.suma + vale }; });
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
          if (e && e.message === "repetido") e = { aviso: "Este cupón ya se había guardado. Está en «Mis puntos»." };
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
      var k = el("input"); k.placeholder = "Tu clave (ej. ANA27)"; k.setAttribute("aria-label", "Tu clave de alumno"); k.maxLength = 6; k.setAttribute("autocapitalize", "characters"); k.autocomplete = "off";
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
      cont.appendChild(el("p", null, (a.n ? "Hola, " + a.n + "." : "Clave " + clave + ".") + (primera ? " Es tu primera vez: elige un PIN de 4 números y no se lo digas a nadie." : " Escribe tu PIN.")));
      var f = el("form", "clase-form cuenta-form"), msg = el("p", "quiz-explica");
      var pin = function (ph) { var i = el("input"); i.type = "password"; i.inputMode = "numeric"; i.maxLength = 4; i.placeholder = ph; i.setAttribute("aria-label", ph); i.autocomplete = primera ? "new-password" : "current-password"; return i; };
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
          // Con el PIN correcto ya se puede leer el nombre.
          return a.n ? a : nube().cuenta(clave);
        }).then(function (x) {
          a = x && x.n ? x : { n: clave, g: "" };
          guarda("cuenta", { c: clave, n: a.n, g: a.g || "" }); guarda("cartas-nombre", a.n);
          H.aviso("👋 ¡Hola, " + a.n + "! Ya ganas cupones y llevas tu racha.");
          barra(); if (alEntrar) alEntrar();
        }).catch(function (er) {
          b.disabled = false; msg.className = "quiz-explica mal";
          msg.textContent = !/permission/i.test(String(er && (er.code || er.message))) ? "No se pudo conectar. Revisa tu internet e inténtalo otra vez." : er.sinIntentos ? "No se pudo entrar. Revisa tu PIN; si ya fallaste varias veces, espera una hora o pídele a tu maestro que lo restablezca." : primera ? "No se pudo guardar el PIN. Puede que alguien ya lo haya elegido: pídele a tu maestro que lo restablezca." : "PIN incorrecto. Si lo olvidaste, tu maestro puede restablecerlo.";
          p1.value = ""; p1.focus();
        });
      };
    }
    function salir() { var c = cuenta(); guarda("cuenta", null); guarda("cuenta-hoy", null); guarda("cuenta-perfil", null); guarda("cuenta-misiones", null); if (c && nube()) nube().salir(c.c).catch(function () {}); barra(); }

    function resumenMisiones(misiones, cons, cups) {
      var c = cuenta(); if (!c) return [];
      return misionesPara(misiones, c.g).map(function (m) {
        var ya = Object.keys(cups || {}).filter(function (k) { return cups[k] && cups[k].mi === m.id; })[0];
        return { id: m.id, txt: m.txt || textoMision(m), a: avanceMision(m, cons), n: m.n, p: m.p, ya: ya || "", hasta: m.hasta };
      });
    }
    // Franja en el menú de Juegos.
    var revisada = false;
    function barra() {
      var cont = document.getElementById("juegos-cuenta"); if (!cont) return;
      cont.innerHTML = "";
      if (!nube() || (!window.RA_FIREBASE && !window.RANube.local)) { cont.hidden = true; return; }
      var c = cuenta();
      var pend = pendientes(lee("cuaderno", {})).length;
      if (!c) {
        cont.className = "juegos-cuenta";
        var a = el("a", "boton-claro", "👤 Entrar con mi clave de alumno (opcional)"); a.href = "#puntos";
        cont.appendChild(a);
        if (pend) { var ap = el("a", "cuenta-aviso", "🧠 Tienes " + pend + (pend === 1 ? " repaso" : " repasos") + " para hoy en tu cuaderno de errores →"); ap.href = "#repasa"; cont.appendChild(ap); }
        return;
      }
      cont.className = "juegos-cuenta activa";
      var h = lee("cuenta-hoy", null), hoyK = dia(), j = h && h.d === hoyK ? h.j : 0;
      var nm = el("span", "cuenta-yo"); nm.appendChild(nodoAvatar(lee("cuenta-perfil", null), "chico")); nm.appendChild(document.createTextNode(" " + c.n)); cont.appendChild(nm);
      var rr = h ? h.r : 0; if (rr) cont.appendChild(el("span", null, "🔥 " + rr + (rr === 1 ? " día" : " días")));
      cont.appendChild(el("span", null, "🎯 Hoy " + Math.min(j, REGLAS.mision) + "/" + REGLAS.mision));
      var l = el("a", "boton-claro chico", "🎟 Mis puntos"); l.href = "#puntos"; cont.appendChild(l);
      // Avisos personales: lo más urgente primero.
      var av = [], r0 = h && h.d === hoyK ? h.r : (h ? h.r : 0), mis = lee("cuenta-misiones", []) || [];
      if (j < REGLAS.mision) av.push(["🎯 Te " + (REGLAS.mision - j === 1 ? "falta 1 juego" : "faltan " + (REGLAS.mision - j) + " juegos") + " para cumplir la misión de hoy", ""]);
      if (pend) av.push(["🧠 Tienes " + pend + (pend === 1 ? " repaso" : " repasos") + " para hoy", "#repasa"]);
      mis.forEach(function (m) { if (m.a < m.n) av.push(["🗓 Misión de la semana: " + m.txt + " (" + m.a + "/" + m.n + ")", "#puntos"]); else if (!m.ya) av.push(["🎁 ¡Cumpliste una misión! Reclama tu cupón de " + m.p + (m.p === 1 ? " punto" : " puntos"), "#puntos"]); });
      if (r0) { var falta = REGLAS.cada - r0 % REGLAS.cada; av.push(["⭐ Te " + (falta === 1 ? "falta 1 día" : "faltan " + falta + " días") + " para tu siguiente punto de racha", "#puntos"]); }
      av.slice(0, 2).forEach(function (x) { var n = el(x[1] ? "a" : "p", "cuenta-aviso", x[0]); if (x[1]) n.href = x[1]; cont.appendChild(n); });
      if (!revisada) {
        revisada = true;
        // Si el docente restableció el PIN, este celular ya no tiene sesión.
        nube().sigoDentro(c.c).then(function (si) { if (!si) { guarda("cuenta", null); H.aviso("Tu sesión se cerró. Vuelve a entrar con tu clave."); barra(); return; }
          // Si el docente lo pasó de grupo (nuevo ciclo), se actualiza aquí.
          nube().miPerfil(c.c).then(function (pf) { if (JSON.stringify(pf) !== JSON.stringify(lee("cuenta-perfil", null))) { guarda("cuenta-perfil", pf); barra(); } }).catch(function () {});
          nube().cuenta(c.c).then(function (x) { if (x && (x.g !== c.g || x.n !== c.n)) { c.g = x.g || ""; c.n = x.n; guarda("cuenta", c); barra(); } }).catch(function () {});
          return Promise.all([nube().misDias(c.c), nube().misiones(), nube().misConstancias(c.c), nube().misCupones(c.c)]).then(function (x) {
            var r = racha(x[0]); guarda("cuenta-hoy", { d: dia(), j: r.hoy, r: r.actual });
            guarda("cuenta-misiones", resumenMisiones(x[1], x[2], x[3]));
            barra();
          }); }).catch(function () {});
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
      var cyo = el("div", "perfil-cab"); cyo.appendChild(nodoAvatar(lee("cuenta-perfil", null), "")); cyo.appendChild(el("p", "cuenta-nombre", c.n)); cab.appendChild(cyo);
      cab.appendChild(el("p", "constancia-dato", (c.g ? c.g + " · " : "") + "Clave " + c.c));
      var pf = el("a", "boton-claro chico", "🎨 Mi perfil, logros y tienda"); pf.href = "#perfil"; cab.appendChild(pf);
      var en = el("a", "boton-claro chico", "📥 Entregar un trabajo"); en.href = "#entregar"; cab.appendChild(en);
      var s = el("button", "boton-claro chico", "Salir de mi cuenta"); s.onclick = function () { salir(); pagina(); }; cab.appendChild(s);
      panel.appendChild(cab);
      var cuerpo = el("div"); panel.appendChild(cuerpo);
      cuerpo.appendChild(el("p", "nota-reco", "Cargando tus puntos…"));
      Promise.all([nube().misDias(c.c), nube().misCupones(c.c), nube().parcial(), nube().misConstancias(c.c), nube().misiones()]).then(function (r) {
        cuerpo.innerHTML = "";
        var dias = r[0] || {}, ra = racha(dias), rev = revisa(r[1], r[2]);
        guarda("cuenta-hoy", { d: dia(), j: ra.hoy, r: ra.actual }); barra();
        // Misión del día
        var m = el("div", "cuenta-caja");
        m.appendChild(el("h3", null, "🎯 Misión de hoy"));
        m.appendChild(el("p", null, ra.hoy >= REGLAS.mision ? "¡Cumplida! El día de hoy ya cuenta." : "Termina " + REGLAS.mision + " juegos hoy (cualquiera cuenta). Llevas " + ra.hoy + "."));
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
        // Misiones de la semana
        var ms = resumenMisiones(r[4], r[3], r[1]); guarda("cuenta-misiones", ms);
        if (ms.length) {
          var cm = el("div", "cuenta-caja");
          cm.appendChild(el("h3", null, "🗓 Misiones de la semana"));
          ms.forEach(function (m) {
            var b = el("div", "cuenta-mision");
            b.appendChild(el("p", null, m.txt + " · premio: cupón de " + m.p + (m.p === 1 ? " punto" : " puntos")));
            var br = el("div", "cuenta-barra"), ll = el("span"); ll.style.width = (100 * m.a / m.n) + "%"; br.appendChild(ll); b.appendChild(br);
            b.appendChild(el("p", "constancia-dato", m.a + " de " + m.n + " · termina el " + new Date(m.hasta - 1).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })));
            if (m.ya) b.appendChild(el("p", "constancia-dato ok", "✓ Cupón reclamado: " + m.ya));
            else if (m.a >= m.n) { var rc = el("button", "boton", "🎁 Reclamar mi cupón"); rc.onclick = function () { rc.replaceWith(emite(c, "mision", m.p, "Misión: " + m.txt, m.id)); }; b.appendChild(rc); }
            cm.appendChild(b);
          });
          cuerpo.appendChild(cm);
        }
        // Nivel de inglés guardado
        var nv = nivel(r[3]);
        var cn = el("div", "cuenta-caja");
        cn.appendChild(el("h3", null, "🇬🇧 Mi nivel de inglés"));
        if (nv.alto) cn.appendChild(el("p", "cuenta-nivel", nv.alto.n));
        cn.appendChild(el("p", null, nv.alto ? "Aprobaste el examen de nivel " + nv.alto.n + " el " + new Date(nv.alto.t).toLocaleDateString("es-MX") + "." + (nv.primero && nv.primero !== nv.alto ? " Empezaste con " + nv.primero.n + " el " + new Date(nv.primero.t).toLocaleDateString("es-MX") + "." : "") : "Todavía no apruebas un examen de nivel con tu cuenta."));
        var ex = el("a", "boton-claro chico", "Hacer el examen de nivel"); ex.href = "#repaso"; cn.appendChild(ex);
        cuerpo.appendChild(cn);
        // Avance en el libro de inglés
        if (H.libro && H.libro.length) {
          var caps = capitulos(r[3]), dom = Object.keys(caps).filter(function (n) { return caps[n].domina; }).length;
          cuerpo.appendChild(el("h3", null, "📖 Libro de inglés · " + dom + " de " + H.libro.length + " capítulos dominados"));
          cuerpo.appendChild(el("p", "nota-reco", "Elige un capítulo en Juegos y gana " + DOMINA + " juegos distintos con él para dominarlo."));
          var gl = el("div", "cuenta-caps");
          H.libro.forEach(function (x) {
            var cc = caps[x[0]], d = cc ? Math.min(cc.distintos, DOMINA) : 0;
            var b = el("div", "cuenta-cap" + (cc && cc.domina ? " domina" : cc ? " empezado" : ""));
            b.style.setProperty("--p", (100 * d / DOMINA) + "%");
            b.appendChild(el("strong", null, String(x[0])));
            b.appendChild(el("span", null, cc && cc.domina ? "✓" : d + "/" + DOMINA));
            b.title = "Capítulo " + x[0] + " · " + x[1] + (cc ? " · " + cc.juegos + " juegos" : "");
            gl.appendChild(b);
          });
          cuerpo.appendChild(gl);
        }
        var lc = el("a", "boton-claro", "📒 Mi cuaderno de errores"); lc.href = "#cuaderno"; cuerpo.appendChild(lc);
        // Cupones
        cuerpo.appendChild(el("h3", null, "🎟 Mis cupones" + (r[2] && r[2].n ? " · " + r[2].n : "")));
        var lista = rev.lista.filter(function (x) { return x.motivo !== "De un parcial anterior"; }).reverse();
        if (!lista.length) cuerpo.appendChild(el("p", "nota-reco", "Todavía no tienes cupones en este parcial. Gana un juego en difícil para llevarte uno."));
        var ul = el("ul", "historial");
        lista.forEach(function (x) {
          var li = el("li"); li.appendChild(el("strong", null, x.k + " · " + x.p + (x.p === 1 ? " punto" : " puntos")));
          li.appendChild(el("span", null, x.j));
          li.appendChild(el("span", "constancia-dato", new Date(x.t).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" }) + (x.c ? " · ✓ Canjeado" : "") + (x.anulado ? " · No cuenta" : x.motivo ? " · " + x.motivo : "")));
          cambiosCupon(x).forEach(function (h) { li.appendChild(el("span", "constancia-dato", new Date(h.t).toLocaleDateString("es-MX", { dateStyle: "short" }) + " · Tu maestro " + (h.q === "anula" ? "lo anuló" : "lo volvió a contar") + ": " + h.m)); });
          ul.appendChild(li);
        });
        cuerpo.appendChild(ul);
        reglas(cuerpo);
      }).catch(function () { cuerpo.innerHTML = ""; cuerpo.appendChild(el("p", "quiz-explica mal", "No se pudieron cargar tus puntos. Revisa tu internet.")); });
    }
    function reglas(cont) {
      var d = el("details", "cuenta-reglas"); d.appendChild(el("summary", null, "¿Cómo se ganan los cupones?"));
      d.appendChild(el("p", null, "Gana el juego en 🔴 difícil y la constancia te da un cupón con código. Máximo " + REGLAS.porDia + " cupones al día, uno por juego, y " + REGLAS.tope + " puntos de cupones por parcial. Enséñale tus cupones a tu maestro. Los XP, los logros y las semillas 🌱 son aparte: no dan puntos de clase."));
      var t = el("table", "tabla-clase"), th = el("tr");
      ["Juego", "Lo que tienes que lograr", "Puntos"].forEach(function (x) { th.appendChild(el("th", null, x)); }); t.appendChild(th);
      Object.keys(TABLA).forEach(function (k) { var x = TABLA[k], tr = el("tr"); tr.appendChild(el("td", null, x[0])); tr.appendChild(el("td", null, x[2])); tr.appendChild(el("td", null, k === "repaso" ? "2 o 3" : x[1] + (x[3] ? " (" + x[3] + ")" : ""))); t.appendChild(tr); });
      d.appendChild(t); cont.appendChild(d);
    }
    // ---------- Cuaderno de errores: en el teléfono siempre y, con cuenta, también en la nube ----------
    function anota(items) {
      if (!items || !items.length) return;
      // Errores más comunes del grupo (presencia.js los manda al panel del docente si hay clase).
      try { document.dispatchEvent(new CustomEvent("ra-errores", { detail: items })); } catch (e) {}
      var loc = lee("cuaderno", {}), cambios = {}, t = ahora();
      items.forEach(function (x) {
        if (!x || !x.q) return;
        var q = String(x.q).slice(0, 200), id = idError(q), prev = loc[id];
        var v = { q: q, a: String(x.a || "").slice(0, 200), e: String(x.e || "").slice(0, 200), m: String(x.m || "").slice(0, 40), n: (prev ? prev.n : 0) + 1, t: t, r: 0, p: diaAntes(dia(), -1) };
        loc[id] = v; cambios[id] = v;
      });
      // Se guardan los 200 más recientes.
      var ks = Object.keys(loc).sort(function (x, y) { return loc[y].t - loc[x].t; });
      ks.slice(200).forEach(function (k) { delete loc[k]; });
      guarda("cuaderno", loc);
      var c = cuenta();
      if (c && nube()) cola = cola.then(function () {
        return nube().misErrores(c.c).then(function (rem) {
          Object.keys(cambios).forEach(function (k) { if (rem && rem[k]) cambios[k].n = Math.max(cambios[k].n, (rem[k].n || 0) + 1); });
          return nube().anotaErrores(c.c, cambios);
        });
      }).catch(function () {});
    }
    function traeCuaderno() {
      var c = cuenta();
      var p = c && nube() ? nube().misErrores(c.c).then(function (rem) { var loc = lee("cuaderno", {}); Object.keys(rem || {}).forEach(function (k) { if (!loc[k] || loc[k].t < rem[k].t) loc[k] = rem[k]; }); guarda("cuaderno", loc); return loc; }) : Promise.resolve(lee("cuaderno", {}));
      return p.catch(function () { return lee("cuaderno", {}); });
    }
    function guardaItem(k, v) {
      if (v) v.t = ahora();
      var loc = lee("cuaderno", {}); if (v) loc[k] = v; else delete loc[k]; guarda("cuaderno", loc);
      var c = cuenta(); if (c && nube()) { var o = {}; o[k] = v || null; nube().anotaErrores(c.c, o).catch(function () {}); }
    }
    // Repaso espaciado (#repasa): tarjetas del cuaderno que tocan hoy.
    function repasaPagina() {
      H.cabecera("🧠 Repaso de hoy", "Lo que fallaste vuelve a aparecer en unos días. Si lo sabes, tarda más en volver; si no, regresa mañana.");
      var panel = H.panel, cont = el("div"); panel.appendChild(cont);
      cont.appendChild(el("p", "nota-reco", "Cargando…"));
      traeCuaderno().then(function (todo) {
        var hoyK = dia(), ks = pendientes(todo, hoyK).sort(function () { return Math.random() - .5; }).slice(0, 15), i = 0, sabia = 0;
        function fin() {
          cont.innerHTML = "";
          var f = el("div", "fin-juego");
          f.appendChild(el("p", "quiz-puntos", ks.length ? sabia + " / " + ks.length : "¡Al día!"));
          f.appendChild(el("p", null, ks.length ? "Terminaste el repaso de hoy. Lo que no sabías regresa mañana." : "Hoy no tienes nada que repasar. Lo que falles en los juegos aparecerá aquí al día siguiente."));
          var prox = Object.keys(todo).map(function (k) { return todo[k].p; }).filter(function (x) { return x && x > hoyK; }).sort()[0];
          if (prox) f.appendChild(el("p", "constancia-dato", "Tu siguiente repaso: " + prox.split("-").reverse().join("/") + "."));
          if (ks.length >= 5) registra({ j: "Repaso del cuaderno", m: "", r: sabia + " de " + ks.length + " las sabía", k: "", t: ahora() });
          var a = el("a", "boton-claro", "📒 Ver mi cuaderno"); a.href = "#cuaderno"; f.appendChild(a);
          cont.appendChild(f); barra();
        }
        function tarjeta() {
          if (i >= ks.length) return fin();
          cont.innerHTML = "";
          var k = ks[i], x = todo[k];
          cont.appendChild(el("p", "nota-reco", "Tarjeta " + (i + 1) + " de " + ks.length + (x.m ? " · " + x.m : "")));
          var t = el("div", "repasa-tarjeta");
          t.appendChild(el("p", "repasa-q", x.q));
          var resp = el("div", "repasa-r"); resp.hidden = true;
          if (x.a) resp.appendChild(el("p", "cuaderno-r", "✓ " + x.a));
          if (x.e) resp.appendChild(el("p", "constancia-dato", x.e));
          t.appendChild(resp); cont.appendChild(t);
          var ver = el("button", "boton", "Ver respuesta"), bs = el("div", "repasa-botones"); bs.hidden = true;
          var si = el("button", "boton", "😊 Lo sabía"), no = el("button", "boton-claro", "😕 No lo sabía");
          bs.appendChild(no); bs.appendChild(si); cont.appendChild(ver); cont.appendChild(bs);
          ver.onclick = function () { resp.hidden = false; ver.hidden = true; bs.hidden = false; };
          si.onclick = function () {
            sabia++; if (window.RALogros) RALogros.corrige(x.q); var nr = (x.r || 0) + 1;
            if (nr > CAJAS.length) { delete todo[k]; guardaItem(k, null); H.aviso("🎓 ¡Aprendido! Sale de tu cuaderno."); }
            else { x.r = nr; x.p = diaAntes(hoyK, -CAJAS[nr - 1]); guardaItem(k, x); }
            i++; tarjeta();
          };
          no.onclick = function () { x.r = 0; x.p = diaAntes(hoyK, -1); guardaItem(k, x); i++; tarjeta(); };
        }
        tarjeta();
      });
    }
    function cuadernoPagina() {
      H.cabecera("📒 Mi cuaderno de errores", "Lo que has fallado en los juegos, para estudiarlo antes del examen. Cuando ya lo sepas, márcalo y desaparece.");
      var panel = H.panel, c = cuenta(), cont = el("div"); panel.appendChild(cont);
      cont.appendChild(el("p", "nota-reco", "Cargando…"));
      traeCuaderno().then(function (todo) {
        var filtro = "";
        function pinta() {
          cont.innerHTML = "";
          var ks = Object.keys(todo).filter(function (k) { return !filtro || todo[k].m === filtro; }).sort(function (x, y) { return (todo[y].n - todo[x].n) || (todo[y].t - todo[x].t); });
          var mats = {}; Object.keys(todo).forEach(function (k) { if (todo[k].m) mats[todo[k].m] = (mats[todo[k].m] || 0) + 1; });
          var ch = el("div", "chips");
          [""].concat(Object.keys(mats).sort()).forEach(function (mm) { var b = el("button", "chip" + (mm === filtro ? " activo" : ""), (mm || "Todas") + (mm ? " · " + mats[mm] : " · " + Object.keys(todo).length)); b.onclick = function () { filtro = mm; pinta(); }; ch.appendChild(b); });
          cont.appendChild(ch);
          var pend = pendientes(todo).length;
          if (pend) { var rp = el("a", "boton", "🧠 Repasar ahora (" + pend + " para hoy)"); rp.href = "#repasa"; cont.appendChild(rp); }
          if (!ks.length) { cont.appendChild(el("p", "nota-reco", "Tu cuaderno está vacío. ¡Bien! Lo que falles en los juegos aparecerá aquí.")); return; }
          if (!c) cont.appendChild(el("p", "nota-reco", "Se guarda en este celular. Con tu clave de alumno también se guarda en tu cuenta."));
          var ul = el("ul", "cuaderno");
          ks.forEach(function (k) {
            var x = todo[k], li = el("li");
            li.appendChild(el("strong", null, x.q));
            if (x.a) li.appendChild(el("span", "cuaderno-r", "✓ " + x.a));
            if (x.e) li.appendChild(el("span", "constancia-dato", x.e));
            li.appendChild(el("span", "constancia-dato", (x.m ? x.m + " · " : "") + "Fallado " + x.n + (x.n === 1 ? " vez" : " veces")));
            var b = el("button", "boton-claro chico", "✓ Ya lo sé");
            b.onclick = function () { delete todo[k]; guardaItem(k, null); pinta(); };
            li.appendChild(b); ul.appendChild(li);
          });
          cont.appendChild(ul);
        }
        pinta();
      });
    }
    function nodoAvatar(perfil, cls) {
      var a = avatar(perfil), n = el("span", "avatar " + (cls || ""), a.ico); n.style.background = a.fondo; return n;
    }
    // ---------- Perfil, logros y tienda cosmética (#perfil) ----------
    function perfilPagina() {
      var c = cuenta();
      H.cabecera("🎨 Mi perfil", "Personaliza tu avatar con las semillas 🌱 que ganas jugando. No cambian tu calificación: son para presumir.");
      var panel = H.panel;
      if (!c) { var a0 = el("a", "boton", "Entrar con mi clave"); a0.href = "#puntos"; panel.appendChild(el("p", null, "El perfil es para quien entra con su clave de alumno.")); panel.appendChild(a0); return; }
      var cont = el("div"); panel.appendChild(cont); cont.appendChild(el("p", "nota-reco", "Cargando…"));
      Promise.all([nube().misDias(c.c), nube().misConstancias(c.c), nube().misCupones(c.c), nube().parcial(), nube().miPerfil(c.c), nube().miTienda(c.c)]).then(function (r) {
        var dias = r[0], cons = r[1], cups = r[2], perfil = r[4] || {}, tienda = r[5] || {};
        function pinta() {
          cont.innerHTML = "";
          var sm = semillas(cons, dias, tienda), av = avatar(perfil);
          guarda("cuenta-perfil", perfil);
          var cab = el("div", "perfil-cab");
          cab.appendChild(nodoAvatar(perfil, "grande"));
          var tx = el("div"); tx.appendChild(el("p", "cuenta-nombre", c.n)); tx.appendChild(el("p", "perfil-titulo", av.titulo)); tx.appendChild(el("p", "constancia-dato", (c.g || "") + " · 🌱 " + sm.saldo + " semillas"));
          cab.appendChild(tx); cont.appendChild(cab);
          cont.appendChild(el("p", "nota-reco", "Ganas 1 semilla por juego terminado, 2 más si lo ganas en difícil y 5 por cada día con la misión cumplida. El mismo juego da semillas hasta 3 veces al día. Llevas " + sm.ganadas + " en total."));
          // Logros
          var lg = logros(datosLogros(dias, cons, cups, r[3])), hechos = lg.filter(function (x) { return x.ok; }).length;
          cont.appendChild(el("h3", null, "🏅 Mis logros · " + hechos + " de " + lg.length));
          var g = el("div", "insignias");
          lg.forEach(function (x) { var d = el("div", "insignia" + (x.ok ? " lograda" : "")); d.appendChild(el("span", "insignia-ico", x.ico)); d.appendChild(el("strong", null, x.n)); d.appendChild(el("span", null, x.d)); g.appendChild(d); });
          cont.appendChild(g);
          // Tienda
          [["av", "🙂 Avatares"], ["co", "🎨 Colores"], ["ti", "🏷 Títulos"]].forEach(function (sec) {
            cont.appendChild(el("h3", null, sec[1]));
            var gr = el("div", "tienda");
            TIENDA.filter(function (x) { return x[1] === sec[0]; }).forEach(function (x) {
              var tiene = x[4] === 0 || tienda[x[0]], puesto = perfil[sec[0]] === x[0] || (!perfil[sec[0]] && x[4] === 0 && TIENDA.filter(function (y) { return y[1] === sec[0] && y[4] === 0; })[0] === x);
              var b = el("button", "tienda-item" + (puesto ? " puesto" : "") + (tiene ? " tiene" : ""));
              var muestra = el("span", "tienda-muestra", sec[0] === "av" ? x[2] : sec[0] === "co" ? "" : "🏷"); if (sec[0] === "co") muestra.style.background = x[2];
              b.appendChild(muestra); b.appendChild(el("strong", null, x[3]));
              b.appendChild(el("span", null, puesto ? "✓ Puesto" : tiene ? "Ponérmelo" : "🌱 " + x[4]));
              b.onclick = function () {
                if (puesto) return;
                if (tiene) { perfil[sec[0]] = x[0]; nube().ponPerfil(c.c, perfil).catch(function () {}); pinta(); barra(); return; }
                if (sm.saldo < x[4]) { H.aviso("🌱 Te faltan " + (x[4] - sm.saldo) + " semillas. ¡A jugar!"); return; }
                if (!b.dataset.ok) { b.dataset.ok = "1"; b.lastChild.textContent = "¿Comprar por " + x[4] + "? Toca otra vez"; return; }
                b.disabled = true;
                nube().compra(c.c, x[0], x[4]).then(function () { tienda[x[0]] = { c: x[4], t: ahora() }; perfil[sec[0]] = x[0]; return nube().ponPerfil(c.c, perfil); })
                  .then(function () { H.efecto && H.efecto("gana"); H.aviso("🎉 ¡Nuevo " + (sec[0] === "av" ? "avatar" : sec[0] === "co" ? "color" : "título") + "!"); pinta(); barra(); })
                  .catch(function () { b.disabled = false; H.aviso("No se pudo comprar. Revisa tu internet."); });
              };
              gr.appendChild(b);
            });
            cont.appendChild(gr);
          });
        }
        pinta();
      }).catch(function () { cont.innerHTML = ""; cont.appendChild(el("p", "quiz-explica mal", "No se pudo cargar tu perfil. Revisa tu internet.")); });
    }
    // ---------- Entrega de trabajos (#entregar) ----------
    // El alumno manda su escrito, cartel o proyecto; el docente lo revisa en el panel y decide si se publica en el sitio.
    var TIPOS_ENTREGA = [["escrito", "📝 Escrito"], ["cartel", "🖼 Cartel"], ["proyecto", "🔬 Proyecto"]];
    var ESTADOS = { ok: ["✅ Aprobado", "ok"], pub: ["🌐 Publicado en el sitio", "ok"], cambia: ["✏️ Hacerle cambios", "mal"], no: ["❌ No aprobado", "mal"] };
    function achica(archivo) {
      return new Promise(function (res, rej) {
        var url = URL.createObjectURL(archivo), img = new Image();
        img.onload = function () {
          var k = Math.min(1, 1200 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
          cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
          var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          var q = 0.8, d = cv.toDataURL("image/jpeg", q);
          while (d.length > 450000 && q > 0.3) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
          if (d.length > 450000) return rej(new Error("grande"));
          res(d);
        };
        img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("imagen")); };
        img.src = url;
      });
    }
    function entregarPagina() {
      var c = cuenta();
      H.cabecera("📥 Entregar un trabajo", "Manda tu escrito, cartel o proyecto. Tu profe lo revisa y, si está listo, puede salir publicado en Raíces y Alas.");
      var panel = H.panel;
      if (!c) { var a0 = el("a", "boton", "Entrar con mi clave"); a0.href = "#puntos"; panel.appendChild(el("p", null, "Para entregar trabajos necesitas entrar con tu clave de alumno.")); panel.appendChild(a0); return; }
      var f = el("form", "entrega-form"), imagen = null;
      function campo(txt, nodo) { var l = el("label", "entrega-campo"); l.appendChild(el("span", null, txt)); l.appendChild(nodo); f.appendChild(l); return nodo; }
      var ti = campo("Título", el("input")); ti.maxLength = 80; ti.required = true;
      var tp = campo("Tipo", el("select")); TIPOS_ENTREGA.forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; tp.appendChild(o); });
      var d = campo("Descripción o texto (también puedes pegar aquí tu escrito)", el("textarea")); d.maxLength = 4000; d.rows = 6;
      var l = campo("Enlace (opcional: Google Drive, Docs, Canva…)", el("input")); l.type = "url"; l.maxLength = 300; l.placeholder = "https://";
      var fi = el("input"); fi.type = "file"; fi.accept = "image/*"; campo("Foto o imagen (opcional)", fi);
      var vista = el("div", "entrega-vista"); f.appendChild(vista);
      f.appendChild(el("p", "nota-reco", "⚠️ No subas fotos donde se vean caras ni datos personales (dirección, teléfono, nombre de la escuela)."));
      var b = el("button", "boton", "📤 Entregar"); b.type = "submit"; f.appendChild(b);
      var msg = el("p", "quiz-explica"); f.appendChild(msg);
      panel.appendChild(f);
      fi.onchange = function () {
        vista.innerHTML = ""; imagen = null;
        if (!fi.files[0]) return;
        vista.appendChild(el("p", "nota-reco", "Preparando la imagen…"));
        achica(fi.files[0]).then(function (dat) { imagen = dat; vista.innerHTML = ""; var im = el("img"); im.src = dat; im.alt = "Vista previa"; vista.appendChild(im); })
          .catch(function () { vista.innerHTML = ""; fi.value = ""; vista.appendChild(el("p", "quiz-explica mal", "No pude usar esa imagen. Prueba con otra foto.")); });
      };
      f.onsubmit = function (e) {
        e.preventDefault();
        var t = ti.value.trim(), dd = d.value.trim(), ll = l.value.trim();
        if (!t) return ti.focus();
        if (!dd && !ll && !imagen) { msg.textContent = "Agrega el texto, un enlace o una imagen de tu trabajo."; msg.className = "quiz-explica mal"; return; }
        if (ll && !/^https:\/\/\S+$/.test(ll)) { msg.textContent = "El enlace debe empezar con https://"; msg.className = "quiz-explica mal"; return; }
        var v = { ti: t, tp: tp.value }; if (dd) v.d = dd; if (ll) v.l = ll; if (imagen) v.im = imagen;
        b.disabled = true; msg.textContent = "Enviando…"; msg.className = "quiz-explica";
        nube().entrega(c.c, "e" + ahora(), v).then(function () {
          H.efecto && H.efecto("gana"); H.aviso("📥 ¡Trabajo entregado!");
          f.reset(); vista.innerHTML = ""; imagen = null; b.disabled = false; msg.textContent = ""; lista();
        }).catch(function () { b.disabled = false; msg.textContent = "No se pudo enviar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
      };
      var mias = el("div"); panel.appendChild(mias);
      function lista() {
        mias.innerHTML = ""; mias.appendChild(el("h3", null, "📚 Mis entregas"));
        nube().misEntregas(c.c).then(function (v) {
          var ks = Object.keys(v || {}).sort().reverse();
          if (!ks.length) { mias.appendChild(el("p", "nota-reco", "Aún no entregas trabajos.")); return; }
          ks.forEach(function (k) {
            var x = v[k], card = el("div", "entrega-item");
            var tt = el("p", "cuenta-nombre", x.ti); card.appendChild(tt);
            var tip = TIPOS_ENTREGA.filter(function (y) { return y[0] === x.tp; })[0];
            card.appendChild(el("p", "constancia-dato", (tip ? tip[1] : "") + " · " + new Date(x.t).toLocaleDateString("es-MX", { day: "numeric", month: "short" })));
            var es = ESTADOS[x.e]; card.appendChild(el("p", "quiz-explica " + (es ? es[1] : ""), es ? es[0] : "⏳ Esperando revisión"));
            if (x.im || x.l) card.appendChild(el("p", "constancia-dato", (x.im ? "🖼 Con imagen" : "") + (x.im && x.l ? " · " : "") + (x.l ? "🔗 Con enlace" : "")));
            if (x.no) card.appendChild(el("p", "entrega-nota", "Nota de tu profe: " + x.no));
            mias.appendChild(card);
          });
        }).catch(function () { mias.appendChild(el("p", "quiz-explica mal", "No se pudieron cargar tus entregas.")); });
      }
      lista();
    }
    return { cuenta: cuenta, registra: registra, perfil: perfilPagina, entregar: entregarPagina, cupon: cupon, barra: barra, pagina: pagina, anota: anota, cuaderno: cuadernoPagina, repasa: repasaPagina };
  };
  Object.keys(base).forEach(function (k) { window.RAPuntos[k] = base[k]; });
})();
