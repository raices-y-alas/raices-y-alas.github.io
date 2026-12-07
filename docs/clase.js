// Panel del docente: abre una sesión de clase con código y ve en vivo los resultados de los juegos.
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var lee = function (k, d) { try { var v = localStorage.getItem("ra-" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var guarda = function (k, v) { try { localStorage.setItem("ra-" + k, JSON.stringify(v)); } catch (e) {} };
  var dosD = function (n) { return ("0" + n).slice(-2); };
  var hora = function (t) { var d = new Date(t); return dosD(d.getHours()) + ":" + dosD(d.getMinutes()); };
  var fecha = function (t) { var d = new Date(t); return dosD(d.getDate()) + "/" + dosD(d.getMonth() + 1) + "/" + d.getFullYear(); };
  var raiz = $("#panel-clase"), N = window.RANube, quitar = null;
  if (!window.RA_FIREBASE && !N.local) { raiz.appendChild(el("p", "aviso", "Falta conectar Firebase.")); return; }

  var yo = null;
  function acceso(msg) {
    raiz.innerHTML = "";
    var caja = el("div", "papa-config"); raiz.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "🔒 Solo para el docente"));
    if (msg) caja.appendChild(el("p", "quiz-explica mal", msg));
    var g = el("button", "boton papa-empezar boton-google", "Entrar con Google");
    g.onclick = function () {
      g.disabled = true;
      N.docente.google().then(function (u) { yo = u; ruta(); })
        .catch(function (er) { acceso(/popup-closed|cancelled/.test(er && er.code || "") ? "" : /unauthorized-domain/.test(er && er.code || "") ? "Falta agregar este sitio en Firebase: Authentication → Configuración → Dominios autorizados." : "No se pudo entrar con Google. Inténtalo otra vez."); });
    };
    caja.appendChild(g);
  }
  function barraDocente() {
    var bar = el("p", "nota-reco docente-barra", "Sesión de " + yo.correo + (yo.uid ? " (UID " + yo.uid + ")" : "") + " · ");
    var s = el("a", null, "Cerrar sesión"); s.href = "#";
    s.onclick = function (e) { e.preventDefault(); N.docente.salir().then(function () { yo = null; location.hash = ""; acceso(); }); };
    bar.appendChild(s); raiz.appendChild(bar);
  }
  function inicio(msg) {
    if (quitar) { quitar(); quitar = null; }
    raiz.innerHTML = "";
    barraDocente();
    var caja = el("div", "papa-config"); raiz.appendChild(caja);
    if (msg) caja.appendChild(el("p", "quiz-explica mal", msg));
    caja.appendChild(el("p", "papa-etiqueta", "Nueva sesión"));
    var f = el("form", "escribe"), t = el("input"); t.maxLength = 40; t.placeholder = "Grupo o materia (ej. Química 1A)";
    var b = el("button", "boton", "Abrir"); b.type = "submit";
    f.appendChild(t); f.appendChild(b); caja.appendChild(f);
    f.onsubmit = function (e) {
      e.preventDefault(); b.disabled = true;
      var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", c = "";
      for (var i = 0; i < 5; i++) c += A[Math.floor(Math.random() * A.length)];
      var tit = t.value.trim() || "Clase del " + fecha(Date.now());
      N.clase.crear(c, tit).then(function () {
        var mis = lee("mis-clases", []); mis.unshift({ c: c, t: tit, f: Date.now() }); guarda("mis-clases", mis.slice(0, 40));
        location.hash = c;
      }).catch(function (er) { inicio(/PERMISSION/i.test(er && (er.code || er.message) || "") ? "Esta cuenta no tiene permiso para abrir clases. Tu UID es " + yo.uid + "." : "No se pudo abrir la sesión. Revisa tu internet e inténtalo otra vez."); });
    };
    var mis = lee("mis-clases", []);
    if (mis.length) {
      caja.appendChild(el("p", "papa-etiqueta", "Sesiones anteriores (en este celular)"));
      var ul = el("ul", "cartas-lista");
      mis.forEach(function (m) {
        var li = el("li"), a = el("a", null, m.c + " · " + m.t + " · " + fecha(m.f)); a.href = "#" + m.c;
        li.appendChild(a); ul.appendChild(li);
      });
      caja.appendChild(ul);
      caja.appendChild(botonBorrar("🗑 Borrar todas las sesiones anteriores", function (b) {
        Promise.all(mis.map(function (m) { return N.clase.borrar(m.c).catch(function () {}); })).then(function () { guarda("mis-clases", []); inicio(); });
      }));
    }
  }

  function sesion(c) {
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Mis sesiones"); v.href = "#"; raiz.appendChild(v);
    var cab = el("div", "papa-config"); raiz.appendChild(cab);
    var act = cajaActividad(c); raiz.appendChild(act.caja);
    var cuerpo = el("div"); raiz.appendChild(cuerpo);
    cab.appendChild(el("p", null, "Cargando…"));
    quitar = N.clase.escuchar(c, function (s) {
      if (!s) { cab.innerHTML = ""; cab.appendChild(el("p", "quiz-explica mal", "No encontré la sesión " + c + " o no es de tu cuenta.")); return; }
      cab.innerHTML = ""; cuerpo.innerHTML = "";
      act.muestra(s.actividad);
      cab.appendChild(el("p", "papa-etiqueta", s.titulo || "Sesión"));
      cab.appendChild(el("p", "cartas-codigo", c));
      cab.appendChild(el("p", "nota-reco", s.abierta ? "Los alumnos entran a Juegos, tocan «🏫 ¿Estás en clase?» y escriben este código con su nombre. Cada juego que terminen aparece aquí." : "La sesión está cerrada: ya no se reciben resultados."));
      var fila = el("div", "fila-botones");
      var ab = el("button", "boton-claro", s.abierta ? "Cerrar registro" : "Volver a abrir");
      ab.onclick = function () { ab.disabled = true; N.clase.abrir(c, !s.abierta); };
      fila.appendChild(ab);
      var res = Object.keys(s.resultados || {}).map(function (k) { return s.resultados[k]; }).sort(function (a, b) { return b.t - a.t; });
      var csv = el("button", "boton", "⬇ Descargar Excel (CSV)"); csv.disabled = !res.length;
      csv.onclick = function () { descarga(c, s, res); };
      fila.appendChild(csv); cab.appendChild(fila);
      cab.appendChild(botonBorrar("🗑 Borrar esta sesión y sus resultados", function (b) {
        N.clase.borrar(c).then(function () { quitarDeLista(c); location.hash = ""; })
          .catch(function () { b.disabled = false; b.textContent = "No se pudo borrar. Inténtalo otra vez."; });
      }));
      if (res.length) cab.appendChild(el("p", "nota-reco", "Descarga el Excel antes de borrar: lo borrado no se recupera."));

      var alumnos = {};
      res.forEach(function (r) { var k = r.n.toLowerCase().trim(); alumnos[k] = alumnos[k] || { n: r.n, c: 0 }; alumnos[k].c++; });
      var lista = Object.keys(alumnos).map(function (k) { return alumnos[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n, "es"); });
      cuerpo.appendChild(el("h2", null, lista.length + (lista.length === 1 ? " alumno" : " alumnos") + " · " + res.length + (res.length === 1 ? " juego terminado" : " juegos terminados")));
      if (lista.length) {
        var chips = el("div", "chips");
        lista.forEach(function (a) { chips.appendChild(el("span", "chip", a.n + " · " + a.c)); });
        cuerpo.appendChild(chips);
      }
      if (!res.length) { cuerpo.appendChild(el("p", "nota-reco", "Todavía no llega ningún resultado.")); return; }
      var tabla = el("table", "tabla-clase"), th = el("tr");
      ["Hora", "Alumno", "Juego", "Resultado", "Código"].forEach(function (h) { th.appendChild(el("th", null, h)); });
      tabla.appendChild(th);
      res.forEach(function (r) {
        var tr = el("tr");
        tr.appendChild(el("td", null, hora(r.t)));
        tr.appendChild(el("td", null, r.n));
        tr.appendChild(el("td", null, r.j + (r.m ? " · " + r.m : "")));
        tr.appendChild(el("td", null, r.r));
        tr.appendChild(el("td", "codigo", r.k || ""));
        tabla.appendChild(tr);
      });
      var envoltura = el("div", "tabla-envoltura"); envoltura.appendChild(tabla); cuerpo.appendChild(envoltura);
    });
  }

  // Botón que pide confirmar con un segundo toque (sin ventanas emergentes).
  // Modo profe: el docente elige un juego (y una materia) y se abre solo en el celular de los alumnos de la clase.
  var JUEGOS = [
    ["reto", "🎯 Reto de la semana"], ["memorama", "🧠 Memorama", 1], ["palabra", "🔐 Palabra secreta", 1], ["sopa", "🔤 Sopa de letras", 1],
    ["ahorcado", "🌱 Ahorcado científico", 1], ["vof", "⚡ Verdadero o falso relámpago", 1], ["papa", "💣 Papa caliente", 1], ["clasifica", "👆 Clasifica rápido"], ["ecuacion", "⚖️ Balancea la ecuación"],
    ["ordena", "🧩 Ordena la oración"], ["escribe", "✍️ Escribe en inglés"], ["dictado", "🎧 Dictado en inglés"], ["pronuncia", "🎤 Pronuncia"], ["habla", "🗣️ Habla y gana"]
  ];
  var MATERIAS = ["Desarrollo Sustentable", "Química", "Ecología y medio ambiente", "Inglés"];
  function cajaActividad(c) {
    var caja = el("div", "profe-act");
    caja.appendChild(el("p", "papa-etiqueta", "🎮 Actividad para todos"));
    var actual = el("p", "actual"); caja.appendChild(actual);
    caja.appendChild(el("p", "nota-reco", "Elige un juego y se abrirá solo en el celular de cada alumno que entró con el código."));
    var sj = el("select"); sj.setAttribute("aria-label", "Juego");
    JUEGOS.forEach(function (j) { var o = el("option", null, j[1]); o.value = j[0]; sj.appendChild(o); });
    var sm = el("select"); sm.setAttribute("aria-label", "Materia");
    MATERIAS.forEach(function (m) { var o = el("option", null, m); o.value = m; sm.appendChild(o); });
    var lm = el("label", "nota-reco", "Materia"); 
    var sn = el("select"); sn.setAttribute("aria-label", "Nivel");
    [["", "Que cada quien elija"], ["facil", "🟢 Fácil"], ["medio", "🟡 Medio"], ["dificil", "🔴 Difícil"]].forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; sn.appendChild(o); });
    caja.appendChild(sj); caja.appendChild(lm); caja.appendChild(sm);
    caja.appendChild(el("label", "nota-reco", "Nivel")); caja.appendChild(sn);
    var conMateria = function () { var j = JUEGOS.filter(function (x) { return x[0] === sj.value; })[0]; return !!(j && j[2]); };
    sj.onchange = function () { sm.hidden = lm.hidden = !conMateria(); };
    sj.onchange();
    var fila = el("div", "fila-botones");
    var env = el("button", "boton", "📌 Enviar a todos"), lib = el("button", "boton-claro", "Dejar libre");
    var msg = el("p", "quiz-explica");
    env.onclick = function () {
      env.disabled = true;
      N.clase.actividad(c, { juego: sj.value, materia: conMateria() ? sm.value : "", nivel: sn.value, t: Date.now() })
        .then(function () { env.disabled = false; msg.textContent = "Listo. Ya les aparece a tus alumnos."; msg.className = "quiz-explica ok"; })
        .catch(function () { env.disabled = false; msg.textContent = "No se pudo enviar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    };
    lib.onclick = function () { N.clase.actividad(c, null).then(function () { msg.textContent = "Cada quien puede elegir su juego."; msg.className = "quiz-explica"; }); };
    fila.appendChild(env); fila.appendChild(lib); caja.appendChild(fila); caja.appendChild(msg);
    return {
      caja: caja,
      muestra: function (a) {
        var j = a && JUEGOS.filter(function (x) { return x[0] === a.juego; })[0];
        actual.textContent = j ? "Ahora juegan: " + j[1] + (a.materia ? " · " + a.materia : "") + (a.nivel ? " · " + { facil: "Fácil", medio: "Medio", dificil: "Difícil" }[a.nivel] : "") + " (desde las " + hora(a.t) + ")" : "Ahora: juego libre.";
        lib.hidden = !j;
      }
    };
  }

  function botonBorrar(texto, alConfirmar) {
    var b = el("button", "boton-claro borrar", texto), armado = false;
    b.onclick = function () {
      if (!armado) { armado = true; b.textContent = "¿Seguro? Toca otra vez para borrar"; b.classList.add("armado"); setTimeout(function () { if (b.isConnected && armado) { armado = false; b.textContent = texto; b.classList.remove("armado"); } }, 4000); return; }
      b.disabled = true; b.textContent = "Borrando…"; alConfirmar(b);
    };
    return b;
  }
  function quitarDeLista(c) { guarda("mis-clases", lee("mis-clases", []).filter(function (m) { return m.c !== c; })); }

  function descarga(c, s, res) {
    var q = function (x) { x = x == null ? "" : String(x); return '"' + x.replace(/"/g, '""') + '"'; };
    var filas = [["Fecha", "Hora", "Alumno", "Juego", "Materia", "Resultado", "Puntos", "Código"]];
    res.slice().reverse().forEach(function (r) { filas.push([fecha(r.t), hora(r.t), r.n, r.j, r.m, r.r, r.p, r.k]); });
    var texto = "﻿" + filas.map(function (f) { return f.map(q).join(","); }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
    a.download = "clase-" + c + "-" + fecha(s.creado || Date.now()).replace(/\//g, "-") + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
  }

  function ruta() {
    if (quitar) { quitar(); quitar = null; }
    if (!yo) { raiz.innerHTML = ""; raiz.appendChild(el("p", "nota-reco", "Cargando…")); return N.docente.actual().then(function (u) { if (u) { yo = u; ruta(); } else acceso(); }).catch(function () { acceso("No se pudo conectar. Revisa tu internet."); }); }
    var h = location.hash.slice(1).toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(h)) sesion(h); else inicio();
  }
  window.addEventListener("hashchange", ruta);
  ruta();
})();
