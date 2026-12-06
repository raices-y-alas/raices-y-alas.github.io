// Papa caliente en sala: cada quien en su celular. La bomba salta de un teléfono al siguiente.
// Usa las mismas salas que el juego de cartas (salas/<CÓDIGO>, con tipo "papa").
window.RAPapaSala = function (J, arg) {
  var el = J.el, panel = J.panel, N = window.RANube;
  var arr = function (x) { return x ? (Array.isArray(x) ? x.filter(function (v) { return v != null; }) : Object.keys(x).map(function (k) { return x[k]; })) : []; };
  var clon = function (o) { return JSON.parse(JSON.stringify(o)); };
  var LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ", MAX = 10, VIDAS = 2;
  var nombre = J.lee("cartas-nombre", "");
  var sala = null, cod = null, quitar = null, yo = null, dic = null, idiomaDic = null;
  var turnoVisto = -1, limite = 0, reloj = null, constN = null, boomEnviado = -1, explotado = -1;

  function cerrar() { if (quitar) { quitar(); quitar = null; } if (reloj) { clearInterval(reloj); reloj = null; } }
  function letrasDe(materia) {
    var cuenta = {};
    J.bancoPapa(materia).forEach(function (w) { if (/[a-z]/.test(w[0])) cuenta[w[0]] = (cuenta[w[0]] || 0) + 1; });
    var op = Object.keys(cuenta).filter(function (l) { return cuenta[l] >= 2; });
    return op.length >= 5 ? op : "abcdefgilmnoprst".split("");
  }
  function nuevaLetra(s) { var op = letrasDe(s.materia), l; do { l = op[Math.floor(Math.random() * op.length)]; } while (l === s.letra && op.length > 1); s.letra = l; }
  function vivos(s) { return s.jugadores.filter(function (j) { return j.vidas > 0; }); }
  function sig(s) { var n = s.jugadores.length, i = s.turno; do { i = (i + 1) % n; } while (s.jugadores[i].vidas <= 0); return i; }
  function norma(s) { s.jugadores = arr(s.jugadores); s.usadas = s.usadas || {}; return s; }
  function terminaSi(s) { if (vivos(s).length <= 1) { s.fase = "fin"; return true; } return false; }

  function aplicar(s, tipo, x) {
    s = norma(s);
    var mi = s.jugadores.findIndex(function (j) { return j.id === yo; }), host = s.host === yo;
    if (tipo === "unir") {
      if (mi >= 0) { s.jugadores[mi].n = x.n; return s; }
      if (s.fase !== "espera" || s.jugadores.length >= MAX) return;
      s.jugadores.push({ id: yo, n: x.n, vidas: VIDAS, pts: 0 }); return s;
    }
    if (tipo === "salir") {
      if (mi < 0 || s.fase !== "espera") return;
      s.jugadores.splice(mi, 1); if (host && s.jugadores.length) s.host = s.jugadores[0].id; return s;
    }
    if (tipo === "iniciar" || tipo === "otra") {
      if (!host || s.jugadores.length < 2) return;
      s.jugadores.forEach(function (j) { j.vidas = VIDAS; j.pts = 0; });
      s.usadas = {}; s.ultimo = null; s.turno = Math.floor(Math.random() * s.jugadores.length);
      nuevaLetra(s); s.tn = (s.tn || 0) + 1; s.listo = true; s.fase = "juego"; s.partida = (s.partida || 0) + 1;
      s.log = "¡Empieza " + s.jugadores[s.turno].n + "!"; return s;
    }
    if (s.fase !== "juego") return;
    if (tipo === "palabra") {
      if (mi !== s.turno || x.tn !== s.tn || !s.listo) return;
      if (x.w[0] !== s.letra || s.usadas[x.w]) return;
      var p = x.estrella ? 2 : 1;
      s.usadas[x.w] = 1; s.jugadores[mi].pts += p; s.ultimo = { w: x.w, id: yo, p: p, n: s.jugadores[mi].n };
      s.log = (x.estrella ? "⭐ " : "✓ ") + s.jugadores[mi].n + ": «" + x.w + "» +" + p;
      s.turno = sig(s); nuevaLetra(s); s.tn++; s.listo = true; return s;
    }
    if (tipo === "boom") {
      if (x.tn !== s.tn || !s.listo || (mi !== s.turno && !host)) return;
      var j = s.jugadores[s.turno]; j.vidas--; s.ultimo = null;
      s.log = "💥 ¡BOOM! " + j.n + (j.vidas > 0 ? " pierde una vida." : " queda fuera.");
      s.boomLetra = s.letra;
      if (terminaSi(s)) return s;
      s.turno = sig(s); nuevaLetra(s); s.tn++; s.listo = false; return s;
    }
    if (tipo === "arranca") { if (mi !== s.turno || s.listo) return; s.listo = true; s.tn++; return s; }
    if (tipo === "novale") {
      var u = s.ultimo; if (!u || u.id === yo || u.w !== x.w) return;
      var k = s.jugadores.findIndex(function (q) { return q.id === u.id; }); if (k < 0) return;
      s.jugadores[k].vidas--; s.jugadores[k].pts -= u.p; delete s.usadas[u.w]; s.ultimo = null;
      s.log = "✋ " + (mi >= 0 ? s.jugadores[mi].n : "Alguien") + " dijo que «" + u.w + "» no vale: " + u.n + " pierde una vida.";
      if (terminaSi(s)) return s;
      if (s.turno === k && s.jugadores[k].vidas <= 0) { s.turno = sig(s); nuevaLetra(s); s.tn++; }
      return s;
    }
  }
  function accion(tipo, x) {
    return sala.transaccion(function (s) { if (!s) return s; var r = aplicar(clon(s), tipo, x || {}); return r === undefined ? undefined : r; });
  }
  function cargaDic(materia) {
    var id = materia === "Inglés" ? "en" : "es";
    if (dic && idiomaDic === id) return Promise.resolve(dic);
    return J.diccionario(id).then(function (d) { dic = d; idiomaDic = id; return d; });
  }

  // ---------- Pantallas ----------
  function inicio(msg) {
    cerrar();
    var st = J.papaEstado;
    J.cabecera("Papa caliente en sala", "Cada quien en su celular. La bomba salta de un teléfono al siguiente.");
    var m = J.materia(st.materia); J.tema(panel, m);
    if (!window.RA_FIREBASE && !N.local) { panel.appendChild(el("p", "aviso", "Muy pronto.")); return; }
    var caja = el("div", "papa-config"); panel.appendChild(caja);
    if (msg) caja.appendChild(el("p", "quiz-explica mal", msg));
    caja.appendChild(el("p", "papa-etiqueta", "Tu nombre"));
    var inp = el("input", "cartas-input"); inp.maxLength = 14; inp.value = nombre; inp.placeholder = "Cómo te verán los demás"; caja.appendChild(inp);
    caja.appendChild(el("p", "papa-etiqueta", "Si creas la sala: materia y segundos por turno"));
    caja.appendChild(J.chipsMaterias(st.materia, function (n) { st.materia = n; nombre = inp.value.trim() || nombre; inicio(); }));
    var segs = el("div", "chips");
    [5, 8, 10, 15, 20].forEach(function (x) { var b = el("button", "chip" + (st.segundos === x ? " activo" : ""), x + " s"); b.onclick = function () { st.segundos = x; nombre = inp.value.trim() || nombre; inicio(); }; segs.appendChild(b); });
    caja.appendChild(segs);
    var crear = el("button", "boton papa-empezar", "Crear sala"); caja.appendChild(crear);
    caja.appendChild(el("p", "papa-etiqueta", "¿Te pasaron un código?"));
    var f = el("form", "escribe cartas-inicio"), ci = el("input"); ci.maxLength = 4; ci.placeholder = "ABCD"; ci.setAttribute("autocapitalize", "characters"); ci.autocomplete = "off";
    if (arg) ci.value = arg;
    var ub = el("button", "boton", "Unirme"); ub.type = "submit"; f.appendChild(ci); f.appendChild(ub); caja.appendChild(f);
    var volver = el("button", "boton-claro", "← Otras formas de jugar"); volver.onclick = function () { location.hash = "papa"; }; caja.appendChild(volver);
    function guardaNombre() { var n = inp.value.trim(); if (!n) { inp.classList.add("falta"); inp.focus(); return null; } nombre = n; J.guarda("cartas-nombre", n); return n; }
    crear.onclick = function () {
      var n = guardaNombre(); if (!n) return;
      crear.disabled = true; crear.textContent = "Conectando…";
      N.salas().then(function (B) {
        var c = ""; for (var i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)];
        var s = B.sala(c);
        return s.leer().then(function (v) {
          if (v && v.fase !== "fin" && Date.now() - (v.creado || 0) < 864e5) throw new Error("ocupada");
          return s.crear({ tipo: "papa", creado: Date.now(), host: B.uid, fase: "espera", materia: st.materia, segundos: st.segundos, jugadores: [{ id: B.uid, n: n, vidas: VIDAS, pts: 0 }], turno: 0, tn: 0 });
        }).then(function () { location.hash = "papa/" + c; });
      }).catch(function (e) { inicio(e.message === "ocupada" ? "Inténtalo otra vez." : "No se pudo conectar. Revisa tu internet."); });
    };
    f.onsubmit = function (e) {
      e.preventDefault(); if (!guardaNombre()) return;
      var c = ci.value.toUpperCase().replace(/[^A-Z]/g, ""); if (c.length !== 4) return ci.focus();
      if (arg === c) entrar(c); else location.hash = "papa/" + c;
    };
  }

  function entrar(c) {
    if (!nombre) return inicio();
    J.cabecera("Papa caliente en sala", "Sala " + c);
    var p = el("p", "aviso", "Conectando…"); panel.appendChild(p);
    N.salas().then(function (B) {
      yo = B.uid; cod = c; sala = B.sala(c);
      return sala.leer().then(function (v) {
        if (!v) return inicio("No existe la sala " + c + ".");
        if (v.tipo !== "papa") return inicio("La sala " + c + " es de Reacción en cadena. Ábrela en ese juego.");
        var ya = arr(v.jugadores).some(function (j) { return j.id === yo; });
        if (!ya && v.fase !== "espera") return inicio("La partida de la sala " + c + " ya empezó.");
        return cargaDic(v.materia).then(function () { return accion("unir", { n: nombre }); }).then(function () {
          p.remove(); cerrar();
          quitar = sala.escuchar(function (s) { if (panel.isConnected && !panel.hidden && location.hash.indexOf(c) >= 0) pinta(s); else cerrar(); });
        });
      });
    }).catch(function () { inicio("No se pudo conectar. Revisa tu internet."); });
  }

  var huella = "";
  function pinta(s) {
    if (!s) return inicio("La sala se cerró.");
    s = norma(clon(s));
    var h = JSON.stringify(s); if (h === huella) return; huella = h;
    if (!s.jugadores.some(function (j) { return j.id === yo; })) return inicio("Saliste de la sala.");
    var m = J.materia(s.materia);
    if (s.fase === "espera") return espera(s, m);
    juego(s, m);
  }

  function marcador(s) {
    var mk = el("div", "papa-marcador");
    s.jugadores.forEach(function (j, i) {
      var c = el("span", "papa-jug" + (i === s.turno && s.fase === "juego" ? " turno" : "") + (j.vidas <= 0 ? " fuera" : ""));
      c.appendChild(el("strong", null, (j.id === s.host ? "👑 " : "") + j.n + (j.id === yo ? " (tú)" : "")));
      c.appendChild(el("span", null, (j.vidas > 0 ? "❤️".repeat(j.vidas) : "💀") + " " + j.pts + " pts"));
      mk.appendChild(c);
    });
    return mk;
  }

  function espera(s, m) {
    if (reloj) { clearInterval(reloj); reloj = null; }
    J.cabecera("Papa caliente en sala", m.n + " · " + s.segundos + " s por turno");
    J.tema(panel, m);
    var caja = el("div", "papa-config"); panel.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "Código de la sala"));
    caja.appendChild(el("p", "cartas-codigo", cod));
    var url = location.href.split("#")[0] + "#papa/" + cod, comp = el("button", "boton-claro", "📤 Invitar");
    comp.onclick = function () { var t = "Juega Papa caliente conmigo. Código: " + cod; if (navigator.share) navigator.share({ text: t, url: url }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + url).then(function () { comp.textContent = "Enlace copiado"; }); };
    caja.appendChild(comp);
    caja.appendChild(el("p", "papa-etiqueta", "Jugadores (" + s.jugadores.length + " de " + MAX + ")"));
    var ul = el("ul", "cartas-lista");
    s.jugadores.forEach(function (j) { ul.appendChild(el("li", null, (j.id === s.host ? "👑 " : "🙂 ") + j.n + (j.id === yo ? " (tú)" : ""))); });
    caja.appendChild(ul);
    if (s.host === yo) {
      var go = el("button", "boton papa-empezar", s.jugadores.length < 2 ? "Esperando jugadores…" : "💣 Empezar");
      go.disabled = s.jugadores.length < 2; go.onclick = function () { go.disabled = true; accion("iniciar"); };
      caja.appendChild(go);
    } else caja.appendChild(el("p", "nota-reco", "Esperando a que el anfitrión empiece."));
    var sal = el("button", "boton-claro", "Salir de la sala");
    sal.onclick = function () { accion("salir").then(function () { cerrar(); location.hash = "papa"; }); };
    caja.appendChild(sal);
  }

  function juego(s, m) {
    var mi = s.jugadores.findIndex(function (j) { return j.id === yo; }), yoJ = s.jugadores[mi];
    var miTurno = s.fase === "juego" && s.turno === mi;
    if (s.tn !== turnoVisto) { turnoVisto = s.tn; limite = Date.now() + s.segundos * 1000; if (miTurno && s.listo) J.sonido(880, 0.12, "sine", 0.08); }
    var foco = document.activeElement && document.activeElement.classList.contains("papa-sala-input") ? document.activeElement.value : null;
    J.cabecera("Papa caliente en sala", m.n + " · Sala " + cod);
    J.tema(panel, m);
    panel.appendChild(marcador(s));
    var zona = el("div", "papa-zona"); panel.appendChild(zona);
    if (s.log) zona.appendChild(el("p", /BOOM|no vale/.test(s.log) ? "papa-quien" : "papa-ok", s.log));

    if (s.fase === "fin") {
      if (reloj) { clearInterval(reloj); reloj = null; }
      var orden = s.jugadores.slice().sort(function (a, b) { return (b.vidas > 0) - (a.vidas > 0) || b.pts - a.pts; });
      var c = el("div", "fin-juego"); J.tema(c, m);
      c.appendChild(el("p", "quiz-puntos", "🏆 " + orden[0].n));
      c.appendChild(el("p", null, "¡Ganó la papa caliente!"));
      var ol = el("ol", "papa-tabla"); orden.forEach(function (j) { ol.appendChild(el("li", null, j.n + " · " + j.pts + " pts")); }); c.appendChild(ol);
      if (!constN || constN.n !== s.partida) { constN = { n: s.partida, t: Date.now(), enviado: false }; J.fiesta(); }
      J.constancia(c, "Papa caliente en sala (" + s.jugadores.length + " jugadores)", m.n, (orden[0].id === yo ? "Ganó la partida" : "Lugar " + (orden.indexOf(yoJ) + 1) + " de " + orden.length) + " con " + yoJ.pts + " puntos", yoJ.pts, { t: constN.t, enviado: constN.enviado, nombre: yoJ.n });
      constN.enviado = true;
      if (s.host === yo) { var o = el("button", "boton", "Otra partida"); o.onclick = function () { o.disabled = true; accion("otra"); }; c.appendChild(o); }
      else c.appendChild(el("p", "nota-reco", "El anfitrión puede empezar otra partida."));
      zona.appendChild(c); return;
    }

    var quien = s.jugadores[s.turno];
    if (!s.listo) {
      if (reloj) { clearInterval(reloj); reloj = null; }
      if (explotado !== s.tn) { explotado = s.tn; J.explosion(); }
      if (s.boomLetra) {
        var ej = J.bancoPapa(s.materia).filter(function (w) { return w[0] === s.boomLetra && !s.usadas[w]; }).slice(0, 4);
        if (ej.length) zona.appendChild(el("p", "quiz-explica", "Con " + s.boomLetra.toUpperCase() + " se podía: " + ej.join(", ") + "."));
      }
      if (miTurno) { var a = el("button", "boton papa-empezar", "💣 Te toca. Toca para seguir"); a.onclick = function () { a.disabled = true; accion("arranca"); }; zona.appendChild(a); }
      else zona.appendChild(el("p", "nota-reco", "Esperando a que " + quien.n + " siga…"));
      return;
    }

    zona.appendChild(el("p", "papa-quien", miTurno ? "💣 ¡Te toca!" : "💣 La tiene: " + quien.n));
    var bomba = el("div", "papa-bomba");
    bomba.appendChild(J.imagen(J.D.bomba && J.D.bomba.bomba ? { img: J.D.bomba.bomba } : "💣", "papa-bomba-img"));
    var num = el("span", "papa-cuenta", String(s.segundos)); bomba.appendChild(num); zona.appendChild(bomba);
    var reto = el("p", "papa-reto"); reto.appendChild(document.createTextNode("Palabra que empiece con"));
    reto.appendChild(el("span", "papa-letra", s.letra.toUpperCase())); zona.appendChild(reto);
    var fb = el("p", "quiz-explica");
    if (miTurno && yoJ.vidas > 0) {
      var f = el("form", "escribe"), inp = el("input", "papa-sala-input");
      inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = s.letra.toUpperCase() + "…";
      if (foco) inp.value = foco;
      var b = el("button", "boton", "Pasar 💣"); b.type = "submit"; f.appendChild(inp); f.appendChild(b); zona.appendChild(f);
      var banco = J.bancoPapa(s.materia);
      f.onsubmit = function (e) {
        e.preventDefault();
        var w = J.norm(inp.value); if (!w) return;
        var mal = function (t) { fb.textContent = t; fb.className = "quiz-explica mal"; inp.select(); };
        if (w[0] !== s.letra) return mal("Tiene que empezar con " + s.letra.toUpperCase() + ".");
        if (w.replace(/ /g, "").length < 3) return mal("Muy corta: mínimo 3 letras.");
        if (banco.indexOf(w) < 0 && !dic.has(w)) return mal("«" + w + "» no está en el diccionario. Prueba otra.");
        if (s.usadas[w]) return mal("Esa ya salió. Otra.");
        b.disabled = true; accion("palabra", { w: w, tn: s.tn, estrella: banco.indexOf(w) >= 0 });
      };
      setTimeout(function () { inp.focus(); });
    }
    zona.appendChild(fb);
    if (s.ultimo && s.ultimo.id !== yo) {
      var nv = el("button", "boton-claro papa-novale", "✋ No vale «" + s.ultimo.w + "»");
      nv.onclick = function () { nv.disabled = true; accion("novale", { w: s.ultimo.w }); };
      zona.appendChild(nv);
    }
    if (reloj) clearInterval(reloj);
    var tn = s.tn, ultimoSeg = s.segundos, host = s.host === yo;
    reloj = setInterval(function () {
      if (!bomba.isConnected) { clearInterval(reloj); reloj = null; return; }
      var resta = limite - Date.now(), seg = Math.ceil(resta / 1000), frac = Math.max(0, resta / (s.segundos * 1000));
      num.textContent = Math.max(0, seg);
      bomba.style.setProperty("--tiembla", (1 - frac) * 6 + "px");
      bomba.classList.toggle("urgente", frac < 0.35);
      if (seg < ultimoSeg && seg > 0) { ultimoSeg = seg; if (miTurno) J.sonido(seg <= 3 ? 1000 : 600, 0.06); }
      if (resta <= 0 && miTurno && boomEnviado !== tn) { boomEnviado = tn; accion("boom", { tn: tn }); }
      if (resta <= -4000 && host && !miTurno && boomEnviado !== tn) { boomEnviado = tn; accion("boom", { tn: tn }); }
    }, 100);
  }

  if (arg && /^[A-Z]{4}$/.test(arg.toUpperCase()) && nombre) entrar(arg.toUpperCase());
  else inicio();
  return cerrar;
};
