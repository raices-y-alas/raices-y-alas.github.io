(function () {
  var D = window.JUEGOS;
  var RS = D.retos; // El reto de la semana usa siempre el banco original (no cambia con el capítulo del libro).
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === "h3") e.setAttribute("aria-level", "2"); return e; }; // dentro de un juego el h2 es el título principal
  var mezcla = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var norm = function (t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, "").replace(/\s+/g, " ").trim(); };
  var guarda = function (k, v) { try { localStorage.setItem("ra-" + k, JSON.stringify(v)); } catch (e) {} };
  var lee = function (k, d) { try { var v = localStorage.getItem("ra-" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  // ---------- Preguntas sin repetir ----------
  // Cada pregunta que se muestra queda anotada en este teléfono (ra-vistas: {c: contador, m: {id: cuándo}}).
  // fresca() pone primero las que nunca ha visto (revueltas) y luego las vistas, de la más vieja a la más reciente:
  // así no se repite ninguna hasta agotar el banco, y después vuelven primero las que vio hace más tiempo.
  var VISTAS = null, tVistas = null;
  function vistas() { if (!VISTAS) { VISTAS = lee("vistas", null); if (!VISTAS || !VISTAS.m) VISTAS = { c: 0, m: {} }; } return VISTAS; }
  function idPregunta(q) {
    var p, a = "";
    if (Array.isArray(q)) p = q[0];
    else { p = q.p || ""; if (!q.vf) { var o = q.o || q.opciones; if (o && q.r != null) a = o[q.r]; } }
    var t = p + "|" + a, h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function guardaVistas() {
    clearTimeout(tVistas);
    tVistas = setTimeout(function () {
      var m = VISTAS.m, k = Object.keys(m);
      if (k.length > 12000) { k.sort(function (a, b) { return m[a] - m[b]; }); k.slice(0, k.length - 10000).forEach(function (x) { delete m[x]; }); }
      guarda("vistas", VISTAS);
    }, 600);
  }
  function marca(q) { var v = vistas(); v.c++; v.m[idPregunta(q)] = v.c; guardaVistas(); }
  function fresca(lista) {
    var m = vistas().m, nuevas = [], viejas = [];
    lista.forEach(function (q) { var t = m[idPregunta(q)]; if (t) viejas.push([t, q]); else nuevas.push(q); });
    viejas.sort(function (a, b) { return a[0] - b[0]; });
    // Las ya vistas salen de la más vieja a la más nueva, revueltas por tramos para que el orden no se repita igual.
    var tramo = Math.max(5, Math.ceil(viejas.length / 3)), resto = [];
    for (var i = 0; i < viejas.length; i += tramo) resto = resto.concat(mezcla(viejas.slice(i, i + tramo).map(function (x) { return x[1]; })));
    return mezcla(nuevas).concat(resto);
  }
  // Fila sin fin: cada llamada da la siguiente pregunta (y la anota como vista).
  function colaFresca(lista) {
    var orden = null, i = 0;
    return function () { if (!orden || i >= orden.length) { orden = fresca(lista); i = 0; } var q = orden[i++]; marca(q); return q; };
  }
  // n preguntas sin repetir (y las anota como vistas).
  function saca(lista, n) { var r = fresca(lista).slice(0, n); r.forEach(marca); return r; }
  window.addEventListener("pagehide", function () { if (VISTAS) { clearTimeout(tVistas); guarda("vistas", VISTAS); } });
  var semana = Math.floor(((Date.now() - 216e5) / 864e5 + 3) / 7); // la semana cambia el lunes a las 00:00 hora del centro de México (UTC-6)
  var panel = $("#juego");

  function cabecera(titulo, sub) {
    panel.innerHTML = "";
    var v = el("a", "volver", "← Juegos"); v.href = "#"; panel.appendChild(v);
    var h = el("h2", null, titulo); h.setAttribute("aria-level", "1"); h.tabIndex = -1; panel.appendChild(h);
    if (sub) panel.appendChild(el("p", "nota-reco", sub));
  }

  // ---------- El porqué del error y el segundo intento (estaticos/porque.js) ----------
  // q: {p, o | opciones, r, e | explica}. Devuelve una frase sobre la opción elegida, con espacio al final, o "".
  function porque(q, i) {
    var t = window.RAPorque ? RAPorque.de({ p: q.p, o: q.o || q.opciones, r: q.r, e: q.e || q.explica || "", vf: q.vf }, i) : "";
    return t ? t + " " : "";
  }
  // Al final de un juego: volver a contestar lo que falló, sin reloj y con pista. No cambia el puntaje ni la constancia.
  function segunda(cont, fallas) {
    fallas = fallas.filter(function (q, i) { return q.o && fallas.indexOf(q) === i; }).slice(0, 8);
    if (!fallas.length || !window.RAPorque) return;
    var caja = el("div", "segunda"), b = el("button", "boton", fallas.length === 1 ? "🔁 Intentar otra vez la que fallé" : "🔁 Intentar otra vez las " + fallas.length + " que fallé");
    b.type = "button"; caja.appendChild(b); caja.appendChild(el("p", "segunda-nota", "Sin reloj y con una pista. Tu puntaje no cambia.")); cont.appendChild(caja);
    b.onclick = function () {
      var n = 0, bien = 0;
      function una() {
        var q = fallas[n], vf = q.vf || q.o.length < 3, idx = q.o.map(function (_, i) { return i; }), intentos = 0;
        if (!vf) idx = mezcla(idx);
        caja.textContent = "";
        caja.appendChild(el("p", "quiz-avance", "Otra vez: " + (n + 1) + " de " + fallas.length));
        var p = el("p", "quiz-pregunta", q.p); p.tabIndex = -1; caja.appendChild(p);
        if (!vf) caja.appendChild(el("p", "segunda-pista", "💡 Pista: " + RAPorque.pista(q)));
        var ops = el("div", "quiz-opciones"), fb = el("p", "quiz-explica"); fb.setAttribute("role", "status"); caja.appendChild(ops); caja.appendChild(fb);
        idx.forEach(function (k) {
          var o = el("button", "opcion", q.o[k]); o.type = "button"; ops.appendChild(o);
          o.onclick = function () {
            var ok = k === q.r; intentos++; o.disabled = true; o.classList.add(ok ? "correcta" : "incorrecta");
            if (!ok && intentos < 2 && !vf) { fb.textContent = "Todavía no. " + porque(q, k) + "Te queda un intento."; fb.className = "quiz-explica mal"; return; }
            if (ok) { bien++; if (window.RALogros) RALogros.corrige(q.p); }
            [].forEach.call(ops.children, function (x, j) { x.disabled = true; if (idx[j] === q.r) x.classList.add("correcta"); });
            fb.textContent = (ok ? "¡Eso es! " : "La respuesta es «" + q.o[q.r] + "». ") + (q.e || ""); fb.className = "quiz-explica " + (ok ? "ok" : "mal");
            var s = el("button", "boton", n + 1 < fallas.length ? "Siguiente →" : "Terminar"); s.type = "button";
            s.onclick = function () { n++; if (n < fallas.length) una(); else fin(); };
            caja.appendChild(s); s.scrollIntoView({ block: "nearest" });
          };
        });
        p.focus({ preventScroll: true }); caja.scrollIntoView({ block: "nearest" });
      }
      function fin() {
        caja.textContent = "";
        var t = el("p", "segunda-fin", "En el segundo intento te salieron " + bien + " de " + fallas.length + "."); t.tabIndex = -1; caja.appendChild(t);
        caja.appendChild(el("p", "segunda-nota", "Se quedan en tu cuaderno de errores para que las repases otro día."));
        t.focus({ preventScroll: true });
      }
      una();
    };
  }

  // ---------- Reto de la semana (cuestionario) ----------
  function reto(indice, practica) {
    var r = RS[indice];
    cabecera((practica ? "Práctica: " : "Reto de la semana: ") + r.titulo, r.materia + " · " + r.preguntas.length + " preguntas");
    var caja = el("div", "quiz"); panel.appendChild(caja);
    var n = 0, bien = 0, fallas = [];
    function pregunta() {
      var q = r.preguntas[n];
      caja.innerHTML = "";
      caja.appendChild(el("p", "quiz-avance", "Pregunta " + (n + 1) + " de " + r.preguntas.length));
      caja.appendChild(el("p", "quiz-pregunta", q.p));
      var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
      var fb = el("p", "quiz-explica");
      q.opciones.forEach(function (o, i) {
        var b = el("button", "opcion", o);
        b.onclick = function () {
          ops.querySelectorAll("button").forEach(function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("correcta"); });
          if (i === q.r) { bien++; fb.textContent = "¡Correcto! " + q.explica; }
          else { b.classList.add("incorrecta"); fallas.push({ p: q.p, o: q.opciones, r: q.r, e: q.explica }); fb.textContent = "Casi. " + porque(q, i) + q.explica; }
          caja.appendChild(fb);
          var sig = el("button", "boton", n + 1 < r.preguntas.length ? "Siguiente →" : "Ver resultado");
          sig.onclick = function () { n++; n < r.preguntas.length ? pregunta() : final(); };
          caja.appendChild(sig);
          sig.scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
        ops.appendChild(b);
      });
    }
    function final() {
      caja.innerHTML = "";
      var total = r.preguntas.length;
      caja.appendChild(el("p", "quiz-puntos", bien + " / " + total));
      caja.appendChild(el("p", null, bien === total ? "¡Perfecto! Te lo sabes todo." : bien >= total - 2 ? "Muy bien. Repasa las que fallaste." : "Buen intento. Vuelve a leer las explicaciones y repítelo."));
      if (!practica) {
        var hechos = lee("retos", {});
        hechos[semana] = Math.max(bien, hechos[semana] || 0);
        guarda("retos", hechos);
        var racha = 0; while (hechos[semana - racha] != null) racha++;
        caja.appendChild(el("p", "racha", "🔥 Racha: " + racha + (racha === 1 ? " semana" : " semanas seguidas")));
      }
      if (bien === total) logro("reto5");
      if (P && fallas.length) P.anota(fallas.map(function (q) { return { q: q.p, a: q.o[q.r], e: q.e || "", m: r.materia }; }));
      segunda(caja, fallas);
      constancia(caja, (practica ? "Práctica: " : "Reto de la semana: ") + r.titulo, r.materia, bien + " de " + total + " correctas", bien);
      var otra = el("button", "boton", "Practicar con otro tema");
      otra.onclick = function () { var k; do { k = Math.floor(Math.random() * RS.length); } while (k === indice && RS.length > 1); reto(k, true); };
      caja.appendChild(otra);
      var comp = el("button", "boton-claro", "Compartir mi resultado");
      comp.onclick = function () {
        var t = "Saqué " + bien + "/" + total + " en el reto de " + r.titulo + " de Raíces y Alas. ¿Lo intentas?";
        if (navigator.share) navigator.share({ text: t, url: location.href.split("#")[0] + "#reto" }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + location.href).then(function () { comp.textContent = "Copiado"; });
      };
      caja.appendChild(comp);
    }
    pregunta();
  }

  // ---------- Materias (colores e íconos compartidos) ----------
  var MATERIAS = [
    { n: "Desarrollo Sustentable", corto: "Sustentable", c: "#2b8a3e", c2: "#8ce99a" },
    { n: "Química", corto: "Química", c: "#5f3dc4", c2: "#b197fc" },
    { n: "Ecología y medio ambiente", corto: "Ecología", c: "#0b7285", c2: "#66d9e8" },
    { n: "Inglés", corto: "Inglés", c: "#d9480f", c2: "#ffc078" }
  ];
  function materia(nombre) { for (var i = 0; i < MATERIAS.length; i++) if (MATERIAS[i].n === nombre) return MATERIAS[i]; return MATERIAS[0]; }
  function imagen(o, cls) {
    if (o && o.img) { var i = el("img", cls); i.src = o.img; i.alt = ""; i.draggable = false; return i; }
    return el("span", (cls || "") + " emoji-img", o ? (o.alt || o) : "");
  }
  function chipsMaterias(actual, alElegir) {
    var fila = el("div", "chips materias");
    // En Inglés se baja el banco del libro; al llegar, la pantalla se vuelve a dibujar si el alumno no ha tocado nada.
    // (Solo dentro de un juego: la barra «Materia de hoy» del menú no se toca.)
    if (actual === "Inglés" && typeof bancoIngles === "function") bancoIngles(function () { if (fila.isConnected && panel.contains(fila)) alElegir("Inglés"); });
    MATERIAS.forEach(function (m) {
      var c = el("button", "chip-materia" + (m.n === actual ? " activo" : ""));
      c.style.setProperty("--c", m.c); c.style.setProperty("--c2", m.c2);
      if (D.iconos && D.iconos[m.n]) c.appendChild(imagen({ img: D.iconos[m.n] }, "chip-ico"));
      c.appendChild(el("span", null, m.corto));
      c.onclick = function () { alElegir(m.n); };
      fila.appendChild(c);
    });
    return fila;
  }
  // Niveles de dificultad compartidos por los juegos (fácil, medio y difícil).
  var NIVELES = [["facil", "🟢 Fácil"], ["medio", "🟡 Medio"], ["dificil", "🔴 Difícil"]];
  function chipsNivel(actual, alElegir, detalle) {
    var fila = el("div", "chips niveles");
    NIVELES.forEach(function (nv) {
      var c = el("button", "chip nivel-" + nv[0] + (nv[0] === actual ? " activo" : ""), nv[1] + (detalle && detalle[nv[0]] ? " · " + detalle[nv[0]] : ""));
      c.onclick = function () { alElegir(nv[0]); };
      fila.appendChild(c);
    });
    return fila;
  }
  function fiesta() {
    efecto("gana");
    var capa = el("div", "fiesta"); document.body.appendChild(capa);
    var colores = ["#2b8a3e", "#5f3dc4", "#0b7285", "#d9480f", "#f59f00", "#e64980"];
    for (var i = 0; i < 40; i++) {
      var p = el("i"); p.style.left = Math.random() * 100 + "%"; p.style.background = colores[i % colores.length];
      p.style.animationDelay = Math.random() * 0.6 + "s"; p.style.animationDuration = 1.6 + Math.random() * 1.2 + "s";
      p.style.transform = "rotate(" + Math.random() * 360 + "deg)"; capa.appendChild(p);
    }
    setTimeout(function () { capa.remove(); }, 3200);
  }
  function reloj(nodo) {
    var t0 = Date.now(), id = setInterval(function () { if (!nodo.isConnected) return clearInterval(id); nodo.textContent = "⏱ " + mmss(Date.now() - t0); }, 500);
    return { para: function () { clearInterval(id); return Date.now() - t0; } };
  }
  function mmss(ms) { var s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function tema(nodo, m) { nodo.style.setProperty("--c", m.c); nodo.style.setProperty("--c2", m.c2); }


  // ---------- Sin prisa (panel Aa) ----------
  // Quita el reloj o baja la velocidad en los juegos que se juegan solos o en un celular. La constancia lo dice.
  function calma() { return !!lee("ajustes", {}).calma; }
  function notaCalma(cont) {
    var p = el("p", "nota-calma"), si = calma();
    p.appendChild(document.createTextNode(si ? "⏳ Estás jugando sin prisa. " : "⏳ ¿Necesitas más tiempo? "));
    var b = el("button", "enlace-boton", si ? "Volver a jugar con reloj" : "Juega sin prisa"); b.type = "button";
    b.onclick = function () { if (window.RAAcc) { window.RAAcc.cambia("calma", !si); ruta(); } };
    p.appendChild(b); cont.appendChild(p);
  }

  // ---------- Registro en clase y constancia ----------
  var P = null; // cuenta de alumno, cupones y racha (puntos.js); se conecta abajo
  var HORAS_CLASE = 8;
  function claseActiva() { var c = lee("clase", null); return c && Date.now() - c.t < HORAS_CLASE * 36e5 ? c : null; }
  function miNombre() { var cu = lee("cuenta", null); if (cu && cu.n) return cu.n; var c = claseActiva(); return (c && c.n) || lee("cartas-nombre", ""); }
  function dosD(n) { return ("0" + n).slice(-2); }
  function fechaHora(t) { var d = new Date(t); return dosD(d.getDate()) + "/" + dosD(d.getMonth() + 1) + "/" + d.getFullYear() + " " + dosD(d.getHours()) + ":" + dosD(d.getMinutes()); }
  // Agrega al final de un juego la constancia (nombre, juego, resultado, hora y código) y, si hay clase, la envía.
  function constancia(cont, juego, materiaN, resultado, puntos, op) {
    op = op || {};
    if (op.calma) resultado += " · sin prisa";
    var t = op.t || Date.now(), caja = el("div", "constancia");
    cont.appendChild(caja);
    var enviado = !!op.enviado, registrado = !!op.enviado, cuponHecho = false, nodoCupon = null;
    function pinta() {
      caja.innerHTML = "";
      var n = op.nombre || miNombre();
      caja.appendChild(el("p", "constancia-titulo", "📋 Constancia"));
      if (!n) {
        caja.appendChild(el("p", null, "Escribe tu nombre para que tu maestro vea que lo hiciste."));
        var f = el("form", "escribe"), i = el("input"); i.maxLength = 30; i.placeholder = "Nombre y apellido";
        var b = el("button", "boton", "Listo"); b.type = "submit";
        f.appendChild(i); f.appendChild(b); caja.appendChild(f);
        f.onsubmit = function (e) { e.preventDefault(); var v = i.value.trim(); if (!v) return; guarda("cartas-nombre", v); pinta(); };
        return;
      }
      caja.appendChild(el("p", "constancia-nombre", n));
      caja.appendChild(el("p", null, juego + (materiaN ? " · " + materiaN : "")));
      caja.appendChild(el("p", "constancia-resultado", resultado));
      caja.appendChild(el("p", "constancia-dato", "Terminado: " + fechaHora(t)));
      var reloj = el("p", "constancia-dato"); var punto = el("span", "constancia-vivo"); reloj.appendChild(punto);
      var hora = el("span"); reloj.appendChild(hora); caja.appendChild(reloj);
      var visto = false, tick = function () { if (hora.isConnected) visto = true; else if (visto) return clearInterval(id); var d = new Date(); hora.textContent = "Hora actual: " + dosD(d.getHours()) + ":" + dosD(d.getMinutes()) + ":" + dosD(d.getSeconds()); };
      var id = setInterval(tick, 1000); tick();
      caja.appendChild(el("p", "constancia-codigo", "Código: " + window.RANube.codigo(n, juego, resultado, t)));
      caja.appendChild(el("p", "constancia-dato", "Comprueba que terminaste esta práctica. No es un certificado de estudios."));
      if (!registrado) { registrado = true; if (!op.ajeno) { maratonMarca(); registraJuego(juego, materiaN, resultado, window.RANube.codigo(n, juego, resultado, t), n, t, op.cupon); } }
      // Cupón de puntos (solo una vez por constancia) si el juego se ganó en difícil. Ver puntos.js.
      if (!cuponHecho && P && !op.ajeno) { cuponHecho = true; nodoCupon = P.cupon(op.cupon, juego); }
      if (nodoCupon) caja.appendChild(nodoCupon);
      var c = claseActiva(), est = el("p", "constancia-dato");
      caja.appendChild(est);
      if (c && !enviado) {
        enviado = true; est.textContent = "Enviando a la clase " + c.c + "…";
        window.RANube.clase.enviar(c.c, Object.assign({}, op.extra || {}, { n: n, j: juego, m: materiaN || "", r: resultado, p: puntos == null ? null : puntos, t: t, k: window.RANube.codigo(n, juego, resultado, t) }, equipo.e != null ? { e: equipo.e } : {}))
          .then(function () { est.textContent = "✓ Registrado en la clase " + c.c; est.className = "constancia-dato ok"; logro("clase"); })
          .catch(function () { est.textContent = "No se pudo enviar a la clase. Enséñale esta pantalla a tu maestro."; est.className = "constancia-dato mal"; });
      } else if (c) { est.textContent = "✓ Registrado en la clase " + c.c; est.className = "constancia-dato ok"; }
      else est.textContent = "Enséñale esta pantalla a tu maestro.";
      maratonBoton(caja);
      if (!op.ajeno && c) {
        var kj = location.hash.slice(1).split("/")[0];
        if (acabeElegible(kj) && !acabeEstado()) { guarda("clase-fin", { c: c.c, a: actRaw.t, j: kj, env: 0 }); pintaActividad(); }
        botonAcabe(caja, true);
      }
    }
    pinta();
  }
  document.addEventListener("ra-clase-fin", function () { barraClase(); });
  function barraClase() {
    var cont = $("#clase-barra"); if (!cont) return;
    cont.innerHTML = "";
    var c = claseActiva();
    if (c) {
      cont.className = "clase-barra activa";
      cont.appendChild(el("span", null, "🏫 En clase " + c.c + " · " + c.n));
      var av = el("small", "clase-aviso", "👀 Mientras estés en clase, tu maestro ve en qué sección del sitio estás y si sales de la página. "); var pv = el("a", null, "Qué se guarda"); pv.href = "privacidad.html"; av.appendChild(pv); cont.appendChild(av);
      var s = el("button", "boton-claro chico", "Salir"); s.onclick = function () { guarda("clase", null); barraClase(); document.dispatchEvent(new CustomEvent("ra-clase")); };
      cont.appendChild(s);
      var eq = el("div", "clase-equipo"); eq.id = "clase-equipo"; eq.hidden = true; cont.appendChild(eq);
      var act = el("div", "clase-act"); act.id = "clase-act"; act.hidden = true; cont.appendChild(act);
      if (window.RANube.clase.unirme) window.RANube.clase.unirme(c.c, c.n).catch(function () {});
      escuchaActividad(c); return;
    }
    escuchaActividad(null);
    if (!window.RA_FIREBASE && !window.RANube.local) { cont.hidden = true; return; }
    cont.className = "clase-barra";
    var abre = el("button", "boton-claro", "🏫 ¿Estás en clase? Escribe el código de tu maestro");
    cont.appendChild(abre);
    abre.onclick = function () {
      cont.innerHTML = "";
      var f = el("form", "clase-form");
      var n = el("input"); n.maxLength = 30; n.placeholder = "Tu nombre y apellido"; n.setAttribute("aria-label", "Tu nombre y apellido"); n.value = lee("cartas-nombre", "");
      var k = el("input"); k.maxLength = 5; k.placeholder = "Código"; k.setAttribute("aria-label", "Código de la clase"); k.setAttribute("autocapitalize", "characters"); k.autocomplete = "off";
      var b = el("button", "boton", "Entrar"); b.type = "submit";
      var msg = el("p", "quiz-explica"); msg.setAttribute("role", "status");
      f.appendChild(n); f.appendChild(k); f.appendChild(b); cont.appendChild(f); cont.appendChild(msg);
      n.focus();
      f.onsubmit = function (e) {
        e.preventDefault();
        var nom = n.value.trim(), cod = k.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!nom) return n.focus();
        if (cod.length !== 5) return k.focus();
        b.disabled = true; msg.textContent = "Buscando la clase…"; msg.className = "quiz-explica";
        window.RANube.clase.abierta(cod).then(function (si) {
          if (!si) { b.disabled = false; msg.textContent = "No hay una clase abierta con el código " + cod + "."; msg.className = "quiz-explica mal"; return; }
          // Primero se anota en la clase: si el código ya caducó (12 h), Firebase lo rechaza y no entra.
          return (window.RANube.clase.unirme ? window.RANube.clase.unirme(cod, nom) : Promise.resolve()).then(function () {
            guarda("cartas-nombre", nom); guarda("clase", { c: cod, n: nom, t: Date.now() }); barraClase();
            document.dispatchEvent(new CustomEvent("ra-clase"));
          });
        }).catch(function (er) {
          b.disabled = false; msg.className = "quiz-explica mal";
          msg.textContent = /permission/i.test(String(er && (er.code || er.message))) ? "La clase " + cod + " ya terminó. Pídele a tu maestro el código de hoy." : "No se pudo conectar. Revisa tu internet e inténtalo otra vez.";
        });
      };
    };
  }

  // ---------- Modo profe: el docente elige desde su panel el juego (y la materia) para toda la clase ----------
  var fijaMateria = {
    memorama: function (m) { memoEstado.materia = m; memoEstado.set = 0; },
    sopa: function (m) { sopaEstado.materia = m; },
    palabra: function (m) { palEstado.materia = m; },
    papa: function (m) { papaEstado.materia = m; }
  };
  // Otros datos de la actividad del docente (p. ej. la conversación de Conversa en equipo): fijaExtra[juego](actividad).
  var fijaExtra = {};
  var fijaNivel = {
    memorama: function (n) { memoEstado.nivel = n; },
    sopa: function (n) { sopaEstado.nivel = n; },
    palabra: function (n) { palEstado.nivel = n; },
    escribe: function (n) { escEstado.nivel = n; },
    ordena: function (n) { ordEstado.nivel = n; },
    papa: function (n) { papaEstado.segundos = { facil: 15, medio: 10, dificil: 5 }[n] || 10; }
  };
  // Materia de hoy: el alumno (o el docente en el proyector) elige la materia y todos los juegos abren en ella durante el día.
  function temaHoy() { var t = lee("tema-hoy", null); return t && t.d === hoyClave() ? t.m : null; }
  function aplicaTemaHoy() { var m = temaHoy(); if (m) Object.keys(fijaMateria).forEach(function (k) { fijaMateria[k](m); }); }
  function barraTema() {
    var cont = $("#juegos-tema"); if (!cont) return;
    cont.innerHTML = "";
    var m = temaHoy();
    cont.appendChild(el("p", "papa-etiqueta", m ? "📚 Materia de hoy: " + m : "📚 ¿Qué materia ves hoy?"));
    cont.appendChild(chipsMaterias(m, function (n) { guarda("tema-hoy", n === m ? null : { m: n, d: hoyClave() }); aplicaTemaHoy(); barraTema(); }));
    cont.appendChild(el("p", "nota-reco", m ? "Los juegos abren en " + m + " hasta mañana. Tócala otra vez para quitarla." : "Elígela y los juegos abrirán en esa materia todo el día."));
  }
  // ---------- Libro de inglés: el capítulo elegido es la base de todos los juegos de Inglés ----------
  // Datos en contenido/libro-ingles.yaml (D.libro). Se guarda en ra-capitulo {n, d} y vale solo ese día.
  // El modo profe lo manda en clases/<CÓDIGO>/actividad.cap y se aplica igual en el celular de cada alumno.
  var LIBRO = D.libro || [];
  var ORIG = { retos: D.retos, memorama: D.memorama, escribe: D.escribe, ordena: D.ordena, pronuncia: D.pronuncia, habla: D.habla, clasifica: D.clasifica,
    dictado: D.dictado, vof: D.vof, ahorcado: D.ahorcado, sopa: D.sopa, palabra: D.palabra, papa: D.papa, dibuja: D.dibuja };
  var LIBRO_ICONO = { img: "juegos-img/1f4d6.svg", alt: "📖" };
  function capitulo(n) { for (var i = 0; i < LIBRO.length; i++) if (LIBRO[i].n === n) return LIBRO[i]; return null; }
  function capHoy() { var c = lee("capitulo", null); return c && c.d === hoyClave() ? capitulo(c.n) : null; }
  function nombreCap(c) { return "Capítulo " + c.n + " · " + c.titulo; }
  function conMateria(obj, valor) { var o = {}; Object.keys(obj || {}).forEach(function (k) { o[k] = obj[k]; }); o["Inglés"] = valor; return o; }
  function palabraSola(w) { return /^[A-Za-z]+$/.test(w) ? w.toUpperCase() : null; }
  function unicas(a) { var v = {}; return a.filter(function (x) { if (!x || v[x]) return false; v[x] = 1; return true; }); }
  // Banco grande del libro (300 preguntas por capítulo, docs/preguntas/cap-NN.json; D.banco = {n: dirección}).
  // Se baja solo cuando hace falta: con capítulo, solo el suyo; sin capítulo y en Inglés, los 28.
  // El service worker los guarda, así que lo ya visitado sigue funcionando sin internet.
  var BANCO = {}, URLS_BANCO = D.banco || {}, BAJANDO = {}, clicsPanel = 0;
  var GRUPO_TIPO = { "Oraciones": "Gramática" }, ORDEN_TIPOS = ["Vocabulario", "Ortografía", "Gramática", "Verbos"];
  function bajaCap(n) {
    n = String(n);
    if (BANCO[n]) return Promise.resolve(BANCO[n]);
    if (!URLS_BANCO[n]) return Promise.resolve(null);
    if (!BAJANDO[n]) BAJANDO[n] = fetch(URLS_BANCO[n]).then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (d) { BANCO[n] = d; return d; }).catch(function () { delete BAJANDO[n]; return null; });
    return BAJANDO[n];
  }
  function bancoListo() { var c = capHoy(); return c ? !!BANCO[String(c.n)] || !URLS_BANCO[String(c.n)] : Object.keys(URLS_BANCO).every(function (k) { return BANCO[k]; }); }
  // Baja lo que falte para Inglés. Si al terminar el alumno no ha tocado nada en la pantalla, la vuelve a dibujar con todo el banco.
  function bancoIngles(redibuja) {
    if (bancoListo()) return true;
    var c = capHoy(), ns = c ? [String(c.n)] : Object.keys(URLS_BANCO);
    setTimeout(function () {
      var marcaClics = clicsPanel, hash = location.hash;
      Promise.all(ns.map(bajaCap)).then(function () {
        aplicaLibro();
        if (redibuja && clicsPanel === marcaClics && location.hash === hash && bancoListo()) redibuja();
      });
    }, 0);
    return false;
  }
  // Agrupa las preguntas del banco en categorías por tipo (sirven para la ruleta, la trivia y los juegos de acción).
  function retosBanco(bancos, et) {
    var por = {};
    bancos.forEach(function (b) {
      (b.q || []).forEach(function (q) {
        var t = GRUPO_TIPO[q[4]] || q[4] || "Gramática";
        (por[t] = por[t] || []).push({ p: q[0], opciones: q[1], r: q[2], explica: q[3] });
      });
    });
    return ORDEN_TIPOS.concat(Object.keys(por).filter(function (t) { return ORDEN_TIPOS.indexOf(t) < 0; }))
      .filter(function (t) { return por[t] && por[t].length; })
      .map(function (t) { return { titulo: et + " · " + t, materia: "Inglés", preguntas: por[t] }; });
  }
  function aplicaLibro() {
    Object.keys(ORIG).forEach(function (k) { D[k] = ORIG[k]; });
    var c = capHoy();
    if (c && !c.vocab) return; // todavía no llega datos-libro.js
    if (!c) {
      // Sin capítulo: el banco general de Inglés más las 8,400 preguntas del libro (si ya se bajaron).
      var todos = Object.keys(BANCO).sort(function (a, b) { return a - b; }).map(function (k) { return BANCO[k]; });
      if (todos.length) {
        var extra = retosBanco(todos, "Libro de inglés"), orig = ORIG.retos.filter(function (r) { return r.materia === "Inglés"; });
        // Las preguntas del banco general entran en Gramática para no tener demasiadas categorías en la ruleta.
        extra.forEach(function (r) { if (/Gramática$/.test(r.titulo)) orig.forEach(function (o) { r.preguntas = r.preguntas.concat(o.preguntas); }); });
        D.retos = ORIG.retos.filter(function (r) { return r.materia !== "Inglés"; }).concat(extra);
        var vfs = (ORIG.vof["Inglés"] || []).slice();
        todos.forEach(function (b) { vfs = vfs.concat(b.v || []); });
        D.vof = conMateria(ORIG.vof, vfs);
      }
      return;
    }
    var V = c.vocab || [], img = V.filter(function (v) { return v[2] && v[2].img; }), verbos = c.verbos || [], ora = c.oraciones || [];
    var et = "Cap. " + c.n + " · " + c.titulo;
    var B = BANCO[String(c.n)];
    if (B) {
      // Con capítulo: solo sus 300 preguntas (incluyen las 10 y las V/F escritas en el libro).
      D.retos = ORIG.retos.filter(function (r) { return r.materia !== "Inglés"; }).concat(retosBanco([B], "Cap. " + c.n));
      D.vof = conMateria(ORIG.vof, B.v || []);
    } else {
      // Mientras baja (o sin internet la primera vez): las preguntas escritas en el libro.
      var qs = (c.preguntas || []).map(function (q) { return { p: q[0], opciones: q[1], r: q[2], explica: q[3] }; });
      var retosCap = [];
      for (var i = 0; i < qs.length; i += 5) retosCap.push({ titulo: et + (qs.length > 5 ? " (" + (i / 5 + 1) + ")" : ""), materia: "Inglés", preguntas: qs.slice(i, i + 5) });
      D.retos = ORIG.retos.filter(function (r) { return r.materia !== "Inglés"; }).concat(retosCap);
      D.vof = conMateria(ORIG.vof, c.vof || []);
    }
    D.ahorcado = conMateria(ORIG.ahorcado, V.filter(function (v) { return v[0].length >= 3; }).map(function (v) { return [v[0], "En español: " + v[1]]; }));
    var sueltas = unicas(V.map(function (v) { return palabraSola(v[0]); }).concat(verbos.map(function (v) { return palabraSola(v[0]); })));
    var sopa = sueltas.filter(function (w) { return w.length >= 3 && w.length <= 10; });
    if (sopa.length < 8) sopa = unicas(sopa.concat(ORIG.sopa["Inglés"] || []));
    D.sopa = conMateria(ORIG.sopa, sopa);
    var pal = V.filter(function (v) { var w = palabraSola(v[0]); return w && w.length >= 4 && w.length <= 7; }).map(function (v) { return [v[0].toUpperCase(), "En inglés. En español: " + v[1]]; });
    if (pal.length < 3) pal = pal.concat(ORIG.palabra["Inglés"] || []);
    D.palabra = conMateria(ORIG.palabra, pal);
    D.papa = conMateria(ORIG.papa, unicas(sueltas.concat(ORIG.papa["Inglés"] || [])));
    var memo = ORIG.memorama.filter(function (m) { return m.materia !== "Inglés"; });
    if (img.length >= 6) memo.push({ materia: "Inglés", titulo: "Cap. " + c.n + " · Imágenes", imagenes: "si", pares: img.map(function (v) { return [v[2], v[0]]; }) });
    memo.push({ materia: "Inglés", titulo: "Cap. " + c.n + " · Inglés y español", pares: V.map(function (v) { return [v[0], v[1]]; }) });
    var vp = verbos.filter(function (v) { return v[1] && v[1] !== v[0]; });
    if (vp.length >= 6) memo.push({ materia: "Inglés", titulo: "Cap. " + c.n + " · Verbos en pasado", pares: vp.map(function (v) { return [v[0], v[1]]; }) });
    D.memorama = memo;
    D.escribe = (img.length >= 6 ? img : V).map(function (v) { return [v[2] && v[2].img ? v[2] : LIBRO_ICONO, v[1], v[0]]; });
    if (ora.length) { D.ordena = ora.map(function (o) { return { o: o[0], e: o[1] }; }); D.pronuncia = ora.map(function (o) { return o[0]; }); }
    if (img.length >= 4) { var h = {}; h["📖 " + et] = img.map(function (v) { return [v[2], v[0], v[1]]; }); Object.keys(ORIG.habla || {}).forEach(function (k) { h[k] = ORIG.habla[k]; }); D.habla = h; }
    if (c.clasifica) D.clasifica = [{ titulo: c.clasifica.titulo + " (" + et + ")", regla: c.clasifica.regla, materia: "Inglés", lados: c.clasifica.lados, tarjetas: c.clasifica.tarjetas }].concat(ORIG.clasifica || []);
    if (img.length >= 6) D.dibuja = conMateria(ORIG.dibuja, img.map(function (v) { return v[0]; }));
    // Dictado: textos armados con las oraciones del capítulo y sus palabras y verbos.
    var dd = ORIG.dictado || {}, tx = {}, pw = {}, tema = "📖 " + et;
    var junta = function (a) { return { t: a.map(function (o) { return o[0] + "."; }).join(" "), es: "" }; };
    tx[tema] = { Chico: [], Mediano: [], Largo: [] };
    for (var j = 0; j + 1 < ora.length; j += 2) tx[tema].Chico.push(junta(ora.slice(j, j + 2)));
    for (j = 0; j + 3 < ora.length; j += 4) tx[tema].Mediano.push(junta(ora.slice(j, j + 4)));
    if (ora.length) tx[tema].Largo.push(junta(ora));
    pw[tema] = { palabras: V.map(function (v) { return [v[0], v[1]]; }), verbos: verbos.map(function (v) { return [v[0], v[3] || v[1]]; }) };
    Object.keys(dd.textos || {}).forEach(function (k) { tx[k] = dd.textos[k]; });
    Object.keys(dd.palabras || {}).forEach(function (k) { pw[k] = dd.palabras[k]; });
    D.dictado = { textos: tx, palabras: pw };
  }
  // Fija el capítulo para hoy (null lo quita). Con capítulo, los juegos abren en Inglés.
  function fijaCapitulo(n, profe) {
    var c = n ? capitulo(+n) : null;
    guarda("capitulo", c ? { n: c.n, d: hoyClave(), profe: !!profe } : null);
    if (c) { guarda("tema-hoy", { m: "Inglés", d: hoyClave() }); aplicaTemaHoy(); }
    // Primero el contenido del libro: mientras no esté, los juegos se quedan con lo que tenían.
    if (c && !MOD.libro.listo) carga("libro").catch(function () {}); else aplicaLibro();
    barraLibro(); barraTema();
    bancoIngles(null);
  }
  function barraLibro() {
    var cont = $("#juegos-libro"); if (!cont || !LIBRO.length) return;
    cont.innerHTML = "";
    var c = capHoy(), info = lee("capitulo", null);
    cont.appendChild(el("p", "papa-etiqueta", c ? "📖 Libro de inglés: " + nombreCap(c) : "📖 ¿Qué capítulo del libro de inglés vemos?"));
    var s = el("select"); s.setAttribute("aria-label", "Capítulo del libro de inglés");
    var o0 = el("option", null, "Sin capítulo (banco general de Inglés)"); o0.value = ""; s.appendChild(o0);
    var grupo = null, g = null;
    LIBRO.forEach(function (x) {
      if (x.curso !== grupo) { grupo = x.curso; g = el("optgroup"); g.label = x.curso + " · " + x.nivel; s.appendChild(g); }
      var o = el("option", null, x.n + ". " + x.titulo); o.value = x.n; if (c && c.n === x.n) o.selected = true; g.appendChild(o);
    });
    s.onchange = function () { fijaCapitulo(s.value || null); };
    cont.appendChild(s);
    cont.appendChild(el("p", "nota-reco", c ? c.tema + ". Todos los juegos de Inglés usan el vocabulario, los verbos, las oraciones y las preguntas de este capítulo hasta mañana" + (info && info.profe ? " (lo eligió tu maestro)." : ".") : "Elige el capítulo que vimos en clase y los juegos de Inglés usarán solo su vocabulario, verbos, oraciones y preguntas."));
  }
  var quitarAct = null, actClase = null, actRaw = null, quitarEq = null, equipo = { cfg: null, e: null };
  // «Ya acabé»: sale solo cuando el alumno terminó el juego (o el maratón) que puso el docente, o un juego con el capítulo que eligió.
  // ra-clase-fin = { c, a: actividad.t, j, env } · se avisa en clases/<C>/alumnos/<uid>/fin = { t, a, j }.
  function acabeElegible(k) {
    if (!claseActiva() || !actRaw) return false;
    if (actRaw.tipo === "maraton") return k === "maraton";
    if (actRaw.tipo === "capitulo") return !!k;
    return !!actRaw.juego && k === actRaw.juego;
  }
  function acabeEstado() { var f = lee("clase-fin", null), c = claseActiva(); return f && c && actRaw && f.c === c.c && f.a === actRaw.t ? f : null; }
  function botonAcabe(cont, grande) {
    var f = acabeEstado(); if (!f) return;
    var c = claseActiva();
    if (f.env) { cont.appendChild(el("span", "acabe-listo", "✅ Ya le avisaste a tu maestro que acabaste")); return; }
    var b = el("button", "boton acabe" + (grande ? " acabe-grande" : " chico"), "✅ Ya acabé");
    b.onclick = function () {
      b.disabled = true; b.textContent = "Avisando…";
      window.RANube.clase.acabe(c.c, c.n, { t: window.RANube.ahora ? window.RANube.ahora() : Date.now(), a: f.a, j: f.j || "" }).then(function () {
        f.env = 1; guarda("clase-fin", f); aviso("✅ Tu maestro ya sabe que acabaste"); pintaActividad();
        var otros = document.querySelectorAll(".acabe"); Array.prototype.forEach.call(otros, function (x) { var s = el("span", "acabe-listo", "✅ Ya le avisaste a tu maestro que acabaste"); x.replaceWith(s); });
      }).catch(function () { b.disabled = false; b.textContent = "No se pudo avisar. Toca otra vez."; });
    };
    cont.appendChild(b);
  }
  // ---------- Torneo por equipos ----------
  var EQUIPOS = [["🔴", "Rojo", "#e03131"], ["🔵", "Azul", "#1971c2"], ["🟢", "Verde", "#2f9e44"], ["🟡", "Amarillo", "#f08c00"], ["🟣", "Morado", "#7048e8"], ["🟠", "Naranja", "#e8590c"]];
  function pintaEquipo() {
    var box = $("#clase-equipo"); if (!box) return;
    var q = equipo.e != null && EQUIPOS[equipo.e];
    box.hidden = !equipo.cfg;
    if (equipo.cfg && equipo.cfg.modo === "individual") { box.textContent = "🏆 Torneo individual: cada juego que termines te suma un punto. ¡Mira el ranking en la pantalla!"; box.style.setProperty("--eq", "#e67700"); return; }
    if (equipo.cfg && equipo.cfg.modo === "elige" && !q) {
      box.innerHTML = ""; box.style.removeProperty("--eq");
      box.appendChild(el("p", null, "👥 Escoge tu equipo:"));
      var fila = el("div", "elige-equipo");
      for (var i = 0; i < (equipo.cfg.n || 0); i++) (function (i) {
        var x = EQUIPOS[i], b = el("button", "boton chico", x[0] + " " + x[1]); b.style.background = x[2];
        b.onclick = function () { var c = claseActiva(); if (!c) return; fila.querySelectorAll("button").forEach(function (y) { y.disabled = true; }); window.RANube.clase.eligeEquipo(c.c, i).catch(function () { aviso("No se pudo elegir equipo. Inténtalo otra vez."); pintaEquipo(); }); };
        fila.appendChild(b);
      })(i);
      box.appendChild(fila); return;
    }
    box.textContent = !equipo.cfg ? "" : q ? q[0] + " Tu equipo: " + q[1] + ". Cada juego que termines le suma un punto." : "👥 Hay torneo por equipos. Espera a que tu maestro te asigne equipo.";
    if (q) box.style.setProperty("--eq", q[2]); else box.style.removeProperty("--eq");
  }
  // ---------- Maratón: varios juegos elegidos por el docente, con tiempo límite ----------
  function maraton() { return actClase && actClase.tipo === "maraton" ? actClase : null; }
  function maratonEstado() {
    var a = maraton(); if (!a) return null;
    var st = lee("maraton", null);
    if (!st || st.t !== a.t) { st = { t: a.t, hechos: [], ini: null, fin: null, enviado: false }; guarda("maraton", st); }
    return st;
  }
  function maratonSig() { var a = maraton(), st = maratonEstado(); return a && st ? a.juegos.filter(function (j) { return st.hechos.indexOf(j) < 0; })[0] : null; }
  function maratonResta() { var st = maratonEstado(); return st && st.fin ? st.fin - Date.now() : null; }
  function maratonVa(j) {
    var a = maraton(); if (!a) return;
    if (a.materia && fijaMateria[j]) fijaMateria[j](a.materia);
    if (a.nivel && fijaNivel[j]) fijaNivel[j](a.nivel);
    if (location.hash.slice(1).split("/")[0] === j) ruta(); else location.hash = j;
  }
  function maratonMarca() {
    var a = maraton(), st = maratonEstado(); if (!a || !st || !st.ini || st.enviado) return;
    var k = location.hash.slice(1).split("/")[0], r = maratonResta();
    if (r != null && r <= 0) return;
    if (a.juegos.indexOf(k) >= 0 && st.hechos.indexOf(k) < 0) { st.hechos.push(k); guarda("maraton", st); barraMaraton(); }
  }
  function maratonBoton(caja) {
    var a = maraton(), st = maratonEstado(); if (!a || !st || !st.ini || st.enviado) return;
    if (location.hash.slice(1).split("/")[0] === "maraton") return;
    var sig = maratonSig(), b;
    if (sig && maratonResta() > 0) { b = el("button", "boton maraton-sig", "🏃 Siguiente juego del maratón: " + nombreJuego(sig) + " →"); b.onclick = function () { maratonVa(sig); }; }
    else { b = el("button", "boton maraton-sig", "🏁 Ver mi resultado del maratón"); b.onclick = function () { location.hash = "maraton"; }; }
    caja.appendChild(b);
  }
  var relojMaraton = null;
  function barraMaraton() {
    var bar = $("#maraton-barra"), a = maraton(), st = maratonEstado();
    document.body.classList.toggle("con-maraton", !!(a && st && st.ini && !st.enviado));
    if (!a || !st || !st.ini || st.enviado) { if (bar) bar.remove(); if (relojMaraton) { clearInterval(relojMaraton); relojMaraton = null; } return; }
    if (!bar) { bar = el("div", "maraton-barra"); bar.id = "maraton-barra"; document.body.appendChild(bar); }
    function pinta() {
      var r = maratonResta(), sig = maratonSig();
      bar.innerHTML = "";
      bar.appendChild(el("span", null, "🏃 " + st.hechos.length + "/" + a.juegos.length));
      bar.appendChild(el("span", "maraton-tiempo" + (r < 60000 ? " urgente" : ""), "⏱ " + mmss(Math.max(0, r))));
      var b = el("button", "boton-claro chico", sig && r > 0 ? "Siguiente: " + nombreJuego(sig) : "🏁 Resultado");
      b.onclick = function () { if (sig && r > 0) maratonVa(sig); else location.hash = "maraton"; };
      bar.appendChild(b);
      if (r <= 0 && location.hash !== "#maraton") { clearInterval(relojMaraton); relojMaraton = null; aviso("⏱ ¡Se acabó el tiempo del maratón!"); location.hash = "maraton"; }
    }
    pintaBarra = pinta; pinta();
    if (!relojMaraton) relojMaraton = setInterval(function () { if (!$("#maraton-barra")) { clearInterval(relojMaraton); relojMaraton = null; return; } pintaBarra(); }, 1000);
  }
  var pintaBarra = function () {};
  function maratonPagina() {
    var a = maraton();
    cabecera("Maratón de juegos", a ? a.juegos.length + " juegos · " + a.min + " minutos" + (a.materia ? " · " + a.materia : "") : "");
    var caja = el("div", "quiz maraton"); panel.appendChild(caja);
    if (!a) { caja.appendChild(el("p", null, "Ahora no hay maratón. Tu maestro lo abre desde su panel.")); return; }
    var st = maratonEstado(), r = maratonResta(), sig = maratonSig();
    var ul = el("ol", "maraton-lista");
    a.juegos.forEach(function (j) { var hecho = st.hechos.indexOf(j) >= 0; ul.appendChild(el("li", hecho ? "hecho" : "", (hecho ? "✅ " : "⬜ ") + nombreJuego(j))); });
    if (!st.ini) {
      caja.appendChild(el("p", null, "Juega estos juegos en orden. Tienes " + a.min + " minutos en total desde que toques «Empezar». Cada juego terminado cuenta."));
      caja.appendChild(ul);
      var b = el("button", "boton", "🏃 ¡Empezar!");
      b.onclick = function () { st.ini = Date.now(); st.fin = st.ini + a.min * 60000; guarda("maraton", st); barraMaraton(); maratonVa(a.juegos[0]); };
      caja.appendChild(b); return;
    }
    caja.appendChild(ul);
    if (sig && r > 0 && !st.enviado) {
      caja.appendChild(el("p", "maraton-tiempo-grande", "⏱ Te quedan " + mmss(r)));
      var s = el("button", "boton", "Seguir con " + nombreJuego(sig) + " →"); s.onclick = function () { maratonVa(sig); }; caja.appendChild(s);
      return;
    }
    var todos = st.hechos.length === a.juegos.length, uso = Math.min(Date.now(), st.fin) - st.ini;
    if (st.fin_real == null) { st.fin_real = Date.now(); guarda("maraton", st); }
    caja.appendChild(el("p", "quiz-puntos", st.hechos.length + " / " + a.juegos.length));
    caja.appendChild(el("p", null, todos ? "¡Terminaste el maratón en " + mmss(Math.min(st.fin_real, st.fin) - st.ini) + "!" : "Se acabó el tiempo. Terminaste " + st.hechos.length + " de " + a.juegos.length + " juegos."));
    if (todos) fiesta();
    var res = todos ? "Completó los " + a.juegos.length + " juegos en " + mmss(Math.min(st.fin_real, st.fin) - st.ini) : "Terminó " + st.hechos.length + " de " + a.juegos.length + " juegos (se acabó el tiempo)";
    var enviado = st.enviado;
    st.enviado = true; guarda("maraton", st); barraMaraton();
    constancia(caja, "Maratón de " + a.juegos.length + " juegos", a.materia || "", res, st.hechos.length, { enviado: enviado, t: st.fin_real });
  }

  function nombreNivel(n) { for (var i = 0; i < NIVELES.length; i++) if (NIVELES[i][0] === n) return NIVELES[i][1]; return ""; }
  function nombreJuego(j) { var t = document.querySelector(".juego-" + j + " strong"); return t ? t.textContent : j; }
  function escuchaActividad(c) {
    if (quitarAct) { quitarAct(); quitarAct = null; }
    if (quitarEq) { quitarEq(); quitarEq = null; }
    actClase = null; actRaw = null; equipo = { cfg: null, e: null }; barraMaraton();
    if (!c || !window.RANube || !window.RANube.clase.escucharActividad) return;
    if (window.RANube.clase.escucharEquipo) quitarEq = window.RANube.clase.escucharEquipo(c.c, function (cfg, e) { equipo = { cfg: cfg, e: cfg && e != null ? e : null }; pintaEquipo(); });
    quitarAct = window.RANube.clase.escucharActividad(c.c, function (a) {
      // Capítulo del libro elegido por el docente: se aplica aunque no haya juego (tipo "capitulo").
      if (a && a.cap && capitulo(+a.cap)) { var ya = lee("capitulo", null); if (!ya || ya.n !== +a.cap || ya.d !== hoyClave() || !ya.profe) { fijaCapitulo(+a.cap, true); if (a.tipo === "capitulo") aviso("📖 Tu maestro eligió el " + nombreCap(capitulo(+a.cap)) + " del libro de inglés"); if (location.hash.length > 1 && a.tipo === "capitulo") ruta(); } }
      capClase = a && a.tipo === "capitulo" && capitulo(+a.cap) ? capitulo(+a.cap) : null;
      actRaw = a && a.t ? a : null;
      actClase = a && a.juego && juegos[a.juego] ? a : null;
      pintaActividad(); barraMaraton();
      if (!actClase) return;
      var vistas = lee("clase-act", {});
      if (vistas[c.c] === actClase.t) return;
      vistas = {}; vistas[c.c] = actClase.t; guarda("clase-act", vistas);
      abreActividad(true);
    });
  }
  var capClase = null;
  function pintaActividad() {
    var box = $("#clase-act"); if (!box) return;
    box.innerHTML = ""; box.hidden = !actClase && !capClase;
    if (!actClase) { if (capClase) { box.appendChild(el("span", null, "📖 Tu maestro eligió el " + nombreCap(capClase) + " del libro de inglés. Juega lo que quieras: los juegos de Inglés usan ese capítulo.")); botonAcabe(box); } return; }
    if (actClase.cap && capitulo(+actClase.cap)) box.appendChild(el("span", null, "📖 " + nombreCap(capitulo(+actClase.cap)) + " · "));
    if (actClase.tipo === "maraton") box.appendChild(el("span", null, "🏃 Maratón: " + actClase.juegos.length + " juegos en " + actClase.min + " minutos"));
    else box.appendChild(el("span", null, "📌 Tu maestro eligió: " + nombreJuego(actClase.juego) + (actClase.materia ? " · " + actClase.materia : "") + (actClase.nivel ? " · " + nombreNivel(actClase.nivel) : "")));
    var ir = el("button", "boton chico", "Ir al juego"); ir.onclick = function () { abreActividad(false); };
    box.appendChild(ir);
    botonAcabe(box);
  }
  function abreActividad(nueva) {
    var a = actClase; if (!a) return;
    (a.tipo === "maraton" ? a.juegos : [a.juego]).forEach(function (j) {
      if (a.materia && fijaMateria[j]) fijaMateria[j](a.materia);
      if (a.nivel && fijaNivel[j]) fijaNivel[j](a.nivel);
      if (fijaExtra[j]) fijaExtra[j](a);
    });
    if (nueva) aviso(a.tipo === "maraton" ? "🏃 ¡Empieza el maratón!" : "📌 Tu maestro eligió " + nombreJuego(a.juego) + (a.materia ? " de " + a.materia : ""));
    var destino = a.juego + (a.sala ? "/" + a.sala : "");
    if (location.hash.slice(1) === destino || (!a.sala && location.hash.slice(1).split("/")[0] === a.juego)) ruta(); else location.hash = destino;
  }

  // ---------- Ajustes: ahora en el panel de accesibilidad del sitio (accesibilidad.js); aquí solo un acceso ----------
  function ajustes() { var a = lee("ajustes", {}) || {}; if (a.sonido === undefined) a.sonido = true; if (!a.tema) a.tema = "claro"; return a; }
  function aplicaAjustes() {
    if (window.RAAcc) return window.RAAcc.aplica();
    var a = ajustes(), h = document.documentElement;
    var oscuro = a.tema === "oscuro" || (a.tema === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    h.classList.toggle("oscuro", !!oscuro); h.classList.toggle("letra-grande", !!a.letra);
    var quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.classList.toggle("sin-anim", a.anim === false); h.classList.toggle("anima", a.anim !== false && !quieto);
  }
  function barraAjustes() {
    var cont = $("#juegos-ajustes"); if (!cont) return;
    cont.innerHTML = "";
    var a = ajustes();
    var b1 = el("button", "ajuste", "Aa Letra, colores y sonido " + (a.sonido === false ? "🔇" : "🔊"));
    b1.title = "Abre el panel de accesibilidad (también está en el botón Aa de arriba)";
    b1.onclick = function () { if (window.RAAcc) window.RAAcc.abre(); };
    var b4 = el("a", "ajuste", "🏆 Mis logros"); b4.href = "#progreso";
    var b6 = el("a", "ajuste", "🎟 Mis puntos"); b6.href = "#puntos";
    var b7 = el("a", "ajuste", "📒 Mis errores"); b7.href = "#cuaderno";
    [b1, b4, b6, b7].forEach(function (b) { cont.appendChild(b); });
  }

  // ---------- Sonidos y animaciones al acertar o fallar ----------
  var ultimoEfecto = 0;
  function efecto(tipo, nodo) {
    var ahora = Date.now();
    if (tipo !== "gana" && ahora - ultimoEfecto < 150) return;
    ultimoEfecto = ahora;
    // Ritmo y aciertos (presencia.js para el docente y «Mi avance» del alumno).
    if (tipo === "bien" || tipo === "mal") { avanceSuma(tipo === "bien" ? 1 : 0, 1, 0); try { document.dispatchEvent(new CustomEvent("ra-respuesta", { detail: { ok: tipo === "bien" } })); } catch (e) {} }
    if (nodo && nodo.classList) { var c = tipo === "mal" ? "anim-mal" : "anim-bien"; nodo.classList.remove(c); void nodo.offsetWidth; nodo.classList.add(c); }
    if (!ajustes().sonido) return;
    if (tipo === "bien") { sonidoLibre(660, 0.09, "sine", 0.08); setTimeout(function () { sonidoLibre(990, 0.12, "sine", 0.08); }, 90); }
    else if (tipo === "mal") { sonidoLibre(196, 0.25, "sawtooth", 0.04); if (navigator.vibrate) navigator.vibrate(60); }
    else if (tipo === "gana") [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { sonidoLibre(f, 0.16, "triangle", 0.08); }, i * 110); });
  }
  // Detecta aciertos y fallos en cualquier juego por las clases que ya usan (también los juegos extra).
  var CLASES_BIEN = ["correcta", "hecha", "hallada", "ok"], CLASES_MAL = ["incorrecta", "fallo", "error", "mal"];
  var pendiente = null;
  function revisaNodo(n, viejas) {
    if (!n.classList || n.classList.contains("constancia-dato")) return;
    var nuevas = function (lista) { return lista.some(function (c) { return n.classList.contains(c) && (!viejas || viejas.split(" ").indexOf(c) < 0); }); };
    var mal = nuevas(CLASES_MAL), bien = !mal && nuevas(CLASES_BIEN);
    if (!mal && !bien) return;
    if (!pendiente || mal) pendiente = { tipo: mal ? "mal" : "bien", nodo: n };
    setTimeout(function () { if (pendiente) { efecto(pendiente.tipo, pendiente.nodo); pendiente = null; } }, 40);
  }
  if (window.MutationObserver) new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === "attributes") revisaNodo(m.target, m.oldValue || "");
      else Array.prototype.forEach.call(m.addedNodes, function (n) { revisaNodo(n, null); });
    });
  }).observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });

  // ---------- Insignias y rachas (se guardan en el teléfono) ----------
  var INSIGNIAS = [
    ["primer", "🌱", "Primer juego", "Terminaste tu primer juego."],
    ["muro", "🧱", "Buena pronunciación", "Sacaste 90 % o más en el Muro de pronunciación."],
    ["diez", "⭐", "Diez juegos", "Terminaste 10 juegos."],
    ["cincuenta", "🏆", "Cincuenta juegos", "Terminaste 50 juegos."],
    ["racha3", "🔥", "Tres días seguidos", "Jugaste 3 días seguidos."],
    ["racha7", "🌋", "Una semana seguida", "Jugaste 7 días seguidos."],
    ["materias", "🌎", "Todas las materias", "Jugaste algo de las 4 materias."],
    ["reto5", "🎯", "Reto perfecto", "Sacaste 5 de 5 en un reto."],
    ["memo3", "🧠", "Memoria de elefante", "Memorama con 3 estrellas."],
    ["palabra2", "🔐", "Adivino", "Palabra secreta en 2 intentos o menos."],
    ["sopa", "🔤", "Buen ojo", "Completaste una sopa de letras."],
    ["papa10", "💣", "Sin miedo a la bomba", "10 palabras en papa caliente."],
    ["cartas", "🃏", "Reacción ganadora", "Ganaste una partida de Reacción en cadena."],
    ["gallina", "🐔", "Gallina valiente", "Llevaste a la gallina hasta la granja."],
    ["escuadron", "🚀", "Misión cumplida", "Derribaste todos los muros del Escuadrón del saber."],
    ["defensa", "🌎", "Guardián de la Tierra", "Destruiste 10 meteoritos correctos en una partida."],
    ["pesca", "🎣", "Buen pescador", "Pescaste 10 peces correctos en una partida."],
    ["carrera", "🏎️", "Primer lugar", "Ganaste una carrera de autos."],
    ["liebre", "🐇", "Liebre incansable", "Respondiste bien 8 preguntas en una carrera de Corre, liebre."],
    ["ruleta", "🎡", "Jardín completo", "Juntaste todas las semillas en la Ruleta del saber."],
    ["tablero", "🎲", "Dueño del tablero", "Ganaste una partida de Raíces en Juego."],
    ["ingles", "💬", "Speaker", "Terminaste 10 juegos de Inglés."],
    ["clase", "🏫", "En clase", "Mandaste un resultado a la clase de tu maestro."]
  ];
  function hoyClave(d) { d = d || new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }
  function progreso() { return lee("progreso", { dias: {}, total: 0, materias: {}, insignias: {}, historial: [] }); }
  function rachaDias(p) { var n = 0, d = new Date(); if (!p.dias[hoyClave(d)]) d.setDate(d.getDate() - 1); while (p.dias[hoyClave(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
  function logro(id, p) {
    var guardar = !p; p = p || progreso();
    if (p.insignias[id]) return p;
    var ins = INSIGNIAS.filter(function (x) { return x[0] === id; })[0]; if (!ins) return p;
    p.insignias[id] = Date.now(); if (guardar) guarda("progreso", p);
    // Con logros.js (todas las páginas) el aviso de logro lo da él al guardar; si no está, el aviso sencillo.
    if (!window.RALogros) aviso(ins[1] + " ¡Nuevo logro! " + ins[2]);
    return p;
  }
  var colaAvisos = [], mostrando = false;
  function aviso(t) { colaAvisos.push(t); if (!mostrando) sigAviso(); }
  function sigAviso() {
    var t = colaAvisos.shift(); if (!t) { mostrando = false; return; }
    mostrando = true;
    var a = el("div", "aviso-insignia", t); document.body.appendChild(a);
    setTimeout(function () { a.classList.add("sale"); }, 2400); setTimeout(function () { a.remove(); sigAviso(); }, 2900);
  }
  function registraJuego(juego, materiaN, resultado, codigo, nombre, t, cup) {
    avanceSuma(0, 0, 1); try { document.dispatchEvent(new CustomEvent("ra-juego")); } catch (e) {}
    var p = progreso();
    p.total++; p.dias[hoyClave()] = (p.dias[hoyClave()] || 0) + 1;
    if (materiaN) p.materias[materiaN] = (p.materias[materiaN] || 0) + 1;
    p.historial.unshift({ j: juego, m: materiaN || "", r: resultado, k: codigo, n: nombre, t: t });
    p.historial = p.historial.slice(0, 30);
    if (P) { var ch = capHoy(), d = { j: String(juego).slice(0, 100), m: materiaN || "", r: String(resultado).slice(0, 200), k: codigo, t: t }; if (ch) d.cap = ch.n; if (cup) { d.ok = !!cup.gano; d.dif = !!cup.dif; } P.registra(d); }
    var r = rachaDias(p);
    if (p.total >= 1) logro("primer", p);
    if (p.total >= 10) logro("diez", p);
    if (p.total >= 50) logro("cincuenta", p);
    if (r >= 3) logro("racha3", p);
    if (r >= 7) logro("racha7", p);
    if (MATERIAS.every(function (m) { return p.materias[m.n]; })) logro("materias", p);
    if ((p.materias["Inglés"] || 0) >= 10) logro("ingles", p);
    guarda("progreso", p);
  }
  // ---------- Mi avance: cómo ha cambiado el alumno con el tiempo (solo en su teléfono) ----------
  // rap-avance = { "AAAA-MM-DD": [aciertos, respuestas, juegos] } · rap-avance-clases = [{ c, t, act, x, b, n, j, dur }] (lo llena presencia.js).
  function avanceLee(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function avanceSuma(b, n, j) {
    try {
      var a = avanceLee("rap-avance", {}), k = hoyClave(), x = a[k] || [0, 0, 0];
      x[0] += b; x[1] += n; x[2] += j; a[k] = x;
      var ks = Object.keys(a).sort(); while (ks.length > 150) delete a[ks.shift()];
      localStorage.setItem("rap-avance", JSON.stringify(a));
    } catch (e) {}
  }
  function semanasAvance(nSem) {
    var a = avanceLee("rap-avance", {}), hoy = new Date(), out = [];
    for (var w = nSem - 1; w >= 0; w--) {
      var b = 0, n = 0, j = 0, d = new Date(hoy); d.setDate(d.getDate() - w * 7 - 6);
      for (var i = 0; i < 7; i++) { var x = a[hoyClave(d)]; if (x) { b += x[0]; n += x[1]; j += x[2]; } d.setDate(d.getDate() + 1); }
      out.push({ b: b, n: n, j: j, p: n >= 5 ? Math.round(b / n * 100) : null, w: w });
    }
    return out;
  }
  function tendencia(vals) {
    // vals: porcentajes (los null no cuentan). Devuelve sube3 | sube | baja | igual | nada.
    var v = vals.filter(function (x) { return x != null; });
    if (v.length < 2) return { k: "nada" };
    var u = v[v.length - 1], a = v[v.length - 2];
    if (v.length >= 3 && v[v.length - 3] < a && a < u) return { k: "sube3", u: u, a: a };
    if (u - a >= 3) return { k: "sube", u: u, a: a };
    if (a - u >= 3) return { k: "baja", u: u, a: a };
    return { k: "igual", u: u, a: a };
  }
  function mensajeAvance(t, que) {
    if (t.k === "sube3") return ["🎉", "¡Llevas tres " + que + " mejorando seguidas! Pasaste a " + t.u + " % de aciertos. Sigue así, se nota tu esfuerzo.", "ok"];
    if (t.k === "sube") return ["👏", "Mejoraste: de " + t.a + " % a " + t.u + " % de aciertos respecto a la " + (que === "semanas" ? "semana pasada" : "clase anterior") + ". ¡Muy bien!", "ok"];
    if (t.k === "baja") return ["💪", "Esta vez bajaste un poco (de " + t.a + " % a " + t.u + " %). No pasa nada: repasa tu cuaderno de errores y juega en fácil para agarrar ritmo. Tú puedes.", "mal"];
    if (t.k === "igual") return ["🙂", "Vas parejo (" + t.u + " % de aciertos). Para subir, prueba el nivel medio o difícil en tus juegos favoritos.", ""];
    return ["🌱", "Juega unas partidas esta semana y aquí verás cómo vas mejorando.", ""];
  }
  function avancePagina() {
    cabecera("📈 Mi avance", "Cómo vas cambiando con el tiempo. Solo lo ves tú: se guarda en este celular.");
    var sem = semanasAvance(6), t = tendencia(sem.map(function (x) { return x.p; })), m = mensajeAvance(t, "semanas");
    var caja = el("div", "avance-mensaje " + m[2]); caja.appendChild(el("span", "avance-ico", m[0])); caja.appendChild(el("p", null, m[1])); panel.appendChild(caja);
    if (t.k === "baja") { var fila = el("div", "fila-botones"); var a1 = el("a", "boton-claro", "📓 Mi cuaderno de errores"); a1.href = "#cuaderno"; var a2 = el("a", "boton-claro", "🔁 Repasar"); a2.href = "#repasa"; fila.appendChild(a1); fila.appendChild(a2); panel.appendChild(fila); }
    panel.appendChild(el("h3", null, "Aciertos por semana"));
    var g = el("div", "avance-barras"), max = 100;
    sem.forEach(function (x, i) {
      var col = el("div", "avance-col" + (i === sem.length - 1 ? " hoy" : ""));
      var barra = el("div", "avance-barra"), rel = el("i"); rel.style.height = (x.p == null ? 0 : x.p / max * 100) + "%"; barra.appendChild(rel);
      col.appendChild(el("strong", null, x.p == null ? "—" : x.p + " %")); col.appendChild(barra);
      col.appendChild(el("small", null, x.w === 0 ? "Esta semana" : x.w === 1 ? "Pasada" : "Hace " + x.w));
      col.appendChild(el("small", "avance-j", x.j + (x.j === 1 ? " juego" : " juegos")));
      g.appendChild(col);
    });
    panel.appendChild(g);
    var cls = avanceLee("rap-avance-clases", []).filter(function (x) { return x.n || x.j || x.act; }).slice(-6);
    panel.appendChild(el("h3", null, "Mis últimas clases"));
    if (!cls.length) { panel.appendChild(el("p", "nota-reco", "Cuando entres a una clase con el código de tu maestro, aquí verás cómo te fue en cada una.")); return; }
    var tc = tendencia(cls.map(function (x) { return x.n >= 5 ? Math.round(x.b / x.n * 100) : null; })), mc = mensajeAvance(tc, "clases");
    if (tc.k !== "nada") { var c2 = el("div", "avance-mensaje " + mc[2]); c2.appendChild(el("span", "avance-ico", mc[0])); c2.appendChild(el("p", null, mc[1])); panel.appendChild(c2); }
    var tabla = el("table", "tabla-clase"), th = el("tr");
    ["Fecha", "Aciertos", "Juegos", "Enfocado", "Salidas"].forEach(function (h) { th.appendChild(el("th", null, h)); }); tabla.appendChild(th);
    cls.slice().reverse().forEach(function (x) {
      var tr = el("tr"), d = new Date(x.t);
      tr.appendChild(el("td", null, dosD(d.getDate()) + "/" + dosD(d.getMonth() + 1)));
      tr.appendChild(el("td", null, x.n ? Math.round(x.b / x.n * 100) + " % (" + x.b + "/" + x.n + ")" : "—"));
      tr.appendChild(el("td", null, String(x.j || 0)));
      tr.appendChild(el("td", null, x.dur > 60 ? Math.min(100, Math.round(x.act / x.dur * 100)) + " %" : "—"));
      tr.appendChild(el("td", null, String(x.x || 0)));
      tabla.appendChild(tr);
    });
    var env = el("div", "tabla-envoltura"); env.appendChild(tabla); panel.appendChild(env);
    panel.appendChild(el("p", "nota-reco", "«Enfocado» es el tiempo que tuviste el sitio a la vista durante la clase."));
  }
  function progresoPagina() {
    cabecera("Mis logros", "Se guardan en este celular. Si borras los datos del navegador, se pierden.");
    var p = progreso(), r = rachaDias(p);
    // Enlace a los logros de todo el sitio (logros.js carga después de este archivo).
    var ir = el("a", "logros-ir"); ir.href = "logros.html";
    ir.innerHTML = '<span class="carne-av" aria-hidden="true">🏆</span><span><strong>Mis logros en todo el sitio</strong><small>Juegos, laboratorio, estudiar, inglés y más. Ver todos y mis recompensas ›</small></span>';
    panel.appendChild(ir);
    var av = el("a", "logros-ir"); av.href = "#avance";
    av.innerHTML = '<span class="carne-av" aria-hidden="true">📈</span><span><strong>Mi avance</strong><small>Cómo van tus aciertos semana a semana y en cada clase ›</small></span>';
    panel.appendChild(av);
    var llenaIr = function () {
      if (!window.RALogros) return;
      var R = RALogros.resumen();
      ir.innerHTML = '<span class="carne-av" aria-hidden="true">' + R.av + '</span><span><strong>' + R.nivel.ico + " Nivel " + (R.nivel.i + 1) + " · " + R.nivel.n + " · " + R.xp + " XP</strong><small>" + R.hechos + " de " + R.total + " logros en todo el sitio: juegos, laboratorio, estudiar, inglés y más. Ver todos y mis recompensas ›</small></span>";
    };
    if (window.RALogros) llenaIr(); else document.addEventListener("DOMContentLoaded", llenaIr);
    var res = el("div", "progreso-resumen");
    [["🔥", r, r === 1 ? "día seguido" : "días seguidos"], ["🎮", p.total, "juegos terminados"], ["🏆", Object.keys(p.insignias).length + "/" + INSIGNIAS.length, "logros de juegos"]].forEach(function (x) {
      var c = el("div", "progreso-dato"); c.appendChild(el("span", "progreso-ico", x[0])); c.appendChild(el("strong", null, String(x[1]))); c.appendChild(el("span", null, x[2])); res.appendChild(c);
    });
    panel.appendChild(res);
    panel.appendChild(el("h3", null, "Logros de juegos"));
    var g = el("div", "insignias");
    INSIGNIAS.forEach(function (x) {
      var tiene = p.insignias[x[0]], c = el("div", "insignia" + (tiene ? " lograda" : ""));
      c.appendChild(el("span", "insignia-ico", x[1])); c.appendChild(el("strong", null, x[2])); c.appendChild(el("span", null, x[3]));
      g.appendChild(c);
    });
    panel.appendChild(g);
    panel.appendChild(el("h3", null, "Mis últimas constancias"));
    if (!p.historial.length) panel.appendChild(el("p", "nota-reco", "Todavía no terminas ningún juego."));
    var ul = el("ul", "historial");
    p.historial.forEach(function (h) {
      var li = el("li"); li.appendChild(el("strong", null, h.j + (h.m ? " · " + h.m : "")));
      li.appendChild(el("span", null, h.r)); li.appendChild(el("span", "constancia-dato", fechaHora(h.t) + " · Código " + h.k + (h.n ? " · " + h.n : "")));
      ul.appendChild(li);
    });
    panel.appendChild(ul);
    panel.appendChild(empezarDeCero());
  }

  // Borrar insignias, historial y récords de este celular para empezar de cero.
  // No toca la cuenta de puntos (cupones y misiones las lleva el maestro), ni ajustes, ni el nombre.
  var BORRABLES = [
    ["progreso", "🎮 Logros de juegos, días seguidos y últimas constancias", true, function (k) { return k === "ra-progreso"; }],
    ["records", "🏆 Récords de los juegos y retos hechos", true, function (k) { return /^ra-(memo-|sopa-|retos$|.+-record$|.+-stats$)/.test(k); }],
    ["logros", "🏆 Logros de todo el sitio, nivel y recompensas", false, function (k) { return k === "ra-logros"; }],
    ["vistas", "👀 Preguntas ya vistas (vuelven a salir desde el principio)", false, function (k) { return /^ra-(vistas$|.+-vistas-)/.test(k); }]
  ];
  function borraDatos(elegidos) {
    var n = 0, claves = [];
    try { for (var i = 0; i < localStorage.length; i++) claves.push(localStorage.key(i)); } catch (e) { return 0; }
    claves.forEach(function (k) {
      if (!k || k.indexOf("ra-") !== 0) return;
      if (BORRABLES.some(function (b) { return elegidos[b[0]] && b[3](k); })) { try { localStorage.removeItem(k); n++; } catch (e) {} }
    });
    if (elegidos.vistas) { clearTimeout(tVistas); VISTAS = null; }
    if (elegidos.logros && window.RALogros) RALogros.reinicia();
    return n;
  }
  function empezarDeCero() {
    var caja = el("details", "de-cero");
    caja.appendChild(el("summary", null, "🧹 Empezar de cero"));
    caja.appendChild(el("p", "nota-reco", "Borra lo que elijas de este celular. Tu cuenta de puntos (cupones, misiones y lo que ve tu maestro) no se borra."));
    var todo = el("p", "nota-reco"); todo.innerHTML = 'Para borrar todo lo del sitio (no solo Juegos), ve a <a href="perfil.html#configuracion">👤 Mi perfil → Configuración</a>.'; caja.appendChild(todo);
    var elegidos = {};
    BORRABLES.forEach(function (b) {
      var lab = el("label", "de-cero-op"), cb = el("input"); cb.type = "checkbox"; cb.checked = b[2]; elegidos[b[0]] = b[2];
      cb.onchange = function () { elegidos[b[0]] = cb.checked; };
      lab.appendChild(cb); lab.appendChild(document.createTextNode(" " + b[1])); caja.appendChild(lab);
    });
    var fila = el("div", "de-cero-botones"), borrar = el("button", "boton-claro borrar", "🗑 Borrar lo marcado");
    borrar.onclick = function () {
      if (!BORRABLES.some(function (b) { return elegidos[b[0]]; })) { aviso("Marca al menos una opción."); return; }
      fila.innerHTML = "";
      fila.appendChild(el("p", "de-cero-seguro", "¿Seguro? Esto no se puede deshacer."));
      var si = el("button", "boton-claro borrar armado", "Sí, borrar"), no = el("button", "boton-claro", "Cancelar");
      si.onclick = function () { borraDatos(elegidos); progresoPagina(); aviso("🧹 Listo: empiezas de cero."); };
      no.onclick = function () { progresoPagina(); };
      fila.appendChild(si); fila.appendChild(no);
    };
    fila.appendChild(borrar); caja.appendChild(fila);
    return caja;
  }

  // ---------- Memorama ----------
  var memoEstado = { materia: MATERIAS[0].n, set: 0, nivel: "facil" };
  function memorama() {
    var st = memoEstado, m = materia(st.materia);
    var sets = D.memorama.filter(function (x) { return x.materia === st.materia; });
    if (!sets.length) sets = D.memorama;
    if (st.set >= sets.length) st.set = 0;
    var s = sets[st.set];
    cabecera("Memorama", "Voltea dos cartas y encuentra las parejas.");
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; st.set = 0; memorama(); }));
    var opciones = el("div", "chips");
    sets.forEach(function (x, i) {
      var c = el("button", "chip" + (i === st.set ? " activo" : ""), (x.imagenes ? "🖼️ " : "🔤 ") + x.titulo);
      c.onclick = function () { st.set = i; memorama(); };
      opciones.appendChild(c);
    });
    panel.appendChild(opciones);
    var PARES = { facil: 6, medio: 8, dificil: 10 };
    st.pares = PARES[st.nivel] || 6;
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; memorama(); }, { facil: "6 parejas", medio: "8", dificil: "10" }));
    var barra = el("div", "barra-juego"); tema(barra, m);
    var movsN = el("span", null, "Movimientos: 0"), tiempo = el("span", null, "⏱ 0:00"), paresN = el("span");
    barra.appendChild(movsN); barra.appendChild(paresN); barra.appendChild(tiempo); panel.appendChild(barra);
    var pares = mezcla(s.pares).slice(0, st.pares);
    paresN.textContent = "Parejas: 0/" + pares.length;
    var tablero = el("div", "memo2"); tema(tablero, m); panel.appendChild(tablero);
    var cartas = [];
    pares.forEach(function (p, i) { cartas.push({ v: p[0], id: i }, { v: p[1], id: i }); });
    var abiertas = [], movs = 0, hechos = 0, bloqueo = false, crono = null;
    var clave = "memo-" + s.titulo + "-" + st.pares;
    mezcla(cartas).forEach(function (c) {
      var b = el("button", "carta2"); b.setAttribute("aria-label", "Carta");
      var giro = el("span", "giro"), dorso = el("span", "dorso"), frente = el("span", "frente");
      if (D.iconos && D.iconos[m.n]) dorso.appendChild(imagen({ img: D.iconos[m.n] }, "dorso-ico"));
      if (typeof c.v === "object") { frente.appendChild(imagen(c.v, "carta-img")); frente.classList.add("con-img"); }
      else { var t = el("span", "carta-txt", c.v); if (c.v.length > 12) t.classList.add("largo"); frente.appendChild(t); }
      giro.appendChild(dorso); giro.appendChild(frente); b.appendChild(giro);
      b.onclick = function () {
        if (bloqueo || b.classList.contains("abierta")) return;
        if (!crono) crono = reloj(tiempo);
        b.classList.add("abierta"); abiertas.push({ b: b, c: c });
        if (m.n === "Inglés" && typeof c.v === "string" && window.RAVoz && RAVoz.tiene(c.v)) dice(c.v);
        if (abiertas.length < 2) return;
        movs++; movsN.textContent = "Movimientos: " + movs;
        var x = abiertas[0], z = abiertas[1]; abiertas = [];
        if (x.c.id === z.c.id) {
          hechos++; paresN.textContent = "Parejas: " + hechos + "/" + pares.length;
          setTimeout(function () { x.b.classList.add("hecha"); z.b.classList.add("hecha"); }, 350);
          if (hechos === pares.length) {
            var ms = crono.para();
            var estrellas = movs <= pares.length + 3 ? 3 : movs <= pares.length * 2 ? 2 : 1;
            var mejor = lee(clave, null);
            var record = mejor == null || movs < mejor;
            if (record) guarda(clave, movs);
            setTimeout(function () {
              fiesta();
              var fin = el("div", "fin-juego"); tema(fin, m);
              fin.appendChild(el("p", "estrellas", "★★★".slice(0, estrellas) + "☆☆☆".slice(0, 3 - estrellas)));
              fin.appendChild(el("p", "quiz-puntos", "¡Lo lograste!"));
              fin.appendChild(el("p", null, movs + " movimientos en " + mmss(ms) + ". " + (record ? "¡Nuevo récord!" : "Tu mejor marca: " + mejor + " movimientos.")));
              if (estrellas === 3) logro("memo3");
              constancia(fin, "Memorama (" + pares.length + " parejas)", m.n, "Completo en " + movs + " movimientos y " + mmss(ms), movs, { cupon: { id: "memorama", gano: true, dif: st.nivel === "dificil", bono: ms < 120000 } });
              var otra = el("button", "boton", "Jugar otra vez"); otra.onclick = memorama; fin.appendChild(otra);
              panel.appendChild(fin); fin.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 700);
          }
        } else {
          bloqueo = true;
          setTimeout(function () { x.b.classList.add("fallo"); z.b.classList.add("fallo"); }, 300);
          setTimeout(function () { x.b.classList.remove("abierta", "fallo"); z.b.classList.remove("abierta", "fallo"); bloqueo = false; }, 1100);
        }
      };
      tablero.appendChild(b);
    });
  }

  // ---------- Sopa de letras ----------
  var sopaEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  function sopa() {
    var st = sopaEstado, m = materia(st.materia);
    cabecera("Sopa de letras", "Desliza el dedo sobre la palabra, o toca la primera y la última letra. Con teclado: flechas para moverte y Enter en la primera y la última.");
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; sopa(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; sopa(); }, { facil: "6 palabras", medio: "8 y en diagonal", dificil: "10 y al revés" }));
    st.dificil = st.nivel === "dificil";
    var CUANTAS = { facil: 6, medio: 8, dificil: 10 }[st.nivel] || 8;
    var N = 10, ingles = st.materia === "Inglés";
    var dirs = st.nivel === "facil" ? [[0, 1], [1, 0]] : [[0, 1], [1, 0], [1, 1], [-1, 1]];
    if (st.dificil) dirs = dirs.concat([[0, -1], [-1, 0], [-1, -1], [1, -1]]);
    var celdas = [], colocadas = [];
    for (var i = 0; i < N * N; i++) celdas.push("");
    var banco = mezcla((D.sopa[st.materia] || []).filter(function (w) { return w.length <= N; }));
    banco.slice(0, CUANTAS + 4).sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
      if (colocadas.length >= CUANTAS) return;
      for (var intento = 0; intento < 300; intento++) {
        var d = dirs[Math.floor(Math.random() * dirs.length)];
        var f = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
        var ff = f + d[0] * (w.length - 1), cf = c + d[1] * (w.length - 1);
        if (ff < 0 || ff >= N || cf < 0 || cf >= N) continue;
        var ok = true;
        for (var k = 0; k < w.length; k++) { var x = celdas[(f + d[0] * k) * N + c + d[1] * k]; if (x && x !== w[k]) { ok = false; break; } }
        if (!ok) continue;
        var pos = [];
        for (k = 0; k < w.length; k++) { var ix = (f + d[0] * k) * N + c + d[1] * k; celdas[ix] = w[k]; pos.push(ix); }
        colocadas.push({ w: w, pos: pos });
        return;
      }
    });
    var abc = ingles ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
    celdas = celdas.map(function (x) { return x || abc[Math.floor(Math.random() * abc.length)]; });
    var barra = el("div", "barra-juego"); tema(barra, m);
    var cuenta = el("span", null, "Encontradas: 0/" + colocadas.length), tiempo = el("span", null, "⏱ 0:00");
    barra.appendChild(cuenta); barra.appendChild(tiempo); panel.appendChild(barra);
    var crono = reloj(tiempo);
    var rejilla = el("div", "sopa"); tema(rejilla, m); rejilla.style.gridTemplateColumns = "repeat(" + N + ", 1fr)";
    var nodos = celdas.map(function (x, i) { var b = el("span", "letra", x); b.dataset.i = i; b.tabIndex = i ? -1 : 0; b.setAttribute("role", "button"); b.setAttribute("aria-label", x + ", fila " + (Math.floor(i / N) + 1) + ", columna " + (i % N + 1)); rejilla.appendChild(b); return b; });
    rejilla.setAttribute("role", "group"); rejilla.setAttribute("aria-label", "Sopa de letras de " + N + " por " + N); cuenta.setAttribute("role", "status");
    panel.appendChild(rejilla);
    var lista = el("ul", "sopa-lista");
    colocadas.sort(function (a, b) { return a.w < b.w ? -1 : 1; }).forEach(function (p) { p.li = el("li", null, p.w); lista.appendChild(p.li); });
    panel.appendChild(lista);
    var tonos = ["#ffd43b", "#8ce99a", "#74c0fc", "#ffa8a8", "#d0bfff", "#ffc078", "#63e6be", "#faa2c1"];
    var encontradas = 0, inicio = null, linea = [], arrastro = false;
    function celdaEn(x, y) { var t = document.elementFromPoint(x, y); return t && t.classList && t.classList.contains("letra") && rejilla.contains(t) ? +t.dataset.i : null; }
    function camino(a, b) {
      var f1 = Math.floor(a / N), c1 = a % N, f2 = Math.floor(b / N), c2 = b % N;
      var df = f2 - f1, dc = c2 - c1;
      if (df !== 0 && dc !== 0 && Math.abs(df) !== Math.abs(dc)) {
        if (Math.abs(df) > Math.abs(dc) * 2) dc = 0; else if (Math.abs(dc) > Math.abs(df) * 2) df = 0;
        else { var l = Math.min(Math.abs(df), Math.abs(dc)); df = l * Math.sign(df); dc = l * Math.sign(dc); }
      }
      var n = Math.max(Math.abs(df), Math.abs(dc)), sf = Math.sign(df), sc = Math.sign(dc), r = [];
      for (var k = 0; k <= n; k++) r.push((f1 + sf * k) * N + c1 + sc * k);
      return r;
    }
    function pinta(r) { linea.forEach(function (i) { nodos[i].classList.remove("sel"); }); linea = r; r.forEach(function (i) { nodos[i].classList.add("sel"); }); }
    function revisa() {
      var txt = linea.map(function (i) { return celdas[i]; }).join(""), rev = txt.split("").reverse().join("");
      var hallada = null;
      colocadas.forEach(function (p) { if (!p.ok && (p.w === txt || p.w === rev)) hallada = p; });
      if (hallada) {
        hallada.ok = true; var color = tonos[encontradas % tonos.length]; encontradas++;
        linea.forEach(function (i) { nodos[i].classList.add("hallada"); nodos[i].style.background = color; });
        hallada.li.classList.add("tachada"); hallada.li.style.background = color;
        cuenta.textContent = "Encontradas: " + encontradas + "/" + colocadas.length;
        if (encontradas === colocadas.length) {
          var ms = crono.para(), clave = "sopa-" + st.materia + (st.nivel === "dificil" ? "-d" : st.nivel === "facil" ? "-f" : ""), mejor = lee(clave, null);
          if (mejor == null || ms < mejor) guarda(clave, ms);
          setTimeout(function () {
            fiesta();
            var fin = el("div", "fin-juego"); tema(fin, m);
            fin.appendChild(el("p", "quiz-puntos", "¡Todas!"));
            fin.appendChild(el("p", null, "Tiempo: " + mmss(ms) + ". " + (mejor == null || ms < mejor ? "¡Nuevo récord!" : "Tu mejor tiempo: " + mmss(mejor) + ".")));
            logro("sopa");
            constancia(fin, "Sopa de letras" + (st.nivel === "dificil" ? " (difícil)" : st.nivel === "facil" ? " (fácil)" : ""), m.n, "Encontró las " + colocadas.length + " palabras en " + mmss(ms), colocadas.length, { cupon: { id: "sopa", gano: true, dif: st.nivel === "dificil", bono: ms < 300000 } });
            var otra = el("button", "boton", "Otra sopa"); otra.onclick = sopa; fin.appendChild(otra);
            panel.appendChild(fin); fin.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 300);
        }
      } else if (linea.length > 1) {
        var ls = linea.slice(); ls.forEach(function (i) { nodos[i].classList.add("error"); });
        setTimeout(function () { ls.forEach(function (i) { nodos[i].classList.remove("error"); }); }, 400);
      }
      pinta([]);
    }
    // Teclado: flechas para moverse; Enter o espacio marca la primera letra y luego la última; Escape la suelta.
    rejilla.addEventListener("keydown", function (e) {
      var i = +e.target.dataset.i; if (isNaN(i)) return;
      var paso = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: N, ArrowUp: -N }[e.key];
      if (paso) {
        e.preventDefault();
        if ((paso === 1 && i % N === N - 1) || (paso === -1 && i % N === 0) || i + paso < 0 || i + paso >= N * N) return;
        e.target.tabIndex = -1; nodos[i + paso].tabIndex = 0; nodos[i + paso].focus();
        if (inicio != null) pinta(camino(inicio, i + paso));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (inicio == null) { inicio = i; pinta([i]); nodos[i].classList.add("inicio"); }
        else if (i !== inicio) { pinta(camino(inicio, i)); nodos[inicio].classList.remove("inicio"); inicio = null; revisa(); }
      } else if (e.key === "Escape" && inicio != null) { nodos[inicio].classList.remove("inicio"); inicio = null; pinta([]); }
    });
    rejilla.addEventListener("pointerdown", function (e) {
      var i = celdaEn(e.clientX, e.clientY); if (i == null) return;
      e.preventDefault();
      if (inicio != null && i !== inicio) { pinta(camino(inicio, i)); nodos[inicio].classList.remove("inicio"); inicio = null; revisa(); return; }
      inicio = i; arrastro = false; pinta([i]);
      try { rejilla.setPointerCapture(e.pointerId); } catch (err) {}
    });
    rejilla.addEventListener("pointermove", function (e) {
      if (inicio == null || !e.buttons && e.pointerType === "mouse") return;
      if (!rejilla.hasPointerCapture || !rejilla.hasPointerCapture(e.pointerId)) return;
      var i = celdaEn(e.clientX, e.clientY); if (i == null) return;
      if (i !== inicio) arrastro = true;
      if (arrastro) pinta(camino(inicio, i));
    });
    rejilla.addEventListener("pointerup", function (e) {
      if (inicio == null) return;
      try { rejilla.releasePointerCapture(e.pointerId); } catch (err) {}
      if (arrastro) { inicio = null; revisa(); }
      else { nodos[inicio].classList.add("inicio"); }
    });
  }

  // ---------- Palabra secreta ----------
  var palEstado = { materia: MATERIAS[0].n, nivel: "medio" };
  function palabra() {
    var st = palEstado, m = materia(st.materia), ingles = st.materia === "Inglés";
    cabecera("Palabra secreta", "Adivina la palabra en 6 intentos. Después de cada intento, las letras te dicen qué tan cerca estás.");
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; palabra(); }));
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; palabra(); }, { facil: "pista desde el inicio", medio: "pista al 3.er intento", dificil: "sin pista" }));
    var ley = el("div", "leyenda");
    [["bien", "En su lugar"], ["cerca", "Está, en otro lugar"], ["no", "No está"]].forEach(function (x) { var s = el("span"); s.appendChild(el("i", "hex mini " + x[0])); s.appendChild(document.createTextNode(x[1])); ley.appendChild(s); });
    panel.appendChild(ley);
    var banco = D.palabra[st.materia] || [], vistas = lee("pal-vistas-" + st.materia, []);
    var libres = banco.filter(function (x) { return vistas.indexOf(x[0]) < 0; });
    if (!libres.length) { libres = banco; vistas = []; }
    var elegida = libres[Math.floor(Math.random() * libres.length)], meta = elegida[0], L = meta.length, INT = 6;
    var barra = el("div", "barra-juego"); tema(barra, m);
    var stats = lee("pal-stats", { ganadas: 0, racha: 0 });
    barra.appendChild(el("span", null, L + " letras · " + m.corto));
    barra.appendChild(el("span", null, "🔥 Racha: " + stats.racha));
    panel.appendChild(barra);
    var tab = el("div", "pal-tablero"); tema(tab, m); panel.appendChild(tab);
    var filas = [];
    for (var r = 0; r < INT; r++) {
      var fila = el("div", "pal-fila"); fila.style.gridTemplateColumns = "repeat(" + L + ", 1fr)";
      var cs = []; for (var c = 0; c < L; c++) { var h = el("span", "hex"); fila.appendChild(h); cs.push(h); }
      tab.appendChild(fila); filas.push({ n: fila, c: cs });
    }
    var msg = el("p", "pal-msg", "Escribe cualquier palabra de " + L + " letras."); panel.appendChild(msg);
    var pistaB = el("button", "boton-claro pista-btn", "💡 Ver pista"); panel.appendChild(pistaB);
    var pistaP = el("p", "pal-pista"); pistaP.hidden = true; panel.appendChild(pistaP);
    function verPista() { pistaP.hidden = false; pistaP.textContent = (ingles ? "En español: " : "Pista: ") + elegida[1]; pistaB.hidden = true; }
    pistaB.onclick = verPista;
    if (st.nivel === "facil") verPista();
    if (st.nivel === "dificil") pistaB.hidden = true;
    var teclado = el("div", "pal-teclado"), teclas = {};
    var filasT = ingles ? ["QWERTYUIOP", "ASDFGHJKL", "<ZXCVBNM>"] : ["QWERTYUIOP", "ASDFGHJKLÑ", "<ZXCVBNM>"];
    filasT.forEach(function (f) {
      var fl = el("div", "pal-tfila");
      f.split("").forEach(function (k) {
        var b = el("button", "tecla" + (k === "<" || k === ">" ? " ancha" : ""), k === "<" ? "⌫" : k === ">" ? "Probar" : k);
        b.onclick = function () { tecla(k); };
        if (k !== "<" && k !== ">") teclas[k] = b;
        fl.appendChild(b);
      });
      teclado.appendChild(fl);
    });
    panel.appendChild(teclado);
    var actual = "", fila = 0, fin = false, rango = { no: 0, cerca: 1, bien: 2 };
    function dibuja() { var f = filas[fila]; for (var i = 0; i < L; i++) { f.c[i].textContent = actual[i] || ""; f.c[i].classList.toggle("llena", !!actual[i]); } }
    function tecla(k) {
      if (fin) return;
      if (k === "<") { actual = actual.slice(0, -1); return dibuja(); }
      if (k === ">") return probar();
      if (actual.length < L) { actual += k; dibuja(); }
    }
    function probar() {
      if (actual.length < L) { msg.textContent = "Faltan letras: la palabra tiene " + L + "."; filas[fila].n.classList.add("sacude"); setTimeout(function () { filas[fila].n.classList.remove("sacude"); }, 400); return; }
      var res = [], quedan = {};
      for (var i = 0; i < L; i++) { if (actual[i] === meta[i]) res[i] = "bien"; else quedan[meta[i]] = (quedan[meta[i]] || 0) + 1; }
      for (i = 0; i < L; i++) if (!res[i]) { if (quedan[actual[i]]) { res[i] = "cerca"; quedan[actual[i]]--; } else res[i] = "no"; }
      var f = filas[fila], intento = actual;
      res.forEach(function (r, i) {
        setTimeout(function () {
          f.c[i].classList.add(r, "revela");
          var t = teclas[intento[i]]; if (t) { var prev = t.dataset.e; if (!prev || rango[r] > rango[prev]) { t.dataset.e = r; t.className = "tecla " + r; } }
        }, i * 140);
      });
      fila++; actual = "";
      var gano = intento === meta;
      setTimeout(function () {
        if (gano || fila >= INT) {
          fin = true;
          vistas.push(meta); guarda("pal-vistas-" + st.materia, vistas);
          stats.racha = gano ? stats.racha + 1 : 0; if (gano) stats.ganadas++; guarda("pal-stats", stats);
          if (gano) fiesta();
          var caja = el("div", "fin-juego"); tema(caja, m);
          caja.appendChild(el("p", "quiz-puntos", gano ? ["¡Genial!", "¡Excelente!", "¡Muy bien!", "¡Bien!", "¡Lo lograste!", "¡Por poco!"][fila - 1] : "Era: " + meta));
          caja.appendChild(el("p", null, (gano ? "La adivinaste en " + fila + (fila === 1 ? " intento. " : " intentos. ") : "") + (ingles ? meta + " significa: " : meta + ": ") + elegida[1]));
          caja.appendChild(el("p", "racha", "🔥 Racha: " + stats.racha + " · Ganadas: " + stats.ganadas));
          if (gano && fila <= 2) logro("palabra2");
          if (!gano && P) P.anota([{ q: elegida[1], a: meta, e: ingles ? meta + " significa: " + elegida[1] : "", m: m.n }]);
          constancia(caja, "Palabra secreta", m.n, gano ? "Adivinó " + meta + " en " + fila + " de " + INT + " intentos" : "No adivinó " + meta, gano ? INT + 1 - fila : 0, { cupon: { id: "palabra", gano: gano, dif: st.nivel === "dificil", bono: fila <= 3 } });
          var otra = el("button", "boton", "Otra palabra"); otra.onclick = palabra; caja.appendChild(otra);
          msg.textContent = ""; pistaB.hidden = true; teclado.hidden = true;
          panel.appendChild(caja); caja.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          msg.textContent = "Te quedan " + (INT - fila) + " intentos.";
          if (fila === 3 && pistaP.hidden && st.nivel !== "dificil") { verPista(); msg.textContent += " Te regalo la pista."; }
        }
      }, L * 140 + 250);
    }
    function fisico(e) {
      if (!panel.contains(teclado) || e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key;
      if (k === "Enter") { e.preventDefault(); tecla(">"); }
      else if (k === "Backspace") { e.preventDefault(); tecla("<"); }
      else if (/^[a-zñ]$/i.test(k) && (k.toUpperCase() !== "Ñ" || !ingles)) tecla(k.toUpperCase());
    }
    if (window._palTeclas) document.removeEventListener("keydown", window._palTeclas);
    window._palTeclas = fisico; document.addEventListener("keydown", fisico);
  }

  // ---------- Ordena la oración ----------
  var ordEstado = { nivel: "medio" };
  var SOBRAN = ["the", "is", "does", "a", "are", "to", "did", "do", "at", "in"];
  function ordena() {
    var st = ordEstado;
    cabecera("Ordena la oración", "Toca las palabras en orden para armar la oración en inglés.");
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; ordena(); }, { facil: "oraciones cortas", medio: "todas", dificil: "sobra una palabra" }));
    var base = D.ordena.map(function (x) { return typeof x === "string" ? { o: x } : x; });
    if (st.nivel === "facil") base = base.filter(function (x) { return x.o.split(" ").length <= 6; });
    var lista = mezcla(base).slice(0, st.nivel === "facil" ? 6 : 8), n = 0, bien = 0;
    var caja = el("div", "quiz"); panel.appendChild(caja);
    function ronda() {
      caja.innerHTML = "";
      if (n >= lista.length) { caja.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length)); constancia(caja, "Ordena la oración" + (st.nivel === "facil" ? " (fácil)" : st.nivel === "dificil" ? " (difícil)" : ""), "Inglés", bien + " de " + lista.length + " oraciones correctas", bien, { cupon: { id: "ordena", gano: bien >= lista.length * 0.8, dif: st.nivel === "dificil", bono: bien === lista.length } }); var o = el("button", "boton", "Jugar otra vez"); o.onclick = ordena; caja.appendChild(o); return; }
      caja.appendChild(el("p", "quiz-avance", "Oración " + (n + 1) + " de " + lista.length));
      var item = typeof lista[n] === "string" ? { o: lista[n] } : lista[n], meta = item.o, palabras = meta.split(" ");
      var linea = el("div", "linea"), banco = el("div", "banco");
      caja.appendChild(linea); caja.appendChild(banco);
      var fb = el("p", "quiz-explica");
      var fichas = palabras.map(function (w, i) { return { w: w, i: i }; });
      if (st.nivel === "dificil") { var sob = mezcla(SOBRAN.filter(function (x) { return palabras.indexOf(x) < 0; }))[0]; fichas.push({ w: sob, i: -1 }); }
      mezcla(fichas).forEach(function (o) {
        var b = el("button", "ficha", o.w);
        b.onclick = function () { (b.parentNode === banco ? linea : banco).appendChild(b); };
        banco.appendChild(b);
      });
      var ok = el("button", "boton", "Comprobar"); caja.appendChild(ok); caja.appendChild(fb);
      ok.onclick = function () {
        var armada = Array.prototype.map.call(linea.children, function (b) { return b.textContent; }).join(" ");
        if (norm(armada) === norm(meta)) {
          bien++; fb.textContent = "¡Correcto!" + (item.e ? " " + item.e : ""); fb.className = "quiz-explica ok";
          ok.textContent = "Siguiente →"; ok.onclick = function () { n++; ronda(); };
        } else if (linea.children.length < palabras.length && st.nivel !== "dificil") {
          fb.textContent = "Te faltan palabras."; fb.className = "quiz-explica";
        } else {
          fb.textContent = "No es el orden. La respuesta es: " + meta + "." + (item.e ? " ¿Por qué? " + item.e : ""); fb.className = "quiz-explica mal";
          ok.textContent = "Siguiente →"; ok.onclick = function () { n++; ronda(); };
        }
      };
    }
    ronda();
  }

  // ---------- Escribe en inglés ----------
  var escEstado = { nivel: "medio" };
  function escribe() {
    var st = escEstado;
    cabecera("Escribe en inglés", "Mira la imagen y escribe la palabra en inglés. Cuida la ortografía.");
    panel.appendChild(chipsNivel(st.nivel, function (nv) { st.nivel = nv; escribe(); }, { facil: "con primera letra", medio: "2 intentos", dificil: "1 intento" }));
    var lista = mezcla(D.escribe).slice(0, 10), n = 0, bien = 0;
    var caja = el("div", "quiz"); panel.appendChild(caja);
    function ronda() {
      caja.innerHTML = "";
      if (n >= lista.length) { caja.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length)); constancia(caja, "Escribe en inglés", "Inglés", bien + " de " + lista.length + " palabras", bien, { cupon: { id: "escribe", gano: bien >= lista.length * 0.8, dif: st.nivel === "dificil", bono: bien === lista.length } }); var o = el("button", "boton", "Jugar otra vez"); o.onclick = escribe; caja.appendChild(o); return; }
      var w = lista[n], intento = 0;
      caja.appendChild(el("p", "quiz-avance", "Palabra " + (n + 1) + " de " + lista.length));
      var fig = el("p", "emoji-grande"); fig.appendChild(imagen(w[0], "escribe-img")); caja.appendChild(fig);
      caja.appendChild(el("p", "quiz-pregunta centro", w[1]));
      var pista = el("p", "pista", st.nivel === "facil" ? w[2][0] + " " + w[2].slice(1).replace(/./g, "_ ").trim() : w[2].replace(/./g, "_ ").trim()); caja.appendChild(pista);
      var f = el("form", "escribe");
      var inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = "Escribe aquí";
      var b = el("button", "boton", "Revisar"); b.type = "submit";
      f.appendChild(inp); f.appendChild(b); caja.appendChild(f);
      var fb = el("p", "quiz-explica"); caja.appendChild(fb);
      var oye = el("button", "boton-claro", "🔊 Escúchala"); oye.type = "button"; oye.hidden = true; oye.onclick = function () { dice(w[2], 0.85); }; caja.appendChild(oye);
      f.onsubmit = function (e) {
        e.preventDefault();
        if (b.textContent.indexOf("Siguiente") === 0) { n++; return ronda(); }
        setTimeout(function () { if (b.textContent.indexOf("Siguiente") === 0) oye.hidden = false; }, 0);
        if (norm(inp.value) === norm(w[2])) { bien += intento === 0 ? 1 : 0.5; fb.textContent = "¡Bien escrito!"; fb.className = "quiz-explica ok"; b.textContent = "Siguiente →"; }
        else if (intento === 0 && st.nivel !== "dificil") { intento++; pista.textContent = w[2][0] + " " + w[2].slice(1).replace(/./g, "_ ").trim(); fb.textContent = "Casi. Te doy la primera letra."; fb.className = "quiz-explica"; }
        else { fb.textContent = "Se escribe: " + w[2] + (norm(inp.value) ? ". Tú escribiste: " + inp.value.trim() + ". Compara letra por letra." : "."); fb.className = "quiz-explica mal"; b.textContent = "Siguiente →"; }
      };
      inp.focus();
    }
    ronda();
  }

  // ---------- Pronuncia ----------
  function pronuncia() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var lista = mezcla(D.pronuncia), n = 0, caja, aviso = "";
    function empieza() {
      var sin = RAVoz.sinMic();
      cabecera("Pronuncia", sin ? "Escucha o lee la frase, dila en voz alta y escríbela de memoria." : "Escucha la frase, toca el micrófono y dila en voz alta en inglés.");
      panel.appendChild(RAVoz.notaMic());
      caja = el("div", "quiz"); panel.appendChild(caja);
      ronda();
    }
    function ronda() {
      caja.innerHTML = "";
      var frase = lista[n % lista.length], sin = RAVoz.sinMic();
      caja.appendChild(el("p", "quiz-avance", "Frase " + (n + 1)));
      if (!sin) { var pf = el("p", "frase", frase); pf.lang = "en"; caja.appendChild(pf); }
      var fila = el("div", "fila-botones"); caja.appendChild(fila);
      var oir = el("button", "boton-claro", "🔊 Escuchar"); oir.onclick = function () { dice(frase, 0.85); };
      fila.appendChild(oir);
      var fb = el("p", "quiz-explica"); if (aviso) { fb.textContent = aviso; aviso = ""; }
      if (sin) {
        var f = el("form", "escribe"), inp = el("input"); inp.type = "text"; inp.lang = "en"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = "Escribe la frase"; inp.setAttribute("aria-label", "Escribe la frase en inglés");
        var rev = el("button", "boton", "Revisar"); rev.type = "submit"; f.appendChild(inp); f.appendChild(rev);
        caja.appendChild(RAVoz.tapa(frase, f, "Léela en voz alta, ocúltala y escríbela.")); caja.appendChild(f);
        f.onsubmit = function (e) { e.preventDefault(); if (inp.value.trim()) califica([inp.value], true); };
      } else {
        var mic = el("button", "boton mic", "🎤 Hablar");
        mic.onclick = function () {
          var rec = new SR(); rec.lang = "en-US"; rec.maxAlternatives = 3; rec.interimResults = false;
          mic.textContent = "Escuchando…"; mic.disabled = true;
          rec.onresult = function (e) { var a = []; for (var i = 0; i < e.results[0].length; i++) a.push(e.results[0][i].transcript); califica(a); };
          rec.onerror = function (e) {
            var t = RAVoz.errorMic(e.error);
            if (RAVoz.negado(e.error)) { if (caja.isConnected) { aviso = t; empieza(); } return; }
            fb.textContent = t; fb.className = "quiz-explica";
          };
          rec.onend = function () { mic.textContent = "🎤 Hablar"; mic.disabled = false; };
          try { rec.start(); } catch (e) { mic.textContent = "🎤 Hablar"; mic.disabled = false; }
        };
        fila.appendChild(mic);
      }
      function califica(textos, escrita) {
        var meta = norm(frase).split(" "), mejor = 0, oido = "";
        textos.forEach(function (t) {
          var dicho = norm(t).split(" "), ac = meta.filter(function (w) { return dicho.indexOf(w) >= 0; }).length / meta.length;
          if (ac > mejor || !oido) { mejor = ac; oido = t; }
        });
        var pct = Math.round(mejor * 100);
        if (escrita) fb.textContent = pct === 100 ? "¡Muy bien! Escribiste todas las palabras. Dila otra vez en voz alta." : "Llevas " + pct + " % de las palabras. La frase es: «" + frase + "».";
        else fb.textContent = "Te entendí: “" + oido + "”. " + (pct >= 90 ? "¡Excelente pronunciación! (" + pct + " %)" : pct >= 60 ? "Bien, casi (" + pct + " %). Inténtalo otra vez." : "Sigue practicando (" + pct + " %). Escucha la frase y repite despacio.");
        fb.className = "quiz-explica " + (pct >= 90 ? "ok" : pct >= 60 ? "" : "mal");
      }
      caja.appendChild(fb);
      var pie = el("div", "fila-botones"); caja.appendChild(pie);
      var sig = el("button", "boton-claro", "Otra frase →"); sig.onclick = function () { n++; ronda(); }; pie.appendChild(sig);
      pie.appendChild(RAVoz.botonMic(empieza));
    }
    empieza();
  }

  // ---------- Papa caliente ----------
  var papaEstado = { materia: MATERIAS[0].n, modo: "grupo", jugadores: ["", "", ""], segundos: 10 };
  function bancoPapa(nombre) {
    var b = [].concat((D.papa || {})[nombre] || [], (D.sopa || {})[nombre] || [], ((D.palabra || {})[nombre] || []).map(function (x) { return x[0]; }));
    var vistos = {}, out = [];
    b.forEach(function (w) { var k = norm(String(w)); if (k && !vistos[k]) { vistos[k] = 1; out.push(k); } });
    return out;
  }
  var audio = null;
  function sonido(f, dur, tipo, vol) { if (ajustes().sonido) sonidoLibre(f, dur, tipo, vol); }
  function sonidoLibre(f, dur, tipo, vol) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo || "square"; o.frequency.value = f; g.gain.value = vol || 0.05;
      o.connect(g); g.connect(audio.destination); o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.stop(audio.currentTime + dur);
    } catch (e) {}
  }
  function explosion() {
    if (!ajustes().sonido) { if (navigator.vibrate) navigator.vibrate([300, 80, 300]); return; }
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var n = audio.sampleRate * 0.8, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      var s = audio.createBufferSource(), g = audio.createGain(); g.gain.value = 0.5;
      s.buffer = buf; s.connect(g); g.connect(audio.destination); s.start();
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([300, 80, 300]);
  }

  var diccionarios = {};
  function diccionario(idioma) {
    if (diccionarios[idioma]) return diccionarios[idioma];
    diccionarios[idioma] = fetch("diccionario-" + idioma + ".txt").then(function (r) { if (!r.ok) throw new Error(); return r.text(); }).then(function (t) {
      var set = new Set(), prev = "";
      t.split("\n").forEach(function (l) { var k = l.charCodeAt(0) - 48; prev = prev.slice(0, k) + l.slice(1); set.add(prev); });
      return set;
    });
    diccionarios[idioma].catch(function () { delete diccionarios[idioma]; });
    return diccionarios[idioma];
  }
  function papa(arg) {
    if (arg && !window.RAPapaSala) return abreModulo("papasala");
    if (arg) { cerrarCartas = window.RAPapaSala(api(), arg === "sala" ? null : arg); return; }
    var st = papaEstado, m = materia(st.materia);
    cabecera("Papa caliente", "Te toca la bomba: escribe una palabra que empiece con la letra antes de que explote.");
    tema(panel, m);
    panel.appendChild(chipsMaterias(st.materia, function (n) { st.materia = n; papa(); }));
    var caja = el("div", "papa-config"); panel.appendChild(caja);

    caja.appendChild(el("p", "papa-etiqueta", "¿Cómo juegan?"));
    var modos = el("div", "chips");
    [["grupo", "👥 Un celular para todos"], ["sala", "📱 Cada quien en su celular"], ["solo", "🙋 Yo solo"]].forEach(function (x) {
      var b = el("button", "chip" + (st.modo === x[0] ? " activo" : ""), x[1]);
      b.onclick = function () { if (x[0] === "sala") { location.hash = "papa/sala"; return; } st.modo = x[0]; papa(); };
      modos.appendChild(b);
    });
    caja.appendChild(modos);

    if (st.modo === "grupo") {
      caja.appendChild(el("p", "papa-etiqueta", "Jugadores (de 2 a 8). Escriban sus nombres si quieren."));
      var lista = el("div", "papa-jugadores"); caja.appendChild(lista);
      st.jugadores.forEach(function (j, i) {
        var inp = el("input"); inp.type = "text"; inp.maxLength = 14; inp.value = j; inp.placeholder = "Jugador " + (i + 1);
        inp.oninput = function () { st.jugadores[i] = inp.value; };
        lista.appendChild(inp);
      });
      var fila = el("div", "fila-botones");
      var menos = el("button", "boton-claro", "− Quitar"); menos.disabled = st.jugadores.length <= 2;
      menos.onclick = function () { st.jugadores.pop(); papa(); };
      var mas = el("button", "boton-claro", "+ Agregar"); mas.disabled = st.jugadores.length >= 8;
      mas.onclick = function () { st.jugadores.push(""); papa(); };
      fila.appendChild(menos); fila.appendChild(mas); caja.appendChild(fila);
    }

    caja.appendChild(el("p", "papa-etiqueta", "Segundos por turno"));
    var segs = el("div", "chips");
    [5, 8, 10, 15, 20].forEach(function (s) {
      var b = el("button", "chip" + (st.segundos === s ? " activo" : ""), s + " s");
      b.onclick = function () { st.segundos = s; papa(); };
      segs.appendChild(b);
    });
    caja.appendChild(segs);

    if (st.modo === "solo") {
      var rec = lee("papa-record", {})[st.materia + "|" + st.segundos];
      if (rec) caja.appendChild(el("p", "racha", "🏆 Tu récord en " + m.corto + " con " + st.segundos + " s: " + rec + " palabras"));
    }
    var reglas = el("ul", "papa-reglas");
    ["La palabra debe existir" + (st.materia === "Inglés" ? " en inglés" : " en español") + ", empezar con la letra que sale y tener al menos 3 letras. El juego la revisa en el diccionario.",
     "No se vale repetir palabras.",
     "Las palabras de " + m.corto + " valen doble ⭐.",
     st.modo === "grupo" ? "Cada quien tiene 2 vidas. Si alguien escribe una grosería o hace trampa, toquen «✋ No vale» y pierde una vida." : "Si la bomba explota, se acaba el juego."
    ].forEach(function (t) { reglas.appendChild(el("li", null, t)); });
    caja.appendChild(reglas);
    var go = el("button", "boton papa-empezar", "💣 Empezar");
    go.onclick = function () {
      sonido(440, 0.1); go.disabled = true; go.textContent = "Cargando diccionario…";
      diccionario(st.materia === "Inglés" ? "en" : "es").then(function (dic) { jugarPapa(dic); }).catch(function () {
        go.disabled = false; go.textContent = "💣 Empezar";
        caja.appendChild(el("p", "quiz-explica mal", "No se pudo cargar el diccionario. Revisa tu internet e inténtalo otra vez."));
      });
    };
    caja.appendChild(go);
  }

  function jugarPapa(dic) {
    var st = papaEstado, m = materia(st.materia), solo = st.modo === "solo";
    var banco = bancoPapa(st.materia);
    var letras = {}; banco.forEach(function (w) { if (/[a-zñ]/.test(w[0])) letras[w[0]] = (letras[w[0]] || 0) + 1; });
    var opciones = Object.keys(letras).filter(function (l) { return letras[l] >= 2; });
    if (opciones.length < 5) opciones = "abcdefgilmnoprst".split("");
    var jug = solo ? [{ n: "Tú", vidas: 1, pts: 0 }] : st.jugadores.map(function (j, i) { return { n: j.trim() || "Jugador " + (i + 1), vidas: 2, pts: 0 }; });
    var usadas = {}, turno = 0, letra = "", fin = 0, id = null, ultimo = null, palabrasSolo = 0;

    var segs = st.segundos * (calma() ? 4 : 1);
    cabecera("Papa caliente", m.n + " · " + segs + " s por turno");
    tema(panel, m);
    var marcador = el("div", "papa-marcador"); panel.appendChild(marcador);
    var zona = el("div", "papa-zona"); panel.appendChild(zona);

    function pinta() {
      marcador.innerHTML = "";
      jug.forEach(function (j, i) {
        var c = el("span", "papa-jug" + (i === turno ? " turno" : "") + (j.vidas <= 0 ? " fuera" : ""));
        c.appendChild(el("strong", null, j.n));
        c.appendChild(el("span", null, (j.vidas > 0 ? "❤️".repeat(j.vidas) : "💀") + " " + j.pts + " pts"));
        marcador.appendChild(c);
      });
    }
    function vivos() { return jug.filter(function (j) { return j.vidas > 0; }); }
    function siguiente() { if (solo) return; do { turno = (turno + 1) % jug.length; } while (jug[turno].vidas <= 0); }
    function nuevaLetra() { var l; do { l = opciones[Math.floor(Math.random() * opciones.length)]; } while (l === letra && opciones.length > 1); letra = l; }

    function turnoNuevo() {
      if (!panel.isConnected || panel.hidden) return;
      nuevaLetra(); pinta();
      zona.innerHTML = "";
      zona.appendChild(el("p", "papa-quien", solo ? "¡Rápido!" : "💣 La tiene: " + jug[turno].n));
      var bomba = el("div", "papa-bomba");
      bomba.appendChild(imagen(D.bomba && D.bomba.bomba ? { img: D.bomba.bomba } : "💣", "papa-bomba-img"));
      var num = el("span", "papa-cuenta", String(segs)); bomba.appendChild(num);
      zona.appendChild(bomba);
      var reto = el("p", "papa-reto"); reto.appendChild(document.createTextNode("Palabra que empiece con"));
      reto.appendChild(el("span", "papa-letra", letra.toUpperCase())); zona.appendChild(reto);
      var f = el("form", "escribe");
      var inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = letra.toUpperCase() + "…";
      var b = el("button", "boton", "Pasar 💣"); b.type = "submit";
      f.appendChild(inp); f.appendChild(b); zona.appendChild(f);
      var fb = el("p", "quiz-explica"); zona.appendChild(fb);
      if (ultimo && !solo) {
        var nv = el("button", "boton-claro papa-novale", "✋ No vale «" + ultimo.w + "»");
        var u = ultimo;
        nv.onclick = function () {
          nv.remove(); u.j.vidas--; u.j.pts -= u.p; delete usadas[u.w]; ultimo = null; pinta();
          fb.textContent = u.j.n + " pierde una vida."; fb.className = "quiz-explica mal";
          if (vivos().length <= 1) { clearInterval(id); terminar(); }
        };
        zona.appendChild(nv);
      }
      f.onsubmit = function (e) {
        e.preventDefault();
        var w = norm(inp.value);
        if (!w) return;
        if (w[0] !== letra) { fb.textContent = "Tiene que empezar con " + letra.toUpperCase() + "."; fb.className = "quiz-explica mal"; inp.select(); return; }
        if (w.replace(/ /g, "").length < 3) { fb.textContent = "Muy corta: mínimo 3 letras."; fb.className = "quiz-explica mal"; inp.select(); return; }
        if (banco.indexOf(w) < 0 && !dic.has(w)) { fb.textContent = "«" + w + "» no está en el diccionario" + (st.materia === "Inglés" ? " de inglés" : "") + ". Prueba otra."; fb.className = "quiz-explica mal"; inp.select(); return; }
        if (usadas[w]) { fb.textContent = "Esa ya salió. Otra."; fb.className = "quiz-explica mal"; inp.select(); return; }
        clearInterval(id);
        var estrella = banco.indexOf(w) >= 0, p = estrella ? 2 : 1;
        usadas[w] = 1; jug[turno].pts += p; palabrasSolo++;
        ultimo = { w: w, j: jug[turno], p: p };
        sonido(estrella ? 880 : 660, 0.12, "sine", 0.08);
        siguiente(); turnoNuevo();
        var aviso = el("p", "papa-ok", (estrella ? "⭐ «" + w + "» es de " + m.corto + ": +2" : "✓ «" + w + "»: +1"));
        zona.insertBefore(aviso, zona.firstChild);
      };
      inp.focus();
      fin = Date.now() + segs * 1000;
      var ultimoSeg = segs;
      id = setInterval(function () {
        if (!panel.isConnected || panel.hidden || !bomba.isConnected) return clearInterval(id);
        var resta = fin - Date.now(), seg = Math.ceil(resta / 1000);
        num.textContent = Math.max(0, seg);
        var frac = Math.max(0, resta / (segs * 1000));
        bomba.style.setProperty("--tiembla", (1 - frac) * 6 + "px");
        bomba.classList.toggle("urgente", frac < 0.35);
        if (seg < ultimoSeg && seg > 0) { ultimoSeg = seg; sonido(seg <= 3 ? 1000 : 600, 0.06); }
        if (resta <= 0) { clearInterval(id); boom(); }
      }, 100);
    }

    function boom() {
      explosion();
      var j = jug[turno]; j.vidas--; ultimo = null; pinta();
      zona.innerHTML = "";
      var b = el("div", "papa-bomba boom"); b.appendChild(imagen(D.bomba && D.bomba.boom ? { img: D.bomba.boom } : "💥", "papa-bomba-img")); zona.appendChild(b);
      zona.appendChild(el("p", "papa-quien", solo ? "¡BOOM!" : "¡BOOM! " + j.n + (j.vidas > 0 ? " pierde una vida." : " queda fuera.")));
      var ej = banco.filter(function (w) { return w[0] === letra && !usadas[w]; }).slice(0, 4);
      if (ej.length) zona.appendChild(el("p", "quiz-explica", "Con " + letra.toUpperCase() + " podías escribir: " + ej.join(", ") + "."));
      if (solo || vivos().length <= 1) { var t = el("button", "boton", "Ver resultado"); t.onclick = terminar; zona.appendChild(t); return; }
      siguiente();
      var s = el("button", "boton", "Pasa el celular a " + jug[turno].n + " y toca aquí");
      s.onclick = turnoNuevo; zona.appendChild(s);
    }

    function terminar() {
      pinta(); zona.innerHTML = "";
      var c = el("div", "fin-juego"); zona.appendChild(c);
      if (solo) {
        var k = st.materia + "|" + st.segundos, r = lee("papa-record", {}), antes = r[k] || 0;
        c.appendChild(el("p", "quiz-puntos", palabrasSolo + (palabrasSolo === 1 ? " palabra" : " palabras")));
        c.appendChild(el("p", null, jug[0].pts + " puntos"));
        if (palabrasSolo > antes) { r[k] = palabrasSolo; guarda("papa-record", r); c.appendChild(el("p", "racha", "🏆 ¡Nuevo récord!")); if (antes) fiesta(); }
        else c.appendChild(el("p", "racha", "🏆 Récord: " + antes));
      } else {
        var orden = jug.slice().sort(function (a, b) { return (b.vidas > 0) - (a.vidas > 0) || b.pts - a.pts; });
        c.appendChild(el("p", "quiz-puntos", "🏆 " + orden[0].n));
        c.appendChild(el("p", null, "¡Ganó la papa caliente!"));
        var ol = el("ol", "papa-tabla");
        orden.forEach(function (j) { ol.appendChild(el("li", null, j.n + " · " + j.pts + " pts")); });
        c.appendChild(ol); fiesta();
      }
      if (solo && palabrasSolo >= 10) logro("papa10");
      if (solo) constancia(c, "Papa caliente (solo, " + st.segundos + " s)", m.n, palabrasSolo + " palabras, " + jug[0].pts + " puntos", jug[0].pts, { calma: calma() });
      else constancia(c, "Papa caliente (grupo de " + jug.length + ")", m.n, "Ganó " + orden[0].n + ". " + orden.map(function (j) { return j.n + ": " + j.pts + " pts"; }).join(", "), null, { calma: calma() });
      var o = el("button", "boton", "Jugar otra vez"); o.onclick = function () { jugarPapa(dic); }; c.appendChild(o);
      var cfg = el("button", "boton-claro", "Cambiar opciones"); cfg.onclick = papa; c.appendChild(cfg);
    }
    turnoNuevo();
  }

  // ---------- Modo repaso de inglés: examen por nivel (MCER) y verbos ----------
  var RI = D.repaso_ingles || { niveles: {}, verbos: { irregulares: [], regulares: [] } };
  var repEstado = { vista: "", nivel: "A1", pron: true, verbos: "mezclados", cuantas: 15 };
  // Normaliza respuestas en inglés: minúsculas, sin signos y con las contracciones escritas completas.
  function normIng(t) {
    t = String(t || "").toLowerCase().replace(/[’`´]/g, "'").trim();
    t = t.replace(/\bwon't\b/g, "will not").replace(/\bcan't\b/g, "cannot").replace(/\bcannot\b/g, "can not").replace(/n't\b/g, " not")
      .replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ve\b/g, " have").replace(/'ll\b/g, " will").replace(/'d\b/g, " would")
      .replace(/\b(it|he|she|that|there|what|who|where)'s\b/g, "$1 is");
    return t.replace(/[.,!?¿¡";:]/g, " ").replace(/\s+/g, " ").trim();
  }
  function aceptada(resp, opciones) { var r = normIng(resp); return String(opciones).split("|").some(function (o) { return normIng(o) === r; }); }
  var vozIng = null;
  function buscaVozIng() { if (!window.speechSynthesis) return; var vs = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); }); vozIng = vs.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] || vs[0] || null; }
  if (window.speechSynthesis) { buscaVozIng(); speechSynthesis.addEventListener && speechSynthesis.addEventListener("voiceschanged", buscaVozIng); }
  function dice(texto, rate) { if (window.RAVoz && RAVoz.di(texto, rate, function () { diceTTS(texto, rate); })) return true; return diceTTS(texto, rate); }
  function diceTTS(texto, rate) { if (!window.speechSynthesis) { RAVoz.lanza(); return false; } var u = new SpeechSynthesisUtterance(texto); u.lang = "en-US"; if (vozIng) u.voice = vozIng; u.rate = rate || 0.9; speechSynthesis.cancel(); RAVoz.lanza(u); return true; }
  var VEL = { A1: 0.75, A2: 0.8, B1: 0.88, B2: 0.95, C1: 1, C2: 1 };
  // Felicitación con la constancia: se muestra cuando el alumno aprueba.
  function felicita(caja, titulo, texto) {
    var f = el("div", "felicita");
    f.appendChild(el("p", "felicita-titulo", titulo));
    f.appendChild(el("p", null, texto));
    f.appendChild(el("p", "felicita-captura", "📸 Toma captura de pantalla de esta constancia y enséñasela a tu maestro en clase."));
    caja.appendChild(f); fiesta();
  }
  function repaso() {
    var st = repEstado;
    if (st.vista === "nivel") return examenNivel();
    if (st.vista === "verbos") return repasoVerbos();
    cabecera("Modo repaso de inglés", "Elige qué quieres repasar. Al final, si apruebas, te llevas una constancia.");
    var ops = el("div", "repaso-modos");
    var a = el("button", "repaso-modo");
    a.appendChild(el("strong", null, "📝 Examen de nivel"));
    a.appendChild(el("span", null, "Del A1 al C2. Escribir, escuchar y, si quieres, pronunciar."));
    a.onclick = function () { st.vista = "nivel"; examenNivel(); };
    var b = el("button", "repaso-modo");
    b.appendChild(el("strong", null, "🔁 Verbos regulares e irregulares"));
    b.appendChild(el("span", null, "Pasado, participio y si el verbo es regular o irregular."));
    b.onclick = function () { st.vista = "verbos"; repasoVerbos(); };
    ops.appendChild(a); ops.appendChild(b); panel.appendChild(ops);
  }
  function volverRepaso() { var v = el("button", "boton-claro chico", "← Otro repaso"); v.onclick = function () { repEstado.vista = ""; repaso(); }; return v; }

  function examenNivel() {
    var st = repEstado, m = materia("Inglés");
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    cabecera("Examen de nivel de inglés", "Escribe, escucha y pronuncia. Necesitas 70 % para aprobar el nivel.");
    panel.appendChild(volverRepaso());
    var niv = el("div", "chips");
    Object.keys(RI.niveles).forEach(function (k) { var c = el("button", "chip" + (st.nivel === k ? " activo" : ""), k); c.onclick = function () { st.nivel = k; examenNivel(); }; niv.appendChild(c); });
    panel.appendChild(niv);
    var habla = st.pron && !RAVoz.sinMic();
    var pr = el("button", "ajuste" + (habla ? " activo" : " apagado"), habla ? "🎤 Pronunciación: sí" : "🔇 Pronunciación: no");
    pr.onclick = function () { st.pron = !habla; if (st.pron) RAVoz.escribe(false); examenNivel(); };
    panel.appendChild(pr);
    if (!SR) panel.appendChild(el("p", "nota-reco", "Tu navegador no deja usar el micrófono, así que el examen va sin pronunciación. Para incluirla, ábrelo en Google Chrome."));
    else panel.appendChild(el("p", "nota-reco", habla ? "El micrófono necesita tu permiso. Si hay mucho ruido o no puedes usarlo, apaga la pronunciación: el examen vale lo mismo." : "Sin pronunciación, esas preguntas se cambian por otras de escribir y escuchar."));
    if (!RI.niveles[st.nivel]) return;
    // 10 preguntas por cada nivel hasta el elegido (A1 = 10, A2 = 20 ... C2 = 60), de lo más fácil a lo más difícil
    var ORDEN = Object.keys(RI.niveles), hasta = ORDEN.indexOf(st.nivel), preg = [], conPron = habla, porNivel = {}, sobran = {};
    ORDEN.slice(0, hasta + 1).forEach(function (k) {
      var N = RI.niveles[k], cw = conPron ? 5 : 6, cl = conPron ? 3 : 4, grupo = [];
      var W = mezcla(N.writing); sobran[k] = W.slice(cw);
      W.slice(0, cw).forEach(function (x) { grupo.push({ t: "w", x: x, k: k }); });
      mezcla(N.listening).slice(0, cl).forEach(function (x) { grupo.push({ t: "l", x: x, k: k }); });
      if (conPron) mezcla(N.pronuncia).slice(0, 2).forEach(function (x) { grupo.push({ t: "p", x: x, k: k }); });
      porNivel[k] = [0, 0];
      mezcla(grupo).forEach(function (q) { preg.push(q); });
    });
    panel.appendChild(el("p", "nota-reco", "Son " + preg.length + " preguntas: 10 por cada nivel desde A1 hasta " + st.nivel + "."));
    var n = 0, bien = 0, sec = { w: [0, 0], l: [0, 0], r: [0, 0], p: [0, 0] }, fallos = [];
    var caja = el("div", "quiz"); tema(caja, m); panel.appendChild(caja);
    var NOMBRE = { w: "✍️ Writing", l: "🎧 Listening", r: "📖 Lectura (sin audio)", p: "🎤 Pronunciación" };
    // Sin micrófono: las frases que faltan se cambian por preguntas de escribir del mismo nivel.
    function sinPronunciar(aviso) {
      for (var i = n; i < preg.length; i++) if (preg[i].t === "p" && sobran[preg[i].k].length) preg[i] = { t: "w", x: sobran[preg[i].k].shift(), k: preg[i].k };
      pregunta(aviso);
    }
    function siguiente(caja, ok, fb, repaso) {
      sec[preg[n].t][1]++; porNivel[preg[n].k][1]++; if (ok) { bien++; sec[preg[n].t][0]++; porNivel[preg[n].k][0]++; } else if (repaso) fallos.push(repaso);
      var s = el("button", "boton", n + 1 < preg.length ? "Siguiente →" : "Ver resultado");
      s.onclick = function () { n++; n < preg.length ? pregunta() : final(); };
      caja.appendChild(s); s.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function pregunta(aviso) {
      var q = preg[n]; caja.innerHTML = "";
      if (aviso) caja.appendChild(el("p", "aviso", aviso));
      caja.appendChild(el("p", "quiz-avance", "Pregunta " + (n + 1) + " de " + preg.length + " · " + NOMBRE[q.t] + " · " + q.k));
      var fb = el("p", "quiz-explica");
      if (q.t === "w") {
        caja.appendChild(el("p", "quiz-pregunta", q.x[0]));
        var f = el("form", "escribe"), inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = "Escribe en inglés";
        var b = el("button", "boton", "Revisar"); b.type = "submit"; f.appendChild(inp); f.appendChild(b); caja.appendChild(f); caja.appendChild(fb);
        var hecho = false;
        f.onsubmit = function (e) {
          e.preventDefault(); if (hecho || !inp.value.trim()) return; hecho = true; inp.disabled = b.disabled = true;
          var ok = aceptada(inp.value, q.x[1]), resp = q.x[1].split("|")[0];
          fb.textContent = (ok ? "¡Correcto! " : "La respuesta es: " + resp + ". ") + q.x[2]; fb.className = "quiz-explica " + (ok ? "ok" : "mal");
          siguiente(caja, ok, fb, ok ? null : q.x[0].replace("___", "«" + resp + "»") + " " + q.x[2]);
        };
        inp.focus();
      } else if (q.t === "l" || q.t === "r") {
        var veces = 0, leelo = el("button", "boton-claro chico", "📖 No puedo oírlo: leerlo");
        leelo.type = "button";
        leelo.onclick = function () {
          if (q.t === "r" || oye.disabled && !veces) return;
          q.t = "r"; oye.hidden = leelo.hidden = true;
          caja.querySelector(".quiz-avance").textContent = "Pregunta " + (n + 1) + " de " + preg.length + " · " + NOMBRE.r + " · " + q.k;
          var tx = el("p", "voz-texto", q.x[0]); tx.lang = "en"; caja.insertBefore(tx, oye);
        };
        var oye = el("button", "boton escuchar", "🔊 Escuchar");
        oye.onclick = function () { if (veces >= 3) return; veces++; dice(q.x[0], VEL[st.nivel]); oye.textContent = veces >= 3 ? "🔇 Ya lo escuchaste 3 veces" : "🔊 Escuchar otra vez (" + (3 - veces) + ")"; oye.disabled = veces >= 3; };
        caja.appendChild(oye); caja.appendChild(leelo);
        RAVoz.siFalla(oye, function () { if (!ops || !ops.querySelector(":disabled")) leelo.onclick(); });
        caja.appendChild(el("p", "quiz-pregunta", q.x[1]));
        var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
        q.x[2].forEach(function (o, i) {
          var bt = el("button", "opcion", o);
          bt.onclick = function () {
            ops.querySelectorAll("button").forEach(function (x, j) { x.disabled = true; if (j === q.x[3]) x.classList.add("correcta"); });
            var ok = i === q.x[3]; if (!ok) bt.classList.add("incorrecta");
            fb.textContent = (ok ? "¡Correcto! " : "Casi. ") + "Decía: «" + q.x[0] + "»"; fb.className = "quiz-explica " + (ok ? "ok" : "mal");
            caja.appendChild(fb); oye.disabled = leelo.disabled = true;
            siguiente(caja, ok, fb, ok ? null : "Escuchaste: «" + q.x[0] + "». Respuesta: " + q.x[2][q.x[3]] + ".");
          };
          ops.appendChild(bt);
        });
      } else {
        caja.appendChild(el("p", null, "Lee en voz alta esta frase:"));
        caja.appendChild(el("p", "quiz-pregunta centro", q.x));
        var mod = el("button", "boton-claro chico", "🔊 Oír cómo se dice"); mod.onclick = function () { dice(q.x, VEL[st.nivel]); }; caja.appendChild(mod);
        var mic = el("button", "boton", "🎤 Toca y habla"), salta = el("button", "boton-claro", "✍️ Cambiar por una de escribir");
        var intentos = 0, listo = false;
        caja.appendChild(mic); caja.appendChild(salta); caja.appendChild(fb);
        var meta = normIng(q.x).split(" ");
        mic.onclick = function () {
          if (listo) return;
          var rec = new SR(); rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 3;
          mic.disabled = true; mic.textContent = "🎙️ Te escucho…";
          rec.onresult = function (ev) {
            var mejor = 0, oido = "";
            for (var a = 0; a < ev.results[0].length; a++) {
              var dicho = normIng(ev.results[0][a].transcript).split(" "), hit = meta.filter(function (w) { return dicho.indexOf(w) >= 0; }).length / meta.length;
              if (hit > mejor) { mejor = hit; oido = ev.results[0][a].transcript; }
            }
            intentos++;
            var pct = Math.round(mejor * 100);
            if (mejor >= 0.7) { listo = true; fb.textContent = "¡Muy bien! Te entendí el " + pct + " %: «" + oido + "»"; fb.className = "quiz-explica ok"; mic.hidden = salta.hidden = true; siguiente(caja, true, fb); }
            else if (intentos >= 3) { listo = true; fb.textContent = "Te entendí: «" + oido + "» (" + pct + " %). Practica esta frase con el botón de oír."; fb.className = "quiz-explica mal"; mic.hidden = salta.hidden = true; siguiente(caja, false, fb, "Pronuncia: «" + q.x + "»"); }
            else { fb.textContent = "Te entendí: «" + oido + "» (" + pct + " %). Inténtalo otra vez, más despacio y claro. Te quedan " + (3 - intentos) + "."; fb.className = "quiz-explica"; }
          };
          rec.onerror = function (e) { if (listo || !mic.isConnected) return; var t = RAVoz.errorMic(e.error); if (RAVoz.negado(e.error)) { listo = true; return sinPronunciar(t + " Cambiamos la frase por una pregunta de escribir."); } fb.textContent = t; fb.className = "quiz-explica"; };
          rec.onend = function () { mic.disabled = false; mic.textContent = "🎤 Toca y habla"; };
          try { rec.start(); } catch (e) { mic.disabled = false; }
        };
        salta.onclick = function () { if (listo) return; listo = true; RAVoz.escribe(true); sinPronunciar(""); };
      }
    }
    function final() {
      caja.innerHTML = "";
      var pct = Math.round(bien * 100 / preg.length), paso = pct >= 70;
      caja.appendChild(el("p", "quiz-puntos", bien + " / " + preg.length));
      var det = el("ul", "repaso-secciones");
      ["w", "l", "r", "p"].forEach(function (k) { if (sec[k][1]) det.appendChild(el("li", null, NOMBRE[k] + ": " + sec[k][0] + " de " + sec[k][1])); });
      if (hasta > 0) { var pn = el("ul", "repaso-secciones"); Object.keys(porNivel).forEach(function (k) { pn.appendChild(el("li", null, k + ": " + porNivel[k][0] + " de " + porNivel[k][1])); }); caja.appendChild(det); caja.appendChild(pn); }
      else caja.appendChild(det);
      if (paso) felicita(caja, "🎉 ¡Felicidades! Tienes nivel " + st.nivel + " de inglés", "Aprobaste el examen con " + pct + " %. Tu esfuerzo y tu dedicación se notan. ¡Sigue así!" + (st.nivel !== "C2" ? " Cuando quieras, intenta el siguiente nivel." : ""));
      else caja.appendChild(el("p", null, "Sacaste " + pct + " %. Todavía no alcanzas el " + st.nivel + ", pero ya vas en camino. Repasa lo que fallaste y vuelve a intentarlo."));
      if (fallos.length) {
        caja.appendChild(el("p", "papa-etiqueta", "Para repasar"));
        var ul = el("ul", "clas-errores"); fallos.forEach(function (t) { ul.appendChild(el("li", null, t)); }); caja.appendChild(ul);
        if (P) P.anota(fallos.map(function (t) { return { q: String(t), a: "", e: "", m: "Inglés" }; }));
      }
      constancia(caja, "Examen de nivel " + st.nivel + (sec.p[1] ? "" : " (sin pronunciación)") + (sec.r[1] ? " (" + sec.r[1] + " de escuchar, leídas)" : ""), "Inglés", (paso ? "Aprobó el nivel " + st.nivel : "No aprobó el nivel " + st.nivel) + ": " + bien + " de " + preg.length + " (" + pct + " %)", bien, { cupon: { id: "repaso", gano: paso, dif: ["B1", "B2", "C1", "C2"].indexOf(st.nivel) >= 0, base: { B1: 2, B2: 3, C1: 3, C2: 3 }[st.nivel] || 2 } });
      var o = el("button", "boton", "Hacer otro examen"); o.onclick = examenNivel; caja.appendChild(o);
    }
    pregunta();
  }

  function repasoVerbos() {
    var st = repEstado, m = materia("Inglés");
    cabecera("Verbos regulares e irregulares", "Escribe el pasado o el participio, o di si el verbo es regular o irregular.");
    panel.appendChild(volverRepaso());
    var tipos = el("div", "chips");
    [["regulares", "Regulares"], ["irregulares", "Irregulares"], ["mezclados", "Mezclados"]].forEach(function (t) { var c = el("button", "chip" + (st.verbos === t[0] ? " activo" : ""), t[1]); c.onclick = function () { st.verbos = t[0]; repasoVerbos(); }; tipos.appendChild(c); });
    panel.appendChild(tipos);
    var cu = el("div", "chips");
    [10, 15, 20].forEach(function (k) { var c = el("button", "chip" + (st.cuantas === k ? " activo" : ""), k + " preguntas"); c.onclick = function () { st.cuantas = k; repasoVerbos(); }; cu.appendChild(c); });
    panel.appendChild(cu);
    var V = RI.verbos, banco = [];
    if (st.verbos !== "irregulares") V.regulares.forEach(function (v) { banco.push({ v: v, reg: true }); });
    if (st.verbos !== "regulares") V.irregulares.forEach(function (v) { banco.push({ v: v, reg: false }); });
    var lista = mezcla(banco).slice(0, st.cuantas).map(function (o, i) { var tipos = st.verbos === "mezclados" ? ["pasado", "participio", "tipo"] : ["pasado", "participio"]; o.q = tipos[i % tipos.length]; return o; });
    lista = mezcla(lista);
    var n = 0, bien = 0, fallos = [];
    var caja = el("div", "quiz"); tema(caja, m); panel.appendChild(caja);
    function regla(o) { var v = o.v; return v[0] + " → " + v[1].replace("|", " / ") + " → " + v[2].replace("|", " / ") + " (" + v[3] + ") · " + (o.reg ? "regular: se agrega -ed" : "irregular: hay que aprenderlo"); }
    function sigue(ok, o) {
      if (ok) bien++; else fallos.push(regla(o));
      var s = el("button", "boton", n + 1 < lista.length ? "Siguiente →" : "Ver resultado");
      s.onclick = function () { n++; n < lista.length ? pregunta() : final(); };
      caja.appendChild(s); s.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function pregunta() {
      var o = lista[n], v = o.v; caja.innerHTML = "";
      caja.appendChild(el("p", "quiz-avance", "Pregunta " + (n + 1) + " de " + lista.length));
      var fb = el("p", "quiz-explica");
      if (o.q === "tipo") {
        caja.appendChild(el("p", "quiz-pregunta", "«" + v[0] + "» (" + v[3] + ") es un verbo…"));
        var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
        ["Regular", "Irregular"].forEach(function (t, i) {
          var b = el("button", "opcion", t);
          b.onclick = function () {
            var r = o.reg ? 0 : 1, ok = i === r;
            ops.querySelectorAll("button").forEach(function (x, j) { x.disabled = true; if (j === r) x.classList.add("correcta"); });
            if (!ok) b.classList.add("incorrecta");
            fb.textContent = (ok ? "¡Correcto! " : "") + regla(o); fb.className = "quiz-explica " + (ok ? "ok" : "mal"); caja.appendChild(fb); sigue(ok, o);
          };
          ops.appendChild(b);
        });
        return;
      }
      var pide = o.q === "pasado" ? "el pasado simple" : "el participio";
      caja.appendChild(el("p", "quiz-pregunta", "Escribe " + pide + " de «" + v[0] + "» (" + v[3] + ")."));
      var oir = el("button", "boton-claro chico", "🔊 Oír el verbo"); oir.onclick = function () { dice(v[0], 0.85); }; caja.appendChild(oir);
      var f = el("form", "escribe"), inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = pide.replace("el ", "");
      var b = el("button", "boton", "Revisar"); b.type = "submit"; f.appendChild(inp); f.appendChild(b); caja.appendChild(f); caja.appendChild(fb);
      var hecho = false;
      f.onsubmit = function (e) {
        e.preventDefault(); if (hecho || !inp.value.trim()) return; hecho = true; inp.disabled = b.disabled = true;
        var ok = aceptada(inp.value, o.q === "pasado" ? v[1] : v[2]);
        fb.textContent = (ok ? "¡Correcto! " : "") + regla(o); fb.className = "quiz-explica " + (ok ? "ok" : "mal"); sigue(ok, o);
      };
      inp.focus();
    }
    function final() {
      caja.innerHTML = "";
      var pct = Math.round(bien * 100 / lista.length), nombre = { regulares: "los verbos regulares", irregulares: "los verbos irregulares", mezclados: "los verbos regulares e irregulares" }[st.verbos];
      caja.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length));
      if (pct >= 80) felicita(caja, "🎉 ¡Felicidades! Ya dominas " + nombre, "Acertaste el " + pct + " %. Se nota tu esfuerzo y tu dedicación. ¡Sigue así!");
      else caja.appendChild(el("p", null, "Acertaste el " + pct + " %. Para la constancia de que ya dominas el tema necesitas 80 %. Repasa la lista y vuelve a intentarlo."));
      if (fallos.length) {
        caja.appendChild(el("p", "papa-etiqueta", "Para repasar"));
        var ul = el("ul", "clas-errores"); fallos.forEach(function (t) { ul.appendChild(el("li", null, t)); }); caja.appendChild(ul);
        if (P) P.anota(fallos.map(function (t) { return { q: String(t), a: "", e: "", m: "Inglés" }; }));
      }
      constancia(caja, "Repaso de verbos (" + st.verbos + ")", "Inglés", (pct >= 80 ? "Domina " : "Practicó ") + nombre + ": " + bien + " de " + lista.length + " (" + pct + " %)", bien, { cupon: { id: "verbos", gano: pct >= 80, dif: lista.length >= 20, bono: pct === 100 } });
      var o = el("button", "boton", "Otro repaso de verbos"); o.onclick = repasoVerbos; caja.appendChild(o);
    }
    pregunta();
  }
  var juegos = { puntos: function () { if (P) P.pagina(); }, cuaderno: function () { if (P) P.cuaderno(); }, repasa: function () { if (P) P.repasa(); }, perfil: function () { if (P) P.perfil(); }, entregar: function () { if (P) P.entregar(); }, progreso: progresoPagina, avance: avancePagina, maraton: maratonPagina, repaso: repaso, reto: function () { reto(((semana % RS.length) + RS.length) % RS.length); }, memorama: memorama, sopa: sopa, palabra: palabra, ordena: ordena, escribe: escribe, pronuncia: pronuncia, papa: papa,
    cartas: function (arg) { if (!window.RACartas) return abreModulo("cartas"); cerrarCartas = window.RACartas(api(), arg); } };
  function api() {
    return { D: D, el: el, panel: panel, MATERIAS: MATERIAS, cabecera: cabecera, imagen: imagen, tema: tema, mezcla: mezcla, fiesta: fiesta, sonido: sonido, explosion: explosion,
      lee: lee, guarda: guarda, constancia: constancia, norm: norm, materia: materia, bancoPapa: bancoPapa, diccionario: diccionario, papaEstado: papaEstado, chipsMaterias: chipsMaterias, efecto: efecto, logro: logro };
  }
  var cerrarCartas = null;
  // Lo que usan los juegos de otros archivos (juegos-extra.js, juegos-arcade.js, juegos-tablero.js…); se conectan en carga().
  var herramientas = { D: D, el: el, panel: panel, MATERIAS: MATERIAS, cabecera: cabecera, tema: tema, mezcla: mezcla, fiesta: fiesta, sonido: sonido, lee: lee, guarda: guarda, chipsMaterias: chipsMaterias, imagen: imagen, juegos: juegos, constancia: typeof constancia === "function" ? constancia : null, efecto: efecto, logro: logro, fijaMateria: fijaMateria, fijaNivel: fijaNivel, fijaExtra: fijaExtra, chipsNivel: chipsNivel, cuaderno: function (l) { if (P) P.anota(l); },
    fresca: fresca, marca: marca, cola: colaFresca, saca: saca, bancoIngles: bancoIngles, aviso: aviso, dice: dice, porque: porque, segunda: segunda, calma: calma, notaCalma: notaCalma };
  // Cuenta opcional de alumno, cupones y racha diaria (estaticos/puntos.js).
  P = window.RAPuntos ? window.RAPuntos({ el: el, lee: lee, guarda: guarda, aviso: aviso, cabecera: cabecera, panel: panel, efecto: efecto, libro: LIBRO.map(function (c) { return [c.n, c.titulo]; }), MATERIAS: MATERIAS }) : null;
  // Si se juega con teclado o lector y la pantalla se vuelve a dibujar, el foco no se pierde:
  // va al mismo botón si sigue ahí o, si no, a la pregunta nueva.
  var porTeclado = false, ultimoFoco = null;
  document.addEventListener("keydown", function () { porTeclado = true; }, true);
  document.addEventListener("pointerdown", function () { porTeclado = false; }, true);
  panel.addEventListener("focusin", function (e) { ultimoFoco = { n: e.target, t: e.target.textContent, c: e.target.classList[0] || "" }; });
  new MutationObserver(function () {
    var a = document.activeElement;
    if (!porTeclado || !ultimoFoco || panel.hidden || (a && a !== document.body) || (ultimoFoco.n.isConnected && !ultimoFoco.n.disabled)) return;
    var igual = [].filter.call(panel.querySelectorAll("button"), function (b) { return !b.disabled && b.textContent === ultimoFoco.t && (b.classList[0] || "") === ultimoFoco.c; })[0];
    var otro = igual; [".quiz-pregunta", ".esc-pregunta", ".vof-carta", ".trivia-grande", ".constancia-titulo", "h2"].forEach(function (s) { otro = otro || panel.querySelector(s); });
    if (!otro) return;
    if (!igual) otro.tabIndex = -1;
    otro.focus({ preventScroll: !!igual || !!panel.querySelector(".esc-campo") });
  }).observe(panel, { childList: true, subtree: true });
  // ---------- Juegos que se bajan al abrirlos (D.modulos; la lista está en MODULOS_JUEGOS de build.py) ----------
  // Mientras no llegan, juegos[id] muestra «Abriendo el juego…» y lo que fije la materia de hoy, el nivel o el docente se guarda en PEND.
  var MOD = D.modulos || {}, CARGA = {}, PEND = [];
  function archivo(etiqueta, dir) {
    return new Promise(function (listo, falla) {
      var x = document.createElement(etiqueta);
      if (etiqueta === "script") x.src = dir; else { x.rel = "stylesheet"; x.href = dir; }
      x.onload = listo; x.onerror = function () { x.remove(); falla(new Error(dir)); };
      document.head.appendChild(x);
    });
  }
  // Pide de una vez todo lo que va a hacer falta; carga() luego lo corre en orden.
  function adelanta(id) {
    var m = MOD[id]; if (m.listo || m.pedido) return; m.pedido = true;
    (m.pide || []).forEach(adelanta);
    m.js.forEach(function (u) { var x = document.createElement("link"); x.rel = "preload"; x.as = "script"; x.href = u; document.head.appendChild(x); });
  }
  function carga(id) {
    if (!CARGA[id]) {
      var m = MOD[id];
      CARGA[id] = (m.pide || []).reduce(function (p, k) { return p.then(function () { return carga(k); }); }, Promise.resolve())
        .then(function () { return Promise.all((m.css || []).map(function (u) { return archivo("link", u); })); })
        .then(function () { return m.js.reduce(function (p, u) { return p.then(function () { return archivo("script", u); }); }, Promise.resolve()); })
        .then(function () {
          m.listo = true;
          if (id === "libro") { if (window.RAPorque) RAPorque.aprende(D.libro); aplicaLibro(); }
          if (!m.ini) return;
          var viejos = [fijaMateria, fijaNivel, fijaExtra].map(function (f) { return m.juegos.map(function (j) { return f[j]; }); });
          window[m.ini](herramientas);
          // Lo que el juego no usa se quita y lo que quedó pendiente se aplica en orden.
          [fijaMateria, fijaNivel, fijaExtra].forEach(function (f, i) { m.juegos.forEach(function (j, k) { if (f[j] === viejos[i][k]) delete f[j]; }); });
          PEND = PEND.filter(function (x) { if (m.juegos.indexOf(x[1]) < 0) return true; if (x[0][x[1]]) x[0][x[1]](x[2]); });
          // Cada módulo cierra su sala al cambiar de juego: tiene que hacerlo antes de que ruta() abra el siguiente.
          window.removeEventListener("hashchange", ruta); window.addEventListener("hashchange", ruta);
        });
      CARGA[id].catch(function () { delete CARGA[id]; });
    }
    return CARGA[id];
  }
  function abreModulo(id) {
    var hash = location.hash, sigue = function () { return location.hash === hash; };
    panel.innerHTML = "";
    var p = el("p", "juego-abriendo", "Abriendo el juego…"); p.setAttribute("role", "status"); panel.appendChild(p);
    var lento = setTimeout(function () { p.textContent = "Tu internet va lento. El juego se sigue bajando…"; }, 6000);
    adelanta(id);
    carga(id).then(function () { clearTimeout(lento); if (sigue()) ruta(); }, function () {
      clearTimeout(lento); if (!sigue()) return;
      p.textContent = "No se pudo abrir el juego. Revisa tu internet.";
      var b = el("button", "boton", "Intentar otra vez"), v = el("a", "boton-claro volver", "← Juegos"); b.type = "button"; v.href = "#";
      b.onclick = function () { abreModulo(id); }; panel.appendChild(b); panel.appendChild(v);
    });
  }
  Object.keys(MOD).forEach(function (id) {
    (MOD[id].juegos || []).forEach(function (j) {
      juegos[j] = function () { abreModulo(id); };
      [fijaMateria, fijaNivel, fijaExtra].forEach(function (f) { f[j] = function (v) { PEND.push([f, j, v]); }; });
    });
  });
  function ruta() {
    var partes = location.hash.slice(1).split("/"), h = partes[0];
    var menu = $("#menu-juegos");
    if (cerrarCartas) { cerrarCartas(); cerrarCartas = null; }
    if (juegos[h]) {
      menu.hidden = true; panel.hidden = false;
      // Con capítulo del día los juegos usan su contenido, así que se espera; sin capítulo solo sirve para explicar errores.
      if (!MOD.libro.listo) { if (capHoy()) return abreModulo("libro"); carga("libro").catch(function () {}); }
      juegos[h](partes[1]); window.scrollTo(0, 0); var tit = panel.querySelector("h2"); if (porTeclado && tit && document.activeElement === document.body) tit.focus({ preventScroll: true }); }
    else { menu.hidden = false; panel.hidden = true; panel.innerHTML = ""; }
  }
  window.addEventListener("hashchange", ruta);
  document.addEventListener("click", function (e) { if (e.target.classList && e.target.classList.contains("volver")) { e.preventDefault(); location.hash = ""; } });
  var r = RS[((semana % RS.length) + RS.length) % RS.length];
  var t = $("#reto-titulo"); if (t) t.textContent = r.titulo + " · " + r.materia;
  var hechos = lee("retos", {}); var est = $("#reto-estado");
  if (est && hechos[semana] != null) est.textContent = "✓ Ya lo hiciste: " + hechos[semana] + "/" + r.preguntas.length;
  aplicaAjustes(); barraAjustes(); document.addEventListener("ra-ajustes", barraAjustes);
  aplicaTemaHoy(); barraTema();
  aplicaLibro(); barraLibro();
  panel.addEventListener("click", function () { clicsPanel++; }, true);
  // Con capítulo (o con Inglés como materia de hoy) el banco se baja al abrir la página.
  if (capHoy() || temaHoy() === "Inglés") bancoIngles(function () { if (location.hash.length > 1) ruta(); });
  barraClase();
  if (P) P.barra();
  ruta();
})();
