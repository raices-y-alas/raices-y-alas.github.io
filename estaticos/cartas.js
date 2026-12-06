// Reacción en cadena: juego de cartas multijugador de Raíces y Alas.
// Cada alumno juega en su celular. La sala vive en Firebase Realtime Database (salas/<CÓDIGO>).
// Con ?local=1 en la dirección usa una sala de prueba en el mismo navegador (para revisar sin internet).
window.RACartas = function (J, arg) {
  var D = J.D, el = J.el, panel = J.panel, MATERIAS = J.MATERIAS;
  var arr = function (x) { return x ? (Array.isArray(x) ? x.filter(function (v) { return v != null; }) : Object.keys(x).map(function (k) { return x[k]; })) : []; };
  var clon = function (o) { return JSON.parse(JSON.stringify(o)); };
  var LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  var MANO = 7, MAX = 8;
  var local = /[?&]local=1/.test(location.search);
  var nombre = J.lee("cartas-nombre", "");

  // ---------- Conexión (Firebase o sala local de prueba) ----------
  function backendLocal() {
    var id = sessionStorage.getItem("ra-cartas-id") || ("l" + Math.random().toString(36).slice(2, 9));
    sessionStorage.setItem("ra-cartas-id", id);
    var canal = new BroadcastChannel("ra-cartas");
    return {
      uid: id,
      sala: function (c) {
        var k = "ra-sala-" + c;
        var leer = function () { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; };
        return {
          leer: function () { return Promise.resolve(leer()); },
          crear: function (s) { localStorage.setItem(k, JSON.stringify(s)); canal.postMessage(c); return Promise.resolve(); },
          escuchar: function (cb) {
            var f = function (e) { if (e.data === c) cb(leer()); };
            canal.addEventListener("message", f); setTimeout(function () { cb(leer()); });
            return function () { canal.removeEventListener("message", f); };
          },
          transaccion: function (fn) {
            var r = fn(leer());
            if (r !== undefined && r !== null) { localStorage.setItem(k, JSON.stringify(r)); canal.postMessage(c); setTimeout(function () { canal.dispatchEvent(new MessageEvent("message", { data: c })); }); }
            return Promise.resolve(r !== undefined && r !== null);
          }
        };
      }
    };
  }
  var conexion = null;
  function conectar() {
    if (conexion) return conexion;
    if (local) return (conexion = Promise.resolve(backendLocal()));
    conexion = new Promise(function (ok, mal) {
      var listo = function () {
        var F = window.RAFirebase;
        var app = F.initializeApp(D.firebase);
        var auth = F.getAuth(app), db = F.getDatabase(app);
        F.signInAnonymously(auth).then(function (c) {
          ok({
            uid: c.user.uid,
            sala: function (cod) {
              var r = F.ref(db, "salas/" + cod);
              return {
                leer: function () { return F.get(r).then(function (x) { return x.val(); }); },
                crear: function (s) { return F.set(r, s); },
                escuchar: function (cb) { return F.onValue(r, function (x) { cb(x.val()); }); },
                transaccion: function (fn) { return F.runTransaction(r, function (s) { if (s === null) return null; return fn(s); }).then(function (x) { return x.committed; }); }
              };
            }
          });
        }).catch(mal);
      };
      if (window.RAFirebase) return listo();
      var sc = document.createElement("script");
      sc.src = "firebase.js"; sc.onload = listo; sc.onerror = function () { mal(new Error("sin conexión")); };
      document.head.appendChild(sc);
    });
    conexion.catch(function () { conexion = null; });
    return conexion;
  }

  // ---------- Cartas ----------
  // "m:t" donde m es la materia (0 a 3) y t es 0-9, S (salta), R (reversa), +2 o ? (pregunta).
  // Comodines: "w:W" (cambia materia) y "w:W4" (cambia materia y el siguiente roba 4).
  function parte(c) { var p = c.split(":"); return { m: p[0] === "w" ? -1 : +p[0], t: p[1] }; }
  function mazoNuevo() {
    var m = [];
    for (var k = 0; k < 4; k++) {
      for (var n = 0; n <= 9; n++) { m.push(k + ":" + n); if (n) m.push(k + ":" + n); }
      ["S", "R", "+2", "?"].forEach(function (t) { m.push(k + ":" + t, k + ":" + t); });
    }
    for (var i = 0; i < 4; i++) m.push("w:W", "w:W4");
    return J.mezcla(m);
  }
  function sePuede(s, c) {
    var a = parte(c), b = parte(s.pila[s.pila.length - 1]);
    return a.m === -1 || a.m === s.color || a.t === b.t;
  }
  var SIMB = { S: "⊘", R: "⇄", "+2": "+2", "?": "?", W: "★", W4: "+4" };
  var NOMBRE_T = { S: "Salta", R: "Reversa", "+2": "Roba 2", "?": "Pregunta", W: "Comodín", W4: "Comodín +4" };
  function carta(c, chica) {
    var a = parte(c), d = el("span", "carta" + (a.m < 0 ? " comodin" : "") + (chica ? " chica" : ""));
    if (a.m >= 0) J.tema(d, MATERIAS[a.m]);
    var s = SIMB[a.t] || a.t;
    d.appendChild(el("span", "carta-esq", s));
    var centro = el("span", "carta-centro");
    if (a.m >= 0 && D.iconos && D.iconos[MATERIAS[a.m].n]) centro.appendChild(J.imagen({ img: D.iconos[MATERIAS[a.m].n] }, "carta-ico"));
    centro.appendChild(el("span", "carta-num", s));
    d.appendChild(centro);
    d.appendChild(el("span", "carta-esq abajo", s));
    d.title = (a.m >= 0 ? MATERIAS[a.m].corto + " " : "") + (NOMBRE_T[a.t] || a.t);
    return d;
  }

  // ---------- Reglas (se aplican dentro de la transacción) ----------
  function norma(s) {
    s.jugadores = arr(s.jugadores); s.mazo = arr(s.mazo); s.pila = arr(s.pila);
    var m = s.manos || {}; s.manos = {};
    s.jugadores.forEach(function (j) { s.manos[j.id] = arr(m[j.id]); });
    return s;
  }
  function roba(s, id, n) {
    for (var i = 0; i < n; i++) {
      if (!s.mazo.length) {
        var tope = s.pila.pop(); s.mazo = J.mezcla(s.pila); s.pila = [tope];
        if (!s.mazo.length) return;
      }
      s.manos[id].push(s.mazo.pop());
    }
  }
  function sig(s, pasos) { var n = s.jugadores.length; return (((s.turno + s.dir * pasos) % n) + n) % n; }
  function nombreDe(s, i) { return s.jugadores[i].n; }
  function aplicar(s, yo, tipo, x) {
    s = norma(s);
    var mi = -1; s.jugadores.forEach(function (j, i) { if (j.id === yo) mi = i; });
    var host = s.host === yo;
    if (tipo === "unir") {
      if (mi >= 0) { s.jugadores[mi].n = x.n; return s; }
      if (s.fase !== "espera" || s.jugadores.length >= MAX) return;
      s.jugadores.push({ id: yo, n: x.n }); return s;
    }
    if (tipo === "salir") {
      if (mi < 0 || s.fase !== "espera") return;
      s.jugadores.splice(mi, 1); delete s.manos[yo];
      if (host && s.jugadores.length) s.host = s.jugadores[0].id;
      return s;
    }
    if (tipo === "iniciar") {
      if (!host || s.jugadores.length < 2) return;
      s.mazo = mazoNuevo(); s.pila = []; s.manos = {};
      s.jugadores.forEach(function (j) { s.manos[j.id] = []; roba(s, j.id, MANO); });
      var i = s.mazo.findIndex(function (c) { return /^\d:\d$/.test(c); });
      s.pila = [s.mazo.splice(i, 1)[0]];
      s.color = parte(s.pila[0]).m; s.turno = Math.floor(Math.random() * s.jugadores.length); s.dir = 1;
      s.fase = "juego"; s.robo = false; s.pregunta = null; s.ganador = null;
      s.log = "Empieza " + nombreDe(s, s.turno) + "."; s.n = (s.n || 0) + 1;
      return s;
    }
    if (tipo === "otra") { if (!host) return; s.fase = "espera"; s.mazo = []; s.pila = []; s.manos = {}; s.log = ""; return s; }
    if (s.fase !== "juego") return;
    if (tipo === "saltar") {
      if (!host) return;
      s.log = "Se saltó el turno de " + nombreDe(s, s.turno) + ".";
      s.turno = sig(s, 1); s.robo = false; s.pregunta = null; return s;
    }
    if (tipo === "responder") {
      if (!s.pregunta || s.pregunta.para !== yo || mi !== s.turno) return;
      s.pregunta = null;
      if (x.ok) { s.log = "✓ " + nombreDe(s, mi) + " respondió bien. Sigue su turno."; return s; }
      roba(s, yo, 2); s.log = "✗ " + nombreDe(s, mi) + " falló la pregunta: roba 2 y pierde el turno.";
      s.turno = sig(s, 1); return s;
    }
    if (mi !== s.turno || s.pregunta) return;
    if (tipo === "robar") {
      if (s.robo) return;
      roba(s, yo, 1);
      var nueva = s.manos[yo][s.manos[yo].length - 1];
      if (nueva && sePuede(s, nueva)) { s.robo = true; s.log = nombreDe(s, mi) + " robó una carta."; }
      else { s.log = nombreDe(s, mi) + " robó y pasó."; s.turno = sig(s, 1); s.robo = false; }
      return s;
    }
    if (tipo === "pasar") { if (!s.robo) return; s.log = nombreDe(s, mi) + " pasó."; s.turno = sig(s, 1); s.robo = false; return s; }
    if (tipo === "jugar") {
      var mano = s.manos[yo], c = mano[x.i];
      if (!c || c !== x.c || !sePuede(s, c)) return;
      if (s.robo && x.i !== mano.length - 1) return;
      var a = parte(c);
      if (a.m < 0 && !(x.color >= 0 && x.color < 4)) return;
      mano.splice(x.i, 1); s.pila.push(c);
      s.color = a.m < 0 ? x.color : a.m; s.robo = false;
      var yoN = nombreDe(s, mi), txt = yoN + " jugó " + (NOMBRE_T[a.t] || a.t) + (a.m < 0 ? " y eligió " + MATERIAS[s.color].corto : "") + ".";
      if (!mano.length) { s.fase = "fin"; s.ganador = yo; s.log = "🏆 " + yoN + " se quedó sin cartas."; return s; }
      var n2 = sig(s, 1);
      if (a.t === "S") { txt += " " + nombreDe(s, n2) + " pierde su turno."; s.turno = sig(s, 2); }
      else if (a.t === "R") { s.dir *= -1; s.turno = s.jugadores.length === 2 ? mi : sig(s, 1); txt += " Cambia la dirección."; }
      else if (a.t === "+2" || a.t === "W4") { var k = a.t === "+2" ? 2 : 4; roba(s, s.jugadores[n2].id, k); txt += " " + nombreDe(s, n2) + " roba " + k + " y pierde su turno."; s.turno = sig(s, 2); }
      else if (a.t === "?") { s.turno = n2; s.pregunta = { para: s.jugadores[n2].id, m: s.color, k: Math.floor(Math.random() * 1000) }; txt += " " + nombreDe(s, n2) + " debe responder."; }
      else s.turno = n2;
      if (mano.length === 1) txt += " ¡A " + yoN + " le queda una carta!";
      s.log = txt;
      return s;
    }
  }

  // ---------- Preguntas para la carta "?" ----------
  var PARECIDAS = { "Ecología y medio ambiente": ["Ecología y medio ambiente", "Biología", "Ciencias"] };
  function preguntaPara(m, k) {
    var nom = MATERIAS[m].n, val = PARECIDAS[nom] || [nom], todas = [];
    (D.retos || []).forEach(function (r) { if (val.indexOf(r.materia) >= 0) r.preguntas.forEach(function (q) { todas.push(q); }); });
    if (!todas.length) (D.retos || []).forEach(function (r) { r.preguntas.forEach(function (q) { todas.push(q); }); });
    return todas[k % todas.length];
  }

  // ---------- Pantallas ----------
  var sala = null, cod = null, quitar = null, yo = null, ultimoN = null;
  function cerrar() { if (quitar) { quitar(); quitar = null; } }
  function aviso(t) { var p = el("p", "aviso", t); panel.appendChild(p); return p; }

  function inicio(msg) {
    cerrar();
    J.cabecera("Reacción en cadena", "Juego de cartas para 2 a 8 jugadores. Cada quien juega desde su celular.");
    if (!D.firebase && !local) { aviso("Muy pronto. Estamos conectando el servidor para que puedan jugar juntos."); return; }
    var caja = el("div", "papa-config cartas-inicio"); panel.appendChild(caja);
    J.tema(caja, MATERIAS[1]);
    var muestra = el("div", "cartas-muestra");
    ["0:7", "1:?", "2:R", "3:+2", "w:W4"].forEach(function (c) { muestra.appendChild(carta(c)); });
    caja.appendChild(muestra);
    if (msg) caja.appendChild(el("p", "quiz-explica mal", msg));
    caja.appendChild(el("p", "papa-etiqueta", "Tu nombre"));
    var inp = el("input", "cartas-input"); inp.maxLength = 14; inp.value = nombre; inp.placeholder = "Cómo te verán los demás";
    caja.appendChild(inp);
    var crear = el("button", "boton papa-empezar", "Crear sala");
    caja.appendChild(crear);
    caja.appendChild(el("p", "papa-etiqueta", "¿Te pasaron un código?"));
    var f = el("form", "escribe");
    var ci = el("input"); ci.maxLength = 4; ci.placeholder = "ABCD"; ci.setAttribute("autocapitalize", "characters"); ci.autocomplete = "off";
    if (arg) ci.value = arg;
    var ub = el("button", "boton", "Unirme"); ub.type = "submit";
    f.appendChild(ci); f.appendChild(ub); caja.appendChild(f);
    var reglas = el("details", "cartas-reglas");
    reglas.appendChild(el("summary", null, "¿Cómo se juega?"));
    ["Cada quien empieza con 7 cartas. Gana quien se quede sin cartas.",
     "En tu turno juega una carta de la misma materia (color) o con el mismo número o símbolo que la de en medio.",
     "Si no puedes, roba una. Si te sirve, la puedes jugar; si no, pasa el turno.",
     "⊘ Salta: el siguiente pierde su turno. ⇄ Reversa: cambia la dirección. +2: el siguiente roba 2.",
     "? Pregunta: el siguiente contesta una pregunta de esa materia. Si falla, roba 2 y pierde el turno.",
     "★ Comodín: eliges la materia. +4: eliges la materia y el siguiente roba 4."
    ].forEach(function (t) { reglas.appendChild(el("p", null, t)); });
    caja.appendChild(reglas);
    function guardaNombre() {
      var n = inp.value.trim();
      if (!n) { inp.focus(); inp.classList.add("falta"); return null; }
      nombre = n; J.guarda("cartas-nombre", n); return n;
    }
    crear.onclick = function () {
      var n = guardaNombre(); if (!n) return;
      crear.disabled = true; crear.textContent = "Conectando…";
      conectar().then(function (B) {
        var c = ""; for (var i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
        var s = B.sala(c);
        return s.leer().then(function (v) {
          if (v && v.fase !== "fin" && Date.now() - (v.creado || 0) < 864e5) throw new Error("ocupada");
          return s.crear({ creado: Date.now(), host: B.uid, fase: "espera", jugadores: [{ id: B.uid, n: n }], dir: 1, turno: 0 });
        }).then(function () { location.hash = "cartas/" + c; });
      }).catch(function (e) { inicio(e.message === "ocupada" ? "Inténtalo otra vez." : "No se pudo conectar. Revisa tu internet."); });
    };
    f.onsubmit = function (e) {
      e.preventDefault();
      var n = guardaNombre(); if (!n) return;
      var c = ci.value.toUpperCase().replace(/[^A-Z]/g, "");
      if (c.length !== 4) { ci.focus(); return; }
      location.hash = "cartas/" + c;
      if (arg === c) entrar(c);
    };
  }

  function entrar(c) {
    if (!nombre) return inicio();
    J.cabecera("Reacción en cadena", "Sala " + c);
    var p = aviso("Conectando…");
    conectar().then(function (B) {
      yo = B.uid; cod = c; sala = B.sala(c);
      return sala.leer().then(function (v) {
        if (!v) return inicio("No existe la sala " + c + ". Revisa el código.");
        var ya = arr(v.jugadores).some(function (j) { return j.id === yo; });
        if (!ya && v.fase !== "espera") return inicio("La partida de la sala " + c + " ya empezó.");
        if (!ya && arr(v.jugadores).length >= MAX) return inicio("La sala " + c + " está llena.");
        return accion("unir", { n: nombre }).then(function () {
          p.remove(); cerrar();
          quitar = sala.escuchar(function (s) { if (panel.isConnected && !panel.hidden && location.hash.indexOf(c) >= 0) pinta(s); else cerrar(); });
        });
      });
    }).catch(function () { inicio("No se pudo conectar. Revisa tu internet."); });
  }

  function accion(tipo, x) {
    return sala.transaccion(function (s) { if (!s) return s; var r = aplicar(clon(s), yo, tipo, x || {}); return r === undefined ? undefined : r; });
  }

  var pintado = "";
  function pinta(s) {
    if (!s) return inicio("La sala se cerró.");
    s = norma(clon(s));
    var huella = JSON.stringify(s); if (huella === pintado) return; pintado = huella;
    if (!s.jugadores.some(function (j) { return j.id === yo; })) return inicio("Saliste de la sala.");
    if (s.fase === "espera") return espera(s);
    juego(s);
  }

  function espera(s) {
    J.cabecera("Reacción en cadena", "Sala de espera");
    var caja = el("div", "papa-config"); J.tema(caja, MATERIAS[1]); panel.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "Código de la sala"));
    caja.appendChild(el("p", "cartas-codigo", cod));
    var url = location.href.split("#")[0] + "#cartas/" + cod;
    var comp = el("button", "boton-claro", "📤 Invitar");
    comp.onclick = function () {
      var t = "Juega Reacción en cadena conmigo. Código: " + cod;
      if (navigator.share) navigator.share({ text: t, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + url).then(function () { comp.textContent = "Enlace copiado"; });
    };
    caja.appendChild(comp);
    caja.appendChild(el("p", "papa-etiqueta", "Jugadores (" + s.jugadores.length + " de " + MAX + ")"));
    var ul = el("ul", "cartas-lista");
    s.jugadores.forEach(function (j) { ul.appendChild(el("li", null, (j.id === s.host ? "👑 " : "🙂 ") + j.n + (j.id === yo ? " (tú)" : ""))); });
    caja.appendChild(ul);
    if (s.host === yo) {
      var go = el("button", "boton papa-empezar", s.jugadores.length < 2 ? "Esperando jugadores…" : "▶ Empezar partida");
      go.disabled = s.jugadores.length < 2; go.onclick = function () { go.disabled = true; accion("iniciar"); };
      caja.appendChild(go);
    } else caja.appendChild(el("p", "nota-reco", "Esperando a que " + s.jugadores.filter(function (j) { return j.id === s.host; }).map(function (j) { return j.n; })[0] + " empiece la partida."));
    var sal = el("button", "boton-claro", "Salir de la sala");
    sal.onclick = function () { accion("salir").then(function () { cerrar(); location.hash = "cartas"; }); };
    caja.appendChild(sal);
  }

  function juego(s) {
    var mi = s.jugadores.findIndex(function (j) { return j.id === yo; });
    var mano = s.manos[yo] || [], miTurno = s.turno === mi && s.fase === "juego";
    if (s.n !== ultimoN && miTurno) { J.sonido && J.sonido(700, 0.1, "sine", 0.06); }
    panel.innerHTML = "";
    var v = el("a", "volver", "← Juegos"); v.href = "#"; panel.appendChild(v);
    var mesa = el("div", "cartas-mesa"); J.tema(mesa, MATERIAS[s.color] || MATERIAS[0]); panel.appendChild(mesa);

    var rivales = el("div", "papa-marcador");
    s.jugadores.forEach(function (j, i) {
      var c = el("span", "papa-jug" + (i === s.turno && s.fase === "juego" ? " turno" : "") + (s.ganador === j.id ? " ganador" : ""));
      c.appendChild(el("strong", null, (j.id === s.host ? "👑 " : "") + j.n + (j.id === yo ? " (tú)" : "")));
      var n = (s.manos[j.id] || []).length;
      c.appendChild(el("span", null, "🂠 " + n + (n === 1 ? " ¡última!" : "")));
      rivales.appendChild(c);
    });
    mesa.appendChild(rivales);
    mesa.appendChild(el("p", "cartas-dir", (s.dir === 1 ? "↻" : "↺") + " Materia en juego: " + (MATERIAS[s.color] ? MATERIAS[s.color].n : "")));

    var centro = el("div", "cartas-centro");
    var mazo = el("button", "carta reverso", ""); mazo.appendChild(el("span", "carta-centro", "RyA"));
    mazo.title = "Robar"; mazo.disabled = !miTurno || s.robo || !!s.pregunta;
    mazo.onclick = function () { mazo.disabled = true; accion("robar"); };
    centro.appendChild(mazo);
    centro.appendChild(carta(s.pila[s.pila.length - 1]));
    mesa.appendChild(centro);
    mesa.appendChild(el("p", "cartas-log", s.log || ""));

    if (s.fase === "fin") {
      var g = s.jugadores.filter(function (j) { return j.id === s.ganador; })[0];
      var fin = el("div", "fin-juego"); J.tema(fin, MATERIAS[s.color] || MATERIAS[0]);
      fin.appendChild(el("p", "quiz-puntos", "🏆 " + (g ? g.n : "")));
      fin.appendChild(el("p", null, s.ganador === yo ? "¡Ganaste! Te quedaste sin cartas." : "Ganó la partida."));
      if (s.host === yo) { var o = el("button", "boton", "Otra partida"); o.onclick = function () { accion("otra"); }; fin.appendChild(o); }
      else fin.appendChild(el("p", "nota-reco", "El anfitrión puede empezar otra partida."));
      panel.appendChild(fin);
      if (s.n !== ultimoN) J.fiesta();
      ultimoN = s.n;
      return;
    }
    ultimoN = s.n;

    if (s.pregunta && s.pregunta.para === yo) {
      var q = preguntaPara(s.pregunta.m, s.pregunta.k);
      var pq = el("div", "cartas-pregunta"); J.tema(pq, MATERIAS[s.pregunta.m]);
      pq.appendChild(el("p", "papa-etiqueta", "❓ Pregunta de " + MATERIAS[s.pregunta.m].corto + ". Si fallas, robas 2."));
      pq.appendChild(el("p", "quiz-pregunta", q.p));
      var ops = el("div", "quiz-opciones");
      q.opciones.forEach(function (o, i) {
        var b = el("button", "opcion", o);
        b.onclick = function () {
          ops.querySelectorAll("button").forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
          if (i !== q.r) b.classList.add("incorrecta");
          var ex = el("p", "quiz-explica " + (i === q.r ? "ok" : "mal"), (i === q.r ? "¡Correcto! " : "Casi. ") + (q.explica || ""));
          pq.appendChild(ex);
          setTimeout(function () { accion("responder", { ok: i === q.r }); }, 1800);
        };
        ops.appendChild(b);
      });
      pq.appendChild(ops); panel.appendChild(pq);
    } else if (s.pregunta) {
      panel.appendChild(el("p", "cartas-turno", "❓ " + nombreDe(s, s.turno) + " está contestando una pregunta…"));
    } else {
      panel.appendChild(el("p", "cartas-turno" + (miTurno ? " mio" : ""), miTurno ? (s.robo ? "Juega la carta que robaste o pasa." : "¡Tu turno! Juega una carta o roba del mazo.") : "Turno de " + nombreDe(s, s.turno)));
    }

    var mn = el("div", "cartas-mano");
    mano.forEach(function (c, i) {
      var ok = miTurno && !s.pregunta && sePuede(s, c) && (!s.robo || i === mano.length - 1);
      var b = el("button", "carta-btn" + (ok ? " vale" : ""));
      b.appendChild(carta(c)); b.disabled = !ok;
      b.onclick = function () {
        if (parte(c).m < 0) return elegirMateria(function (k) { accion("jugar", { i: i, c: c, color: k }); });
        b.disabled = true; accion("jugar", { i: i, c: c });
      };
      mn.appendChild(b);
    });
    panel.appendChild(mn);
    var fila = el("div", "fila-botones");
    if (miTurno && s.robo) { var p = el("button", "boton-claro", "Pasar turno"); p.onclick = function () { accion("pasar"); }; fila.appendChild(p); }
    if (s.host === yo && !miTurno) { var sk = el("button", "boton-claro chico", "⏭ Saltar a " + nombreDe(s, s.turno) + " (si no responde)"); sk.onclick = function () { accion("saltar"); }; fila.appendChild(sk); }
    panel.appendChild(fila);
  }

  function elegirMateria(cb) {
    var capa = el("div", "cartas-capa"), box = el("div", "cartas-elige");
    box.appendChild(el("p", "papa-etiqueta", "Elige la materia"));
    var g = el("div", "chips materias");
    MATERIAS.forEach(function (m, k) {
      var c = el("button", "chip-materia activo"); J.tema(c, m);
      if (D.iconos && D.iconos[m.n]) c.appendChild(J.imagen({ img: D.iconos[m.n] }, "chip-ico"));
      c.appendChild(el("span", null, m.corto));
      c.onclick = function () { capa.remove(); cb(k); };
      g.appendChild(c);
    });
    box.appendChild(g);
    var x = el("button", "boton-claro", "Cancelar"); x.onclick = function () { capa.remove(); }; box.appendChild(x);
    capa.appendChild(box); document.body.appendChild(capa);
  }

  if (arg && /^[A-Z]{4}$/.test(arg.toUpperCase()) && nombre) entrar(arg.toUpperCase());
  else inicio();
  return cerrar;
};
