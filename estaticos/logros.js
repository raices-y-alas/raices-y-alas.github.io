/* Logros de todo el sitio (como los de un videojuego).
   Va en todas las páginas. Revisa lo que cada sección ya guarda en el teléfono (ra-progreso, ra-lab, ra-estudiar,
   ra-tarjetas, ra-tecnicas, ra-orientacion, ra-cuentos, ra-situaciones, ra-frase, ra-muro, ra-ajustes, ra-cuenta)
   y lo que este archivo anota en "ra-logros":
     { r2: 1 (ya con los rangos de 2026-12-29), xpg: XP que se conserva de los rangos anteriores, err: {huella: 1} errores corregidos,
       ok: {id: fecha}, v: {sección: 1}, dias: {AAAA-MM-DD: 1}, ev: {glo, mat, conv}, jg: {juego: 1}, lab: {exp: 1},
       tr: {trabajo: 1}, h: {buho, madruga}, yo: {av, ma, ti}, nv: nivel ya avisado, ini: 1 }
   Un logro desbloqueado no se pierde aunque se borren los datos de la sección. Cada logro da XP según su rango
   (visita, bronce, plata, oro o secreto) y se gana una sola vez, así que repetir no da XP sin fin. Lo que solo pide
   abrir páginas o volver otro día va en «huella» (Visita, 5 XP); lo que demuestra que se aprendió, en plata u oro.
   Con «Sin premios» (sinpremios en ra-ajustes) todo se guarda igual, pero no sale ni aviso, ni nivel, ni XP. La XP sube de nivel y los niveles y algunos logros desbloquean recompensas
   (avatares, marcos y títulos del carné). Totales del sitio: window.RAT (lo pone build.py en cada página).
   Para agregar un logro: sumar una línea a LOGROS con su función de avance p(S) → [valor, meta]. */
(function () {
  "use strict";
  var T = window.RAT || {};
  var CLAVE = "ra-logros";
  var yo0 = document.currentScript && document.currentScript.src;
  var BASE = yo0 ? yo0.replace(/[^\/]*$/, "") : "";
  var ruta = location.pathname.replace(/\/index\.html$/, "/");
  var DOCENTE = /clase\.html$/.test(ruta);

  function lee(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function dosD(n) { return (n < 10 ? "0" : "") + n; }
  function hoy(d) { d = d || new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }
  function n(o) { return o ? Object.keys(o).length : 0; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var estado = lee(CLAVE, null);
  var primeraVez = !estado;
  estado = estado || {};
  completa();
  function completa() { ["ok", "v", "dias", "ev", "jg", "lab", "tr", "h", "yo", "err"].forEach(function (k) { if (!estado[k] || typeof estado[k] !== "object") estado[k] = {}; }); }
  function sinPremios() { return !!(lee("ra-ajustes", {}) || {}).sinpremios; }
  var setItem = Storage.prototype.setItem;
  function guarda() { try { setItem.call(localStorage, CLAVE, JSON.stringify(estado)); } catch (e) {} }

  // ---------- Rangos, niveles y recompensas ----------
  var RANGOS = {
    huella: { n: "Visita", xp: 5 },
    bronce: { n: "Bronce", xp: 10 },
    plata: { n: "Plata", xp: 25 },
    oro: { n: "Oro", xp: 50 },
    secreto: { n: "Secreto", xp: 10 }
  };
  // XP que daban antes del 2026-12-29 los logros que cambiaron de rango (los secretos daban 30). Quien ya los tenía conserva
  // esa diferencia en estado.xpg: nadie baja de nivel ni pierde recompensas.
  var XP_ANTES = { "ex-5": 10, "ex-10": 25, "ex-todas": 50, "dias-3": 10, "dias-15": 25, "dias-40": 50, "mat-1": 10, "conv-1": 25, "cuenta": 25, "ov-carreras": 10, "lab-exp": 10, "glo-10": 25, "tc-3": 25, "tc-todas": 50, "ta-300": 50, "juegos-15": 50, "j-diez": 25, "j-cincuenta": 50, "j-racha7": 25 };
  function pasaRangos() {
    if (estado.r2) return;
    var d = 0;
    Object.keys(estado.ok).forEach(function (k) { var l = POR_ID[k]; if (l) d += (XP_ANTES[k] || (l[5] === "secreto" ? 30 : RANGOS[l[5]].xp)) - RANGOS[l[5]].xp; });
    estado.xpg = Math.max(0, d); estado.r2 = 1; guarda();
  }
  var NIVELES = [
    [0, "🌱", "Semilla"], [40, "🌿", "Brote"], [100, "🪴", "Raíz"], [180, "🎋", "Tallo"], [280, "🍃", "Hoja"],
    [400, "🌸", "Flor"], [550, "🍎", "Fruto"], [750, "🌳", "Árbol"], [1000, "🌲", "Bosque"], [1300, "🦅", "Alas"]
  ];
  var CATS = [
    ["juegos", "🎮", "Juegos"], ["lab", "🧪", "Laboratorio"], ["estudiar", "🧠", "Estudiar"],
    ["ingles", "🗣️", "Inglés"], ["futuro", "🧭", "Tu futuro"], ["explora", "🗺️", "Explora el sitio"], ["secreto", "🤫", "Secretos"]
  ];

  // ---------- Lo que se mide ----------
  function snap() {
    var S = {
      pr: lee("ra-progreso", {}) || {}, lab: lee("ra-lab", {}) || {}, es: lee("ra-estudiar", {}) || {}, ta: lee("ra-tarjetas", {}) || {},
      tc: lee("ra-tecnicas", {}) || {}, ov: lee("ra-orientacion", null), cu: lee("ra-cuentos", {}) || {}, si: lee("ra-situaciones", {}) || {},
      fr: lee("ra-frase", {}) || {}, mu: lee("ra-muro", {}) || {}, ru: lee("ra-rutas", {}) || {}, aj: lee("ra-ajustes", {}) || {}, cta: lee("ra-cuenta", null), L: estado
    };
    S.ins = S.pr.insignias || {};
    (S.pr.historial || []).forEach(function (h) { if (h && h.j) estado.jg[String(h.j).slice(0, 60)] = 1; });
    return S;
  }
  function labAciertos(S) {
    var ok = T.lok || {}, mis = S.lab.mis || {}, ver = S.lab.ver || {}, c = 0;
    Object.keys(ver).forEach(function (k) { if (ver[k] && mis[k] === ok[k]) c++; });
    return c;
  }
  function conclusiones(S) { var g = S.lab.g || {}; return Object.keys(g).filter(function (k) { return g[k] && g[k].v && g[k].k != null; }).length; }
  function labBoom(S) { return (S.lab.hallazgos || []).some(function (h) { return (T.boom || []).indexOf(h) >= 0; }); }
  function clasesTerminadas(S) { return n(S.es.term); }
  function partesLeidas(S) { var c = 0, l = S.es.leido || {}; Object.keys(l).forEach(function (k) { c += (l[k] || []).length; }); return c; }
  function repasos(S) { var r = S.es.rep || {}; return Object.keys(r).filter(function (k) { return r[k] >= 3; }).length; }
  function tarjetas(S) { var c = 0, s = S.ta.sabe || {}; Object.keys(s).forEach(function (k) { c += (s[k] || []).length; }); return c; }
  function finales(S) { var c = 0; Object.keys(S.cu).forEach(function (k) { c += ((S.cu[k] || {}).f || []).length; }); return c; }
  function cuentoCompleto(S) {
    var tot = T.cu || {};
    return Object.keys(tot).some(function (k) { return S.cu[k] && (S.cu[k].f || []).length >= tot[k]; });
  }
  function cuentosLeidos(S) { return Object.keys(S.cu).filter(function (k) { return S.cu[k] && (S.cu[k].f || []).length; }).length; }
  function cuentosPerfectos(S) { return Object.keys(S.cu).filter(function (k) { return S.cu[k] && S.cu[k].q >= 3; }).length; }
  function sits(S, f) { var r = S.si.r || {}; return Object.keys(r).filter(function (k) { return !f || f(r[k] || {}); }).length; }
  function frasesPerfectas(S) { var d = S.fr.d || {}; return Object.keys(d).filter(function (k) { return d[k] >= 6; }).length; }
  function muro(S) { var v = S.mu.v || {}; return Object.keys(v).filter(function (k) { return v[k] >= 90; }).length; }
  // Rutas de Inglés: cierre aprobado y repaso aprobado otro día.
  function rutas(S, rep) { var c = S.ru.c || {}; return Object.keys(c).filter(function (k) { return c[k] && c[k].ci && c[k].ci.ok && (!rep || (c[k].rep || 0) >= rep); }).length; }
  function secciones() { return n(estado.v); }
  function b(x) { return [x ? 1 : 0, 1]; }

  // [id, categoría, ícono, nombre, descripción, rango, enlace, avance(S) → [valor, meta]]
  var J = function (id, ico, nom, d, r) { return ["j-" + id, "juegos", ico, nom, d, r, "juegos.html", function (S) { return b(S.ins[id]); }]; };
  var LOGROS = [
    J("primer", "🌱", "Primer juego", "Termina tu primer juego.", "bronce"),
    J("diez", "⭐", "Diez juegos", "Termina 10 juegos.", "bronce"),
    J("cincuenta", "🏆", "Cincuenta juegos", "Termina 50 juegos.", "plata"),
    J("racha3", "🔥", "Tres días seguidos", "Juega 3 días seguidos.", "bronce"),
    J("racha7", "🌋", "Una semana seguida", "Juega 7 días seguidos.", "bronce"),
    J("materias", "🌎", "Todas las materias", "Juega algo de las 4 materias.", "plata"),
    J("ingles", "💬", "Speaker", "Termina 10 juegos de Inglés.", "plata"),
    J("reto5", "🎯", "Reto perfecto", "Saca 5 de 5 en un reto.", "plata"),
    J("memo3", "🧠", "Memoria de elefante", "Gana un memorama con 3 estrellas.", "bronce"),
    J("palabra2", "🔐", "Adivino", "Adivina la palabra secreta en 2 intentos o menos.", "plata"),
    J("sopa", "🔤", "Buen ojo", "Completa una sopa de letras.", "bronce"),
    J("papa10", "💣", "Sin miedo a la bomba", "Di 10 palabras en papa caliente.", "plata"),
    J("cartas", "🃏", "Reacción ganadora", "Gana una partida de Reacción en cadena.", "plata"),
    J("gallina", "🐔", "Gallina valiente", "Lleva a la gallina hasta la granja.", "bronce"),
    J("escuadron", "🚀", "Misión cumplida", "Derriba todos los muros del Escuadrón del saber.", "oro"),
    J("defensa", "🛡️", "Guardián de la Tierra", "Destruye 10 meteoritos correctos en una partida.", "plata"),
    J("pesca", "🎣", "Buen pescador", "Pesca 10 peces correctos en una partida.", "plata"),
    J("carrera", "🏎️", "Primer lugar", "Gana una carrera de autos.", "plata"),
    J("liebre", "🐇", "Liebre incansable", "Responde bien 8 preguntas en una carrera de Corre, liebre.", "oro"),
    J("ruleta", "🎡", "Jardín completo", "Junta todas las semillas en la Ruleta del saber.", "plata"),
    J("tablero", "🎲", "Dueño del tablero", "Gana una partida de Raíces en Juego.", "oro"),
    J("muro", "🧱", "Buena pronunciación", "Saca 90 % o más en el Muro de pronunciación.", "plata"),
    J("clase", "🏫", "En clase", "Manda un resultado a la clase de tu maestro.", "bronce"),
    ["juegos-5", "juegos", "🕹️", "Probador", "Termina 5 juegos distintos.", "bronce", "juegos.html", function () { return [n(estado.jg), 5]; }],
    ["juegos-15", "juegos", "👾", "Coleccionista de juegos", "Termina 15 juegos distintos.", "plata", "juegos.html", function () { return [n(estado.jg), 15]; }],

    ["lab-1", "lab", "⚗️", "Primer descubrimiento", "Descubre tu primera reacción en la Mesa de mezclas.", "bronce", "laboratorio.html#mezclas", function (S) { return [(S.lab.hallazgos || []).length, 1]; }],
    ["lab-10", "lab", "🧪", "Químico curioso", "Descubre 10 reacciones distintas.", "plata", "laboratorio.html#mezclas", function (S) { return [(S.lab.hallazgos || []).length, 10]; }],
    ["lab-todas", "lab", "🏅", "Maestro de las reacciones", "Descubre todas las reacciones de la Mesa de mezclas.", "oro", "laboratorio.html#mezclas", function (S) { return [(S.lab.hallazgos || []).length, T.reac || 31]; }],
    ["lab-exp", "lab", "🔬", "Recorrido completo", "Abre los 6 experimentos del laboratorio.", "huella", "laboratorio.html", function () { return [n(estado.lab), (T.lexp || []).length || 6]; }],
    ["lab-pred3", "lab", "🔮", "Buen ojo científico", "Acierta 3 predicciones en «Predice y comprueba».", "bronce", "laboratorio.html", function (S) { return [labAciertos(S), 3]; }],
    ["lab-pred", "lab", "🧠", "Científico predictor", "Acierta todas las predicciones del laboratorio.", "oro", "laboratorio.html", function (S) { return [labAciertos(S), n(T.lok) || 18]; }],

    ["lab-con", "lab", "✍️", "Lo puedo explicar", "Escribe la conclusión de un experimento, compárala y contesta el otro caso.", "plata", "laboratorio.html", function (S) { return [conclusiones(S), 1]; }],
    ["lab-con6", "lab", "📓", "Cuaderno de laboratorio", "Escribe la conclusión de los 6 experimentos.", "oro", "laboratorio.html", function (S) { return [conclusiones(S), (T.lexp || []).length || 6]; }],

    ["es-parte", "estudiar", "📖", "Primera página", "Marca como leída una parte de una clase en Estudiar.", "bronce", "estudiar.html", function (S) { return [partesLeidas(S), 1]; }],
    ["es-1", "estudiar", "🎒", "Clase terminada", "Termina una clase completa en Estudiar.", "bronce", "estudiar.html", function (S) { return [clasesTerminadas(S), 1]; }],
    ["es-5", "estudiar", "📚", "Estudiante constante", "Termina 5 clases en Estudiar.", "plata", "estudiar.html", function (S) { return [clasesTerminadas(S), 5]; }],
    ["es-todo", "estudiar", "🎓", "Libro completo", "Termina todas las clases del libro de inglés.", "oro", "estudiar.html", function (S) { return [clasesTerminadas(S), T.lec || 28]; }],
    ["es-repaso", "estudiar", "🔁", "Memoria de acero", "Completa los 3 repasos (1, 3 y 7 días) de una clase.", "plata", "estudiar.html", function (S) { return [repasos(S), 1]; }],
    ["ta-50", "estudiar", "🃏", "Tarjetero", "Marca 50 tarjetas de repaso como «Ya me la sé».", "bronce", "estudiar/tarjetas.html", function (S) { return [tarjetas(S), 50]; }],
    ["ta-300", "estudiar", "🗂️", "Bóveda de palabras", "Marca 300 tarjetas como «Ya me la sé».", "plata", "estudiar/tarjetas.html", function (S) { return [tarjetas(S), 300]; }],
    ["er-1", "estudiar", "🩹", "Lo corregí", "Corrige un error: contéstalo bien al intentarlo otra vez o en tu repaso.", "bronce", "juegos.html#repasa", function () { return [n(estado.err), 1]; }],
    ["er-10", "estudiar", "🔧", "Aprendo de mis errores", "Corrige 10 errores distintos.", "plata", "juegos.html#repasa", function () { return [n(estado.err), 10]; }],
    ["er-50", "estudiar", "🌾", "Buena cosecha", "Corrige 50 errores distintos.", "oro", "juegos.html#repasa", function () { return [n(estado.err), 50]; }],
    ["tc-test", "estudiar", "💡", "Me conozco", "Descubre tu forma de estudiar en Técnicas de estudio.", "bronce", "tecnicas.html", function (S) { return b(S.tc.perfil); }],
    ["tc-3", "estudiar", "🧩", "Probador de técnicas", "Marca 3 técnicas de estudio como probadas.", "bronce", "tecnicas.html", function (S) { return [n(S.tc.probe), 3]; }],
    ["tc-todas", "estudiar", "🧰", "Caja de herramientas", "Prueba todas las técnicas de estudio.", "plata", "tecnicas.html", function (S) { return [n(S.tc.probe), T.tec || 10]; }],

    ["ru-1", "ingles", "🧭", "Primera ruta", "Aprueba la prueba de cierre de una ruta de Inglés (8 de 10).", "plata", "estudiar/ruta.html", function (S) { return [rutas(S), 1]; }],
    ["ru-rep", "ingles", "🌿", "Todavía me acuerdo", "Aprueba el repaso de una ruta días después de su cierre.", "oro", "estudiar/ruta.html", function (S) { return [rutas(S, 1), 1]; }],
    ["ru-5", "ingles", "🛤️", "Cinco rutas", "Aprueba el cierre de 5 rutas de Inglés.", "oro", "estudiar/ruta.html", function (S) { return [rutas(S), 5]; }],
    ["ru-rep5", "ingles", "🌳", "Raíces firmes", "Aprueba el repaso de 5 rutas distintas.", "oro", "estudiar/ruta.html", function (S) { return [rutas(S, 1), 5]; }],
    ["cu-1", "ingles", "📕", "Primer final", "Llega a un final en un cuento en inglés.", "bronce", "cuentos.html", function (S) { return [finales(S), 1]; }],
    ["cu-todos-finales", "ingles", "🔀", "Todos los caminos", "Encuentra todos los finales de un mismo cuento.", "plata", "cuentos.html", function (S) { return b(cuentoCompleto(S)); }],
    ["cu-q", "ingles", "✅", "Lector atento", "Contesta bien las 3 preguntas de un cuento.", "bronce", "cuentos.html", function (S) { return [cuentosPerfectos(S), 1]; }],
    ["cu-todos", "ingles", "📚", "Lector voraz", "Llega a un final en todos los cuentos.", "oro", "cuentos.html", function (S) { return [cuentosLeidos(S), n(T.cu) || 8]; }],
    ["si-1", "ingles", "☕", "Primera conversación", "Termina una situación en inglés.", "bronce", "situaciones.html", function (S) { return [sits(S), 1]; }],
    ["si-10", "ingles", "🗣️", "Conversador", "Termina 10 situaciones distintas.", "plata", "situaciones.html", function (S) { return [sits(S), 10]; }],
    ["si-50", "ingles", "🌍", "Trotamundos", "Termina 50 situaciones distintas.", "oro", "situaciones.html", function (S) { return [sits(S), 50]; }],
    ["si-libre", "ingles", "🎙️", "Sin red", "Saca 3 estrellas en 5 situaciones en modo Sin ayuda.", "oro", "situaciones.html", function (S) { return [sits(S, function (x) { return x.e >= 3 && x.m === "libre"; }), 5]; }],
    ["fr-1", "ingles", "🧷", "Frase del día", "Saca 6 de 6 en el mini reto del phrasal verb del día.", "bronce", "juegos.html#frase", function (S) { return [frasesPerfectas(S), 1]; }],
    ["fr-7", "ingles", "📆", "Phrasal master", "Saca 6 de 6 en el reto de la frase del día en 7 días distintos.", "oro", "juegos.html#frase", function (S) { return [frasesPerfectas(S), 7]; }],
    ["mu-10", "ingles", "🧱", "Muro firme", "Pinta 10 ladrillos con 90 % o más en el Muro de pronunciación.", "plata", "juegos.html#muro", function (S) { return [muro(S), 10]; }],

    ["ov-test", "futuro", "🧭", "Brújula encendida", "Haz el test de Orientación vocacional.", "bronce", "orientacion.html", function (S) { return b(S.ov); }],
    ["ov-carreras", "futuro", "🎓", "Mirando el futuro", "Visita las páginas de Orientación y Convocatorias.", "huella", "orientacion.html", function () { return [(estado.v.orientacion ? 1 : 0) + (estado.v.convocatorias ? 1 : 0), 2]; }],
    ["conv-1", "futuro", "🏆", "Atento a las convocatorias", "Abre el enlace oficial de una convocatoria.", "huella", "convocatorias.html", function () { return [estado.ev.conv || 0, 1]; }],
    ["cuenta", "futuro", "🔑", "Con clave", "Entra con la clave que te dio tu maestro.", "huella", "juegos.html#puntos", function (S) { return b(S.cta && S.cta.c); }],

    ["ex-5", "explora", "🧳", "Turista", "Visita 5 secciones del sitio.", "huella", "index.html", function () { return [secciones(), 5]; }],
    ["ex-10", "explora", "🗺️", "Explorador", "Visita 10 secciones del sitio.", "huella", "index.html", function () { return [secciones(), 10]; }],
    ["ex-todas", "explora", "🧭", "Cartógrafo", "Visita todas las secciones del sitio.", "huella", "index.html", function () { return [secciones(), (T.sec || []).length || 16]; }],
    ["tr-3", "explora", "📰", "Lector de la comunidad", "Lee 3 trabajos de otros alumnos.", "bronce", "trabajos.html", function () { return [n(estado.tr), 3]; }],
    ["glo-10", "explora", "🔤", "Diccionario andante", "Busca o abre 10 palabras en el Glosario.", "bronce", "glosario.html", function () { return [estado.ev.glo || 0, 10]; }],
    ["mat-1", "explora", "📥", "Material en mano", "Abre un libro, guía o apunte de Material didáctico.", "huella", "material.html", function () { return [estado.ev.mat || 0, 1]; }],
    ["dias-3", "explora", "📅", "De vuelta", "Entra al sitio 3 días distintos.", "huella", "index.html", function () { return [n(estado.dias), 3]; }],
    ["dias-15", "explora", "🗓️", "Visitante frecuente", "Entra al sitio 15 días distintos.", "huella", "index.html", function () { return [n(estado.dias), 15]; }],
    ["dias-40", "explora", "🏡", "Como en casa", "Entra al sitio 40 días distintos.", "huella", "index.html", function () { return [n(estado.dias), 40]; }],

    ["s-boom", "secreto", "💥", "¡Boom!", "Provoca una explosión en la Mesa de mezclas (solo en la simulación).", "secreto", "laboratorio.html#mezclas", function (S) { return b(labBoom(S)); }],
    ["s-buho", "secreto", "🦉", "Búho", "Pon el sitio en modo oscuro.", "secreto", "index.html", function (S) { return b(estado.h.buho || S.aj.tema === "oscuro"); }],
    ["s-madruga", "secreto", "🐓", "Madrugador", "Entra al sitio antes de las 7 de la mañana.", "secreto", "index.html", function () { return b(estado.h.madruga); }],
    ["s-aa", "secreto", "🎛️", "A tu medida", "Cambia algún ajuste en el botón Aa (letra, colores, sonido…).", "secreto", "index.html", function (S) { return b(n(S.aj)); }],
    ["s-app", "secreto", "📲", "En tu bolsillo", "Abre Raíces y Alas como app instalada.", "secreto", "index.html", function () { return b(estado.h.app); }],
    ["s-mitad", "secreto", "🌗", "A medio camino", "Desbloquea la mitad de todos los logros.", "secreto", "logros.html", function () { return [desbloqueados(), Math.ceil(LOGROS.length / 2)]; }],
    ["s-leyenda", "secreto", "👑", "Leyenda de Raíces y Alas", "Desbloquea todos los demás logros.", "secreto", "logros.html", function () { return [desbloqueados("s-leyenda"), LOGROS.length - 1]; }]
  ];
  // Logros de aprendizaje: piden contestar bien, terminar, experimentar o recordar. Los demás son de juego, visita o sorpresa.
  var SI_APRENDE = { "j-reto5": 1, "j-muro": 1 }, NO_APRENDE = { "lab-exp": 1, "tc-test": 1, "cu-1": 1, "cu-todos-finales": 1 };
  function aprende(l) { return !!SI_APRENDE[l[0]] || (!NO_APRENDE[l[0]] && (l[1] === "lab" || l[1] === "estudiar" || l[1] === "ingles")); }
  function desbloqueados(sin) { return Object.keys(estado.ok).filter(function (k) { return k !== sin && POR_ID[k]; }).length; }
  var POR_ID = {};
  LOGROS.forEach(function (l) { POR_ID[l[0]] = l; });
  pasaRangos();

  // Recompensas: [id, tipo (av | ma | ti), valor, nombre, requisito: número = nivel, texto = logro]
  var RECOMPENSAS = [
    ["av-semilla", "av", "🌱", "Semilla", 0], ["av-ajolote", "av", "🦎", "Lagartija", 1], ["av-nopal", "av", "🌵", "Nopal", 2],
    ["av-mariposa", "av", "🦋", "Monarca", 3], ["av-colibri", "av", "🐦", "Colibrí", 4], ["av-lobo", "av", "🐺", "Lobo", 5],
    ["av-jaguar", "av", "🐆", "Jaguar", 6], ["av-ballena", "av", "🐋", "Ballena", 7], ["av-dragon", "av", "🐉", "Dragón", 8], ["av-aguila", "av", "🦅", "Águila", 9],
    ["av-matraz", "av", "🧪", "Matraz", "lab-10"], ["av-libro", "av", "📚", "Libro", "es-5"], ["av-liebre", "av", "🐇", "Liebre", "j-liebre"],
    ["av-buho", "av", "🦉", "Búho", "s-buho"], ["av-globo", "av", "🌍", "Mundo", "si-10"], ["av-brujula", "av", "🧭", "Brújula", "ex-10"],
    ["av-cohete", "av", "🚀", "Cohete", "j-escuadron"], ["av-corona", "av", "👑", "Corona", "s-leyenda"],
    ["av-pollito", "av", "🐣", "Pollito", 0], ["av-girasol", "av", "🌻", "Girasol", 0], ["av-tortuga", "av", "🐢", "Tortuga", 1],
    ["av-rana", "av", "🐸", "Rana", 1], ["av-hongo", "av", "🍄", "Hongo", 2], ["av-abeja", "av", "🐝", "Abeja", 2],
    ["av-zorro", "av", "🦊", "Zorro", 3], ["av-pulpo", "av", "🐙", "Pulpo", 4], ["av-guacamaya", "av", "🦜", "Guacamaya", 5],
    ["av-alacran", "av", "🦂", "Alacrán", 5], ["av-tiburon", "av", "🦈", "Tiburón", 6], ["av-tigre", "av", "🐅", "Tigre", 7],
    ["av-unicornio", "av", "🦄", "Unicornio", 8], ["av-volcan", "av", "🌋", "Volcán", 9],
    ["av-alambique", "av", "⚗️", "Alambique", "lab-1"], ["av-microscopio", "av", "🔬", "Microscopio", "lab-pred3"], ["av-boom", "av", "💥", "¡Boom!", "s-boom"],
    ["av-gallo", "av", "🐓", "Gallo", "s-madruga"], ["av-control", "av", "🎮", "Gamer", "j-diez"], ["av-fuego", "av", "🔥", "Fuego", "j-racha7"],
    ["av-diana", "av", "🎯", "Diana", "j-reto5"], ["av-cerebro", "av", "🧠", "Cerebro", "j-memo3"], ["av-dado", "av", "🎲", "Dado", "j-tablero"],
    ["av-birrete", "av", "🎓", "Birrete", "es-todo"], ["av-carta", "av", "🃏", "Comodín", "ta-50"], ["av-foco", "av", "💡", "Foco", "tc-test"],
    ["av-micro", "av", "🎙️", "Micrófono", "si-libre"], ["av-cuento", "av", "📕", "Cuento", "cu-1"], ["av-luna", "av", "🌗", "Media luna", "s-mitad"],
    ["av-celular", "av", "📲", "Celular", "s-app"], ["av-trofeo", "av", "🏆", "Trofeo", "j-cincuenta"], ["av-calendario", "av", "📆", "Calendario", "dias-40"],
    ["ma-simple", "ma", "simple", "Sencillo", 0], ["ma-bronce", "ma", "bronce", "Bronce", 1], ["ma-plata", "ma", "plata", "Plata", 3],
    ["ma-oro", "ma", "oro", "Oro", 5], ["ma-selva", "ma", "selva", "Selva", "cu-todos"], ["ma-lab", "ma", "lab", "Laboratorio", "lab-todas"],
    ["ma-atardecer", "ma", "atardecer", "Atardecer", 7], ["ma-galaxia", "ma", "galaxia", "Galaxia", "s-mitad"], ["ma-arcoiris", "ma", "arcoiris", "Arcoíris", 9],
    ["ti-aprendiz", "ti", "Aprendiz", "Aprendiz", 0], ["ti-curioso", "ti", "Mente curiosa", "Mente curiosa", 1], ["ti-explorador", "ti", "Explorador", "Explorador", "ex-10"],
    ["ti-cientifico", "ti", "Científico de bolsillo", "Científico de bolsillo", "lab-10"], ["ti-poliglota", "ti", "Políglota en camino", "Políglota en camino", "si-10"],
    ["ti-lector", "ti", "Lector voraz", "Lector voraz", "cu-todos"], ["ti-estratega", "ti", "Estratega", "Estratega", "j-tablero"],
    ["ti-noctambulo", "ti", "Noctámbulo", "Noctámbulo", "s-buho"], ["ti-constante", "ti", "Imparable", "Imparable", "dias-15"],
    ["ti-sabio", "ti", "Sabio del bosque", "Sabio del bosque", 8], ["ti-leyenda", "ti", "Leyenda", "Leyenda", "s-leyenda"]
  ];
  var TIPOS_REC = { av: "Avatares", ma: "Marcos del carné", ti: "Títulos" };

  function xp() {
    var t = +estado.xpg || 0;
    Object.keys(estado.ok).forEach(function (k) { var l = POR_ID[k]; if (l) t += RANGOS[l[5]].xp; });
    return t;
  }
  function nivel(x) {
    var i = 0; while (i + 1 < NIVELES.length && x >= NIVELES[i + 1][0]) i++;
    var sig = NIVELES[i + 1];
    return { i: i, ico: NIVELES[i][1], n: NIVELES[i][2], desde: NIVELES[i][0], hasta: sig ? sig[0] : null, sig: sig };
  }
  function tieneRec(r, nv) { return typeof r[4] === "number" ? nv >= r[4] : !!estado.ok[r[4]]; }
  function requisito(r) {
    if (typeof r[4] === "number") return "Nivel " + (r[4] + 1) + " · " + NIVELES[r[4]][2];
    var l = POR_ID[r[4]]; return l ? (l[5] === "secreto" && !estado.ok[l[0]] ? "Un logro secreto" : "Logro «" + l[3] + "»") : "";
  }
  function equipado(tipo) {
    var nv = nivel(xp()).i, id = estado.yo[tipo], r = RECOMPENSAS.filter(function (x) { return x[0] === id; })[0];
    if (!r || !tieneRec(r, nv)) r = RECOMPENSAS.filter(function (x) { return x[1] === tipo; })[0];
    return r;
  }

  // ---------- Revisar y avisar ----------
  function avance(l, S) { var p; try { p = l[7](S) || [0, 1]; } catch (e) { p = [0, 1]; } p[0] = Math.min(+p[0] || 0, p[1]); return p; }
  var cola = [], mostrando = false;
  function revisa(callado) {
    var S = snap(), nuevos = [];
    // Dos pasadas: los logros de «la mitad» y «todos» dependen de los demás.
    for (var pasada = 0; pasada < 2; pasada++) LOGROS.forEach(function (l) {
      if (estado.ok[l[0]]) return;
      var p = avance(l, S);
      // Tras «Borrar todo mi progreso» no cuenta lo que ya se cumplía con lo que se queda (ajustes Aa, sesión de la cuenta):
      // vuelve a contar hasta que deje de cumplirse y se cumpla otra vez.
      if (estado.base && estado.base[l[0]]) { if (p[0] < p[1]) delete estado.base[l[0]]; return; }
      if (p[0] >= p[1]) { estado.ok[l[0]] = Date.now(); nuevos.push(l); }
    });
    var nv = nivel(xp());
    var antesNv = typeof estado.nv === "number" ? estado.nv : nv.i;
    estado.nv = nv.i;
    guarda();
    if (sinPremios()) { pintaMenu(); return nuevos; }
    if (callado || DOCENTE) return nuevos;
    nuevos.slice(0, 3).forEach(function (l) { cola.push({ l: l }); });
    if (nuevos.length > 3) cola.push({ t: "🏆 +" + (nuevos.length - 3) + " logros más", s: "Velos todos en Mis logros" });
    if (nv.i > antesNv) {
      var recs = RECOMPENSAS.filter(function (r) { return typeof r[4] === "number" && r[4] > antesNv && r[4] <= nv.i; }).length;
      cola.push({ t: "⬆️ ¡Subiste a nivel " + nv.n + "! " + nv.ico, s: recs ? "Desbloqueaste " + recs + (recs === 1 ? " recompensa nueva" : " recompensas nuevas") : "Sigue así", nivel: true });
    }
    if (cola.length && !mostrando) sigue();
    pintaMenu();
    return nuevos;
  }
  var tRevisa = null;
  function programa() { clearTimeout(tRevisa); tRevisa = setTimeout(function () { revisa(); }, 700); }

  function sonido(nivelUp) {
    if (lee("ra-ajustes", {}).sonido === false) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      var c = sonido.c || (sonido.c = new Ctx()), t = c.currentTime;
      (nivelUp ? [523, 659, 784, 1047] : [659, 988, 1319]).forEach(function (f, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.18, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.25);
        o.connect(g); g.connect(c.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.3);
      });
    } catch (e) {}
  }
  // El lector de pantalla solo lee lo que cambia dentro de una zona que ya existía.
  var viva = null;
  function zonaViva() {
    if (!viva) { viva = document.createElement("div"); viva.className = "logro-zona"; viva.setAttribute("role", "status"); document.body.appendChild(viva); }
    return viva;
  }
  function sigue() {
    var x = cola.shift(); if (!x) { mostrando = false; return; }
    mostrando = true;
    var a = document.createElement("a");
    a.href = BASE + "logros.html" + (x.l ? "#" + x.l[0] : "");
    if (x.l) {
      var l = x.l;
      a.className = "logro-aviso r-" + l[5];
      a.innerHTML = '<span class="logro-aviso-ico" aria-hidden="true">' + l[2] + '</span><span class="logro-aviso-txt"><small>' + (l[5] === "secreto" ? "🤫 Logro secreto desbloqueado" : "🏆 Logro desbloqueado") +
        "</small><strong>" + esc(l[3]) + "</strong><span>" + esc(l[4]) + '</span></span><span class="logro-aviso-xp">+' + RANGOS[l[5]].xp + " XP</span>";
    } else {
      a.className = "logro-aviso" + (x.nivel ? " r-nivel" : "");
      a.innerHTML = '<span class="logro-aviso-txt"><strong>' + esc(x.t) + "</strong><span>" + esc(x.s) + "</span></span>";
    }
    zonaViva().appendChild(a);
    sonido(x.nivel);
    var fuera = function () { a.classList.add("sale"); setTimeout(function () { a.remove(); sigue(); }, 450); };
    var t = setTimeout(fuera, 3800);
    a.addEventListener("mouseenter", function () { clearTimeout(t); });
    a.addEventListener("mouseleave", function () { t = setTimeout(fuera, 1500); });
  }

  // ---------- Lo que se anota al navegar ----------
  function seccion() {
    var p = location.pathname, m = p.match(/([^\/]*)\.html$/), nom = m ? m[1] : "index";
    if (/\/trabajos\/[^\/]+\.html$/.test(p) || nom === "trabajo") return "trabajo";
    if (/\/estudiar\/[^\/]+\.html$/.test(p)) return "estudiar";
    if (/\/autores\//.test(p)) return "autores";
    return nom || "index";
  }
  function anotaVisita() {
    if (DOCENTE) return;
    var s = seccion(), d = new Date();
    if ((T.sec || []).indexOf(s) >= 0) estado.v[s] = 1;
    estado.dias[hoy(d)] = 1;
    var dias = Object.keys(estado.dias).sort(); if (dias.length > 400) dias.slice(0, dias.length - 400).forEach(function (k) { delete estado.dias[k]; });
    var h = d.getHours();
    if (h >= 4 && h < 7) estado.h.madruga = 1;
    if (document.documentElement.classList.contains("en-app") || (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone) estado.h.app = 1;
    if (s === "trabajo") {
      var id = (location.search.match(/[?&]id=([^&]+)/) || [])[1] || (location.pathname.match(/([^\/]+)\.html$/) || [])[1];
      if (id) estado.tr[id.slice(0, 80)] = 1;
    }
    hash();
  }
  function hash() {
    var s = seccion(), hs = decodeURIComponent(location.hash.slice(1)).split("/")[0];
    if (!hs) return;
    if (s === "laboratorio" && (T.lexp || []).indexOf(hs) >= 0) { estado.lab[hs] = 1; programa(); }
    if (s === "glosario") { cuenta("glo"); }
  }
  function cuenta(k) { estado.ev[k] = (estado.ev[k] || 0) + 1; guarda(); programa(); }
  window.addEventListener("hashchange", hash);
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var href = a.getAttribute("href") || "", s = seccion();
    if (/\.pdf(\?|#|$)/i.test(href) || /zenodo|doi\.org/i.test(href)) cuenta("mat");
    else if (s === "convocatorias" && /^https?:/i.test(href) && a.host !== location.host) cuenta("conv");
  }, true);
  var tGlo = null;
  document.addEventListener("input", function (e) {
    if (seccion() !== "glosario" || !e.target || e.target.type !== "search") return;
    clearTimeout(tGlo);
    var v = e.target.value.trim();
    if (v.length >= 3) tGlo = setTimeout(function () { cuenta("glo"); }, 1500);
  });

  // Cualquier dato que guarde el sitio en el teléfono vuelve a revisar los logros.
  Storage.prototype.setItem = function (k) {
    setItem.apply(this, arguments);
    try { if (this === window.localStorage && typeof k === "string" && k.indexOf("ra-") === 0 && k !== CLAVE) programa(); } catch (e) {}
  };
  // Otra pestaña cambió o borró los logros: se toma lo nuevo (sin volver a guardar lo de antes).
  window.addEventListener("storage", function (e) {
    if (e.key !== CLAVE && e.key !== null) return;
    var nuevo = lee(CLAVE, null);
    estado = nuevo || { ini: 1, ok: {}, v: {}, dias: {}, ev: {}, jg: {}, lab: {}, tr: {}, h: {}, yo: {}, r2: 1 };
    completa(); pasaRangos();
    pintaMenu(); if (pagina.pinta) pagina.pinta();
  });

  // ---------- Carné en el menú de todas las páginas ----------
  function pintaMenu() {
    var pa = document.querySelector(".menu-perfil-av"); if (pa) pa.textContent = equipado("av")[2];
    var panel = document.getElementById("menu-panel"); if (!panel || DOCENTE) return;
    var c = document.getElementById("menu-logros");
    if (!c) { c = document.createElement("a"); c.id = "menu-logros"; c.className = "menu-logros"; c.href = BASE + "perfil.html"; panel.insertBefore(c, panel.firstChild); }
    var x = xp(), nv = nivel(x), av = equipado("av"), ma = equipado("ma"), pct = nv.hasta ? Math.round((x - nv.desde) / (nv.hasta - nv.desde) * 100) : 100;
    if (sinPremios()) { c.innerHTML = '<span class="carne-av marco-' + ma[2] + '" aria-hidden="true">' + av[2] + '</span><span class="menu-logros-txt"><strong>Mi perfil</strong><small>Tu avance y qué puedes hacer hoy</small></span>'; return; }
    c.innerHTML = '<span class="carne-av marco-' + ma[2] + '" aria-hidden="true">' + av[2] + '</span><span class="menu-logros-txt"><strong>' + nv.ico + " Nivel " + (nv.i + 1) + " " + esc(nv.n) +
      "</strong><small>" + desbloqueados() + " de " + LOGROS.length + " logros · " + x + ' XP</small><span class="barra-xp"><span style="width:' + pct + '%"></span></span></span>';
  }

  // ---------- Carné y próximos logros (logros.html y perfil.html) ----------
  function carne() {
    var x = xp(), nv = nivel(x), av = equipado("av"), ma = equipado("ma"), ti = equipado("ti");
    var pct = nv.hasta ? Math.round((x - nv.desde) / (nv.hasta - nv.desde) * 100) : 100;
    var cuenta = lee("ra-cuenta", null), nom = (cuenta && cuenta.n) || lee("ra-cartas-nombre", "") || "";
    return '<div class="carne marco-' + ma[2] + '"><span class="carne-av grande" aria-hidden="true">' + av[2] + '</span><div class="carne-datos">' +
      (nom ? '<p class="carne-nombre">' + esc(nom) + "</p>" : "") + '<p class="carne-titulo">' + esc(ti[2]) + '</p>' + (sinPremios() ? '<p class="carne-xp">Sin premios: no se muestran nivel, XP ni logros.</p></div></div>' :
      '<p class="carne-nivel">' + nv.ico + " Nivel " + (nv.i + 1) + " · <b>" + esc(nv.n) + "</b></p>" +
      '<div class="barra-xp grande"><span style="width:' + pct + '%"></span></div>' +
      '<p class="carne-xp">' + x + " XP" + (nv.hasta ? " · faltan " + (nv.hasta - x) + " para " + nv.sig[1] + " " + esc(nv.sig[2]) : " · ¡Nivel máximo!") + "</p></div>" +
      '<div class="carne-cuenta"><strong>' + desbloqueados() + "</strong><span>de " + LOGROS.length + " logros</span></div></div>");
  }
  function cercanos(S) {
    var lista = LOGROS.filter(function (l) { return !estado.ok[l[0]] && l[5] !== "secreto" && l[5] !== "huella"; }).map(function (l) { var p = avance(l, S); return { l: l, r: p[0] / p[1], p: p, o: p[0] / p[1] + (aprende(l) ? 0.5 : 0) }; })
      .sort(function (a, b) { return b.o - a.o; }).slice(0, 3);
    if (!lista.length) return "";
    return '<h2 class="lg-h2">🎯 Tus próximos logros</h2><div class="lg-cerca">' + lista.map(function (o) {
      return '<a class="lg-cerca-item" href="' + BASE + o.l[6] + '"><span aria-hidden="true">' + o.l[2] + "</span><span><strong>" + esc(o.l[3]) + "</strong><small>" + esc(o.l[4]) + "</small>" +
        (o.p[1] > 1 ? '<span class="barra-xp"><span style="width:' + Math.round(o.r * 100) + '%"></span></span><small>' + o.p[0] + " / " + o.p[1] + "</small>" : "") + "</span><b>Ir ›</b></a>";
    }).join("") + "</div>";
  }

  function ponPremios(si) {
    if (window.RAAcc && RAAcc.cambia) RAAcc.cambia("sinpremios", !si);
    else { var a = lee("ra-ajustes", {}) || {}; a.sinpremios = !si; try { localStorage.setItem("ra-ajustes", JSON.stringify(a)); } catch (e) {} }
    pintaMenu();
  }

  // ---------- Página logros.html ----------
  function pagina() {
    var app = document.getElementById("logros-app"); if (!app) return;
    var filtro = "todos";
    function tarjeta(l, S) {
      var ok = estado.ok[l[0]], sec = l[5] === "secreto" && !ok, p = avance(l, S);
      var fecha = ok ? new Date(ok).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "";
      return '<article class="lg-tarjeta r-' + l[5] + (ok ? " ok" : "") + '" id="' + l[0] + '">' +
        '<span class="lg-ico" aria-hidden="true">' + (sec ? "❔" : l[2]) + "</span>" +
        '<div class="lg-txt"><strong>' + (sec ? "Logro secreto" : esc(l[3])) + "</strong><span>" + (sec ? "Sigue explorando el sitio para descubrirlo." : esc(l[4])) + "</span>" +
        (ok ? '<small class="lg-fecha">✓ Desbloqueado el ' + fecha + "</small>" :
          (!sec && p[1] > 1 ? '<span class="barra-xp"><span style="width:' + Math.round(p[0] / p[1] * 100) + '%"></span></span><small>' + p[0] + " / " + p[1] + "</small>" : "") +
          (!sec ? '<a class="lg-ir" href="' + BASE + l[6] + '">Ir a conseguirlo ›</a>' : "")) +
        '</div><span class="lg-rango">' + (aprende(l) ? '<b title="Logro de aprendizaje">🎓 Aprendizaje</b> · ' : "") + RANGOS[l[5]].n + " · " + RANGOS[l[5]].xp + " XP</span></article>";
    }
    function recompensas() {
      var nv = nivel(xp()).i;
      return '<h2 class="lg-h2" id="recompensas">🎁 Recompensas</h2><p class="nota-reco">Sube de nivel y desbloquea logros para ganar avatares, marcos y títulos. Toca uno desbloqueado para ponértelo. Se ven en tu carné y en el menú de todas las páginas.</p>' +
        Object.keys(TIPOS_REC).map(function (tipo) {
          var eq = equipado(tipo)[0];
          return "<h3>" + TIPOS_REC[tipo] + '</h3><div class="lg-recs lg-recs-' + tipo + '">' + RECOMPENSAS.filter(function (r) { return r[1] === tipo; }).map(function (r) {
            var tiene = tieneRec(r, nv);
            var vista = tipo === "av" ? '<span class="lg-rec-vista">' + r[2] + "</span>" : tipo === "ma" ? '<span class="lg-rec-vista carne-av marco-' + r[2] + '">' + equipado("av")[2] + "</span>" : "";
            return '<button type="button" class="lg-rec' + (tiene ? "" : " bloq") + (eq === r[0] ? " puesto" : "") + '" data-rec="' + r[0] + '"' + (tiene ? "" : " disabled") + ' aria-pressed="' + (eq === r[0]) + '">' +
              vista + "<strong>" + (tiene ? "" : "🔒 ") + esc(r[3]) + "</strong><small>" + (tiene ? (eq === r[0] ? "Puesto" : "Desbloqueado") : esc(requisito(r))) + "</small></button>";
          }).join("") + "</div>";
        }).join("");
    }
    function pinta() {
      var S = snap();
      var chips = '<div class="lg-filtros" role="group" aria-label="Filtrar logros"><button type="button" data-f="todos" aria-pressed="' + (filtro === "todos") + '">Todos</button>' +
        '<button type="button" data-f="aprende" aria-pressed="' + (filtro === "aprende") + '">🎓 De aprendizaje <small>' + LOGROS.filter(function (l) { return aprende(l) && estado.ok[l[0]]; }).length + "/" + LOGROS.filter(aprende).length + "</small></button>" +
        CATS.map(function (c) {
          var de = LOGROS.filter(function (l) { return l[1] === c[0]; }), hechos = de.filter(function (l) { return estado.ok[l[0]]; }).length;
          return '<button type="button" data-f="' + c[0] + '" aria-pressed="' + (filtro === c[0]) + '">' + c[1] + " " + c[2] + " <small>" + hechos + "/" + de.length + "</small></button>";
        }).join("") + '<button type="button" data-f="falta" aria-pressed="' + (filtro === "falta") + '">⏳ Por conseguir</button></div>';
      var lista = CATS.filter(function (c) { return filtro === "todos" || filtro === "falta" || filtro === "aprende" || filtro === c[0]; }).map(function (c) {
        var de = LOGROS.filter(function (l) { return l[1] === c[0] && (filtro !== "falta" || !estado.ok[l[0]]) && (filtro !== "aprende" || aprende(l)); });
        if (!de.length) return "";
        de.sort(function (a, b) { return (estado.ok[b[0]] ? 1 : 0) - (estado.ok[a[0]] ? 1 : 0); });
        return '<h2 class="lg-h2">' + c[1] + " " + c[2] + '</h2><div class="lg-grid">' + de.map(function (l) { return tarjeta(l, S); }).join("") + "</div>";
      }).join("");
      if (sinPremios()) {
        app.innerHTML = '<div class="lg-sin"><p>Tienes puesto <strong>Sin premios</strong>. Tus logros se siguen guardando, pero no salen avisos, nivel ni XP.</p><button type="button" class="boton" data-premios="1">Volver a ver mis logros</button></div>';
        return;
      }
      app.innerHTML = carne() + cercanos(S) + '<details class="lg-como"><summary>¿Cómo se gana XP?</summary><p>Cada logro da XP una sola vez, así que repetir lo mismo no suma más. Dan más los de aprendizaje: contestar bien, corregir errores, experimentar y recordar días después. Los de visita dan 5 XP. Los secretos dan 10: son sorpresas y no hacen falta para estudiar.</p><p>Los XP y los logros son un juego: no cambian tu calificación. Si prefieres estudiar sin ellos, <button type="button" class="lg-liga" data-premios="0">ocúltalos</button>.</p></details>' + '<h2 class="lg-h2">🏆 Todos los logros</h2>' + chips + lista + recompensas() +
        '<p class="nota-reco lg-nota">Tus logros se guardan solo en este celular o computadora. Si borras los datos del navegador, se pierden. Los puntos y cupones de tu maestro van aparte, en <a href="' + BASE + 'juegos.html#puntos">Mis puntos</a>.</p>';
      if (location.hash.length > 1) { var t = document.getElementById(location.hash.slice(1)); if (t && !pinta.fue) { pinta.fue = 1; t.classList.add("brilla"); setTimeout(function () { t.scrollIntoView({ block: "center" }); }, 60); } }
    }
    app.addEventListener("click", function (e) {
      var pr = e.target.closest("[data-premios]"); if (pr) { ponPremios(pr.dataset.premios === "1"); pinta(); var q = app.querySelector("[data-premios], [data-f]"); if (q) q.focus(); return; }
      var f = e.target.closest("[data-f]"); if (f) { filtro = f.dataset.f; pinta(); return; }
      var r = e.target.closest("[data-rec]"); if (r && !r.disabled) {
        var rec = RECOMPENSAS.filter(function (x) { return x[0] === r.dataset.rec; })[0];
        estado.yo[rec[1]] = rec[0]; guarda(); pinta(); pintaMenu();
        var y = window.scrollY; document.querySelector('[data-rec="' + rec[0] + '"]').focus({ preventScroll: true }); window.scrollTo(0, y);
      }
    });
    pinta();
    pagina.pinta = pinta;
  }

  // ---------- Arranque ----------
  function arranca() {
    // Justo después de «Borrar todo mi progreso» (perfil.html recarga) no se anota la visita: empieza en cero de verdad.
    var recienBorrado = false; try { recienBorrado = sessionStorage.getItem("rap-perfil-borrado") != null; } catch (e) {}
    if (!recienBorrado) anotaVisita();
    var nuevos = revisa(primeraVez || estado.ini !== 1);
    if (estado.ini !== 1) {
      estado.ini = 1; guarda();
      var tot = desbloqueados();
      if (tot && !DOCENTE) { cola.push({ t: "🏆 ¡Ahora hay logros en todo el sitio!", s: "Ya tienes " + tot + (tot === 1 ? " logro" : " logros") + ". Toca para verlos." }); if (!mostrando) sigue(); }
    }
    pintaMenu();
    pagina();
    var re = revisa; revisa = function (c) { var r = re(c); if (pagina.pinta) pagina.pinta(); return r; };
    return nuevos;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arranca); else arranca();

  zonaViva();
  window.RALogros = {
    revisa: function () { return revisa(); },
    // «Empezar de cero» en Juegos: borra logros y recompensas; se vuelven a ganar (sin avisos) los que aún cumplan los datos que quedan.
    // cero = true («Borrar todo mi progreso»): nada de XP ni nivel; lo que ya se cumple con lo que se queda va a «base».
    reinicia: function (cero) {
      clearTimeout(tRevisa);
      estado = { ini: 1, r2: 1, ok: {}, v: {}, dias: {}, ev: {}, jg: {}, lab: {}, tr: {}, h: {}, yo: {}, err: {}, nv: 0 };
      if (cero) {
        var S = snap(), base = {};
        LOGROS.forEach(function (l) { var p = avance(l, S); if (p[0] >= p[1]) base[l[0]] = 1; });
        estado.base = base; guarda();
      } else { anotaVisita(); revisa(true); }
      pintaMenu();
    }, LOGROS: LOGROS, RECOMPENSAS: RECOMPENSAS, NIVELES: NIVELES,
    aprende: aprende, sinPremios: sinPremios, ponPremios: ponPremios,
    // Un error corregido (segundo intento bien o «Lo sabía» en el repaso). Cada pregunta cuenta una vez.
    corrige: function (q) {
      var h = 5381; q = String(q || ""); if (!q) return; for (var i = 0; i < q.length; i++) h = ((h << 5) + h + q.charCodeAt(i)) >>> 0;
      if (estado.err[h] || n(estado.err) >= 60) return; estado.err[h] = 1; guarda(); programa();
    },
    xp: xp, nivel: function () { return nivel(xp()); }, desbloqueados: desbloqueados, cuenta: cuenta,
    // Para perfil.html: carné, próximos logros, últimos desbloqueados y números de cada sección.
    carne: function () { return carne(); }, cercanos: function () { return cercanos(snap()); },
    recientes: function (k) {
      return Object.keys(estado.ok).filter(function (id) { return POR_ID[id]; }).sort(function (a, b) { return estado.ok[b] - estado.ok[a]; })
        .slice(0, k || 8).map(function (id) { return { l: POR_ID[id], t: estado.ok[id] }; });
    },
    numeros: function () {
      var S = snap();
      return { dias: n(estado.dias), secciones: secciones(), clases: clasesTerminadas(S), partes: partesLeidas(S), tarjetas: tarjetas(S), finales: finales(S),
        cuentos: cuentosLeidos(S), situaciones: sits(S), reacciones: (S.lab.hallazgos || []).length, predicciones: labAciertos(S), frases: frasesPerfectas(S),
        muro: muro(S), tecnicas: n(S.tc.probe), perfilEstudio: !!S.tc.perfil, orientacion: !!S.ov, trabajos: n(estado.tr) };
    },
    resumen: function () { var x = xp(); return { xp: x, nivel: nivel(x), hechos: desbloqueados(), total: LOGROS.length, av: equipado("av")[2] }; }
  };
})();
