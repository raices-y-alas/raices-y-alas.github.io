// Raíces en Juego: juego de tablero de comprar casillas, con diseño propio hecho con el docente.
// Tres tableros (Ecología, Desarrollo Sustentable e Inglés) de 32 casillas con 6 grupos de 3 propiedades.
// Moneda: tlacos. Se juega de 2 a 4 en un celular (con computadora si estás solo) o hasta 6 por sala
// (salas/<CÓDIGO> con tipo "tablero", chat y comercio). Datos en contenido/tablero.yaml (D.tablero).
// juegos.js llama a RAJuegosTablero con sus herramientas, igual que a RAJuegosArcade.
window.RAJuegosTablero = function (H) {
  // Ir a una sala; si la dirección ya era esa (entró con el enlace), no hay hashchange y se fuerza.
  function vaHash(h) { if (location.hash === "#" + h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; }
  var D = H.D, el = H.el, panel = H.panel, MATERIAS = H.MATERIAS;
  var cabecera = H.cabecera, tema = H.tema, mezcla = H.mezcla, fiesta = H.fiesta, lee = H.lee, guarda = H.guarda;
  var logro = H.logro || function () {};
  var TABS = ((D.tablero || {}).tableros) || [];
  if (!TABS.length) return;
  function tabPor(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i]; return TABS[0]; }
  function materia(n) { for (var i = 0; i < MATERIAS.length; i++) if (MATERIAS[i].n === n) return MATERIAS[i]; return MATERIAS[0]; }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  function chips(lista, actual, alElegir) {
    var f = el("div", "chips");
    lista.forEach(function (x) { var b = el("button", "chip" + (x[0] === actual ? " activo" : ""), x[1]); b.type = "button"; b.onclick = function () { alElegir(x[0]); }; f.appendChild(b); });
    return f;
  }
  function azar(n) { return Math.floor(Math.random() * n); }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function arr(x) { if (!x) return []; if (Array.isArray(x)) return x; var o = []; Object.keys(x).forEach(function (k) { o[+k] = x[k]; }); return o; }

  // ---------- Reglas fijas ----------
  var INICIO = 1500, SALIDA = 200;
  // Tableros de 32 casillas (Ecología y Sustentable): p = propiedad (de 0 a 17, grupos de 3), reto, ven (ventaja), des (desventaja) y 4 esquinas.
  // Grammarland (Inglés) trae su propio `recorrido` de 40 casillas en tablero.yaml (12 tiempos con su casilla de ejemplo).
  var LAYOUT = ["salida", 0, "reto", 1, 2, "ven", 3, 4, "sequia", 5, "des", 6, 7, "reto", 8, 9, "oasis", 10, "ven", 11, "reto", 12, 13, "des", "vete", 14, 15, "ven", 16, "reto", 17, "des"];
  var PRECIO_G = [60, 100, 140, 180, 220, 260];
  var COLORES = ["#e03131", "#1c7ed6", "#2b8a3e", "#f08c00", "#7048e8", "#e64980"];
  // Peones: cada jugador tiene color, símbolo y nombre propios (se distinguen aunque no se vean bien los colores).
  var PEONES = [["★", "Estrella"], ["●", "Luna"], ["▲", "Pico"], ["◆", "Diamante"], ["♥", "Corazón"], ["✿", "Flor"]];
  var FICHAS = PEONES.map(function (p) { return p[0]; });
  function peonSVG(c, chico) {
    var col = COLORES[c] || "#555", sim = (PEONES[c] || ["●"])[0];
    return '<svg class="tab-peon' + (chico ? " chico" : "") + '" viewBox="0 0 40 52" aria-hidden="true">' +
      '<ellipse cx="20" cy="47" rx="16" ry="4.5" fill="rgba(0,0,0,.25)"/>' +
      '<path d="M6 46 q0-6 6-8 l2-2 q-4-3-3-9 q1-4 5-6 q-5-3-5-9 a9 9 0 0 1 18 0 q0 6-5 9 q4 2 5 6 q1 6-3 9 l2 2 q6 2 6 8z" fill="' + col + '" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<ellipse cx="16" cy="9" rx="3" ry="2" fill="rgba(255,255,255,.45)"/>' +
      '<text x="20" y="34" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="sans-serif">' + sim + '</text></svg>';
  }
  var VUELTAS = [3, 4, 5, 6, 8, 10, 12];
  var NIV = { facil: { seg: 40, cpu: 0.55 }, medio: { seg: 30, cpu: 0.7 }, dificil: { seg: 20, cpu: 0.85 } };
  var VICTORIAS = [
    ["prop", "🏡 Más propiedades al terminar las vueltas (la principal)"],
    ["retos", "🧠 Más retos contestados bien (desempate o principal si quitas la de propiedades)"],
    ["dinero", "🪙 Más tlacos si hay empate"],
    ["grupo", "🏆 Gana en el acto quien complete un grupo con construcción máxima en todas sus casillas"],
    ["quiebra", "💥 Si alguien se queda sin dinero sale del juego y gana el último que quede"]
  ];
  // 15 cartas de Bonus (ventajas): ayudan, sobre todo en los retos.
  var VENTAJAS = {
    pista: ["💡", "Pista", "En tu próximo reto se quitan 2 respuestas incorrectas."],
    segunda: ["🔁", "Segunda oportunidad", "Si fallas tu próximo reto, puedes intentarlo otra vez."],
    tiempo: ["⏱️", "Más tiempo", "Tu próximo reto tiene 15 segundos más."],
    doble: ["✨", "Premio doble", "Si aciertas tu próximo reto, ganas el doble de tlacos."],
    lluvia: ["🗝️", "Llave de salida", "Guárdala: te saca de la cárcel sin perder turnos."],
    escudo: ["🛡️", "Escudo", "No pagas la próxima renta."],
    beca: ["🎓", "Beca", "Cobras 150 tlacos ahora."],
    atajo: ["🏁", "Atajo", "Avanzas hasta la Salida y cobras."],
    adelante: ["⏩", "Move forward 2", "Avanzas 2 casillas y vuelves a tirar."],
    diccionario: ["📖", "Diccionario", "En tu próximo reto de armar oraciones, la primera y la última palabra ya vienen puestas."],
    rebaja: ["🏷️", "Rebaja", "Tu próxima compra cuesta la mitad."],
    obra: ["🧱", "Material gratis", "Tu próxima construcción cuesta la mitad."],
    cobro: ["💰", "Día de cobro", "Cada jugador te paga 30 tlacos."],
    ayuda: ["🧑‍🏫", "Ayuda del profe", "Si fallas tu próximo reto, no pagas castigo y cobras 50 de consuelo."],
    otra: ["🎲", "Tira otra vez", "Al terminar tu turno vuelves a tirar."]
  };
  // 15 cartas de Oops (desventajas): complican, sobre todo los retos.
  var DESVENTAJAS = {
    oops: ["↩️", "Go back 3", "Regresas 3 casillas y pierdes tu próximo turno."],
    examen: ["📝", "Compra con examen", "Tus próximas 2 compras piden contestar una pregunta. Si fallas, la casilla te cuesta el doble."],
    prisa: ["⌛", "Prisa", "Tu próximo reto tiene 10 segundos menos."],
    multa: ["💸", "Reto con castigo", "Si fallas tu próximo reto, pagas 100 tlacos."],
    dobleRenta: ["📈", "Renta doble", "La próxima renta que pagues cuesta el doble."],
    sinayuda: ["🙈", "Sin ayudas", "Pierdes tus cartas guardadas para los retos (pista, más tiempo, segunda oportunidad y diccionario)."],
    tormenta: ["🌪️", "Tormenta", "Pierdes una construcción, si tienes."],
    multaEco: ["🧾", "Multa", "Pagas 80 tlacos."],
    calor: ["🚨", "¡A la cárcel!", "Vas directo a la cárcel."],
    impuesto: ["🏛️", "Impuesto", "Pagas 15 tlacos por cada propiedad que tengas."],
    pagaCada: ["🤲", "Invitas a todos", "Pagas 25 tlacos a cada jugador."],
    pierde: ["😴", "Te quedaste dormido", "Pierdes tu próximo turno."],
    apuntes: ["🗒️", "Perdiste tus apuntes", "Pierdes tus cartas de Escudo y Llave de salida."],
    retoAtras: ["🔙", "Repite el reto", "Regresas a la casilla de reto anterior y lo contestas."],
    sinCobro: ["🚫", "Sin cobro", "La próxima vez que pases por la Salida no cobras."]
  };
  var GUARDA = { pista: 1, segunda: 1, tiempo: 1, doble: 1, lluvia: 1, escudo: 1, diccionario: 1, rebaja: 1, obra: 1, ayuda: 1, examen: 2, prisa: 1, multa: 1, dobleRenta: 1, sinCobro: 1 };
  // 15 cartas Challenge (casillas de reto). k = tipo en Inglés: op (completar), ordena (armar la oración en un tiempo),
  // tiempo (¿qué tiempo es?), esc (escuchar y elegir), hab (pronunciar). En los tableros de Ecología y Sustentable todas son preguntas.
  var RETOS = [
    { n: "Make a sentence", k: "ordena", d: "Arma la oración en el tiempo que te toque. Si aciertas, cobras 100.", ok: 100 },
    { n: "Fill the gap", k: "op", d: "Completa la oración. Si aciertas, cobras 100.", ok: 100 },
    { n: "Which tense?", k: "tiempo", d: "Di en qué tiempo está la oración. Si aciertas, cobras 120.", ok: 120 },
    { n: "Listen and choose", k: "esc", d: "Escucha y elige la oración. Si aciertas, cobras 120.", ok: 120 },
    { n: "Say it!", k: "hab", d: "Lee la oración en voz alta. Si aciertas, cobras 150.", ok: 150 },
    { n: "Make a sentence", k: "ordena", d: "Si aciertas, cobras 150. Si fallas, pagas 50.", ok: 150, mal: 50 },
    { n: "Fill the gap", k: "op", d: "Si aciertas, cada jugador te paga 25.", cada: 25 },
    { n: "Risky challenge", k: "op", d: "Reto arriesgado: si aciertas cobras 250; si fallas pagas 100.", ok: 250, mal: 100 },
    { n: "Which tense?", k: "tiempo", d: "Si aciertas, cobras 80 y ganas una Pista.", ok: 80, ven: "pista" },
    { n: "Listen and choose", k: "esc", d: "Si aciertas, cobras 100 y ganas un Escudo.", ok: 100, ven: "escudo" },
    { n: "Make a sentence", k: "ordena", d: "Si aciertas, cobras 80 y tu próxima construcción cuesta la mitad.", ok: 80, ven: "obra" },
    { n: "Fill the gap", k: "op", d: "Si aciertas, cobras 120.", ok: 120 },
    { n: "Say it!", k: "hab", d: "Si aciertas, cobras 100 y ganas una Segunda oportunidad.", ok: 100, ven: "segunda" },
    { n: "Which tense?", k: "tiempo", d: "Si aciertas cobras 200; si fallas pagas 50.", ok: 200, mal: 50 },
    { n: "Make a sentence", k: "ordena", d: "Si aciertas, cobras 180.", ok: 180 }
  ];

  // ---------- Tablero ----------
  var ESQUINAS = {
    salida: ["Salida", "🏁", "Al pasar cobras " + SALIDA + " tlacos; si contestas bien un reto, el doble."],
    sequia: ["Sequía", "🏜️", "Si caes aquí solo estás de visita. Si te mandan, pierdes 2 turnos o sales con un reto bien contestado."],
    oasis: ["Oasis", "🌴", "Descanso: aquí no pasa nada."],
    vete: ["¡A la Sequía!", "🔥", "Vas directo a la Sequía."],
    reto: ["Reto", "❓", "Saca una carta de Reto y contesta una pregunta."],
    ven: ["Ventaja", "🍀", "Saca una carta de Ventaja: te ayuda en los retos."],
    des: ["Desventaja", "⚡", "Saca una carta de Desventaja: te complica los retos."]
  };
  var cacheCasillas = {};
  function casillas(tb) {
    if (cacheCasillas[tb.id]) return cacheCasillas[tb.id];
    var esq = tb.esquinas || {}, out = [];
    function especial(x) { var e = esq[x] || ESQUINAS[x]; return { tipo: x, n: e[0], ico: e[1], dato: e[2] || ESQUINAS[x][2] }; }
    if (tb.recorrido) {
      tb.recorrido.forEach(function (x) {
        var m = /^g(\d+)(e?)$/.exec(x);
        if (!m) return out.push(especial(x));
        var g = +m[1], gr = tb.grupos[g], ej = !!m[2];
        out.push({ tipo: "prop", g: g, ej: ej, n: ej ? "Example: " + gr.nombre : gr.nombre, corto: ej ? "EXAMPLE" : (gr.corto || gr.nombre), ico: gr.emoji || (ej ? "✏️" : "📘"), dato: ej ? "«" + gr.ejemplo + "»" : (gr.dato || ""), color: gr.color, grupo: gr.nombre, precio: gr.precio });
      });
    } else {
      LAYOUT.forEach(function (x) {
        if (typeof x !== "number") return out.push(especial(x));
        var g = Math.floor(x / 3), gr = tb.grupos[g], c = gr.casillas[x % 3];
        out.push({ tipo: "prop", p: x, g: g, n: c[0], corto: c[0], ico: c[1] || gr.emoji, dato: c[2] || "", color: gr.color, grupo: gr.nombre, precio: PRECIO_G[g] + (x % 3 === 2 ? 20 : 0) });
      });
    }
    out.forEach(function (c, i) { c.i = i; });
    return (cacheCasillas[tb.id] = out);
  }
  function casilla(tb, i) { return casillas(tb)[i]; }
  function NN(s) { return casillas(TB(s)).length; }
  function lugar(s, tipo) { var L = casillas(TB(s)); for (var i = 0; i < L.length; i++) if (L[i].tipo === tipo) return i; return 0; }
  function nombreCarcel(s) { return casilla(TB(s), lugar(s, "sequia")).n; }
  function lado(s) { return NN(s) / 4; }
  function posGrid(i, L) {
    if (i <= L) return [L + 1, L + 1 - i];
    if (i <= 2 * L) return [L + 1 - (i - L), 1];
    if (i <= 3 * L) return [1, 1 + (i - 2 * L)];
    return [1 + (i - 3 * L), L + 1];
  }
  function miles(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function peonEl(c) { var f = document.createElement("span"); f.className = "tab-peon-caja"; f.innerHTML = peonSVG(c); return f; }
  var cacheCeldas = {};
  function celdasDe(tb, g) { var k = tb.id + "|" + g; if (!cacheCeldas[k]) cacheCeldas[k] = casillas(tb).filter(function (c) { return c.tipo === "prop" && c.g === g; }).map(function (c) { return c.i; }); return cacheCeldas[k]; }
  function prop(s, i) { return s.p["c" + i] || null; }
  function grupoCompleto(s, i, dueno) {
    var c = casilla(TB(s), i); if (c.tipo !== "prop") return false;
    return celdasDe(TB(s), c.g).every(function (k) { var p = prop(s, k); return p && p.o === dueno; });
  }
  function renta(s, i) {
    var c = casilla(TB(s), i), p = prop(s, i); if (!p) return 0;
    if (p.n === 2) return Math.round(c.precio * 1.2);
    if (p.n === 1) return Math.round(c.precio / 2);
    var b = Math.round(c.precio / 10);
    return grupoCompleto(s, i, p.o) ? b * 2 : b;
  }
  function costoObra(s, i, j) { var c = casilla(TB(s), i), p = prop(s, i), x = p && p.n === 0 ? Math.round(c.precio / 2) : c.precio; return j != null && s.j[j].ef.obra ? Math.round(x / 2) : x; }
  function puedeConstruir(s, i, j) {
    var p = prop(s, i); return !!(p && p.o === j && p.n < 2 && grupoCompleto(s, i, j) && s.j[j].d >= costoObra(s, i, j));
  }
  function TB(s) { return tabPor(s.tb); }
  function nombreObra(s, n) { var t = TB(s); return n === 1 ? t.construye[0] : t.construye[1]; }
  function iconoObra(s, n) { var t = TB(s); return n === 1 ? t.iconos[0] : n === 2 ? t.iconos[1] : ""; }
  function activos(s) { return s.j.map(function (_, i) { return i; }).filter(function (i) { return !s.j[i].fuera; }); }
  function propsDe(s, j) { return Object.keys(s.p).filter(function (k) { return s.p[k] && s.p[k].o === j; }).map(function (k) { return +k.slice(1); }); }
  function patrimonio(s, j) {
    var t = s.j[j].d;
    propsDe(s, j).forEach(function (i) { var c = casilla(TB(s), i), p = prop(s, i); t += c.precio + (p.n >= 1 ? Math.round(c.precio / 2) : 0) + (p.n >= 2 ? c.precio : 0); });
    return t;
  }
  function log(s, txt) { s.log = arr(s.log); s.log.push(txt); if (s.log.length > 6) s.log = s.log.slice(-6); s.msg = txt; }

  // ---------- Preguntas ----------
  var bancos = {};
  function normaliza(q) { return { p: q[0], o: q[1].map(String), r: q[2], e: q[3] || "" }; }
  function norma(x) { return String(x).toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim(); }
  function bancoOpcion(s) {
    var t = TB(s);
    if (bancos[t.id + "|op"] && bancos[t.id + "|op"].n === (D.retos || []).length) return bancos[t.id + "|op"].f;
    var lista = (t.preguntas || []).map(normaliza);
    (t.grupos || []).forEach(function (g) { (g.preguntas || []).forEach(function (q) { lista.push(normaliza(q)); }); });
    (D.retos || []).forEach(function (r) {
      var m = r.materia === "Biología" || r.materia === "Ciencias" ? "Ecología y medio ambiente" : r.materia;
      if (m !== t.materia) return;
      r.preguntas.forEach(function (q) { lista.push({ p: q.p, o: q.opciones.map(String), r: q.r, e: q.explica || "" }); });
    });
    ((D.vof || {})[t.materia] || []).forEach(function (a) { lista.push({ p: a[0], o: ["Verdadero", "Falso"], r: a[1] ? 0 : 1, e: a[2] || "", vf: true }); });
    var f = H.cola ? H.cola(lista) : (function () { var o = mezcla(lista), i = 0; return function () { if (i >= o.length) { o = mezcla(lista); i = 0; } return o[i++]; }; })();
    bancos[t.id + "|op"] = { n: (D.retos || []).length, f: f };
    return f;
  }
  var oraciones = null;
  function listaOraciones() {
    if (oraciones) return oraciones;
    oraciones = [];
    (D.libro || []).forEach(function (c) { (c.oraciones || []).forEach(function (o) { var x = Array.isArray(o) ? o[0] : (o.o || o); x = String(x || "").trim(); var n = x.split(/\s+/).length; if (n >= 3 && n <= 11 && !/[_()]/.test(x)) oraciones.push(x); }); });
    return oraciones;
  }
  function preparaOpcion(q, nivel) {
    var idx = q.o.map(function (_, i) { return i; });
    if (!q.vf) {
      if (nivel === "facil" && idx.length > 3) { var malas = idx.filter(function (i) { return i !== q.r; }); idx.splice(idx.indexOf(malas[azar(malas.length)]), 1); }
      idx = mezcla(idx);
    }
    return { p: q.p, o: idx.map(function (i) { return q.o[i]; }), r: idx.indexOf(q.r), e: q.e || "" };
  }
  // Oraciones de Grammarland con su tiempo (g = grupo): sirven para armar, escuchar, pronunciar y «¿qué tiempo es?».
  var cacheOr = {};
  function oracionesTab(s) {
    var t = TB(s); if (!t.recorrido) return null;
    if (cacheOr[t.id]) return cacheOr[t.id];
    var L = [];
    t.grupos.forEach(function (g, i) { (g.oraciones || []).forEach(function (x) { L.push({ x: String(x).trim(), g: i }); }); });
    return (cacheOr[t.id] = L);
  }
  function sinPunto(x) { return x.replace(/[.!?]+$/, ""); }
  // Pregunta de escuchar o de pronunciar: una oración y 2 parecidas para elegir.
  function preguntaOracion(s, tipo) {
    var T = oracionesTab(s), L = T ? T.map(function (e) { return e.x; }) : listaOraciones(); if (L.length < 3) return null;
    var x = L[azar(L.length)], n = x.split(/\s+/).length;
    var otras = mezcla(L.filter(function (y) { return y !== x && Math.abs(y.split(/\s+/).length - n) <= 2; }));
    if (otras.length < 2) otras = mezcla(L.filter(function (y) { return y !== x; }));
    var o = mezcla([x, otras[0], otras[1]]);
    return { k: tipo, x: x, o: o, r: o.indexOf(x), p: tipo === "hab" ? "Lee en voz alta:" : "Escucha y elige la oración que oíste.", e: "La oración era: " + x };
  }
  // Make a sentence: las palabras revueltas de una oración en el tiempo que toca.
  function preguntaOrdena(s) {
    var T = oracionesTab(s); if (!T || !T.length) return null;
    var e = T[azar(T.length)], x = sinPunto(e.x).replace(/,/g, ""), w = x.split(/\s+/), r = w.slice();
    for (var k = 0; k < 6 && r.join(" ") === w.join(" "); k++) r = mezcla(w.slice());
    return { k: "ordena", x: x, w: r, o: [x], r: 0, p: "Make a sentence in " + TB(s).grupos[e.g].nombre, e: "La oración era: " + x };
  }
  // Which tense?: en qué tiempo está la oración.
  function preguntaTiempo(s) {
    var T = oracionesTab(s); if (!T || !T.length) return null;
    var e = T[azar(T.length)], G = TB(s).grupos, otros = mezcla(G.map(function (_, i) { return i; }).filter(function (i) { return i !== e.g; })).slice(0, 3);
    var o = mezcla([e.g].concat(otros)).map(function (i) { return G[i].nombre; });
    return { k: "tiempo", x: e.x, o: o, r: o.indexOf(G[e.g].nombre), p: "Which tense? «" + e.x + "»", e: "Está en " + G[e.g].nombre + "." };
  }
  function nuevaPregunta(s, motivo, extra, voz) {
    var j = s.j[s.t], ef = j.ef, q = null, gram = !!oracionesTab(s), ingles = s.tb === "ing", d = Math.random(), tipo = "op";
    if (gram && extra && extra.rc != null) tipo = RETOS[extra.rc].k;
    else if (ingles) tipo = gram && d < 0.2 ? "ordena" : d < 0.45 ? "esc" : "op";
    if (tipo === "hab" && !(s.habla && voz)) tipo = "esc";
    if (tipo === "esc" && ingles && s.habla && voz && motivo !== "reto" && Math.random() < 0.4) tipo = "hab";
    if (tipo === "ordena") q = preguntaOrdena(s);
    else if (tipo === "tiempo") q = preguntaTiempo(s);
    else if ((tipo === "esc" || tipo === "hab") && ingles) q = preguntaOracion(s, tipo);
    if (!q) { var base = bancoOpcion(s)(); q = base ? preparaOpcion(base, s.nivel) : { p: "¿Listo para seguir?", o: ["Sí", "No"], r: 0, e: "" }; q.k = "op"; }
    q.j = s.t; q.m = motivo; q.t0 = Date.now(); q.id = Math.random().toString(36).slice(2, 8);
    q.tl = NIV[s.nivel].seg + (q.k === "hab" || q.k === "ordena" ? 20 : q.k === "esc" ? 10 : 0);
    if (q.k === "ordena") { q.fijas = s.nivel === "facil" ? 1 : 0; if (ef.diccionario) { q.fijas = 2; ef.diccionario--; q.av = (q.av || "") + "📖"; } }
    if (ef.tiempo) { q.tl += 15; ef.tiempo--; q.av = (q.av || "") + "⏱️"; }
    if (ef.prisa) { q.tl = Math.max(8, q.tl - 10); ef.prisa--; q.av = (q.av || "") + "⌛"; }
    if (ef.pista && q.o.length > 2) { var malas = mezcla(q.o.map(function (_, i) { return i; }).filter(function (i) { return i !== q.r; })); q.quita = malas.slice(0, q.o.length > 3 ? 2 : 1); ef.pista--; q.av = (q.av || "") + "💡"; }
    if (ef.segunda) { q.seg = 1; ef.segunda--; q.av = (q.av || "") + "🔁"; }
    if (ef.doble && motivo === "reto") { q.doble = 1; ef.doble--; q.av = (q.av || "") + "✨"; }
    if (ef.multa) { q.multa = 1; ef.multa--; q.av = (q.av || "") + "💸"; }
    if (ef.ayuda) { q.ayuda = 1; ef.ayuda--; q.av = (q.av || "") + "🧑‍🏫"; }
    Object.keys(extra || {}).forEach(function (k) { q[k] = extra[k]; });
    s.q = q; s.fase = "reto";
  }

  // ---------- Dinero ----------
  function cobra(s, j, m) { s.j[j].d += m; }
  // Paga m (al jugador a o al banco si a < 0). Si no alcanza, vende construcciones y casillas a mitad de precio.
  function paga(s, j, m, a) {
    var J = s.j[j];
    if (J.d < m) liquida(s, j, m);
    var pagado = Math.min(J.d, m);
    J.d -= pagado; if (a != null && a >= 0) s.j[a].d += pagado;
    if (pagado < m) quiebra(s, j, a);
    return pagado === m;
  }
  function liquida(s, j, m) {
    var J = s.j[j], mias = propsDe(s, j).sort(function (a, b) { return casilla(TB(s), a).precio - casilla(TB(s), b).precio; });
    mias.forEach(function (i) { var p = prop(s, i), c = casilla(TB(s), i); while (J.d < m && p.n > 0) { J.d += Math.round((p.n === 2 ? c.precio : c.precio / 2) / 2); p.n--; log(s, J.n + " vendió una construcción de " + c.n + "."); } });
    mias.forEach(function (i) { if (J.d >= m) return; var c = casilla(TB(s), i); J.d += Math.round(c.precio / 2); delete s.p["c" + i]; log(s, J.n + " vendió " + c.n + " al banco."); });
  }
  function quiebra(s, j, a) {
    var J = s.j[j];
    if (J.fuera || s.fase === "fin") return;
    propsDe(s, j).forEach(function (i) { delete s.p["c" + i]; });
    J.d = 0;
    if (!s.vic.quiebra) { log(s, "💥 " + J.n + " se quedó sin tlacos. Se acaba la partida."); J.quebro = 1; return fin(s, "Alguien se quedó sin tlacos"); }
    J.fuera = 1; log(s, "💥 " + J.n + " se quedó sin tlacos y sale del juego.");
    if (activos(s).length <= 1) fin(s, "Todos los demás se quedaron sin tlacos");
  }
  function precioCompra(J, c) { return J.ef.rebaja ? Math.round(c.precio / 2) : c.precio; }

  // ---------- Turnos ----------
  function siguiente(s) {
    if (s.fase === "fin") return;
    var act = activos(s); if (act.length <= 1) return fin(s, "Solo queda un jugador");
    s.otra = 0;
    var n = s.t, vuelta = 0;
    while (vuelta++ < s.j.length * 4) {
      var prev = n; n = (n + 1) % s.j.length;
      if (n <= prev) {
        // Terminó una ronda: si alguien ya completó las vueltas, se acaba la partida.
        s.ronda = (s.ronda || 1) + 1;
        if (act.some(function (i) { return s.j[i].v >= s.vueltas; })) return fin(s, "Se completaron las " + s.vueltas + " vueltas");
      }
      if (s.j[n].fuera) continue;
      if (s.j[n].ef.pierde > 0) { s.j[n].ef.pierde--; log(s, "😴 " + s.j[n].n + " pierde este turno."); continue; }
      break;
    }
    s.t = n; s.fase = "tirar"; s.q = null; s.sub = null; s.carta = null; s.dados = null;
  }
  function tirar(s) {
    var a = 1 + azar(6), b = 1 + azar(6), J = s.j[s.t];
    s.dados = [a, b];
    log(s, J.n + " sacó " + a + " + " + b + " = " + (a + b) + ".");
    mover(s, a + b);
  }
  function mover(s, pasos) {
    var J = s.j[s.t], antes = J.pos, L = NN(s);
    J.pos = ((J.pos + pasos) % L + L) % L;
    if (pasos > 0 && J.pos < antes) {
      J.v++;
      if (J.ef.sinCobro) { J.ef.sinCobro--; log(s, "🚫 " + J.n + " pasó por la Salida pero no cobra (carta Sin cobro)."); return caer(s); }
      s.fase = "salida"; return;
    }
    caer(s);
  }
  function caer(s) {
    var J = s.j[s.t], c = casilla(TB(s), J.pos);
    s.fase = "acciones";
    if (c.tipo === "prop") {
      var p = prop(s, J.pos);
      if (!p) {
        if (J.d >= precioCompra(J, c)) { s.fase = "compra"; return; }
        log(s, J.n + " no tiene tlacos para " + c.n + ". ¡Se subasta!"); return subasta(s, J.pos);
      }
      if (p.o === s.t) { log(s, J.n + " llegó a su casilla " + c.n + "."); return; }
      var r = renta(s, J.pos), d = s.j[p.o];
      if (J.ef.escudo) { J.ef.escudo--; log(s, "🛡️ " + J.n + " usó su Escudo y no pagó renta en " + c.n + "."); return; }
      if (J.ef.dobleRenta) { J.ef.dobleRenta--; r *= 2; }
      log(s, J.n + " pagó " + r + " tlacos de renta a " + d.n + " por " + c.n + ".");
      paga(s, s.t, r, p.o); return;
    }
    if (c.tipo === "reto") { var k = azar(RETOS.length); log(s, J.n + " cayó en " + c.n + ": " + (oracionesTab(s) ? RETOS[k].n + ". " : "") + RETOS[k].d); return nuevaPregunta(s, "reto", { rc: k }, s.voz); }
    if (c.tipo === "ven" || c.tipo === "des") return carta(s, c.tipo);
    if (c.tipo === "vete") { aSequia(s); s.carta = { t: "seq" }; s.fase = "carta"; return; }
    if (c.tipo === "oasis") log(s, J.n + " descansa en " + c.n + "." + (s.tb === "ing" ? " 💬 ¡Platiquen en inglés!" : " 🌴"));
    else if (c.tipo === "sequia") log(s, J.n + " está de visita en " + c.n + ".");
  }
  function aSequia(s) { var J = s.j[s.t]; J.pos = lugar(s, "sequia"); J.sq = 2; log(s, "🚨 " + J.n + " se va a " + nombreCarcel(s) + ": pierde 2 turnos o sale con un reto."); }
  function carta(s, tipo) {
    var J = s.j[s.t], L = tipo === "ven" ? VENTAJAS : DESVENTAJAS, ks = Object.keys(L), k = ks[azar(ks.length)], C = L[k];
    s.carta = { t: tipo, k: k }; s.fase = "carta";
    log(s, J.n + " sacó " + casilla(TB(s), J.pos).n + ": " + C[0] + " " + C[1] + ".");
    if (GUARDA[k]) { J.ef[k] = (J.ef[k] || 0) + GUARDA[k]; return; }
    var otros = activos(s).filter(function (i) { return i !== s.t; });
    if (k === "beca") cobra(s, s.t, 150);
    else if (k === "multaEco") paga(s, s.t, 80, -1);
    else if (k === "sinayuda") { J.ef.pista = 0; J.ef.tiempo = 0; J.ef.segunda = 0; J.ef.diccionario = 0; }
    else if (k === "apuntes") { J.ef.escudo = 0; J.ef.lluvia = 0; }
    else if (k === "cobro") otros.forEach(function (i) { var m = Math.min(30, s.j[i].d); s.j[i].d -= m; J.d += m; });
    else if (k === "impuesto") { var imp = 15 * propsDe(s, s.t).length; s.carta.x = imp + " tlacos"; if (imp) paga(s, s.t, imp, -1); }
    else if (k === "pagaCada") otros.forEach(function (i) { if (!J.fuera && s.fase !== "fin") paga(s, s.t, 25, i); });
    else if (k === "pierde" || k === "oops") J.ef.pierde = (J.ef.pierde || 0) + 1;
    else if (k === "otra") s.otra = 1;
    else if (k === "tormenta") {
      var con = propsDe(s, s.t).filter(function (i) { return prop(s, i).n > 0; });
      if (con.length) { var i = con[azar(con.length)]; prop(s, i).n--; s.carta.x = casilla(TB(s), i).n; }
    } else if (k === "calor") aSequia(s);
  }
  // Algunas cartas mueven al jugador: se aplican al tocar «Seguir».
  function sigueCarta(s) {
    var c = s.carta || {}, J = s.j[s.t], L = NN(s); s.carta = null;
    if (s.fase === "fin") return;
    if (c.t === "seq" || c.k === "calor") return siguiente(s);
    if (c.k === "atajo") { J.pos = 0; J.v++; s.fase = "salida"; s.atajo = 1; return; }
    if (c.k === "oops") { J.pos = (J.pos - 3 + L) % L; return caer(s); }
    if (c.k === "adelante") { s.otra = 1; return mover(s, 2); }
    if (c.k === "retoAtras") {
      for (var k = 1; k < L; k++) { var x = (J.pos - k + L) % L; if (casilla(TB(s), x).tipo === "reto") { J.pos = x; return caer(s); } }
    }
    s.fase = "acciones";
  }
  function subasta(s, i) {
    var orden = [], n = s.t;
    for (var k = 0; k < s.j.length; k++) { var x = (n + k) % s.j.length; if (!s.j[x].fuera) orden.push(x); }
    if (orden.length < 2) { s.fase = "acciones"; return; }
    s.sub = { c: i, puja: 0, lid: -1, act: orden, ord: orden.slice(), tu: orden[0] };
    s.fase = "subasta";
  }
  function sigPostor(s, desde) {
    var o = arr(s.sub.ord), act = arr(s.sub.act), k = o.indexOf(desde);
    for (var m = 1; m <= o.length; m++) { var x = o[(k + m) % o.length]; if (act.indexOf(x) >= 0) return x; }
    return -1;
  }
  function cierraSubasta(s) {
    var S = s.sub, c = casilla(TB(s), S.c);
    if (S.lid >= 0) { s.j[S.lid].d -= S.puja; s.p["c" + S.c] = { o: S.lid, n: 0 }; log(s, "🔨 " + s.j[S.lid].n + " ganó la subasta de " + c.n + " por " + S.puja + " tlacos."); }
    else log(s, "Nadie quiso " + c.n + " en la subasta.");
    s.sub = null; s.fase = "acciones";
  }
  function fin(s, razon) {
    if (s.fase === "fin") return;
    var V = s.vic || {};
    var orden = s.j.map(function (_, i) { return i; });
    function clave(i) { var J = s.j[i]; return [J.fuera || J.quebro ? 0 : 1, s.ganaGrupo === i ? 1 : 0, V.prop ? propsDe(s, i).length : 0, V.retos ? J.ok || 0 : 0, V.dinero ? J.d : 0, patrimonio(s, i)]; }
    orden.sort(function (a, b) { var A = clave(a), B = clave(b); for (var k = 0; k < A.length; k++) if (A[k] !== B[k]) return B[k] - A[k]; return a - b; });
    s.rank = orden; s.fase = "fin"; s.razon = razon; s.q = null; s.sub = null; s.carta = null;
    log(s, "🏆 ¡Ganó " + s.j[orden[0]].n + "! " + razon + ".");
  }

  // Resultado de una pregunta.
  function resuelve(s, ok, k) {
    var q = s.q, J = s.j[q.j];
    if (ok) J.ok = (J.ok || 0) + 1;
    s.ult = { id: q.id, ok: ok ? 1 : 0, r: q.o ? q.o[q.r] : "", e: q.e || "", k: k == null ? -1 : k, j: q.j };
    var bien = ok ? "✓ " + J.n + " acertó. " : "✗ " + J.n + " falló. ", consuelo = !ok && q.ayuda;
    s.q = null; s.fase = "acciones";
    if (consuelo) { cobra(s, q.j, 50); bien += "🧑‍🏫 La Ayuda del profe le da 50 de consuelo. "; }
    else if (!ok && q.multa) { paga(s, q.j, 100, -1); bien += "Pagó 100 por la carta Reto con castigo. "; }
    if (s.fase === "fin") return;
    if (q.m === "salida") {
      var m = ok ? SALIDA * 2 : SALIDA; cobra(s, q.j, m); log(s, bien + "Cobró " + m + " tlacos al pasar por la Salida.");
      if (s.atajo) { s.atajo = 0; s.fase = "acciones"; return; }
      return caer(s);
    }
    if (q.m === "sequia") {
      if (ok) { J.sq = 0; log(s, bien + "¡Sale de " + nombreCarcel(s) + " y tira los dados!"); s.fase = "tirar"; }
      else { J.sq = Math.max(0, (J.sq || 0) - 1); log(s, bien + "Se queda en " + nombreCarcel(s) + "."); siguiente(s); }
      return;
    }
    if (q.m === "compra") {
      var c = casilla(TB(s), q.c), base = precioCompra(J, c), precio = ok ? base : base * 2;
      if (J.d >= precio) { if (J.ef.rebaja) J.ef.rebaja--; J.d -= precio; s.p["c" + q.c] = { o: q.j, n: 0 }; log(s, bien + "Compró " + c.n + " por " + precio + " tlacos."); }
      else { log(s, bien + "No le alcanzó para pagar el doble. ¡Se subasta " + c.n + "!"); subasta(s, q.c); }
      return;
    }
    if (q.m === "reto") {
      var R = RETOS[q.rc] || RETOS[0], x = q.doble ? 2 : 1;
      if (ok) {
        if (R.ok) cobra(s, q.j, R.ok * x);
        if (R.cada) activos(s).forEach(function (i) { if (i !== q.j) { var m2 = R.cada * x; var pago = Math.min(m2, s.j[i].d); s.j[i].d -= pago; J.d += pago; } });
        if (R.ven) J.ef[R.ven] = (J.ef[R.ven] || 0) + 1;
        log(s, bien + (R.ok ? "Cobró " + R.ok * x + " tlacos." : R.cada ? "Cada jugador le pagó " + R.cada * x + "." : "") + (R.ven ? " Ganó " + VENTAJAS[R.ven][1] + "." : ""));
      } else {
        log(s, bien + (R.mal && !consuelo ? "Pagó " + R.mal + " tlacos." : "No ganó nada esta vez."));
        if (R.mal && !consuelo) paga(s, q.j, R.mal, -1);
      }
    }
  }

  // Aplica una acción al estado. Devuelve true si cambió algo. quien = índice del jugador que actúa.
  function accion(s, a, quien) {
    if (!s || s.fase === "fin" && a.a !== "chat") return false;
    var J = s.j[s.t], turno = quien === s.t;
    s.voz = !!a.voz;
    switch (a.a) {
      case "tirar":
        if (!turno || s.fase !== "tirar" || J.sq) return false;
        tirar(s); return true;
      case "esperar":
        if (!turno || s.fase !== "tirar" || !J.sq) return false;
        J.sq--; log(s, J.n + " espera en " + nombreCarcel(s) + (J.sq ? " (le falta 1 turno)." : "; el próximo turno sale."));
        siguiente(s); return true;
      case "lluvia":
        if (!turno || s.fase !== "tirar" || !J.sq || !J.ef.lluvia) return false;
        J.ef.lluvia--; J.sq = 0; log(s, "🗝️ " + J.n + " usó su Llave de salida y sale de " + nombreCarcel(s) + "."); return true;
      case "retoSequia":
        if (!turno || s.fase !== "tirar" || !J.sq) return false;
        nuevaPregunta(s, "sequia", null, a.voz); return true;
      case "salida":
        if (!turno || s.fase !== "salida") return false;
        if (a.reto) { nuevaPregunta(s, "salida", null, a.voz); return true; }
        cobra(s, s.t, SALIDA); log(s, J.n + " cobró " + SALIDA + " tlacos al pasar por la Salida.");
        if (s.atajo) { s.atajo = 0; s.fase = "acciones"; } else caer(s);
        return true;
      case "comprar":
        if (!turno || s.fase !== "compra") return false;
        var c = casilla(TB(s), J.pos);
        if (J.ef.examen) { J.ef.examen--; nuevaPregunta(s, "compra", { c: J.pos }, a.voz); log(s, "📝 " + J.n + " debe contestar para comprar " + c.n + "."); return true; }
        var pc = precioCompra(J, c);
        if (J.d < pc) return false;
        if (J.ef.rebaja) J.ef.rebaja--;
        J.d -= pc; s.p["c" + J.pos] = { o: s.t, n: 0 }; log(s, J.n + " compró " + c.n + " por " + pc + " tlacos.");
        s.fase = "acciones"; return true;
      case "noComprar":
        if (!turno || s.fase !== "compra") return false;
        log(s, J.n + " no compró " + casilla(TB(s), J.pos).n + ". ¡Se subasta!"); subasta(s, J.pos); return true;
      case "puja":
        if (s.fase !== "subasta" || quien !== s.sub.tu || !(a.m > s.sub.puja) || a.m > s.j[quien].d) return false;
        s.sub.puja = a.m; s.sub.lid = quien;
        if (arr(s.sub.act).length === 1) { cierraSubasta(s); return true; }
        s.sub.tu = sigPostor(s, quien); return true;
      case "retira":
        if (s.fase !== "subasta" || quien !== s.sub.tu) return false;
        var act = arr(s.sub.act).filter(function (x) { return x !== quien; }), sig = sigPostor(s, quien);
        s.sub.act = act;
        if (!act.length || (act.length === 1 && s.sub.lid === act[0])) { cierraSubasta(s); return true; }
        s.sub.tu = sig; return true;
      case "resp":
        if (s.fase !== "reto" || !s.q || quien !== s.q.j || a.id !== s.q.id) return false;
        var q = s.q, ok = (q.k === "hab" || q.k === "ordena") && a.ok != null ? !!a.ok : a.k === q.r;
        if (!ok && q.seg && a.k !== -1) { q.seg = 0; q.quita = arr(q.quita).concat(a.k != null && a.k >= 0 ? [a.k] : []); q.t0 = Date.now(); q.otra = 1; log(s, "🔁 " + s.j[quien].n + " usa su Segunda oportunidad."); return true; }
        resuelve(s, ok, a.k); return true;
      case "seguir":
        if (!turno || s.fase !== "carta") return false;
        sigueCarta(s); return true;
      case "construye":
        if (!turno || (s.fase !== "tirar" && s.fase !== "acciones") || !puedeConstruir(s, a.c, quien)) return false;
        var costo = costoObra(s, a.c, quien), p = prop(s, a.c); J.d -= costo; p.n++; if (J.ef.obra) J.ef.obra--;
        log(s, iconoObra(s, p.n) + " " + J.n + " construyó un" + (/a$/.test(nombreObra(s, p.n)) ? "a " : " ") + nombreObra(s, p.n) + " en " + casilla(TB(s), a.c).n + " (" + costo + " tlacos).");
        if (s.vic.grupo) { var g = casilla(TB(s), a.c).g; if (celdasDe(TB(s), g).every(function (k) { var pp = prop(s, k); return pp && pp.o === quien && pp.n === 2; })) { s.ganaGrupo = quien; fin(s, "Completó el grupo " + TB(s).grupos[g].nombre + " con " + nombreObra(s, 2) + " en todas sus casillas"); } }
        return true;
      case "fin":
        if (!turno || s.fase !== "acciones") return false;
        if (s.otra && !J.sq && !J.fuera) { s.otra = 0; s.fase = "tirar"; s.dados = null; log(s, "🎲 " + J.n + " vuelve a tirar."); return true; }
        siguiente(s); return true;
      case "trato":
        if (s.tr || s.j[quien].fuera || a.con === quien || !s.j[a.con] || s.j[a.con].fuera) return false;
        s.tr = { de: quien, a: a.con, dp: a.dp || [], dd: a.dd || 0, rp: a.rp || [], rd: a.rd || 0, id: Math.random().toString(36).slice(2, 7) };
        log(s, "🤝 " + s.j[quien].n + " le propone un trato a " + s.j[a.con].n + "."); return true;
      case "acepta":
        if (!s.tr || quien !== s.tr.a) return false;
        var T = s.tr; s.tr = null;
        if (!tratoValido(s, T)) { log(s, "El trato ya no se puede hacer (cambiaron las casillas o los tlacos)."); return true; }
        arr(T.dp).forEach(function (i) { prop(s, i).o = T.a; }); arr(T.rp).forEach(function (i) { prop(s, i).o = T.de; });
        s.j[T.de].d += (T.rd || 0) - (T.dd || 0); s.j[T.a].d += (T.dd || 0) - (T.rd || 0);
        log(s, "🤝 ¡Trato hecho entre " + s.j[T.de].n + " y " + s.j[T.a].n + "!"); return true;
      case "rechaza":
        if (!s.tr || (quien !== s.tr.a && quien !== s.tr.de)) return false;
        log(s, quien === s.tr.a ? s.j[quien].n + " rechazó el trato." : s.j[quien].n + " canceló su trato."); s.tr = null; return true;
      case "saltar":
        if (s.fase === "subasta") { var tu = s.sub.tu; s.sub.act = arr(s.sub.act).filter(function (x) { return x !== tu; }); log(s, "⏭ Se saltó a " + s.j[tu].n + " en la subasta."); if (s.sub.act.length <= 1 && (s.sub.lid === s.sub.act[0] || !s.sub.act.length)) cierraSubasta(s); else s.sub.tu = sigPostor(s, tu); return true; }
        log(s, "⏭ Se saltó el turno de " + J.n + "."); siguiente(s); return true;
    }
    return false;
  }
  function tratoValido(s, T) {
    var ok = arr(T.dp).every(function (i) { var p = prop(s, i); return p && p.o === T.de && p.n === 0; }) && arr(T.rp).every(function (i) { var p = prop(s, i); return p && p.o === T.a && p.n === 0; });
    return ok && s.j[T.de].d >= (T.dd || 0) && s.j[T.a].d >= (T.rd || 0) && !s.j[T.de].fuera && !s.j[T.a].fuera;
  }
  function norm(s) {
    if (!s) return s;
    s.j = arr(s.j); s.j.forEach(function (J) { J.ef = J.ef || {}; J.d = J.d || 0; J.pos = J.pos || 0; J.v = J.v || 0; J.sq = J.sq || 0; });
    s.p = s.p || {}; s.log = arr(s.log); s.vic = s.vic || {};
    if (s.q) { s.q.o = arr(s.q.o); s.q.quita = arr(s.q.quita); }
    if (s.sub) { s.sub.act = arr(s.sub.act); s.sub.ord = arr(s.sub.ord); }
    if (s.tr) { s.tr.dp = arr(s.tr.dp); s.tr.rp = arr(s.tr.rp); }
    if (s.rank) s.rank = arr(s.rank);
    if (s.dados) s.dados = arr(s.dados);
    return s;
  }
  function nuevoJuego(cfg, jugadores) {
    return {
      tipo: "tablero", tb: cfg.tb, nivel: cfg.nivel, vueltas: cfg.vueltas, vic: cfg.vic, habla: cfg.habla ? 1 : 0,
      j: jugadores.map(function (x, i) { return { n: x.n, id: x.id || "", cpu: x.cpu ? 1 : 0, c: i, d: INICIO, pos: 0, v: 0, sq: 0, ok: 0, ef: {} }; }),
      p: {}, t: 0, fase: "tirar", ronda: 1, log: ["¡Empieza la partida! Cada quien tiene " + INICIO + " tlacos."], msg: "¡Empieza la partida!"
    };
  }

  // ---------- Computadora ----------
  function cpuDecide(s) {
    if (s.tr && s.j[s.tr.a].cpu) return { a: tratoCpu(s, s.tr) ? "acepta" : "rechaza", quien: s.tr.a };
    var quien = actor(s); if (quien < 0) return null;
    var J = s.j[quien], prob = NIV[s.nivel].cpu;
    if (s.fase === "reto") { var q = s.q, ok = Math.random() < prob; if (q.k === "hab" || q.k === "ordena") return { a: "resp", id: q.id, ok: ok, k: ok ? q.r : -1, quien: quien }; var malas = q.o.map(function (_, i) { return i; }).filter(function (i) { return i !== q.r && arr(q.quita).indexOf(i) < 0; }); return { a: "resp", id: q.id, k: ok || !malas.length ? q.r : malas[azar(malas.length)], quien: quien }; }
    if (s.fase === "subasta") {
      var c = casilla(TB(s), s.sub.c), valor = c.precio * (grupoCasi(s, s.sub.c, quien) ? 1.5 : 1.05);
      var m = s.sub.puja + (s.sub.puja < c.precio / 2 ? 20 : 10);
      return m <= valor && m <= J.d - 80 ? { a: "puja", m: m, quien: quien } : { a: "retira", quien: quien };
    }
    if (s.fase === "salida") return { a: "salida", reto: true, quien: quien };
    if (s.fase === "compra") { var c2 = casilla(TB(s), J.pos); return J.d - c2.precio >= 120 || grupoCasi(s, J.pos, quien) && J.d >= c2.precio ? { a: "comprar", quien: quien } : { a: "noComprar", quien: quien }; }
    if (s.fase === "carta") return { a: "seguir", quien: quien };
    if (s.fase === "tirar" || s.fase === "acciones") {
      var obra = propsDe(s, quien).filter(function (i) { return puedeConstruir(s, i, quien) && J.d - costoObra(s, i, quien) >= 250; })[0];
      if (obra != null) return { a: "construye", c: obra, quien: quien };
      if (s.fase === "acciones") return { a: "fin", quien: quien };
      if (J.sq) return J.ef.lluvia ? { a: "lluvia", quien: quien } : Math.random() < 0.6 ? { a: "retoSequia", quien: quien } : { a: "esperar", quien: quien };
      return { a: "tirar", quien: quien };
    }
    return null;
  }
  function grupoCasi(s, i, j) { var c = casilla(TB(s), i); return celdasDe(TB(s), c.g).filter(function (k) { return k !== i; }).every(function (k) { var p = prop(s, k); return p && p.o === j; }); }
  function valorPara(s, i, j) { var c = casilla(TB(s), i); return c.precio * (grupoCasi(s, i, j) ? 2 : 1); }
  function tratoCpu(s, T) {
    if (!tratoValido(s, T)) return false;
    var recibe = (T.dd || 0) + arr(T.dp).reduce(function (t, i) { return t + valorPara(s, i, T.a); }, 0);
    var da = (T.rd || 0) + arr(T.rp).reduce(function (t, i) { return t + valorPara(s, i, T.a) * (grupoCompleto(s, i, T.a) ? 2 : 1); }, 0);
    return recibe >= da * 1.15 && recibe > 0;
  }
  // Quién debe actuar ahora (para la computadora y para avisar «te toca»).
  function actor(s) {
    if (!s || s.fase === "fin") return -1;
    if (s.fase === "reto" && s.q) return s.q.j;
    if (s.fase === "subasta" && s.sub) return s.sub.tu;
    return s.t;
  }

  // ======================================================================
  // Pantallas
  // ======================================================================
  var st = { tb: "eco", nivel: "medio", vueltas: 5, vic: { prop: 1, retos: 1, dinero: 1, grupo: 1, quiebra: 1 }, habla: true, jug: null };
  var quitaSala = null, relojQ = null, timerCpu = null;
  function limpia() {
    if (quitaSala) { quitaSala(); quitaSala = null; }
    if (relojQ) { clearInterval(relojQ); relojQ = null; }
    if (timerCpu) { clearTimeout(timerCpu); timerCpu = null; }
    if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
  }
  window.addEventListener("hashchange", limpia);
  function miNombre() { var c = lee("cuenta", null); return (c && c.n) || lee("cartas-nombre", "") || ""; }
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function habla(t) {
    if (H.habla) return H.habla(t, 0.85);
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(t); u.lang = "en-US"; u.rate = 0.85; speechSynthesis.cancel(); RAVoz.lanza(u);
  }

  function tablero(arg) {
    limpia();
    cabecera("🎲 Raíces en Juego", "Compra lugares, construye y contesta retos. Moneda: tlacos 🪙. Gana quien tenga más propiedades al terminar las vueltas (o la condición que elijan).");
    var cod = arg ? String(arg).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) : "";
    if (cod.length === 4) return entrarSala(cod);
    menu();
  }
  function materiaTab(id) { return materia(tabPor(id).materia); }
  function menu() {
    var t = tabPor(st.tb), m = materiaTab(st.tb);
    var caja = el("div", "quiz tab-menu"); tema(caja, m); panel.appendChild(caja);
    // Inglés usa también el banco del libro: se baja si falta.
    if (st.tb === "ing" && H.bancoIngles) H.bancoIngles(function () { if (caja.isConnected) tablero(); });
    var guardada = lee("tablero-partida", null);
    if (guardada && guardada.fase !== "fin") {
      var cont = el("div", "tab-continua");
      cont.appendChild(el("p", null, "Tienes una partida sin terminar (" + tabPor(guardada.tb).nombre + ", " + guardada.j.map(function (x) { return x.n; }).join(", ") + ")."));
      cont.appendChild(boton("▶ Continuar partida", "boton", function () { jugarLocal(norm(guardada)); }));
      cont.appendChild(boton("Borrarla", "boton-claro chico", function () { guarda("tablero-partida", null); tablero(); }));
      caja.appendChild(cont);
    }
    caja.appendChild(el("p", "papa-etiqueta", "Tablero"));
    caja.appendChild(chips(TABS.map(function (x) { return [x.id, (x.id === "eco" ? "🍃 " : x.id === "sus" ? "🌎 " : "💬 ") + x.nombre]; }), st.tb, function (x) { st.tb = x; tablero(); }));
    var gr = el("div", "tab-grupos-vista");
    t.grupos.forEach(function (g) { var s = el("span", "tab-grupo-chip", (g.emoji ? g.emoji + " " : "") + g.nombre); s.style.setProperty("--g", g.color); gr.appendChild(s); });
    caja.appendChild(gr);
    caja.appendChild(el("p", "papa-etiqueta", "Dificultad de los retos"));
    caja.appendChild(H.chipsNivel ? H.chipsNivel(st.nivel, function (n) { st.nivel = n; tablero(); }, { facil: NIV.facil.seg + " s y una opción menos", medio: NIV.medio.seg + " s", dificil: NIV.dificil.seg + " s · da cupón" }) : el("span"));
    caja.appendChild(el("p", "papa-etiqueta", "Vueltas al tablero"));
    caja.appendChild(chips(VUELTAS.map(function (v) { return [v, String(v)]; }), st.vueltas, function (v) { st.vueltas = v; tablero(); }));
    caja.appendChild(el("p", "constancia-dato", "Una vuelta son unos 5 turnos por jugador. 3 vueltas ≈ 15 minutos con 3 jugadores."));
    caja.appendChild(el("p", "papa-etiqueta", "¿Cómo se gana?"));
    var vic = el("div", "tab-vic");
    VICTORIAS.forEach(function (v) {
      var l = el("label", "tab-check"), c = el("input"); c.type = "checkbox"; c.checked = !!st.vic[v[0]];
      c.onchange = function () { st.vic[v[0]] = c.checked ? 1 : 0; };
      l.appendChild(c); l.appendChild(el("span", null, v[1])); vic.appendChild(l);
    });
    caja.appendChild(vic);
    if (st.tb === "ing") {
      var l2 = el("label", "tab-check"), c2 = el("input"); c2.type = "checkbox"; c2.checked = st.habla;
      c2.onchange = function () { st.habla = c2.checked; };
      l2.appendChild(c2); l2.appendChild(el("span", null, "🎤 Retos de pronunciación (apágalo si hay ruido o no pueden usar el micrófono). Los de escuchar también se pueden leer."));
      caja.appendChild(l2);
    }
    // Jugadores en este celular
    caja.appendChild(el("p", "papa-etiqueta", "Jugar en este celular (2 a 4)"));
    if (!st.jug) st.jug = [{ n: miNombre() || "Yo", cpu: 0 }, { n: "Computadora", cpu: 1 }];
    var lista = el("div", "tab-jugadores-config"); caja.appendChild(lista);
    function pintaJug() {
      lista.innerHTML = "";
      st.jug.forEach(function (x, i) {
        var f = el("div", "tab-jug-fila"); f.style.setProperty("--jc", COLORES[i]);
        f.appendChild(peonEl(i));
        var inp = el("input"); inp.maxLength = 16; inp.value = x.n; inp.placeholder = "Nombre"; inp.oninput = function () { x.n = inp.value; };
        f.appendChild(inp);
        f.appendChild(boton(x.cpu ? "🤖 Compu" : "🙋 Persona", "boton-claro chico", function () { x.cpu = x.cpu ? 0 : 1; if (x.cpu && !/compu/i.test(x.n)) x.n = "Computadora " + (i + 1); if (!x.cpu && /^Computadora/.test(x.n)) x.n = "Jugador " + (i + 1); pintaJug(); }));
        if (st.jug.length > 2) f.appendChild(boton("✕", "boton-claro chico", function () { st.jug.splice(i, 1); pintaJug(); }));
        lista.appendChild(f);
      });
      if (st.jug.length < 4) lista.appendChild(boton("+ Agregar jugador", "boton-claro chico", function () { st.jug.push({ n: "Computadora " + (st.jug.length + 1), cpu: 1 }); pintaJug(); }));
    }
    pintaJug();
    var msg = el("p", "quiz-explica"); caja.appendChild(msg);
    caja.appendChild(boton("🎲 Empezar en este celular", "boton vof-empezar", function () {
      var js = st.jug.map(function (x, i) { return { n: (x.n || "").trim() || (x.cpu ? "Computadora " + (i + 1) : "Jugador " + (i + 1)), cpu: x.cpu }; });
      if (!js.some(function (x) { return !x.cpu; })) { msg.textContent = "Debe jugar al menos una persona."; msg.className = "quiz-explica mal"; return; }
      if (!st.vic.prop && !st.vic.retos && !st.vic.dinero) st.vic.prop = 1;
      if (!js[0].cpu) guarda("cartas-nombre", js[0].n);
      var s = nuevoJuego({ tb: st.tb, nivel: st.nivel, vueltas: st.vueltas, vic: copia(st.vic), habla: st.habla && st.tb === "ing" }, js);
      jugarLocal(s);
    }));
    // En sala
    caja.appendChild(el("p", "papa-etiqueta", "En vivo: cada quien en su celular (hasta 6)"));
    if (!H.conectar || !H.hayNube || !H.hayNube()) { caja.appendChild(el("p", "constancia-dato", "Muy pronto: falta conectar la base de datos de las salas.")); return; }
    var inN = el("input"); inN.maxLength = 16; inN.placeholder = "Tu nombre"; inN.value = miNombre(); inN.autocomplete = "off"; caja.appendChild(inN);
    caja.appendChild(boton("📡 Crear sala con estas reglas", "boton", function () {
      var n = inN.value.trim(); if (!n) return inN.focus(); guarda("cartas-nombre", n);
      if (!st.vic.prop && !st.vic.retos && !st.vic.dinero) st.vic.prop = 1;
      var A = "ABCDEFGHJKLMNPQRSTUVWXYZ", c = ""; for (var i = 0; i < 4; i++) c += A[azar(A.length)];
      H.conectar().then(function (Nn) {
        return Nn.sala(c).crear({ tipo: "tablero", estado: "espera", cr: Nn.uid, t: Date.now(), cfg: { tb: st.tb, nivel: st.nivel, vueltas: st.vueltas, vic: copia(st.vic), habla: st.habla && st.tb === "ing" ? 1 : 0 }, lob: [{ id: Nn.uid, n: n }] });
      }).then(function () { vaHash("tablero/" + c); }).catch(function () { msg.textContent = "No se pudo crear la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    }));
    var f = el("form", "trivia-entrar"), inC = el("input"), b = el("button", "boton", "Entrar"); b.type = "submit";
    inC.maxLength = 4; inC.placeholder = "Código"; inC.className = "trivia-cod"; inC.autocomplete = "off"; inC.setAttribute("autocapitalize", "characters");
    f.appendChild(inC); f.appendChild(b); caja.appendChild(f);
    f.onsubmit = function (e) {
      e.preventDefault();
      var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
      if (!n) return inN.focus(); if (c.length !== 4) return inC.focus();
      b.disabled = true; guarda("cartas-nombre", n); msg.textContent = "Buscando la sala…"; msg.className = "quiz-explica";
      H.conectar().then(function (Nn) {
        var sala = Nn.sala(c);
        return sala.leer().then(function (s) {
          if (!s || s.tipo !== "tablero") throw new Error("No encontré una partida con el código " + c + ".");
          var lob = arr(s.lob);
          if (lob.some(function (x) { return x.id === Nn.uid; })) { vaHash("tablero/" + c); return; }
          if (s.estado !== "espera") throw new Error("Esa partida ya empezó.");
          if (lob.length >= 6) throw new Error("La sala ya tiene 6 jugadores.");
          return sala.transaccion(function (v) { if (!v || v.estado !== "espera") return; var L = arr(v.lob); if (L.length >= 6 || L.some(function (x) { return x.id === Nn.uid; })) return v; L.push({ id: Nn.uid, n: n }); v.lob = L; return v; })
            .then(function () { vaHash("tablero/" + c); });
        });
      }).catch(function (err) { b.disabled = false; msg.textContent = err && /partida|sala/.test(err.message || "") ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    };
  }

  // ---------- Partida en este celular ----------
  function jugarLocal(s) {
    limpia();
    cabecera("🎲 Raíces en Juego · " + tabPor(s.tb).nombre, null);
    var V = vista(s, { local: true, act: function (a) {
      var quien = a.quien != null ? a.quien : a.a === "trato" ? s.t : actor(s);
      var n = copia(s); norm(n);
      if (accion(n, a, quien)) { s = n; guarda("tablero-partida", s.fase === "fin" ? null : s); V.pinta(s); }
    } });
    V.pinta(s);
  }

  // ---------- Sala ----------
  function entrarSala(c) {
    var caja = el("div", "quiz"); panel.appendChild(caja);
    caja.appendChild(el("p", null, "Conectando con la partida " + c + "…"));
    H.conectar().then(function (Nn) {
      var sala = Nn.sala(c), V = null, yo = Nn.uid, ultimo = null;
      quitaSala = sala.escuchar(function (s) {
        if (!panel.contains(caja) && !(V && V.vivo())) { limpia(); return; }
        if (!s || s.tipo !== "tablero") { caja.innerHTML = ""; caja.appendChild(el("p", null, "Esa partida ya no existe.")); caja.appendChild(boton("← Volver", "boton", function () { location.hash = "tablero"; })); return; }
        ultimo = s;
        if (s.estado === "espera") return espera(s);
        if (!V) {
          caja.remove();
          V = vista(norm(s.juego), { sala: true, yo: yo, host: s.cr === yo, codigo: c, nube: sala, act: function (a) {
            var tr = function (v) {
              if (!v || !v.juego) return;
              var g = norm(v.juego), q = g.j.map(function (x) { return x.id; }).indexOf(yo);
              if (a.a === "saltar") { if (v.cr !== yo) return; q = -1; }
              else if (q < 0) return;
              if (!accion(g, a, q)) return;
              v.juego = copia(g); return v;
            };
            sala.transaccion(tr);
          } });
        }
        V.pinta(norm(s.juego), s.chat);
      });
      function espera(s) {
        caja.innerHTML = "";
        var cfg = s.cfg || {}, lob = arr(s.lob), esHost = s.cr === yo;
        tema(caja, materiaTab(cfg.tb));
        caja.appendChild(el("p", "papa-etiqueta", "Código de la partida"));
        caja.appendChild(el("p", "trivia-grande", c));
        caja.appendChild(el("p", null, tabPor(cfg.tb).nombre + " · " + cfg.vueltas + " vueltas · retos en " + ({ facil: "fácil", medio: "medio", dificil: "difícil" }[cfg.nivel] || cfg.nivel)));
        caja.appendChild(el("p", "constancia-dato", "Cómo se gana: " + VICTORIAS.filter(function (v) { return (cfg.vic || {})[v[0]]; }).map(function (v) { return v[1].replace(/ \(.*\)$/, ""); }).join(" · ")));
        var ul = el("div", "tab-lobby");
        lob.forEach(function (x, i) { var d = el("div", "tab-jug-fila"); d.style.setProperty("--jc", COLORES[i]); d.appendChild(peonEl(i)); d.appendChild(el("strong", null, x.n + (x.id === yo ? " (tú)" : "") + (x.id === s.cr ? " · anfitrión" : ""))); ul.appendChild(d); });
        caja.appendChild(ul);
        if (!lob.some(function (x) { return x.id === yo; })) {
          // Llegó con el enlace y aún no está anotado: deja escribir el nombre y unirse.
          if (lob.length >= 6) { caja.appendChild(el("p", "quiz-explica mal", "La sala ya tiene 6 jugadores.")); return; }
          var fN = el("form", "trivia-entrar"), inN = el("input"), bU = el("button", "boton", "Unirme"); bU.type = "submit";
          inN.maxLength = 16; inN.placeholder = "Tu nombre"; inN.value = miNombre(); inN.autocomplete = "off";
          fN.appendChild(inN); fN.appendChild(bU); caja.appendChild(fN);
          fN.onsubmit = function (e) {
            e.preventDefault(); var n = inN.value.trim(); if (!n) return inN.focus();
            bU.disabled = true; guarda("cartas-nombre", n);
            sala.transaccion(function (v) { if (!v || v.estado !== "espera") return; var L = arr(v.lob); if (L.length >= 6 || L.some(function (x) { return x.id === yo; })) return v; L.push({ id: yo, n: n }); v.lob = L; return v; });
          };
          return;
        }
        caja.appendChild(el("p", null, lob.length < 2 ? "Pásales el código a tus compañeros. Se necesitan al menos 2." : esHost ? "Cuando estén todos, empieza la partida." : "Esperando a que el anfitrión empiece…"));
        if (esHost && lob.length >= 2) caja.appendChild(boton("🎲 Empezar partida", "boton vof-empezar", function () {
          sala.transaccion(function (v) { if (!v || v.estado !== "espera") return; var L = arr(v.lob); v.juego = nuevoJuego(v.cfg, L.map(function (x) { return { n: x.n, id: x.id }; })); v.estado = "juego"; return copia(v); });
        }));
      }
    }).catch(function () { caja.innerHTML = ""; caja.appendChild(el("p", null, "No se pudo conectar. Revisa tu internet.")); });
  }

  // ---------- Vista común (celular o sala) ----------
  var rec = null;
  function vista(s0, op) {
    var s = s0, raiz = el("div", "tab"), m = materiaTab(s.tb); tema(raiz, m); panel.appendChild(raiz);
    var cab = el("div", "tab-cab"), grid = el("div", "tab-grid"), centro = el("div", "tab-centro"), accionZ = el("div", "tab-accion"), jug = el("div", "tab-jugs"), trato = el("div", "tab-trato"), extra = el("div", "fila-botones tab-extra");
    var gridCaja = el("div", "tab-grid-caja"), bolsa = el("div", "tab-bolsa"); gridCaja.appendChild(grid); raiz.appendChild(cab); raiz.appendChild(bolsa); raiz.appendChild(gridCaja);
    // Animación: posiciones que se ven (vis), dados que ruedan y cambios de dinero.
    var vis = null, animT = null, animando = false, logVisto = "", dVisto = null; raiz.appendChild(trato); raiz.appendChild(accionZ); raiz.appendChild(jug); raiz.appendChild(extra);
    var chat = null; if (op.sala) chat = chatSala(raiz, op);
    var info = el("div", "tab-modal"); info.hidden = true; raiz.appendChild(info);
    var firmaA = "", errores = [], constHecha = false, qVisto = {};
    function yoIdx(s) { if (op.local) return -1; return s.j.map(function (x) { return x.id; }).indexOf(op.yo); }
    function puedoActuar(s, i) { if (i < 0 || !s.j[i]) return false; return op.local ? !s.j[i].cpu : s.j[i].id === op.yo; }
    function act(a) { a.voz = !!(!RAVoz.sinMic() && s.habla); op.act(a); }
    function cerrarModal() { info.hidden = true; info.innerHTML = ""; }
    function modal(titulo) { info.innerHTML = ""; info.hidden = false; var c = el("div", "tab-modal-caja"); info.appendChild(c); var x = boton("✕", "tab-cerrar", cerrarModal); c.appendChild(x); if (titulo) c.appendChild(el("h3", null, titulo)); info.onclick = function (e) { if (e.target === info) cerrarModal(); }; return c; }
    function fichaHTML(i) { var f = el("span", "tab-token"); f.innerHTML = peonSVG(s.j[i].c, true); f.style.setProperty("--jc", COLORES[s.j[i].c]); f.title = s.j[i].n; return f; }

    function pintaGrid() {
      var TBo = TB(s), L = lado(s), tot = 4 * L, gram = !!TBo.recorrido;
      grid.innerHTML = "";
      grid.classList.toggle("tab-grammar", gram);
      grid.style.setProperty("--L", L);
      var tpl = "1.55fr repeat(" + (L - 1) + ", 1fr) 1.55fr";
      grid.style.gridTemplateColumns = tpl; grid.style.gridTemplateRows = tpl;
      for (var i = 0; i < tot; i++) {
        var c = casilla(TBo, i), pg = posGrid(i, L), esq = i % L === 0, d = el("button", "tab-celda tab-" + c.tipo + (esq ? " esquina" : "") + " lado" + (esq ? "E" : Math.floor(i / L)));
        d.type = "button"; d.style.gridRow = pg[0]; d.style.gridColumn = pg[1];
        if (c.tipo === "prop") { d.style.setProperty("--g", c.color); var p = prop(s, i); if (p) { d.classList.add("comprada"); d.style.setProperty("--jc", COLORES[s.j[p.o].c]); } d.appendChild(el("span", "tab-barra")); if (c.ej) d.classList.add("ejemplo"); }
        if (gram && (c.tipo === "prop" || esq)) d.appendChild(el("span", "tab-nom", c.corto || c.n));
        else if (gram) d.appendChild(el("span", "tab-nom", c.n));
        if (!gram || c.tipo !== "prop") d.appendChild(el("span", "tab-ico", c.ico));
        if (c.tipo === "prop") { var pp = prop(s, i); d.appendChild(el("span", "tab-precio", pp ? (pp.n ? iconoObra(s, pp.n) : "✓") : c.precio)); }
        var fichas = el("span", "tab-fichas");
        s.j.forEach(function (J, k) { if (!J.fuera && posVis(k) === i) { var fk = fichaHTML(k); if (animando && k === saltaK) fk.classList.add("salta"); fichas.appendChild(fk); } });
        d.appendChild(fichas);
        if (s.j[s.t] && posVis(s.t) === i && s.fase !== "fin") d.classList.add("aqui");
        d.setAttribute("aria-label", c.n);
        (function (i) { d.onclick = function () { verCasilla(i); }; })(i);
        grid.appendChild(d);
      }
      centro.innerHTML = "";
      centro.style.gridRow = "2 / " + (L + 1); centro.style.gridColumn = "2 / " + (L + 1);
      if (gram) {
        var ban = el("div", "tab-banner"); ban.appendChild(el("strong", null, TBo.titulo || "GRAMMARLAND")); if (TBo.subtitulo) ban.appendChild(el("small", null, TBo.subtitulo)); centro.appendChild(ban);
        var mazos = el("div", "tab-mazos"); mazos.appendChild(el("span", "tab-mazo m1", "BONUS / OOPS")); mazos.appendChild(el("span", "tab-mazo m2", "CHALLENGE")); centro.appendChild(mazos);
      } else centro.appendChild(el("p", "tab-logo", TBo.titulo || "Raíces en Juego"));
      if (s.dados) { var dd = el("div", "tab-dados" + (rodando ? " rodando" : "")); s.dados.forEach(function (n) { dd.appendChild(el("span", "tab-dado", "⚀⚁⚂⚃⚄⚅"[(rodando ? azar(6) + 1 : n) - 1])); }); if (!rodando && s.dados.length === 2) dd.appendChild(el("span", "tab-suma", "= " + (s.dados[0] + s.dados[1]))); centro.appendChild(dd); }
      var lg = el("div", "tab-log"); arr(s.log).slice(-4).forEach(function (t, k, A) { lg.appendChild(el("p", k === A.length - 1 ? "ultimo" : null, t)); }); centro.appendChild(lg);
      grid.appendChild(centro);
    }
    function verCasilla(i) {
      var c = casilla(TB(s), i), mc = modal(c.ico + " " + c.n);
      if (c.tipo === "prop") {
        var p = prop(s, i);
        var g = el("p", "tab-grupo-chip", c.grupo); g.style.setProperty("--g", c.color); mc.appendChild(g);
        mc.appendChild(el("p", null, c.dato));
        var tb = el("table", "tab-tabla"), R = Math.round(c.precio / 10);
        [["Precio", c.precio], ["Renta", R], ["Con el grupo completo", R * 2], ["Con " + TB(s).construye[0], Math.round(c.precio / 2)], ["Con " + TB(s).construye[1], Math.round(c.precio * 1.2)], ["Construir " + TB(s).construye[0], Math.round(c.precio / 2)], ["Subir a " + TB(s).construye[1], c.precio]].forEach(function (f) { var tr = el("tr"); tr.appendChild(el("td", null, f[0])); tr.appendChild(el("td", null, f[1] + " 🪙")); tb.appendChild(tr); });
        mc.appendChild(tb);
        mc.appendChild(el("p", "constancia-dato", p ? "Dueño: " + s.j[p.o].n + (p.n ? " · " + iconoObra(s, p.n) + " " + nombreObra(s, p.n) : "") : "Sin dueño."));
      } else mc.appendChild(el("p", null, c.dato));
    }
    function pintaCab() {
      cab.innerHTML = "";
      var J = s.j[s.t];
      var maxV = Math.max.apply(null, s.j.filter(function (x) { return !x.fuera; }).map(function (x) { return x.v; }).concat([0]));
      cab.appendChild(el("span", "tab-vuelta", "Vuelta " + Math.min(s.vueltas, maxV + 1) + " de " + s.vueltas));
      if (s.fase !== "fin") { var tt = el("span", "tab-turno"); tt.appendChild(fichaHTML(s.t)); tt.appendChild(document.createTextNode(" Turno de " + J.n)); cab.appendChild(tt); }
      if (op.sala) cab.appendChild(el("span", "tab-codigo", "Sala " + op.codigo));
      bolsa.innerHTML = "";
      s.j.forEach(function (Jb, k) {
        var ch = el("div", "tab-bolsa-j" + (k === s.t && s.fase !== "fin" ? " activo" : "") + (Jb.fuera ? " fuera" : "")); ch.style.setProperty("--jc", COLORES[Jb.c]);
        ch.appendChild(fichaHTML(k));
        var tx = el("span", "tab-bolsa-tx"); tx.appendChild(el("small", null, Jb.n)); tx.appendChild(el("strong", null, Jb.fuera ? "Fuera" : miles(Jb.d) + " 🪙")); ch.appendChild(tx);
        var dif = dVisto && dVisto[k] != null && !animando ? Jb.d - dVisto[k] : 0;
        if (dif) ch.appendChild(el("span", "tab-delta " + (dif > 0 ? "mas" : "menos"), (dif > 0 ? "+" : "−") + miles(Math.abs(dif))));
        bolsa.appendChild(ch);
      });
      if (TB(s).recorrido) cab.appendChild(boton(gridCaja.classList.contains("zoom") ? "🔍 Ver completo" : "🔍 Acercar", "boton-claro chico tab-zoom", function () { gridCaja.classList.toggle("zoom"); pintaCab(); }));
    }
    function pintaJugadores() {
      jug.innerHTML = "";
      s.j.forEach(function (J, i) {
        var d = el("div", "tab-jug" + (i === s.t && s.fase !== "fin" ? " activo" : "") + (J.fuera ? " fuera" : ""));
        d.style.setProperty("--jc", COLORES[J.c]);
        var t = el("div", "tab-jug-nom"); t.appendChild(fichaHTML(i)); t.appendChild(el("strong", null, J.n + (J.cpu ? " 🤖" : "") + (op.sala && J.id === op.yo ? " (tú)" : ""))); d.appendChild(t);
        d.appendChild(el("p", "tab-dinero", J.fuera ? "Fuera" : miles(J.d) + " 🪙 tlacos"));
        var mias = propsDe(s, i);
        d.appendChild(el("p", "tab-mini", "🏡 " + mias.length + " · 🧠 " + (J.ok || 0) + " · 🔄 " + J.v + (J.sq ? " · " + (TB(s).recorrido ? "🔒 " : "🏜️ ") + J.sq : "")));
        var props = el("div", "tab-mis"); mias.sort(function (a, b) { return a - b; }).forEach(function (k) { var c = casilla(TB(s), k), sp = el("span", "tab-mi", c.ico + (prop(s, k).n ? iconoObra(s, prop(s, k).n) : "")); sp.style.setProperty("--g", c.color); sp.title = c.n; props.appendChild(sp); }); d.appendChild(props);
        var efs = Object.keys(J.ef).filter(function (k) { return J.ef[k] > 0; });
        if (efs.length) d.appendChild(el("p", "tab-efectos", efs.map(function (k) { var C = VENTAJAS[k] || DESVENTAJAS[k]; return C[0] + (J.ef[k] > 1 ? "×" + J.ef[k] : ""); }).join(" ")));
        d.onclick = function () { verJugador(i); };
        jug.appendChild(d);
      });
    }
    function verJugador(i) {
      var J = s.j[i], mc = modal(FICHAS[J.c] + " " + J.n);
      mc.appendChild(el("p", null, J.d + " tlacos · " + propsDe(s, i).length + " propiedades · " + (J.ok || 0) + " retos bien · " + J.v + " vueltas"));
      var efs = Object.keys(J.ef).filter(function (k) { return J.ef[k] > 0; });
      if (efs.length) { mc.appendChild(el("p", "papa-etiqueta", "Cartas guardadas")); efs.forEach(function (k) { var C = VENTAJAS[k] || DESVENTAJAS[k]; mc.appendChild(el("p", "tab-carta-mini " + (VENTAJAS[k] ? "ven" : "des"), C[0] + " " + C[1] + (J.ef[k] > 1 ? " ×" + J.ef[k] : "") + ": " + C[2])); }); }
      propsDe(s, i).forEach(function (k) { var c = casilla(TB(s), k), p = prop(s, k); mc.appendChild(el("p", null, c.ico + " " + c.n + " · renta " + renta(s, k) + (p.n ? " · " + iconoObra(s, p.n) + " " + nombreObra(s, p.n) : ""))); });
    }
    function pintaExtra() {
      extra.innerHTML = "";
      if (s.fase === "fin") return;
      var yo = op.local ? s.t : yoIdx(s);
      if (yo < 0 || s.j[yo].fuera || (op.local && s.j[yo].cpu)) return;
      var esTurno = yo === s.t && (s.fase === "tirar" || s.fase === "acciones");
      var obras = propsDe(s, yo).filter(function (i) { var p = prop(s, i); return p.n < 2 && grupoCompleto(s, i, yo); });
      if (esTurno && obras.length) extra.appendChild(boton("🏗️ Construir", "boton-claro", function () { construir(yo); }));
      if (!s.tr && (op.sala || esTurno) && activos(s).length > 1) extra.appendChild(boton("🤝 Comerciar", "boton-claro", function () { comerciar(yo); }));
      extra.appendChild(boton("📜 Reglas", "boton-claro", reglas));
      if (op.sala && op.host && actor(s) >= 0 && s.j[actor(s)].id !== op.yo) extra.appendChild(boton("⏭ Saltar a " + s.j[actor(s)].n, "boton-claro chico", function () { act({ a: "saltar" }); }));
    }
    function construir(yo) {
      var mc = modal("🏗️ Construir");
      mc.appendChild(el("p", "constancia-dato", "Solo en grupos completos. Primero un" + (/a$/.test(TB(s).construye[0]) ? "a " : " ") + TB(s).construye[0] + " y luego " + TB(s).construye[1] + ". Tienes " + s.j[yo].d + " 🪙."));
      propsDe(s, yo).filter(function (i) { return grupoCompleto(s, i, yo); }).forEach(function (i) {
        var c = casilla(TB(s), i), p = prop(s, i), f = el("div", "tab-obra-fila");
        f.appendChild(el("span", null, c.ico + " " + c.n + " " + (p.n ? iconoObra(s, p.n) : "")));
        if (p.n < 2) { var b = boton((p.n ? "Subir a " + TB(s).construye[1] : TB(s).construye[0]) + " · " + costoObra(s, i, yo) + " 🪙", "boton chico", function () { cerrarModal(); act({ a: "construye", c: i }); }); b.disabled = !puedeConstruir(s, i, yo); f.appendChild(b); }
        else f.appendChild(el("span", "constancia-dato", "Máximo"));
        mc.appendChild(f);
      });
    }
    function comerciar(yo) {
      var mc = modal("🤝 Proponer un trato"), otros = activos(s).filter(function (i) { return i !== yo; }), con = otros[0];
      mc.appendChild(el("p", "constancia-dato", "Solo casillas sin construcciones. " + (op.sala ? "Platíquenlo en el chat; el otro jugador debe aceptar en su celular." : "El otro jugador acepta o rechaza en este celular.")));
      var cuerpo = el("div"); mc.appendChild(cuerpo);
      var sel = { dp: [], rp: [] };
      function dibuja() {
        cuerpo.innerHTML = ""; sel = { dp: [], rp: [] };
        cuerpo.appendChild(chips(otros.map(function (i) { return [i, FICHAS[s.j[i].c] + " " + s.j[i].n]; }), con, function (x) { con = x; dibuja(); }));
        function lado(titulo, j, k, din) {
          var c = el("div", "tab-trato-lado"); c.appendChild(el("p", "papa-etiqueta", titulo));
          propsDe(s, j).filter(function (i) { return prop(s, i).n === 0; }).forEach(function (i) {
            var ca = casilla(TB(s), i), l = el("label", "tab-check"), x = el("input"); x.type = "checkbox";
            x.onchange = function () { var a = sel[k]; if (x.checked) a.push(i); else a.splice(a.indexOf(i), 1); };
            l.appendChild(x); l.appendChild(el("span", null, ca.ico + " " + ca.n + " (" + ca.precio + ")")); c.appendChild(l);
          });
          var n = el("input"); n.type = "number"; n.min = 0; n.max = s.j[j].d; n.step = 10; n.value = 0; n.className = "tab-num"; sel[din] = n;
          var ln = el("label", "tab-check"); ln.appendChild(el("span", null, "🪙 Tlacos (máx. " + s.j[j].d + "): ")); ln.appendChild(n); c.appendChild(ln);
          return c;
        }
        cuerpo.appendChild(lado("Tú das", yo, "dp", "ddI"));
        cuerpo.appendChild(lado(s.j[con].n + " te da", con, "rp", "rdI"));
        var msg = el("p", "quiz-explica"); cuerpo.appendChild(msg);
        cuerpo.appendChild(boton("Enviar propuesta", "boton", function () {
          var dd = Math.max(0, Math.floor(+sel.ddI.value || 0)), rd = Math.max(0, Math.floor(+sel.rdI.value || 0));
          if (!sel.dp.length && !sel.rp.length && !dd && !rd) { msg.textContent = "Elige algo para cambiar."; msg.className = "quiz-explica mal"; return; }
          if (dd > s.j[yo].d || rd > s.j[con].d) { msg.textContent = "No alcanzan los tlacos."; msg.className = "quiz-explica mal"; return; }
          cerrarModal(); act({ a: "trato", con: con, dp: sel.dp.slice(), dd: dd, rp: sel.rp.slice(), rd: rd });
        }));
      }
      dibuja();
    }
    function textoTrato(T) {
      function lista(ps, d) { var x = arr(ps).map(function (i) { var c = casilla(TB(s), i); return c.ico + " " + c.n; }); if (d) x.push(d + " 🪙"); return x.length ? x.join(", ") : "nada"; }
      return s.j[T.de].n + " da: " + lista(T.dp, T.dd) + ". " + s.j[T.a].n + " da: " + lista(T.rp, T.rd) + ".";
    }
    function pintaTrato() {
      trato.innerHTML = ""; trato.hidden = !s.tr;
      if (!s.tr) return;
      var T = s.tr;
      trato.appendChild(el("p", "papa-etiqueta", "🤝 Trato propuesto"));
      trato.appendChild(el("p", null, textoTrato(T)));
      var soyA = op.local ? !s.j[T.a].cpu : s.j[T.a].id === op.yo, soyDe = op.local ? !s.j[T.de].cpu : s.j[T.de].id === op.yo;
      var f = el("div", "fila-botones");
      if (soyA) { if (op.local) trato.appendChild(el("p", "constancia-dato", "Pásale el celular a " + s.j[T.a].n + ".")); f.appendChild(boton("✓ " + (op.local ? s.j[T.a].n + " acepta" : "Acepto"), "boton chico", function () { act({ a: "acepta", quien: T.a }); })); f.appendChild(boton("✕ Rechazar", "boton-claro chico", function () { act({ a: "rechaza", quien: T.a }); })); }
      else if (soyDe) { trato.appendChild(el("p", "constancia-dato", "Esperando a " + s.j[T.a].n + "…")); f.appendChild(boton("Cancelar", "boton-claro chico", function () { act({ a: "rechaza", quien: T.de }); })); }
      trato.appendChild(f);
    }
    function reglas() {
      var mc = modal("📜 Reglas");
      [
        "Cada quien empieza con " + INICIO + " tlacos 🪙. Tira los dados y avanza.",
        "Si caes en un lugar sin dueño, puedes comprarlo. Si no lo compras, se subasta entre todos.",
        "Si caes en el lugar de otro jugador, le pagas renta. Con el grupo completo la renta es doble y puedes construir: " + TB(s).construye[0] + " " + TB(s).iconos[0] + " y luego " + TB(s).construye[1] + " " + TB(s).iconos[1] + ".",
        "Al pasar por la Salida cobras " + SALIDA + "; si contestas bien un reto, " + SALIDA * 2 + ".",
        "❓ Reto: contesta una pregunta y gana lo que diga la carta." + (s.tb === "ing" ? " En Inglés también hay retos de escuchar (eliges la oración) y de pronunciar." : ""),
        "🍀 Ventajas: te ayudan en los retos (pista, más tiempo, segunda oportunidad…). ⚡ Desventajas: te los complican.",
        "🚨 " + nombreCarcel(s) + ": pierdes 2 turnos o sales si contestas bien un reto. La Llave de salida te saca gratis.",
        "La partida dura " + s.vueltas + " vueltas. " + VICTORIAS.filter(function (v) { return s.vic[v[0]]; }).map(function (v) { return v[1]; }).join(". ") + "."
      ].forEach(function (t) { mc.appendChild(el("p", null, t)); });
    }
    // Zona de acción: lo que tiene que hacer quien juega ahora.
    function pintaAccion() {
      var quien = actor(s), puedo = puedoActuar(s, quien);
      var firma = [s.fase, s.t, quien, puedo, s.q ? s.q.id + (s.q.otra ? "o" : "") : "", s.sub ? s.sub.puja + "|" + s.sub.tu : "", s.carta ? s.carta.k || s.carta.t : "", s.j[s.t].sq, s.j[s.t].d, s.ult ? s.ult.id : ""].join("/");
      if (firma === firmaA) return; firmaA = firma;
      if (relojQ && !(s.fase === "reto" && puedo)) { clearInterval(relojQ); relojQ = null; }
      accionZ.innerHTML = "";
      var J = s.j[s.t];
      if (s.fase === "fin") return final();
      if (s.ult && s.ult.id && !qVisto[s.ult.id] && s.fase !== "reto") {
        qVisto[s.ult.id] = 1;
        var r = el("p", "quiz-explica " + (s.ult.ok ? "ok" : "mal"), s.ult.ok ? "✓ ¡Correcto!" : "✗ La respuesta era: " + s.ult.r + (s.ult.e ? ". " + s.ult.e : ""));
        accionZ.appendChild(r);
      }
      if (!puedo) {
        var w = quien >= 0 ? s.j[quien] : null;
        if (s.fase === "reto" && s.q) { accionZ.appendChild(el("p", "tab-espera", (w.cpu ? "🤖 " : "⏳ ") + w.n + " contesta un reto…")); if (s.q.k === "op") accionZ.appendChild(el("p", "quiz-pregunta chica", s.q.p)); }
        else if (s.fase === "subasta") pintaSubasta(false);
        else accionZ.appendChild(el("p", "tab-espera", w ? (w.cpu ? "🤖 " + w.n + " está pensando…" : "⏳ Turno de " + w.n + ".") : ""));
        return;
      }
      if (op.local && s.j.filter(function (x) { return !x.cpu; }).length > 1) accionZ.appendChild(el("p", "tab-pasa", FICHAS[s.j[quien].c] + " " + s.j[quien].n + ", te toca."));
      if (s.fase === "tirar") {
        if (J.sq) {
          accionZ.appendChild(el("p", null, "🚨 Estás en " + nombreCarcel(s) + " (" + J.sq + (J.sq === 1 ? " turno" : " turnos") + " por perder)."));
          var f = el("div", "fila-botones");
          f.appendChild(boton("❓ Contestar un reto para salir", "boton", function () { act({ a: "retoSequia" }); }));
          if (J.ef.lluvia) f.appendChild(boton("🗝️ Usar Llave de salida", "boton", function () { act({ a: "lluvia" }); }));
          f.appendChild(boton("Esperar", "boton-claro", function () { act({ a: "esperar" }); }));
          accionZ.appendChild(f); return;
        }
        accionZ.appendChild(boton("🎲 Tirar los dados", "boton vof-empezar tab-tirar", function () { act({ a: "tirar" }); }));
        return;
      }
      if (s.fase === "salida") {
        accionZ.appendChild(el("p", null, "🏁 ¡Pasaste por la Salida! Contesta un reto y cobra " + SALIDA * 2 + " en vez de " + SALIDA + "."));
        var f2 = el("div", "fila-botones");
        f2.appendChild(boton("❓ Reto por " + SALIDA * 2, "boton", function () { act({ a: "salida", reto: true }); }));
        f2.appendChild(boton("Cobrar " + SALIDA, "boton-claro", function () { act({ a: "salida", reto: false }); }));
        accionZ.appendChild(f2); return;
      }
      if (s.fase === "compra") {
        var c = casilla(TB(s), J.pos);
        var tarjeta = el("div", "tab-tarjeta"); tarjeta.style.setProperty("--g", c.color);
        tarjeta.appendChild(el("p", "tab-tarjeta-grupo", c.grupo)); tarjeta.appendChild(el("p", "tab-tarjeta-nom", c.ico + " " + c.n)); tarjeta.appendChild(el("p", "constancia-dato", c.dato));
        tarjeta.appendChild(el("p", null, "Precio: " + c.precio + " 🪙 · Renta: " + Math.round(c.precio / 10) + " (doble con el grupo)"));
        accionZ.appendChild(tarjeta);
        if (J.ef.examen) accionZ.appendChild(el("p", "constancia-dato", "📝 Tienes «Compra con examen»: para comprar contestas una pregunta; si fallas, cuesta " + c.precio * 2 + "."));
        var f3 = el("div", "fila-botones");
        f3.appendChild(boton("Comprar · " + c.precio + " 🪙", "boton", function () { act({ a: "comprar" }); }));
        f3.appendChild(boton("No, que se subaste", "boton-claro", function () { act({ a: "noComprar" }); }));
        accionZ.appendChild(f3); return;
      }
      if (s.fase === "subasta") return pintaSubasta(true);
      if (s.fase === "carta") {
        var C = s.carta.t === "seq" ? ["🚨", casilla(TB(s), lugar(s, "vete")).n, "Vas a " + nombreCarcel(s) + ": pierdes 2 turnos o sales contestando bien un reto."] : (s.carta.t === "ven" ? VENTAJAS : DESVENTAJAS)[s.carta.k];
        var ct = el("div", "tab-carta " + (s.carta.t === "ven" ? "ven" : "des"));
        ct.appendChild(el("p", "tab-carta-tipo", s.carta.t === "seq" ? "🚨 " + nombreCarcel(s) : (s.carta.t === "ven" ? "🍀 " : "⚡ ") + casilla(TB(s), lugar(s, s.carta.t)).n + (s.tb === "ing" ? (s.carta.t === "ven" ? " · ventaja" : " · desventaja") : "")));
        ct.appendChild(el("p", "tab-carta-ico", C[0])); ct.appendChild(el("p", "tab-carta-nom", C[1])); ct.appendChild(el("p", null, C[2] + (s.carta.x ? " (" + s.carta.x + ")" : "")));
        if (GUARDA[s.carta.k]) ct.appendChild(el("p", "constancia-dato", "Se guarda y se usa sola cuando toca."));
        accionZ.appendChild(ct);
        accionZ.appendChild(boton("Seguir", "boton", function () { act({ a: "seguir" }); })); return;
      }
      if (s.fase === "reto") return pintaPregunta();
      if (s.fase === "acciones") {
        accionZ.appendChild(boton("Terminar turno ➜", "boton tab-tirar", function () { act({ a: "fin" }); }));
      }
    }
    function pintaSubasta(puedo) {
      var S = s.sub, c = casilla(TB(s), S.c), caja = el("div", "tab-tarjeta"); caja.style.setProperty("--g", c.color);
      caja.appendChild(el("p", "tab-tarjeta-grupo", "🔨 Subasta · " + c.grupo)); caja.appendChild(el("p", "tab-tarjeta-nom", c.ico + " " + c.n));
      caja.appendChild(el("p", null, "Precio normal: " + c.precio + " 🪙 · Puja actual: " + (S.lid >= 0 ? S.puja + " de " + s.j[S.lid].n : "nadie")));
      caja.appendChild(el("p", "constancia-dato", "Siguen: " + arr(S.act).map(function (i) { return s.j[i].n; }).join(", ")));
      accionZ.appendChild(caja);
      if (!puedo) { accionZ.appendChild(el("p", "tab-espera", "⏳ Puja " + s.j[S.tu].n + "…")); return; }
      var d = s.j[S.tu].d, f = el("div", "fila-botones");
      [10, 50, 100].forEach(function (x) { var b = boton("+" + x + " (" + (S.puja + x) + ")", "boton chico", function () { act({ a: "puja", m: S.puja + x }); }); b.disabled = S.puja + x > d; f.appendChild(b); });
      f.appendChild(boton("Me retiro", "boton-claro chico", function () { act({ a: "retira" }); }));
      accionZ.appendChild(el("p", "constancia-dato", "Tienes " + d + " 🪙.")); accionZ.appendChild(f);
    }
    function pintaPregunta() {
      var q = s.q, quita = arr(q.quita), listo = false, intentosVoz = 0, escuchas = 0;
      var caja = el("div", "tab-reto"); accionZ.appendChild(caja);
      var titulo = q.m === "reto" ? "❓ " + (oracionesTab(s) ? RETOS[q.rc].n + ": " : "Reto: ") + RETOS[q.rc].d : q.m === "salida" ? "🏁 Reto de la Salida" : q.m === "sequia" ? "🚨 Reto para salir de " + nombreCarcel(s) : "📝 Pregunta para comprar";
      caja.appendChild(el("p", "papa-etiqueta", titulo + (q.av ? " · " + q.av : "")));
      var barra = el("div", "cuenta-barra tab-reloj"), lleno = el("span"); barra.appendChild(lleno); caja.appendChild(barra);
      var modo = q.k;
      function responde(k, ok) { if (listo) return; listo = true; if (relojQ) { clearInterval(relojQ); relojQ = null; } if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
        var bien = ok != null ? ok : k === q.r;
        if (!bien && !(q.seg && k !== -1)) errores.push({ p: q.x ? (modo === "esc" ? "Listening: " : "Pronunciation: ") + q.x : q.p, o: q.o, r: q.r, e: q.e });
        act({ a: "resp", id: q.id, k: k, ok: ok }); }
      if (modo === "hab" && !RAVoz.sinMic()) {
        caja.appendChild(el("p", null, "🎤 " + q.p));
        caja.appendChild(el("p", "quiz-pregunta tab-oracion", q.x));
        var est = el("p", "habla-estado", "Toca el micrófono y léela en inglés (3 intentos)."), oido = el("p", "habla-oido");
        var mic = boton("🎤", "habla-mic", function () {
          if (listo || rec) return;
          try { rec = new SR(); } catch (e) { est.textContent = "No se pudo usar el micrófono."; return; }
          rec.lang = "en-US"; rec.maxAlternatives = 5; rec.interimResults = false;
          mic.classList.add("escuchando"); est.textContent = "Te escucho…";
          rec.onresult = function (e) {
            var alts = []; for (var k = 0; k < e.results[0].length; k++) alts.push(e.results[0][k].transcript);
            oido.textContent = "Escuché: «" + alts[0] + "»";
            if (pronunciaOk(alts, q.x, s.nivel)) { est.textContent = "¡Muy bien!"; est.className = "habla-estado ok"; return setTimeout(function () { responde(q.r, true); }, 600); }
            intentosVoz++;
            if (intentosVoz >= 3) { est.className = "habla-estado mal"; return setTimeout(function () { responde(-2, false); }, 900); }
            est.textContent = "Casi. Te quedan " + (3 - intentosVoz) + (3 - intentosVoz === 1 ? " intento." : " intentos.");
          };
          rec.onerror = function (e) { if (listo || !mic.isConnected) return; if (RAVoz.negado(e.error)) { modo = "esc"; caja.innerHTML = ""; caja.appendChild(el("p", "aviso", RAVoz.errorMic(e.error))); return dibujaOpciones(true); } est.textContent = RAVoz.errorMic(e.error); };
          rec.onend = function () { rec = null; mic.classList.remove("escuchando"); };
          try { rec.start(); } catch (e) { rec = null; }
        });
        caja.appendChild(mic); caja.appendChild(est); caja.appendChild(oido);
        caja.appendChild(boton("🔊 Oír cómo se dice", "boton-claro chico", function () { habla(q.x); }));
        caja.appendChild(boton("Sin micrófono: mejor escuchar", "boton-claro chico", function () { modo = "esc"; caja.innerHTML = ""; dibujaOpciones(true); }));
      } else if (modo === "ordena") dibujaOrdena();
      else dibujaOpciones(modo !== "op" && modo !== "tiempo");
      function dibujaOrdena() {
        caja.appendChild(el("p", "quiz-pregunta", "🧩 " + q.p));
        caja.appendChild(el("p", "constancia-dato", "Toca las palabras en orden." + (q.otra ? " Te queda otro intento." : "")));
        var meta = q.x.split(/\s+/), fijas = Math.min(q.fijas || 0, meta.length - 1), puestas = [], usadas = {};
        var linea = el("div", "tab-ordena-linea"), banco = el("div", "tab-ordena-banco"); caja.appendChild(linea); caja.appendChild(banco);
        var pre = meta.slice(0, fijas), fin = fijas >= 2 ? [meta[meta.length - 1]] : [];
        if (fijas >= 2) pre = meta.slice(0, 1);
        // Palabras que ya vienen puestas: la primera (y la última si son 2).
        var resto = q.w.slice();
        pre.concat(fin).forEach(function (x) { var k = resto.indexOf(x); if (k >= 0) resto.splice(k, 1); });
        function dibuja() {
          linea.innerHTML = ""; banco.innerHTML = "";
          pre.forEach(function (x) { linea.appendChild(el("span", "tab-palabra fija", x)); });
          puestas.forEach(function (k, n) { var b = boton(resto[k], "tab-palabra puesta", function () { if (listo) return; puestas.splice(n, 1); delete usadas[k]; dibuja(); }); linea.appendChild(b); });
          for (var z = puestas.length; z < resto.length; z++) linea.appendChild(el("span", "tab-palabra hueco", "·"));
          fin.forEach(function (x) { linea.appendChild(el("span", "tab-palabra fija", x)); });
          resto.forEach(function (x, k) { if (usadas[k]) return; banco.appendChild(boton(x, "tab-palabra", function () { if (listo) return; puestas.push(k); usadas[k] = 1; dibuja(); })); });
          rev.disabled = puestas.length < resto.length;
        }
        var fila = el("div", "fila-botones");
        var rev = boton("✔️ Revisar", "boton", function () {
          if (listo) return;
          var frase = pre.concat(puestas.map(function (k) { return resto[k]; }), fin).join(" ");
          var ok = norma(frase) === norma(q.x);
          linea.classList.add(ok ? "correcta" : "incorrecta");
          setTimeout(function () { responde(ok ? q.r : -2, ok); }, 500);
        });
        fila.appendChild(boton("↺ Borrar", "boton-claro", function () { if (listo) return; puestas = []; usadas = {}; dibuja(); }));
        fila.appendChild(rev); caja.appendChild(fila);
        dibuja();
      }
      function dibujaOpciones(escucha) {
        if (escucha) {
          caja.appendChild(el("p", "quiz-pregunta", "🎧 Escucha y elige la oración que oíste."));
          var bo = boton("🔊 Escuchar (3)", "boton", function () { if (escuchas >= 3) return; escuchas++; habla(q.x); bo.textContent = "🔊 Escuchar (" + (3 - escuchas) + ")"; bo.disabled = escuchas >= 3; });
          caja.appendChild(bo);
          var leido = false, bl = boton("📖 No puedo oírla: leerla", "boton-claro chico", function () {
            if (listo || leido) return; leido = true; bo.hidden = bl.hidden = true;
            caja.querySelector(".quiz-pregunta").textContent = "📖 Lee y elige la oración que leíste.";
            caja.insertBefore(RAVoz.tapa(q.x, ops, "Lee la oración, ocúltala y elige la misma."), bo);
            caja.querySelector(".voz-tapa button").textContent = "🙈 Ya la leí: ver opciones";
          });
          caja.appendChild(bl);
          setTimeout(function () { if (!caja.isConnected) return; RAVoz.siFalla(bo, bl.onclick); if (!listo && !leido && escuchas === 0) bo.click(); }, 300);
        } else caja.appendChild(el("p", "quiz-pregunta", q.p));
        var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
        q.o.forEach(function (o, k) {
          if (quita.indexOf(k) >= 0) return;
          var b = el("button", "opcion", o); b.type = "button";
          b.onclick = function () { if (listo) return; b.classList.add(k === q.r ? "correcta" : "incorrecta"); setTimeout(function () { responde(k); }, 350); };
          ops.appendChild(b);
        });
      }
      // Reloj
      var total = q.tl * 1000, ini = Date.now();
      if (relojQ) { clearInterval(relojQ); relojQ = null; }
      if (H.calma() && !op.sala) { barra.hidden = true; return; } // sin prisa: solo en partidas de un celular
      relojQ = setInterval(function () {
        var r = Math.max(0, total - (Date.now() - ini)); lleno.style.width = (100 * r / total) + "%";
        if (r <= 0) { clearInterval(relojQ); relojQ = null; if (!listo) responde(-1); }
      }, 200);
    }
    function final() {
      var c = el("div", "fin-juego"); tema(c, m); accionZ.appendChild(c);
      var g = s.rank[0], G = s.j[g];
      c.appendChild(el("p", "trivia-grande", "🏆 ¡Ganó " + G.n + "!"));
      c.appendChild(el("p", "constancia-dato", s.razon + "."));
      var ol = el("ol", "tab-podio");
      s.rank.forEach(function (i) { var J = s.j[i], li = el("li"); li.style.setProperty("--jc", COLORES[J.c]); li.appendChild(peonEl(J.c)); li.appendChild(el("strong", null, " " + J.n)); li.appendChild(el("span", null, " · 🏡 " + propsDe(s, i).length + " · 🧠 " + (J.ok || 0) + " · 🪙 " + J.d + (J.fuera ? " · sin tlacos" : ""))); ol.appendChild(li); });
      c.appendChild(ol);
      var humanos = s.j.filter(function (x) { return !x.cpu; });
      var yoI = op.local ? (humanos.length === 1 ? s.j.indexOf(humanos[0]) : -1) : yoIdx(s);
      var gane = yoI >= 0 && yoI === g, contra = op.local ? s.j.filter(function (x) { return x.cpu; }).length >= 1 : s.j.length >= 3;
      if (gane) { fiesta(); logro("tablero"); }
      if (errores.length && H.cuaderno) H.cuaderno(errores.map(function (q) { return { q: q.p, a: q.o[q.r], e: q.e || "", m: TB(s).materia }; }));
      if (errores.length) { c.appendChild(el("p", "papa-etiqueta", "Para repasar")); var ul = el("ul", "clas-errores"); errores.slice(0, 8).forEach(function (q) { ul.appendChild(el("li", null, q.p + " → " + q.o[q.r] + (q.e ? ". " + q.e : ""))); }); c.appendChild(ul); }
      if (!constHecha && (yoI >= 0 || humanos.length > 1)) {
        constHecha = true;
        var J = yoI >= 0 ? s.j[yoI] : null;
        var res = J ? (gane ? "Ganó" : "Quedó en " + (s.rank.indexOf(yoI) + 1) + ".º lugar") + " con " + propsDe(s, yoI).length + " propiedades y " + (J.ok || 0) + " retos bien" : "Ganó " + G.n + " con " + propsDe(s, g).length + " propiedades";
        if (typeof H.constancia === "function") H.constancia(c, "Raíces en Juego (" + TB(s).nombre + ")", TB(s).materia, res, J ? propsDe(s, yoI).length : 0, { calma: H.calma() && !op.sala, cupon: { id: "tablero", gano: gane && contra, dif: s.nivel === "dificil" } });
      }
      if (gane && !contra) c.appendChild(el("p", "constancia-dato", "El cupón de +5 puntos sale al ganar en difícil contra la computadora o contra 2 personas o más."));
      c.appendChild(boton("🎲 Otra partida", "boton", function () { guarda("tablero-partida", null); location.hash = "tablero"; if (op.local) tablero(); }));
    }
    function vivo() { return raiz.isConnected; }
    function cpuPaso() {
      if (!op.local || !vivo()) return;
      if (timerCpu) { clearTimeout(timerCpu); timerCpu = null; }
      var quien = s.tr && s.j[s.tr.a].cpu ? s.tr.a : actor(s);
      if (quien < 0 || !s.j[quien] || !s.j[quien].cpu) return;
      timerCpu = setTimeout(function () { timerCpu = null; if (!vivo()) return; var a = cpuDecide(s); if (a) op.act(a); }, s.fase === "reto" ? 1600 : 900);
    }
    var rodando = false, saltaK = -1;
    function posVis(k) { return vis && vis[k] != null ? vis[k] : s.j[k].pos; }
    function sinAnim() { var h = document.documentElement; return h.classList.contains("sin-anim") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
    function pintaTodo() {
      pintaCab(); pintaGrid(); pintaTrato(); pintaAccion(); pintaJugadores(); pintaExtra();
      accionZ.classList.remove("tab-anim"); trato.classList.remove("tab-anim");
      dVisto = s.j.map(function (J) { return J.d; });
      cpuPaso();
    }
    function pinta(nuevo, chatDatos) {
      s = nuevo; if (!vivo()) return;
      if (chat) chat.pinta(chatDatos);
      var tot = NN(s), L = arr(s.log), clave = L.join("§");
      var nuevas = logVisto ? L.filter(function (x) { return logVisto.indexOf(x) < 0; }) : [];
      var tiro = nuevas.some(function (x) { return /sacó \d+ \+ \d+/.test(x); });
      logVisto = clave;
      if (!vis || vis.length !== s.j.length) vis = s.j.map(function (J) { return J.pos; });
      if (animT) { clearTimeout(animT); animT = null; }
      var mueve = s.j.some(function (J, k) { return !J.fuera && vis[k] !== J.pos; });
      if (sinAnim() || (!mueve && !tiro)) { vis = s.j.map(function (J) { return J.pos; }); animando = false; rodando = false; return pintaTodo(); }
      // Mientras se anima, los botones se apagan y la computadora espera.
      if (timerCpu) { clearTimeout(timerCpu); timerCpu = null; }
      animando = true; accionZ.classList.add("tab-anim"); trato.classList.add("tab-anim");
      var vueltas = tiro ? 8 : 0;
      function rueda() {
        if (!vivo()) return;
        if (vueltas > 0) { rodando = true; vueltas--; pintaGrid(); animT = setTimeout(rueda, 85); return; }
        rodando = false; animT = setTimeout(paso, tiro ? 380 : 0); pintaGrid(); pintaCab();
      }
      function paso() {
        if (!vivo()) return;
        // Un jugador a la vez, casilla por casilla (hacia atrás si retrocede pocas; salto directo si va a la cárcel o muy lejos).
        var k = -1; for (var z = 0; z < s.j.length; z++) { var o = (s.t + z) % s.j.length; if (!s.j[o].fuera && vis[o] !== s.j[o].pos) { k = o; break; } }
        if (k < 0) { animando = false; saltaK = -1; return pintaTodo(); }
        var meta = s.j[k].pos, ade = (meta - vis[k] + tot) % tot, atr = (vis[k] - meta + tot) % tot;
        var carcel = meta === lugar(s, "sequia") && ade > 12;
        saltaK = k;
        if (carcel || Math.min(ade, atr) > 12) vis[k] = meta;
        else vis[k] = ade <= 12 ? (vis[k] + 1) % tot : (vis[k] - 1 + tot) % tot;
        pintaGrid();
        animT = setTimeout(paso, vis[k] === meta ? 350 : 190);
      }
      pintaCab(); rueda();
    }
    return { pinta: pinta, vivo: vivo };
  }

  function pronunciaOk(alts, x, nivel) {
    function pal(t) { return String(t).toLowerCase().replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean); }
    var meta = pal(x), um = { facil: 0.6, medio: 0.7, dificil: 0.8 }[nivel] || 0.7;
    return alts.some(function (a) { var w = pal(a), n = 0; meta.forEach(function (m) { var k = w.indexOf(m); if (k >= 0) { n++; w.splice(k, 1); } }); return n / meta.length >= um; });
  }

  // Chat de la sala (60 letras, sin enlaces ni groserías, como en el Pictionary).
  function chatSala(raiz, op) {
    var limpiaChat = H.limpiaChat || function (t) { return String(t || "").slice(0, 60); };
    var caja = el("div", "dib-chat tab-chat"); raiz.appendChild(caja);
    var cab = el("div", "dib-chat-cab"); cab.appendChild(el("p", "papa-etiqueta", "💬 Chat para negociar")); caja.appendChild(cab);
    var lista = el("div", "dib-feed dib-lista"); caja.appendChild(lista);
    var f = el("form", "tab-chat-form"), inp = el("input"), b = el("button", "boton chico", "Enviar"); b.type = "submit";
    inp.maxLength = 60; inp.placeholder = "Escribe un mensaje"; inp.autocomplete = "off"; f.appendChild(inp); f.appendChild(b); caja.appendChild(f);
    var nombre = miNombre() || "Jugador", firma = "";
    f.onsubmit = function (e) { e.preventDefault(); var t = inp.value.trim(); if (!t) return; inp.value = ""; op.nube.poner("chat/" + Date.now().toString(36) + op.yo.slice(0, 4), { n: nombre.slice(0, 16), x: limpiaChat(t) }); };
    return {
      pinta: function (ch) {
        ch = ch || {};
        var ks = Object.keys(ch).sort().slice(-30), fi = ks.join();
        if (fi === firma) return; firma = fi;
        var abajo = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 40;
        lista.innerHTML = "";
        if (!ks.length) lista.appendChild(el("p", "vacio", "Aún no hay mensajes. Aquí pueden ponerse de acuerdo para cambiar casillas."));
        ks.forEach(function (k) { var it = ch[k], p = el("p", k.slice(-4) === op.yo.slice(0, 4) ? "mio" : null); p.appendChild(el("strong", null, it.n + ": ")); p.appendChild(document.createTextNode(limpiaChat(it.x))); lista.appendChild(p); });
        if (abajo || ks.length <= 3) lista.scrollTop = lista.scrollHeight;
      }
    };
  }

  var MAT_TAB = { "Ecología y medio ambiente": "eco", "Desarrollo Sustentable": "sus", "Inglés": "ing", "Química": "eco" };
  H.juegos.tablero = tablero;
  if (H.fijaMateria) H.fijaMateria.tablero = function (n) { st.tb = MAT_TAB[n] || st.tb; };
  if (H.fijaNivel) H.fijaNivel.tablero = function (n) { st.nivel = n; };
  // Para las pruebas automáticas.
  window.RATablero = { accion: accion, nuevoJuego: nuevoJuego, cpuDecide: cpuDecide, norm: norm, actor: actor, LAYOUT: LAYOUT, casillas: function (id) { return casillas(tabPor(id)); }, RETOS: RETOS, VENTAJAS: VENTAJAS, DESVENTAJAS: DESVENTAJAS };
};
