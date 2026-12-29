// Conversa en equipo (#conversa): los alumnos hablan en inglés por turnos y cada línea dicha recibe un puntaje.
// Dos tipos de actividad:
//   · Conversación: una situación de contenido/situaciones.yaml (la misma de situaciones.html). Un alumno hace
//     de la otra persona (lee su línea) y otro responde (elige qué decir y lo dice). Con 2 vueltas cambian papeles.
//   · Ronda de pronunciación: las frases de un capítulo del libro o de un grupo de «sonidos difíciles» (muro.yaml),
//     una por turno.
// Dos formas de jugar:
//   · Cada quien en su celular: sala salas/<CÓDIGO> con tipo "conversa" (2 a 4 alumnos). Cada celular escucha
//     solo a su dueño cuando le toca.
//   · Un celular para el equipo: se pasa el celular (2 a 4 nombres); todo vive en la memoria del teléfono.
// El puntaje de cada línea sale del reconocimiento de voz del navegador (RAMuro.califica, palabra por palabra).
// Si el celular no reconoce voz, el equipo califica la línea y se marca «sin voz» (sv) para que el docente lo sepa.
// Con registro de clase: el avance va en vivo a clases/<C>/alumnos/<uid>/cv y al terminar cada alumno manda su
// constancia con cv = { sa, ti, eq, pe, l, sv }; clase.html lo junta en «Conversaciones en equipo».
// Sala: { tipo, cr, t, ts, estado: espera|juego|fin, c: { k: dialogo|ronda, id, ay: opciones|pista|libre, vu },
//         j: { uid: { n, t } }, o: [uids], vu, kv, k, paso, fa: p|y, int, fb, h: [ líneas ] }
// Línea: { q (uid), r: p (otra persona) | y (responde) | f (frase), tx (lo que debía decir), oi (lo que se oyó),
//          p (%), ok (calidad de la respuesta 2|1|0), sv (sin voz), sk (saltada), me (mejor respuesta) }
window.RAJuegosConversa = function (H) {
  var D = H.D, el = H.el, panel = H.panel, lee = H.lee, guarda = H.guarda;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var LIBRO = D.libro || [], SONIDOS = D.muro || [];
  var SITS = null, TEMAS = [], COMPLETAS = {}, pendAzar = null, quitar = null, rec = null;
  var NIVELES = ["A1", "A2", "B1", "B2", "C1", "C2"];
  var AYUDAS = [["opciones", "Con opciones", "ve 3 respuestas y dice una"], ["pista", "Con pista", "ve la idea en español"], ["libre", "Sin ayuda", "responde lo que se le ocurra"]];
  var cfg = lee("conversa-cfg", null) || { k: "dialogo", id: "", ay: "opciones", vu: 2 };
  var nombresUno = lee("conversa-nombres", null) || ["", ""];

  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function lista(h) { if (!h) return []; if (Array.isArray(h)) return h.filter(Boolean); return Object.keys(h).sort(function (a, b) { return a - b; }).map(function (k) { return h[k]; }); }
  function miNombre() { var c = lee("cuenta", null); if (c && c.n) return c.n; var k = lee("clase", null); return (k && k.n) || lee("cartas-nombre", ""); }
  function codigo4() { var A = "ABCDEFGHJKLMNPQRSTUVWXYZ", c = ""; for (var i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)]; return c; }
  function claseActiva() { var c = lee("clase", null); return c && Date.now() - c.t < 8 * 36e5 ? c : null; }
  // Se puede hablar al micrófono: el navegador reconoce voz, dio permiso y el alumno no eligió hacerlo sin él.
  function conMic() { return !RAVoz.sinMic(); }
  function para() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } if (window.speechSynthesis) speechSynthesis.cancel(); }
  function salir() { para(); if (quitar) { quitar(); quitar = null; } }
  function vaHash(h) { if (location.hash === "#" + h) H.juegos.conversa(h.split("/")[1]); else location.hash = h; }
  function oir(texto, lento) { if (H.dice) H.dice(texto, lento ? 0.65 : 0.9); }
  function estrellas(p) { var e = p >= 85 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0; return "★★★".slice(0, e) + "☆☆☆".slice(0, 3 - e); }

  // ---------- Contenido ----------
  function cargaSits(cb) {
    if (SITS) return cb(SITS);
    if (!D.situaciones) { SITS = []; return cb(SITS); }
    // Índice de las 300 situaciones (dialogos/indice.json); cada diálogo completo se baja al usarlo (asegura).
    fetch((window.RA_BASE || "") + D.situaciones).then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) {
        SITS = (d && d.lista) || []; TEMAS = (d && d.temas) || [];
        if (pendAzar) { cfg.id = alAzar(pendAzar.t, cfg.id); pendAzar = null; guarda("conversa-cfg", cfg); }
        cb(SITS);
      }).catch(function () { cb(null); });
  }
  function meta(id) { return (SITS || []).filter(function (s) { return s.id === id; })[0] || null; }
  function sitPor(id) { return COMPLETAS[id] || meta(id); }
  function asegura(id, cb) {
    var m = meta(id);
    if (COMPLETAS[id] || !m) return cb(COMPLETAS[id] || null);
    fetch((window.RA_BASE || "") + "dialogos/" + encodeURIComponent(id) + ".json?v=" + (m.v || "")).then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) { COMPLETAS[id] = d; cb(d); }).catch(function () { cb(null); });
  }
  function delTema(tema) { return (SITS || []).filter(function (s) { return !tema || s.tema === tema; }); }
  function alAzar(tema, sin) { var l = delTema(tema).filter(function (s) { return s.id !== sin; }); if (!l.length) l = delTema(tema); return l.length ? l[Math.floor(Math.random() * l.length)].id : ""; }
  function conjunto(id) {
    var m = /^cap-(\d+)$/.exec(id || "");
    if (m) { var c = LIBRO.filter(function (x) { return x.n === +m[1]; })[0]; return c ? { titulo: "📖 Cap. " + c.n + " · " + c.titulo, frases: (c.oraciones || []).map(function (o) { return [o[0], o[1] || ""]; }) } : null; }
    var s = SONIDOS.filter(function (x) { return x.id === id; })[0];
    return s ? { titulo: s.emoji + " " + s.titulo, frases: s.frases || [], ayuda: s.ayuda } : null;
  }
  function titulo(c) {
    if (c.k === "ronda") { var cj = conjunto(c.id); return cj ? "Ronda: " + cj.titulo : "Ronda de pronunciación"; }
    var s = sitPor(c.id); return s ? s.emoji + " " + s.titulo + " (" + s.nivel + ")" : "Conversación";
  }
  function valida(c) { return c.k === "ronda" ? !!conjunto(c.id) : !!sitPor(c.id); }
  function totalRonda(c, n) { var cj = conjunto(c.id); return cj ? Math.ceil(cj.frases.length / n) * n : 0; }
  // Cuántas líneas tiene, más o menos, la actividad (para la barra de avance del docente).
  function totalAprox(s) {
    if (s.c.k === "ronda") return totalRonda(s.c, s.o.length);
    var sit = sitPor(s.c.id); if (!sit || !sit.pasos) return 0;
    var n = 0; sit.pasos.forEach(function (p) { n += p.op ? 2 : 1; });
    return n * (s.c.vu || 1);
  }

  // ---------- Motor: qué línea toca y cómo avanza ----------
  function quienHabla(s) { var n = s.o.length; return s.o[((s.kv || 0) + (s.vu || 0)) % n]; }
  function lineaActual(s) {
    if (s.estado !== "juego") return null;
    var q = quienHabla(s);
    if (s.c.k === "ronda") {
      var cj = conjunto(s.c.id); if (!cj || (s.k || 0) >= totalRonda(s.c, s.o.length)) return null;
      var f = cj.frases[(s.k || 0) % cj.frases.length];
      return { rol: "f", tx: f[0], es: f[1], q: q, ayuda: cj.ayuda };
    }
    var sit = sitPor(s.c.id), p = sit && sit.pasos && sit.pasos[s.paso || 0];
    if (!p) return null;
    if (s.fa === "y") return { rol: "y", paso: p, q: q };
    return { rol: "p", tx: p.di, es: p.es, paso: p, q: q, cierre: !p.op };
  }
  // Papel de cada alumno en la vuelta actual (solo en conversación con 2 jugadores los papeles son fijos por vuelta).
  function papel(s, uid) {
    if (s.c.k !== "dialogo") return "";
    var sit = sitPor(s.c.id); if (!sit || !sit.persona) return "";
    var n = s.o.length, i = s.o.indexOf(uid); if (i < 0) return "";
    if (n === 2) return (i + (s.vu || 0)) % 2 === 0 ? sit.persona.emoji + " " + sit.persona.nombre : "🙋 Responde";
    return "Turnos rotan";
  }
  function finVuelta(s) {
    if ((s.vu || 0) + 1 < (s.c.vu || 1)) { s.vu = (s.vu || 0) + 1; s.paso = 0; s.fa = "p"; s.kv = 0; }
    else s.estado = "fin";
  }
  function avanza(s, reg) {
    var h = lista(s.h); h.push(reg); s.h = h;
    s.k = (s.k || 0) + 1; s.kv = (s.kv || 0) + 1; s.int = 0; s.fb = null; s.ts = Date.now();
    if (s.c.k === "ronda") { if (s.k >= totalRonda(s.c, s.o.length)) s.estado = "fin"; return s; }
    var sit = sitPor(s.c.id), p = sit.pasos[s.paso || 0];
    if (reg.r === "p") { if (p.op) s.fa = "y"; else finVuelta(s); }
    else {
      var ids = {}; sit.pasos.forEach(function (x, i) { if (x.id) ids[x.id] = i; });
      s.paso = reg.va && ids[reg.va] != null ? ids[reg.va] : (s.paso || 0) + 1; s.fa = "p";
      if (!sit.pasos[s.paso]) finVuelta(s);
    }
    return s;
  }
  function limpio(reg) { var o = {}; Object.keys(reg).forEach(function (k) { if (reg[k] != null && reg[k] !== "") o[k] = reg[k]; }); return o; }
  // Puntaje de cada alumno y del equipo.
  function cuentas(s) {
    var por = {}, todas = lista(s.h), suma = 0;
    s.o.forEach(function (u) { por[u] = { n: (s.j[u] || {}).n || "?", l: 0, s: 0, sv: 0 }; });
    todas.forEach(function (x) { var a = por[x.q]; if (!a) return; a.l++; a.s += x.p || 0; if (x.sv) a.sv++; suma += x.p || 0; });
    s.o.forEach(function (u) { var a = por[u]; a.p = a.l ? Math.round(a.s / a.l) : 0; });
    return { por: por, equipo: todas.length ? Math.round(suma / todas.length) : 0, lineas: todas.length };
  }

  // ---------- Calificación ----------
  function califica(texto, alts) {
    if (window.RAMuro) { var c = window.RAMuro.califica(texto, alts); return { pct: c.r.pct, oido: c.r.oido, ok: c.r.ok, meta: c.meta }; }
    var a = String(texto).toLowerCase().split(/\W+/).filter(Boolean), b = String(alts[0] || "").toLowerCase().split(/\W+/);
    var bien = a.filter(function (w) { return b.indexOf(w) >= 0; }).length;
    return { pct: a.length ? Math.round(bien * 100 / a.length) : 0, oido: alts[0] || "", ok: a.map(function (w) { return b.indexOf(w) >= 0; }), meta: a };
  }
  // La opción más parecida a lo que se dijo (con sus otras formas válidas).
  function mejorOpcion(ops, alts) {
    var mej = null;
    ops.forEach(function (o) {
      [o.t].concat(o.tambien || []).forEach(function (forma) {
        var c = califica(forma, alts);
        if (!mej || c.pct > mej.c.pct) mej = { o: o, c: c, forma: forma };
      });
    });
    return mej;
  }
  function escucha(alFinal) {
    para();
    var r = new SR(), alts = [], err = null; rec = r;
    r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 5; r.continuous = false;
    r.onresult = function (e) { for (var i = 0; i < e.results.length; i++) for (var k = 0; k < e.results[i].length; k++) alts.push(e.results[i][k].transcript); };
    r.onerror = function (e) { err = e.error; };
    r.onend = function () { if (rec === r) rec = null; alFinal(alts, err); };
    try { r.start(); } catch (e) { rec = null; alFinal([], "start"); }
  }
  function errorMic(err) {
    return RAVoz.errorMic(err);
  }

  // ---------- Pantalla principal ----------
  function conversa(arg) {
    salir();
    H.cabecera("👥 Conversa en equipo", "Hablen en inglés por turnos: cada línea que dicen recibe un puntaje. Si entraron con el código de la clase, su maestro ve el avance y el resultado.");
    var caja = el("div", "conv-eq mpron"); panel.appendChild(caja);
    caja.appendChild(el("p", null, "Cargando las conversaciones…"));
    cargaSits(function (ok) {
      if (!caja.isConnected) return;
      caja.innerHTML = "";
      if (!ok) { caja.appendChild(el("p", "quiz-explica mal", "No se pudieron cargar las conversaciones. Revisa tu internet.")); return; }
      var a = String(arg || "");
      if (/^sit-/.test(a) && sitPor(a.slice(4))) { cfg.k = "dialogo"; cfg.id = a.slice(4); guarda("conversa-cfg", cfg); a = ""; }
      var cod = a.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
      if (cod.length === 4 && H.conectar) {
        caja.appendChild(el("p", null, "Conectando con la sala " + cod + "…"));
        H.conectar().then(function (N) {
          return N.sala(cod).leer().then(function (s) {
            if (s && s.tipo === "conversa" && s.j && s.j[N.uid]) enSala(caja, N, cod);
            else { caja.innerHTML = ""; inicio(caja, cod); }
          });
        }).catch(function () { caja.innerHTML = ""; inicio(caja, cod); });
      } else inicio(caja, "");
    });
  }

  function inicio(caja, cod) {
    if (SR) caja.appendChild(el("p", "nota-reco", "El micrófono necesita permiso y casi siempre internet. Si no lo pueden usar, el equipo califica cada línea y queda marcada «sin voz»."));
    else caja.appendChild(el("p", "aviso", "Este navegador no reconoce la voz: tu equipo calificará lo que digas y tu maestro lo verá marcado como «sin voz». Para el puntaje automático usen Google Chrome."));
    caja.appendChild(el("p", "papa-etiqueta", "Tu nombre"));
    var inN = el("input"); inN.maxLength = 30; inN.placeholder = "Nombre y apellido"; inN.value = miNombre(); inN.autocomplete = "off";
    caja.appendChild(inN);

    var cl = claseActiva();
    caja.appendChild(el("p", "nota-reco", cl ? "🏫 Estás en la clase " + cl.c + ": tu maestro verá el avance y tu puntaje." : "Si tu maestro les dio un código de clase, entren primero con «🏫 ¿Estás en clase?» en el menú de Juegos para que vea su puntaje."));

    var dos = el("div", "conv-eq-dos"); caja.appendChild(dos);
    // Cada quien en su celular
    var a = el("section", "conv-eq-op"); dos.appendChild(a);
    a.appendChild(el("h3", null, "📱 Cada quien en su celular"));
    a.appendChild(el("p", "nota-reco", "De 2 a 4. Uno crea la sala y los demás entran con el código. Cada celular escucha a su dueño cuando le toca."));
    var msg = el("p", "quiz-explica");
    a.appendChild(boton("➕ Crear sala", "boton", function () {
      var n = inN.value.trim(); if (!n) return inN.focus();
      if (!H.conectar || !H.hayNube()) { msg.textContent = "Muy pronto: falta conectar la base de datos de las salas."; msg.className = "quiz-explica mal"; return; }
      guarda("cartas-nombre", n);
      var c = codigo4(), c0 = Object.assign({}, cfg); if (!valida(c0)) { c0.k = "dialogo"; c0.id = (SITS[0] || {}).id || ""; }
      H.conectar().then(function (N) {
        var j = {}; j[N.uid] = { n: n, t: Date.now() };
        return N.sala(c).crear({ tipo: "conversa", cr: N.uid, t: Date.now(), ts: Date.now(), estado: "espera", c: c0, j: j });
      }).then(function () { vaHash("conversa/" + c); }).catch(function () { msg.textContent = "No se pudo crear la sala. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    }));
    var f = el("form", "trivia-entrar"), inC = el("input"), b = boton("Entrar", "boton"); b.type = "submit";
    inC.maxLength = 4; inC.placeholder = "Código"; inC.className = "trivia-cod"; inC.autocomplete = "off"; inC.setAttribute("autocapitalize", "characters"); if (cod) inC.value = cod;
    f.appendChild(inC); f.appendChild(b); a.appendChild(el("p", "papa-etiqueta", "Entrar a la sala de mi equipo")); a.appendChild(f); a.appendChild(msg);
    f.onsubmit = function (e) {
      e.preventDefault();
      var n = inN.value.trim(), c = inC.value.toUpperCase().replace(/[^A-Z]/g, "");
      if (!n) return inN.focus(); if (c.length !== 4) return inC.focus();
      if (!H.conectar || !H.hayNube()) { msg.textContent = "Muy pronto: falta conectar la base de datos de las salas."; msg.className = "quiz-explica mal"; return; }
      b.disabled = true; guarda("cartas-nombre", n); msg.textContent = "Buscando la sala…"; msg.className = "quiz-explica";
      H.conectar().then(function (N) {
        var sala = N.sala(c);
        return sala.leer().then(function (s) {
          if (!s || s.tipo !== "conversa") throw new Error("No encontré una sala de conversación con el código " + c + ".");
          if (s.j && s.j[N.uid]) return vaHash("conversa/" + c);
          if (s.estado !== "espera") throw new Error("Esa sala ya empezó. Pídeles que la vuelvan a abrir al terminar.");
          if (Object.keys(s.j || {}).length >= 4) throw new Error("Esa sala ya tiene 4 alumnos.");
          return sala.transaccion(function (x) {
            if (!x.j) x.j = {};
            if (x.estado !== "espera" || Object.keys(x.j).length >= 4) return;
            x.j[N.uid] = { n: n, t: Date.now() }; x.ts = Date.now(); return x;
          }).then(function (ok) { if (!ok) throw new Error("No se pudo entrar a la sala " + c + "."); vaHash("conversa/" + c); });
        });
      }).catch(function (err) { b.disabled = false; msg.textContent = err && /sala/i.test(err.message || "") ? err.message : "No se pudo conectar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    };

    // Un celular para todos
    var u = el("section", "conv-eq-op"); dos.appendChild(u);
    u.appendChild(el("h3", null, "🤝 Un celular para el equipo"));
    u.appendChild(el("p", "nota-reco", "De 2 a 4. Se pasan el celular cuando a cada quien le toca hablar."));
    var nombres = el("div", "conv-eq-nombres"); u.appendChild(nombres);
    function pintaNombres() {
      nombres.innerHTML = "";
      nombresUno.forEach(function (v, i) {
        var fila = el("div", "conv-eq-nfila"), inp = el("input"); inp.maxLength = 30; inp.placeholder = "Alumno " + (i + 1); inp.value = v; inp.autocomplete = "off";
        if (i === 0 && !v) inp.value = inN.value;
        inp.oninput = function () { nombresUno[i] = inp.value; };
        fila.appendChild(inp);
        if (nombresUno.length > 2) fila.appendChild(boton("✕", "boton-claro chico", function () { nombresUno.splice(i, 1); pintaNombres(); }));
        nombres.appendChild(fila);
      });
      if (nombresUno.length < 4) nombres.appendChild(boton("+ Otro alumno", "boton-claro chico", function () { nombresUno.push(""); pintaNombres(); }));
    }
    pintaNombres();
    var cfgUno = el("div"); u.appendChild(cfgUno);
    formConfig(cfgUno, cfg, function (c) { cfg = c; guarda("conversa-cfg", cfg); });
    var msgU = el("p", "quiz-explica");
    u.appendChild(boton("▶ Empezar", "boton", function () {
      var ns = nombresUno.map(function (x) { return String(x || "").trim(); }).filter(Boolean);
      if (ns.length < 2) { msgU.textContent = "Escriban al menos 2 nombres."; msgU.className = "quiz-explica mal"; return; }
      if (!valida(cfg)) { msgU.textContent = "Elijan una conversación o una ronda."; msgU.className = "quiz-explica mal"; return; }
      guarda("conversa-nombres", nombresUno);
      unCelular(caja, ns);
    }));
    u.appendChild(msgU);
  }

  // Elegir la actividad: conversación (situación, ayuda, vueltas) o ronda (capítulo o sonido).
  function formConfig(cont, c0, alCambiar, soloVer) {
    var c = Object.assign({}, c0);
    function cambia() { alCambiar(Object.assign({}, c)); pinta(); }
    function pinta() {
      cont.innerHTML = "";
      if (soloVer) {
        cont.appendChild(el("p", "conv-eq-elegida", titulo(c)));
        if (c.k === "dialogo") cont.appendChild(el("p", "nota-reco", "Ayuda: " + (AYUDAS.filter(function (a) { return a[0] === c.ay; })[0] || AYUDAS[0])[1] + " · " + (c.vu === 2 ? "2 vueltas (cambian papeles)" : "1 vuelta")));
        return;
      }
      var tipos = el("div", "chips");
      [["dialogo", "💬 Conversación"], ["ronda", "🎤 Ronda de pronunciación"]].forEach(function (t) {
        tipos.appendChild(boton(t[1], "chip" + (c.k === t[0] ? " activo" : ""), function () {
          if (c.k === t[0]) return; c.k = t[0];
          c.id = t[0] === "dialogo" ? ((delTema(c.tema)[0] || SITS[0] || {}).id || "") : (LIBRO[0] ? "cap-" + LIBRO[0].n : (SONIDOS[0] || {}).id || "");
          cambia();
        }));
      });
      cont.appendChild(tipos);
      var sel = el("select", "conv-eq-sel"); sel.setAttribute("aria-label", c.k === "dialogo" ? "Conversación" : "Frases");
      if (c.k === "dialogo") {
        // Temática: filtra la lista; 🎲 elige una al azar de esa temática (o de todas).
        if (TEMAS.length) {
          var filaT = el("div", "conv-eq-temas");
          var st = el("select", "conv-eq-sel"); st.setAttribute("aria-label", "Temática");
          var o0 = el("option", null, "Todas las temáticas (" + SITS.length + ")"); o0.value = ""; st.appendChild(o0);
          TEMAS.forEach(function (x) { var o = el("option", null, x.emoji + " " + x.nombre + " (" + delTema(x.id).length + ")"); o.value = x.id; st.appendChild(o); });
          st.value = c.tema || "";
          st.onchange = function () { c.tema = st.value; var m = meta(c.id); if (c.tema && (!m || m.tema !== c.tema)) c.id = (delTema(c.tema)[0] || {}).id || ""; cambia(); };
          filaT.appendChild(st);
          filaT.appendChild(boton("🎲 Al azar", "boton-claro chico", function () { c.id = alAzar(c.tema, c.id); cambia(); }));
          cont.appendChild(filaT);
        }
        NIVELES.forEach(function (nv) {
          var propias = delTema(c.tema).filter(function (s) { return s.nivel === nv; }); if (!propias.length) return;
          var og = el("optgroup"); og.label = "Nivel " + nv;
          propias.forEach(function (s) { var o = el("option", null, s.emoji + " " + s.titulo); o.value = s.id; og.appendChild(o); });
          sel.appendChild(og);
        });
      } else {
        var og1 = el("optgroup"); og1.label = "Libro de inglés";
        LIBRO.forEach(function (x) { var o = el("option", null, "Cap. " + x.n + " · " + x.titulo + " (" + x.nivel + ")"); o.value = "cap-" + x.n; og1.appendChild(o); });
        var og2 = el("optgroup"); og2.label = "Sonidos difíciles";
        SONIDOS.forEach(function (x) { var o = el("option", null, x.emoji + " " + x.titulo); o.value = x.id; og2.appendChild(o); });
        if (LIBRO.length) sel.appendChild(og1); if (SONIDOS.length) sel.appendChild(og2);
      }
      if (!valida(c)) { c.id = sel.options.length ? sel.options[0].value : ""; alCambiar(Object.assign({}, c)); }
      sel.value = c.id;
      sel.onchange = function () { c.id = sel.value; cambia(); };
      cont.appendChild(sel);
      if (c.k === "dialogo") {
        var sit = sitPor(c.id);
        if (sit) cont.appendChild(el("p", "nota-reco", sit.lugar + ". " + sit.meta));
        var ay = el("div", "chips");
        AYUDAS.forEach(function (a) { var b = boton(a[1], "chip" + (c.ay === a[0] ? " activo" : ""), function () { c.ay = a[0]; cambia(); }); b.title = "Quien responde " + a[2]; ay.appendChild(b); });
        cont.appendChild(el("p", "papa-etiqueta", "Ayuda para responder")); cont.appendChild(ay);
        var vu = el("div", "chips");
        [[1, "1 vuelta"], [2, "2 vueltas (cambian papeles)"]].forEach(function (v) { vu.appendChild(boton(v[1], "chip" + ((c.vu || 1) === v[0] ? " activo" : ""), function () { c.vu = v[0]; cambia(); })); });
        cont.appendChild(vu);
      } else {
        cont.appendChild(el("p", "nota-reco", "Cada quien lee una frase por turno; todos leen las mismas veces."));
      }
    }
    pinta();
  }

  // ---------- Un celular para el equipo ----------
  function unCelular(caja, nombres) {
    var j = {}, o = [];
    nombres.forEach(function (n, i) { var u = "p" + i; j[u] = { n: n, t: i }; o.push(u); });
    var s = { tipo: "conversa", estado: "juego", c: Object.assign({}, cfg), j: j, o: o, vu: 0, kv: 0, k: 0, paso: 0, fa: "p", int: 0, h: [], t: Date.now(), ts: Date.now(), sa: "U" + codigo4() };
    var oyentes = [];
    var motor = {
      uno: true, yo: null, cod: s.sa,
      tx: function (fn) { var r = fn(JSON.parse(JSON.stringify(s))); if (r) { s = r; setTimeout(function () { oyentes.forEach(function (cb) { cb(s); }); }); } return Promise.resolve(!!r); }
    };
    jugar(caja, motor, function (cb) { oyentes.push(cb); cb(s); return function () { oyentes = []; }; });
  }

  // ---------- Sala: cada quien en su celular ----------
  function enSala(caja, N, cod) {
    var sala = N.sala(cod);
    var motor = { uno: false, yo: N.uid, cod: cod, tx: function (fn) { return sala.transaccion(function (x) { return fn(x); }); } };
    jugar(caja, motor, function (cb) { return sala.escuchar(cb); });
  }

  // ---------- El juego (igual para sala y para un celular) ----------
  function jugar(caja, motor, suscribe) {
    var s = null, vista = "", clavePend = "", pend = null, reportado = -1, finHecho = false;
    caja.innerHTML = "";
    var cab = el("div", "conv-eq-cab"), jug = el("div", "conv-eq-jug"), chat = el("div", "conv-eq-chat"), zona = el("div", "conv-eq-zona");
    caja.appendChild(cab); caja.appendChild(jug); caja.appendChild(chat); caja.appendChild(zona);
    var cargando = "";
    quitar = suscribe(function (v) {
      if (!caja.isConnected) return salir(); if (!v) return; s = v; s.o = lista(s.o);
      // La conversación completa se baja una vez; mientras tanto no se pinta el turno.
      if (s.estado !== "espera" && s.c && s.c.k === "dialogo" && !COMPLETAS[s.c.id]) {
        var id = s.c.id; if (cargando === id) return; cargando = id;
        zona.innerHTML = ""; zona.appendChild(el("p", "nota-reco", "Cargando la conversación…"));
        return asegura(id, function (d) {
          cargando = "";
          if (!caja.isConnected) return;
          if (!d) { zona.innerHTML = ""; zona.appendChild(el("p", "quiz-explica mal", "No se pudo cargar la conversación. Revisa tu internet y vuelve a entrar.")); return; }
          if (s) pinta();
        });
      }
      pinta();
    });
    var reloj = setInterval(function () { if (!caja.isConnected) return clearInterval(reloj); if (s && s.estado === "juego") pintaSalto(); }, 5000);

    function soyYo(uid) { return motor.uno || uid === motor.yo; }
    function nombre(uid) { return (s.j && s.j[uid] || {}).n || "?"; }
    function pinta() {
      if (s.estado === "espera") return lobby();
      cabecera(); jugadores(); transcripcion();
      reportaClase();
      if (s.estado === "fin") return final();
      turno();
    }
    function cabecera() {
      cab.innerHTML = "";
      cab.appendChild(el("p", "conv-eq-titulo", titulo(s.c)));
      if (s.c.k === "dialogo") {
        var sit = sitPor(s.c.id);
        if (sit) {
          var d = el("details", "conv-eq-ficha");
          d.appendChild(el("summary", null, "La situación" + ((s.c.vu || 1) > 1 ? " · vuelta " + ((s.vu || 0) + 1) + " de " + s.c.vu : "")));
          d.appendChild(el("p", null, "🙋 Quien responde: " + sit.papel + " Meta: " + sit.meta));
          d.appendChild(el("p", null, sit.persona.emoji + " Quien hace de " + sit.persona.nombre + " lee lo que dice esa persona."));
          cab.appendChild(d);
        }
      }
      var tot = totalAprox(s), k = s.k || 0;
      var br = el("div", "cuenta-barra conv-eq-barra"), ll = el("span"); ll.style.width = Math.min(100, tot ? Math.round(k * 100 / tot) : 0) + "%"; br.appendChild(ll); cab.appendChild(br);
    }
    function jugadores() {
      jug.innerHTML = "";
      var cu = cuentas(s), q = s.estado === "juego" ? quienHabla(s) : null;
      s.o.forEach(function (u) {
        var a = cu.por[u], d = el("div", "conv-eq-j" + (u === q ? " turno" : "") + (!motor.uno && u === motor.yo ? " yo" : ""));
        d.appendChild(el("strong", null, a.n + (!motor.uno && u === motor.yo ? " (tú)" : "")));
        var pp = papel(s, u); if (pp && s.estado === "juego") d.appendChild(el("small", null, pp));
        d.appendChild(el("span", "conv-eq-pct", a.l ? a.p + " %" : "—"));
        jug.appendChild(d);
      });
      var e = el("div", "conv-eq-j equipo"); e.appendChild(el("strong", null, "Equipo")); e.appendChild(el("span", "conv-eq-pct", cu.lineas ? cu.equipo + " %" : "—")); jug.appendChild(e);
    }
    function transcripcion() {
      var h = lista(s.h);
      if (chat.dataset.n === String(h.length) + ":" + (s.vu || 0)) return;
      chat.dataset.n = String(h.length) + ":" + (s.vu || 0);
      chat.innerHTML = "";
      var sit = s.c.k === "dialogo" ? sitPor(s.c.id) : null;
      h.slice(-12).forEach(function (x) {
        var b = el("div", "conv-eq-burbuja " + (x.r === "y" ? "der" : "izq") + (x.p >= 70 ? " bien" : x.p >= 50 ? " regular" : " baja"));
        var quien = nombre(x.q) + (x.r === "p" && sit ? " como " + sit.persona.nombre : x.r === "y" ? " responde" : "");
        b.appendChild(el("small", null, quien));
        var t = el("p", null, x.r === "y" ? (x.tx || "") : x.tx); t.lang = "en"; b.appendChild(t);
        var pie = (x.sk ? "⏭ Saltada" : x.sv ? "👂 Calificó el equipo · " + x.p + " %" : "🎤 " + x.p + " %") + (x.oi && !x.sv ? " · Se oyó: «" + x.oi + "»" : "");
        b.appendChild(el("span", "conv-eq-pie", pie));
        if (x.me) b.appendChild(el("span", "conv-eq-pie", "Se podía decir: " + x.me));
        chat.appendChild(b);
      });
      if (h.length) chat.scrollTop = chat.scrollHeight;
    }

    // Sala de espera: el que creó la sala elige la actividad y empieza.
    function lobby() {
      cab.innerHTML = ""; jug.innerHTML = ""; chat.innerHTML = ""; chat.dataset.n = "";
      if (vista !== "lobby") { vista = "lobby"; zona.innerHTML = ""; }
      zona.innerHTML = "";
      var host = s.cr === motor.yo, ids = Object.keys(s.j || {}).sort(function (a, b) { return s.j[a].t - s.j[b].t; });
      zona.appendChild(el("p", "papa-etiqueta", "Código de la sala"));
      zona.appendChild(el("p", "trivia-grande", motor.cod));
      zona.appendChild(el("p", "nota-reco", "Los demás entran a Juegos → 👥 Conversa en equipo → «Entrar a la sala de mi equipo» con este código."));
      var ul = el("ul", "conv-eq-lista");
      ids.forEach(function (u) { ul.appendChild(el("li", null, (u === s.cr ? "⭐ " : "👤 ") + s.j[u].n + (u === motor.yo ? " (tú)" : ""))); });
      zona.appendChild(el("p", "papa-etiqueta", ids.length + " de 4 en la sala")); zona.appendChild(ul);
      var cfgCaja = el("div", "conv-eq-cfg"); zona.appendChild(cfgCaja);
      formConfig(cfgCaja, s.c, function (c) { cfg = c; guarda("conversa-cfg", cfg); motor.tx(function (x) { if (x.estado !== "espera") return; x.c = c; return x; }); }, !host);
      if (host) {
        var msg = el("p", "quiz-explica");
        zona.appendChild(boton("▶ Empezar", "boton", function () {
          if (ids.length < 2) { msg.textContent = "Esperen a que entre al menos otra persona."; msg.className = "quiz-explica mal"; return; }
          motor.tx(function (x) {
            if (x.estado !== "espera") return;
            var o = Object.keys(x.j || {}).sort(function (a, b) { return x.j[a].t - x.j[b].t; }).slice(0, 4);
            x.o = o; x.estado = "juego"; x.vu = 0; x.kv = 0; x.k = 0; x.paso = 0; x.fa = "p"; x.int = 0; x.h = null; x.fb = null; x.ts = Date.now(); x.t = Date.now();
            return x;
          });
        }));
        zona.appendChild(msg);
      } else zona.appendChild(el("p", "nota-reco", "⏳ Esperando a que " + ((s.j[s.cr] || {}).n || "quien creó la sala") + " elija y empiece."));
    }

    // Si alguien no contesta (se salió o se quedó sin señal), cualquiera puede saltar su turno después de 40 s.
    function pintaSalto() {
      var vieja = zona.querySelector(".conv-eq-saltar"); if (vieja) vieja.remove();
      if (motor.uno || !s || s.estado !== "juego") return;
      var q = quienHabla(s); if (q === motor.yo || Date.now() - (s.ts || 0) < 40000) return;
      var l = lineaActual(s); if (!l) return;
      var k0 = s.k;
      zona.appendChild(boton("⏭ " + nombre(q) + " no contesta: saltar su turno", "boton-claro chico conv-eq-saltar", function () {
        motor.tx(function (x) { if (x.k !== k0 || x.estado !== "juego") return; var l2 = lineaActual(x); if (!l2) return; var reg = { q: l2.q, r: l2.rol, tx: l2.tx || "", p: 0, sk: 1 }; if (l2.rol === "y") { var m = l2.paso.op.filter(function (o) { return o.ok === 2; })[0] || l2.paso.op[0]; reg.tx = m.t; reg.va = m.va; } return avanza(x, limpio(reg)); });
      }));
    }

    // El turno: si me toca, lo que hay que decir y el micrófono; si no, a quién le toca.
    function turno() {
      var l = lineaActual(s);
      if (!l) return;
      var clave = s.k + ":" + (s.int || 0) + ":" + s.estado;
      if (clave === clavePend && vista === "turno") return pintaSalto();
      clavePend = clave; vista = "turno"; pend = null; para();
      zona.innerHTML = "";
      var sit = s.c.k === "dialogo" ? sitPor(s.c.id) : null;
      var rolTxt = l.rol === "p" ? "hace de " + sit.persona.emoji + " " + sit.persona.nombre : l.rol === "y" ? "responde 🙋" : "lee la frase";
      if (!soyYo(l.q)) {
        zona.appendChild(el("p", "conv-eq-quien", "🎤 Turno de " + nombre(l.q) + ": " + rolTxt));
        if (l.rol !== "y") { var t = el("p", "conv-eq-frase otro", l.tx); t.lang = "en"; zona.appendChild(t); }
        else zona.appendChild(el("p", "nota-reco", "Está pensando qué responder. Escuchen y ayúdenle si se atora."));
        if (s.fb) zona.appendChild(el("p", "quiz-explica mal", "✗ «" + s.fb.tx + "»: " + s.fb.m));
        return pintaSalto();
      }
      zona.appendChild(el("p", "conv-eq-quien yo", motor.uno ? "📲 Pásenle el celular a " + nombre(l.q) + ": " + rolTxt : "🎤 ¡Te toca! Tú " + rolTxt));
      if (l.rol === "y") return responder(l, sit);
      leer(l);
    }

    // Línea con texto fijo (la otra persona o una frase de la ronda).
    function leer(l) {
      var t = el("p", "conv-eq-frase", l.tx); t.lang = "en"; zona.appendChild(t);
      if (l.es) { var d = el("details", "muro-trad"); d.appendChild(el("summary", null, "Ver en español")); d.appendChild(el("p", null, l.es)); zona.appendChild(d); }
      if (l.ayuda) { var a = el("details", "muro-trad"); a.appendChild(el("summary", null, "¿Cómo se hace el sonido?")); a.appendChild(el("p", null, l.ayuda)); zona.appendChild(a); }
      var f = el("div", "fila-botones"); zona.appendChild(f);
      f.appendChild(boton("🔊 Escuchar", "boton-claro", function () { oir(l.tx); }));
      f.appendChild(boton("🐢 Lento", "boton-claro", function () { oir(l.tx, true); }));
      var res = el("div", "conv-eq-res"), intentos = 0, mejor = null;
      if (!conMic()) { zona.appendChild(res); equipoCalifica(res, l, { q: l.q, r: l.rol, tx: l.tx }); return cambiaMic(); }
      var mic = boton("🎤 Decirlo", "boton conv-eq-mic", null);
      zona.appendChild(mic); zona.appendChild(res); cambiaMic();
      mic.onclick = function () {
        mic.disabled = true; mic.textContent = "Escuchando… habla ahora"; mic.classList.add("escuchando");
        escucha(function (alts, err) {
          if (!mic.isConnected) return;
          mic.disabled = false; mic.textContent = "🎤 Otra vez"; mic.classList.remove("escuchando");
          res.innerHTML = "";
          if (!alts.length && RAVoz.negado(err)) return otraVez(errorMic(err));
          if (!alts.length) { res.appendChild(el("p", "quiz-explica mal", errorMic(err))); if (++intentos >= 3) botonesSinVoz(res, l); return; }
          intentos++;
          var c = califica(l.tx, alts);
          if (!mejor || c.pct > mejor.p) mejor = { q: l.q, r: l.rol, tx: l.tx, oi: c.oido, p: c.pct };
          muestraCal(res, c);
          var fila = el("div", "fila-botones"); res.appendChild(fila);
          fila.appendChild(boton("✓ Seguir" + (intentos > 1 ? " (cuenta tu mejor: " + mejor.p + " %)" : ""), "boton", function () { manda(mejor); }));
          if (intentos >= 2) mic.hidden = true;
          else res.appendChild(el("p", "nota-reco", "Puedes intentarlo una vez más; cuenta el mejor."));
        });
      };
    }
    // Vuelve a dibujar el turno (al cambiar entre micrófono y calificación del equipo).
    function otraVez(aviso) { para(); clavePend = ""; pinta(); if (aviso) zona.insertBefore(el("p", "aviso", aviso), zona.firstChild); }
    function cambiaMic() { zona.appendChild(RAVoz.botonMic(function () { otraVez(); }, "👂 Sin micrófono: que califique el equipo")); }
    function muestraCal(res, c) {
      res.appendChild(el("p", "muro-pct", estrellas(c.pct) + "  " + c.pct + " %"));
      if (c.meta && c.ok) {
        var pal = el("div", "muro-palabras");
        c.meta.forEach(function (w, j) { pal.appendChild(boton(w, "muro-pal " + (c.ok[j] ? "ok" : "falta"), function () { oir(w, true); })); });
        res.appendChild(pal);
      }
      res.appendChild(el("p", "muro-oido", "Te entendí: “" + c.oido + "”"));
    }
    function botonesSinVoz(res, l) {
      res.appendChild(el("p", "nota-reco", "¿No funciona el micrófono? Díganlo en voz alta y que el equipo califique:"));
      equipoCalifica(res, l, { q: l.q, r: l.rol, tx: l.tx });
    }
    // Sin reconocimiento de voz: el equipo escucha y califica (queda marcado «sin voz»).
    function equipoCalifica(res, l, base) {
      res.appendChild(el("p", "nota-reco", "Dilo en voz alta. Tu equipo escucha y elige cómo te salió:"));
      var fila = el("div", "fila-botones"); res.appendChild(fila);
      [["😀 Muy bien", 90], ["🙂 Bien", 70], ["😕 Hay que practicar", 40]].forEach(function (o) {
        fila.appendChild(boton(o[0], "boton-claro", function () { var r = Object.assign({}, base, { p: o[1], sv: 1 }); manda(r); }));
      });
    }
    function manda(reg) {
      var k0 = s.k;
      zona.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
      motor.tx(function (x) { if (x.k !== k0 || x.estado !== "juego") return; return avanza(x, limpio(reg)); })
        .then(function (ok) { if (!ok) { clavePend = ""; if (s) pinta(); } })
        .catch(function () { clavePend = ""; H.aviso && H.aviso("No se pudo enviar. Revisa tu internet."); if (s) pinta(); });
    }

    // Responder: elegir qué decir (según la ayuda) y decirlo. La respuesta decide cómo sigue la conversación.
    function responder(l, sit) {
      var p = l.paso, ay = s.c.ay || "opciones", errores = s.int || 0, mejorOk = p.op.filter(function (o) { return o.ok === 2; })[0] || p.op[0];
      var ultima = lista(s.h).slice(-1)[0];
      if (ultima && ultima.r === "p") { var dijo = el("p", "conv-eq-dijo"); dijo.appendChild(document.createTextNode(sit.persona.emoji + " " + sit.persona.nombre + " dijo: ")); var en = el("strong", null, p.di); en.lang = "en"; dijo.appendChild(en); zona.appendChild(dijo); }
      var fo = el("div", "fila-botones"); fo.appendChild(boton("🔊 Volver a oír", "boton-claro chico", function () { oir(p.di); })); zona.appendChild(fo);
      if (s.fb) zona.appendChild(el("p", "quiz-explica mal", "✗ «" + s.fb.tx + "»: " + s.fb.m + " Intenta otra respuesta."));
      if (ay === "pista" || (ay === "libre" && errores)) { var pi = el("p", "conv-eq-pista"); pi.appendChild(el("strong", null, "💡 Idea: ")); pi.appendChild(document.createTextNode(p.pista || "")); zona.appendChild(pi); }
      var mudo = !conMic(), verOps = ay === "opciones" || mudo;
      var ops = el("div", "conv-eq-ops"); zona.appendChild(ops);
      function pintaOps() {
        ops.innerHTML = "";
        // Mismo orden en todos los turnos de esta línea (no depende del azar).
        p.op.slice().sort(function (a, b) { return (a.t.length * 7 + s.k) % 5 - (b.t.length * 7 + s.k) % 5 || (a.t < b.t ? -1 : 1); }).forEach(function (o) {
          var f = el("div", "conv-eq-op-fila");
          var t = el(mudo ? "button" : "p", "conv-eq-opcion", o.t); t.lang = "en";
          if (mudo) { t.type = "button"; t.onclick = function () { elige(o, null); }; }
          f.appendChild(boton("🔊", "conv-eq-oir", function () { oir(o.t); })); f.appendChild(t);
          ops.appendChild(f);
        });
      }
      if (verOps) pintaOps();
      else if (ay !== "opciones") zona.appendChild(boton("👀 Ver opciones (vale menos)", "chip", function (e) { verOps = true; e.currentTarget.remove(); pintaOps(); }));
      var res = el("div", "conv-eq-res"), fallos = 0, intentos = 0, mejor = null;
      if (mudo) { zona.appendChild(el("p", "nota-reco", "Di tu respuesta en voz alta y toca la que dijiste.")); zona.appendChild(res); return cambiaMic(); }
      var mic = boton("🎤 Responder", "boton conv-eq-mic", null);
      zona.appendChild(mic); zona.appendChild(res); cambiaMic();
      mic.onclick = function () {
        mic.disabled = true; mic.textContent = "Escuchando… habla ahora"; mic.classList.add("escuchando");
        escucha(function (alts, err) {
          if (!mic.isConnected) return;
          mic.disabled = false; mic.textContent = "🎤 Otra vez"; mic.classList.remove("escuchando");
          res.innerHTML = "";
          if (!alts.length && RAVoz.negado(err)) return otraVez(errorMic(err));
          if (!alts.length) { res.appendChild(el("p", "quiz-explica mal", errorMic(err))); if (++fallos >= 3) sinVozResp(); return; }
          var m = mejorOpcion(p.op, alts);
          if (!m || m.c.pct < 45) {
            fallos++;
            res.appendChild(el("p", "quiz-explica mal", "Te entendí: «" + alts[0] + "». No es una respuesta que reconozca aquí. Dilo de otra forma" + (verOps ? "." : " o toca «Ver opciones».")));
            if (fallos >= 3) res.appendChild(boton("⏭ Saltar esta línea (0 %)", "boton-claro chico", function () { manda({ q: l.q, r: "y", tx: mejorOk.t, va: mejorOk.va, p: 0, me: mejorOk.t, sk: 1 }); }));
            return;
          }
          elige(m.o, m);
        });
      };
      function sinVozResp() { verOps = true; pintaOps(); ops.querySelectorAll(".conv-eq-opcion").forEach(function (b, i) { b.style.cursor = "pointer"; }); res.appendChild(el("p", "nota-reco", "¿No funciona el micrófono? Di la respuesta en voz alta y que tu equipo califique.")); var f = el("div", "fila-botones"); res.appendChild(f); p.op.filter(function (o) { return o.ok > 0; }).forEach(function (o) { f.appendChild(boton(o.t, "boton-claro", function () { elige(o, null); })); }); }
      // o = opción elegida; m = lo que se oyó (null si se tocó sin voz).
      function elige(o, m) {
        var dicho = m ? m.c.oido : o.t;
        if (o.ok === 0) {
          if (errores + 1 >= 2) return manda({ q: l.q, r: "y", tx: dicho, oi: m ? m.c.oido : null, p: 0, ok: 0, va: mejorOk.va, me: mejorOk.t, sv: m ? null : 1 });
          var k0 = s.k;
          return motor.tx(function (x) { if (x.k !== k0) return; x.int = (x.int || 0) + 1; x.fb = { tx: dicho, m: o.fb || "Esa respuesta no va aquí." }; x.ts = Date.now(); return x; });
        }
        if (!m) { res.innerHTML = ""; return equipoCalifica(res, l, { q: l.q, r: "y", tx: o.t, ok: o.ok, va: o.va }); }
        intentos++;
        var factor = (o.ok === 2 ? 1 : 0.8) * (ay !== "opciones" && verOps ? 0.9 : 1);
        var pct = Math.round(m.c.pct * factor);
        var reg = { q: l.q, r: "y", tx: o.t, oi: m.c.oido, p: pct, ok: o.ok, va: o.va };
        if (o.ok === 1) reg.me = mejorOk.t;
        if (!mejor || reg.p > mejor.p) mejor = reg;
        res.appendChild(el("p", "quiz-explica " + (o.ok === 2 ? "ok" : "regular"), (o.ok === 2 ? "✓ " : "≈ ") + (o.fb || "")));
        muestraCal(res, { pct: pct, oido: m.c.oido, meta: m.c.meta, ok: m.c.ok });
        var fila = el("div", "fila-botones"); res.appendChild(fila);
        fila.appendChild(boton("✓ Seguir" + (intentos > 1 ? " (cuenta tu mejor: " + mejor.p + " %)" : ""), "boton", function () { manda(mejor); }));
        if (intentos >= 2) mic.hidden = true; else res.appendChild(el("p", "nota-reco", "Puedes intentarlo una vez más; cuenta el mejor."));
      }
    }

    // ---------- Avance en vivo para el docente ----------
    function reportaClase() {
      var c = claseActiva(); if (!c || !window.RANube || !window.RANube.clase.progreso) return;
      var marca = (s.k || 0) + (s.estado === "fin" ? 1000 : 0);
      if (marca === reportado) return; reportado = marca;
      var cu = cuentas(s);
      window.RANube.clase.progreso(c.c, { sa: motor.cod, ti: titulo(s.c), eq: s.o.map(nombre).join(", "), i: s.k || 0, tot: totalAprox(s), p: cu.equipo, f: s.estado === "fin" ? 1 : 0, t: Date.now() }).catch(function () {});
    }

    // ---------- Final ----------
    function final() {
      if (vista === "fin") return; vista = "fin"; para();
      zona.innerHTML = "";
      var cu = cuentas(s), cj = el("div", "fin-juego"); zona.appendChild(cj);
      cj.appendChild(el("p", "trivia-grande", (cu.equipo >= 70 ? "🎉 " : "👏 ") + "Equipo: " + cu.equipo + " %"));
      cj.appendChild(el("p", "conv-eq-estrellas", estrellas(cu.equipo)));
      var ul = el("ul", "conv-eq-final");
      s.o.slice().sort(function (a, b) { return cu.por[b].p - cu.por[a].p; }).forEach(function (u) { var a = cu.por[u]; ul.appendChild(el("li", null, a.n + ": " + a.p + " % en " + a.l + " líneas" + (a.sv ? " (" + a.sv + " sin voz)" : ""))); });
      cj.appendChild(ul);
      var flojas = lista(s.h).filter(function (x) { return (x.p || 0) < 70; });
      if (flojas.length) {
        cj.appendChild(el("p", "papa-etiqueta", "Para practicar"));
        var ul2 = el("ul", "conv-eq-final");
        flojas.slice(0, 8).forEach(function (x) { var li = el("li"); li.appendChild(boton("🔊", "conv-eq-oir", function () { oir(x.me || x.tx); })); var t = el("span", null, " " + nombre(x.q) + ": " + (x.me || x.tx) + " (" + (x.p || 0) + " %)"); t.lang = "en"; li.appendChild(t); ul2.appendChild(li); });
        cj.appendChild(ul2);
      }
      if (cu.equipo >= 85 && H.fiesta) H.fiesta();
      if (!finHecho && H.constancia) {
        finHecho = true;
        var nombres = s.o.map(nombre), mios = motor.uno ? s.o : s.o.filter(function (u) { return u === motor.yo; });
        mios.forEach(function (u, i) {
          var a = cu.por[u], otros = nombres.filter(function (n) { return n !== a.n; });
          var res = a.p + " % en " + a.l + " líneas · equipo " + cu.equipo + " % · con " + otros.join(", ") + (a.sv ? " · " + a.sv + " sin voz" : "");
          H.constancia(cj, "Conversa en equipo: " + titulo(s.c), "Inglés", res, a.p, { nombre: a.n, ajeno: motor.uno && i > 0, extra: { cv: { sa: motor.cod, ti: titulo(s.c), eq: nombres, pe: cu.equipo, l: a.l, sv: a.sv } } });
        });
      }
      var f = el("div", "fila-botones"); cj.appendChild(f);
      if (!motor.uno && s.cr === motor.yo) f.appendChild(boton("🔄 Otra con el mismo equipo", "boton", function () { motor.tx(function (x) { x.estado = "espera"; x.h = null; x.fb = null; x.ts = Date.now(); return x; }); }));
      if (motor.uno) f.appendChild(boton("🔄 Otra con el mismo equipo", "boton", function () { H.juegos.conversa(); }));
      f.appendChild(boton("Salir", "boton-claro", function () { location.hash = "conversa"; if (location.hash === "#conversa") H.juegos.conversa(); }));
      if (!motor.uno && s.cr !== motor.yo) f.appendChild(el("p", "nota-reco", "Si quieren otra, " + nombre(s.cr) + " puede volver a abrir la sala."));
    }
  }

  // El docente puede elegir la conversación desde el modo profe (actividad.sit) y el capítulo (actividad.cap).
  // Modo profe: a.sit = id de la situación, "ronda" (con a.cap), "azar" (una al azar de todas) o "tema:<id>"
  // (una al azar de esa temática). Al azar, cada celular/equipo sortea la suya una sola vez por envío (a.t).
  if (H.fijaExtra) H.fijaExtra.conversa = function (a) {
    if (a.sit === "ronda" && a.cap) { cfg.k = "ronda"; cfg.id = "cap-" + a.cap; }
    else if (a.sit === "azar" || /^tema:/.test(a.sit || "")) {
      var tema = a.sit === "azar" ? "" : a.sit.slice(5);
      cfg.k = "dialogo"; cfg.tema = tema;
      if (cfg.az !== a.t) { cfg.az = a.t; if (SITS && SITS.length) cfg.id = alAzar(tema, cfg.id); else pendAzar = { t: tema }; }
    }
    else if (a.sit) { cfg.k = "dialogo"; cfg.id = a.sit; }
    guarda("conversa-cfg", cfg);
  };
  window.addEventListener("hashchange", salir);
  H.juegos.conversa = conversa;
  // Para pruebas.
  window.RAConversa = { avanza: avanza, lineaActual: lineaActual, cuentas: cuentas, mejorOpcion: mejorOpcion, carga: cargaSits, sit: sitPor, asegura: asegura, alAzar: alAzar, cfg: function () { return cfg; } };
};
