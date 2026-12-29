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
      N.docente.google().then(function (u) { yo = u; guarda("docente", 1); ruta(); })
        .catch(function (er) { acceso(/popup-closed|cancelled/.test(er && er.code || "") ? "" : /unauthorized-domain/.test(er && er.code || "") ? "Falta agregar este sitio en Firebase: Authentication → Configuración → Dominios autorizados." : "No se pudo entrar con Google. Inténtalo otra vez."); });
    };
    caja.appendChild(g);
    caja.appendChild(el("p", "nota-reco", "¿Solo vas a mostrar el sitio en una computadora que no es tuya? No necesitas entrar."));
    var pr = el("a", "boton-claro chico", "📽 Proyectar sin entrar"); pr.href = "proyectar.html"; caja.appendChild(pr);
  }
  // Candado de proyectar.html: con él puesto, aquí no se muestra nada hasta escribir el PIN (solo se deja ver el marcador, que es para proyectar).
  var Q = window.RACandado;
  function candado(msg) {
    raiz.innerHTML = "";
    var f = el("form", "papa-config proy-candado"); raiz.appendChild(f);
    f.appendChild(el("p", "papa-etiqueta", "🔒 Panel cerrado mientras se proyecta"));
    var l = el("label", "proy-pin", "PIN "), i = el("input"); i.type = "password"; i.inputMode = "numeric"; i.maxLength = 4; i.autocomplete = "off"; l.appendChild(i); f.appendChild(l);
    var fb = el("div", "fila-botones"), b = el("button", "boton", "Abrir el panel"); b.type = "submit"; fb.appendChild(b);
    var o = el("button", "boton-claro chico", "Olvidé el PIN: cerrar mi sesión"); o.type = "button"; fb.appendChild(o); f.appendChild(fb);
    var m = el("p", "quiz-explica mal", msg || ""); m.hidden = !msg; m.setAttribute("role", "alert"); f.appendChild(m);
    f.onsubmit = function (e) {
      e.preventDefault(); b.disabled = true;
      Q.abre(i.value).then(function (si) { if (si) ruta(); else { var s = Q.espera(); candado(s ? "Muchos intentos. Espera " + s + " segundos." : "Ese no es el PIN."); } });
    };
    o.onclick = function () {
      o.disabled = true;
      // El candado se quita solo si la sesión de Google sí se cerró.
      N.docente.salir().then(function () { yo = null; try { localStorage.removeItem("ra-docente"); } catch (e) {} Q.quita(); location.hash = ""; acceso(); })
        .catch(function () { candado("No se pudo cerrar la sesión. Revisa tu internet."); });
    };
    i.focus();
  }
  window.addEventListener("storage", function (e) { if (e.key === Q.clave || e.key === null) ruta(); });
  function barraDocente() {
    var bar = el("p", "nota-reco docente-barra", "Sesión de " + yo.correo + (yo.uid ? " (UID " + yo.uid + ")" : "") + " · ");
    var s = el("a", null, "Cerrar sesión"); s.href = "#";
    s.onclick = function (e) { e.preventDefault(); N.docente.salir().then(function () { yo = null; try { localStorage.removeItem("ra-docente"); } catch (e) {} location.hash = ""; acceso(); }); };
    bar.appendChild(s); raiz.appendChild(bar);
  }
  // ---------- Inicio del panel: lo que puede hacer el docente, con una tarjeta por cosa ----------
  function claseDeHoy() { return lee("mis-clases", []).filter(function (m) { return Date.now() - m.f < 12 * 36e5; })[0] || null; }
  function tarjeta(ico, titulo, desc, href, cls) {
    var a = el(href ? "a" : "div", "panel-tarjeta" + (cls ? " " + cls : ""));
    if (href) a.href = href;
    a.appendChild(el("span", "panel-ico", ico));
    var t = el("span"); t.appendChild(el("strong", null, titulo)); t.appendChild(el("small", null, desc)); a.appendChild(t);
    return a;
  }
  function triviaHref(c) { return "juegos.html#trivia/proyectar" + (c ? "-" + c : ""); }
  function inicio(msg) {
    if (quitar) { quitar(); quitar = null; }
    raiz.innerHTML = "";
    barraDocente();
    if (msg) raiz.appendChild(el("p", "quiz-explica mal", msg));
    var hoy = claseDeHoy();
    if (hoy) {
      var sigue = tarjeta("▶️", "Continuar la clase de hoy: " + hoy.t, "Código " + hoy.c + " · abierta a las " + hora(hoy.f) + ". Asigna actividades, mira qué hace cada alumno y proyecta.", "#" + hoy.c, "panel-continuar");
      raiz.appendChild(sigue);
    }
    var caja = el("div", "papa-config panel-nueva"); raiz.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", hoy ? "🏫 Abrir otra clase" : "🏫 Empezar la clase de hoy"));
    caja.appendChild(el("p", "nota-reco", "Se crea un código de 5 letras. Los alumnos entran a Juegos, tocan «🏫 ¿Estás en clase?» y lo escriben con su nombre."));
    var f = el("form", "escribe"), t = el("input"); t.maxLength = 40; t.placeholder = "Grupo o materia (ej. Inglés III)";
    var b = el("button", "boton", "Abrir clase"); b.type = "submit";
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

    raiz.appendChild(el("h2", "panel-seccion", "Durante la clase"));
    var g1 = el("div", "panel-menu"); raiz.appendChild(g1);
    var pide = hoy ? "" : " Primero abre la clase de hoy.";
    g1.appendChild(tarjeta("📽", "Proyectar la página", "Muestra cualquier parte del sitio sin que salgan tu cuenta, tu avance ni datos de alumnos, y cierra este panel con un PIN.", "proyectar.html"));
    g1.appendChild(tarjeta("🎯", "Trivia en vivo para proyectar", "Las preguntas salen en el proyector y cada alumno contesta en su celular, estilo concurso. Los de la clase entran solos.", triviaHref(hoy && hoy.c)));
    g1.appendChild(tarjeta("👀", "Qué están haciendo", "En qué sección está cada alumno, cuánto tiempo lleva y quién sale de la página." + pide, hoy ? "#monitor/" + hoy.c : null, hoy ? "" : "apagada"));
    g1.appendChild(tarjeta("📌", "Asignar actividad", "Un juego, un maratón o un capítulo del libro que se abre solo en sus celulares." + pide, hoy ? "#" + hoy.c : null, hoy ? "" : "apagada"));
    g1.appendChild(tarjeta("📺", "Marcador para proyectar", "Código para entrar, ranking de juegos terminados y lo último que llega." + pide, hoy ? "#grande/" + hoy.c : null, hoy ? "" : "apagada"));

    raiz.appendChild(el("h2", "panel-seccion", "Seguimiento y sitio"));
    var g2 = el("div", "panel-menu"); raiz.appendChild(g2);
    g2.appendChild(tarjeta("📊", "Estadísticas por alumno", "Todo lo que ha hecho cada alumno en todas tus clases, con descarga para Excel.", "#estadisticas"));
    g2.appendChild(tarjeta("🎟", "Alumnos, cupones y rachas", "Claves de alumno, cupones de puntos, misiones, entregas de trabajos y reportes en PDF.", "#puntos"));
    g2.appendChild(tarjeta("📰", "Subir trabajos al sitio", "Publica escritos, carteles y proyectos sin tocar código.", "#trabajos"));
    g2.appendChild(tarjeta("🔐", "Datos y privacidad", "Qué se guarda de tus alumnos y cómo borrar las clases y salas que ya no necesitas.", "#datos"));

    var mis = lee("mis-clases", []);
    if (mis.length) {
      var det = el("details", "panel-anteriores"); raiz.appendChild(det);
      det.appendChild(el("summary", null, "Clases anteriores en este aparato (" + mis.length + ")"));
      var ul = el("ul", "cartas-lista");
      mis.forEach(function (m) {
        var li = el("li"), a = el("a", null, m.c + " · " + m.t + " · " + fecha(m.f)); a.href = "#" + m.c;
        li.appendChild(a); ul.appendChild(li);
      });
      det.appendChild(ul);
      det.appendChild(botonBorrar("🗑 Borrar todas las clases anteriores", function () {
        Promise.all(mis.map(function (m) { return N.clase.borrar(m.c).catch(function () {}); })).then(function () { guarda("mis-clases", []); inicio(); });
      }));
    }
  }

  // ---------- Clase en vivo: pestañas para asignar, ver qué hacen, resultados, torneo y proyectar ----------
  var PESTANAS = [["act", "📌 Asignar"], ["mon", "👀 Qué hacen"], ["res", "📋 Resultados"], ["eq", "🏆 Torneo"], ["pro", "📺 Proyectar"]];
  function sesion(c) {
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Panel del docente"); v.href = "#"; raiz.appendChild(v);
    var cab = el("div", "papa-config sesion-cab"); raiz.appendChild(cab);
    var tabs = el("div", "panel-tabs"); tabs.setAttribute("role", "tablist"); raiz.appendChild(tabs);
    var act = cajaActividad(c), eqs = cajaEquipos(c);
    var mon = el("div", "monitor"), monCuerpo = el("div"), cuerpo = el("div"), pro = el("div");
    mon.appendChild(barraMonitor(c, function () { return ultimo; })); mon.appendChild(monCuerpo);
    var secs = { act: act.caja, mon: mon, res: cuerpo, eq: eqs.caja, pro: pro };
    var botones = {}, tab = lee("panel-tab", "act");
    if (!secs[tab]) tab = "act";
    PESTANAS.forEach(function (p) {
      var b = el("button", "panel-tab", p[1]); b.type = "button"; b.setAttribute("role", "tab");
      b.onclick = function () { tab = p[0]; guarda("panel-tab", tab); ponTab(); };
      botones[p[0]] = b; tabs.appendChild(b);
      raiz.appendChild(secs[p[0]]);
    });
    function ponTab() { PESTANAS.forEach(function (p) { var si = p[0] === tab; botones[p[0]].classList.toggle("activo", si); botones[p[0]].setAttribute("aria-selected", si ? "true" : "false"); secs[p[0]].hidden = !si; }); }
    ponTab();
    // Proyectar: tres pantallas grandes.
    pro.appendChild(el("p", "nota-reco", "Abre una de estas pantallas en la computadora del proyector. Se actualizan solas."));
    var gp = el("div", "panel-menu"); pro.appendChild(gp);
    gp.appendChild(tarjeta("🎯", "Trivia en vivo", "Concurso de preguntas: salen en el proyector y contestan en el celular. Los alumnos de esta clase entran solos.", triviaHref(c)));
    gp.appendChild(tarjeta("👀", "Qué están haciendo", "Tarjeta de cada alumno con la sección en la que está, en verde, amarillo o rojo.", "#monitor/" + c));
    gp.appendChild(tarjeta("📺", "Marcador de juegos", "Código para entrar, ranking y lo último que terminaron.", "#grande/" + c));
    act.caja.insertBefore(tarjeta("🎯", "¿Trivia en vivo para todos?", "Ábrela aquí: se proyecta y a los alumnos de esta clase les aparece sola.", triviaHref(c), "chica"), act.caja.children[1] || null);
    cab.appendChild(el("p", null, "Cargando…"));
    var finArmado = 0, ultimo = null, cada = setInterval(function () { if (ultimo && tab === "mon") pintaMonitor(monCuerpo, ultimo, c, {}); }, 15000);
    var q = N.clase.escuchar(c, function (s) {
      if (!s) { cab.innerHTML = ""; cab.appendChild(el("p", "quiz-explica mal", "No encontré la clase " + c + " o no es de tu cuenta.")); return; }
      ultimo = s;
      cab.innerHTML = ""; cuerpo.innerHTML = "";
      act.muestra(s.actividad); eqs.muestra(s);
      var izq = el("div");
      izq.appendChild(el("p", "papa-etiqueta", s.titulo || "Clase"));
      izq.appendChild(el("p", "nota-reco", s.abierta ? "🟢 Clase activa. Los alumnos entran a Juegos → «🏫 ¿Estás en clase?» y escriben este código. Al terminarla sus celulares dejan de avisarte; si se te olvida, caduca sola a las 12 horas." : "⚪ Clase terminada: ya no llegan resultados ni se ve qué hacen. Si la vuelves a abrir, los alumnos escriben otra vez el código."));
      cab.appendChild(izq);
      cab.appendChild(el("p", "cartas-codigo", c));
      var r = resumenMonitor(s);
      botones.mon.textContent = "👀 Qué hacen" + (r.total ? " · " + r.ok + "/" + r.total + (r.fin ? " ✅" + r.fin : "") + (r.alerta ? " ⚠" + r.alerta : "") : "");
      pintaMonitor(monCuerpo, s, c, {});

      var res = Object.keys(s.resultados || {}).map(function (k) { return s.resultados[k]; }).sort(function (a, b) { return b.t - a.t; });
      var fila = el("div", "fila-botones");
      // «Terminar clase» siempre a la vista, con un segundo toque para confirmar (la pantalla se redibuja sola con cada aviso).
      var arma = Date.now() < finArmado;
      var ab = el("button", "boton-claro chico" + (arma ? " armado" : ""), s.abierta ? (arma ? "¿Terminar? Toca otra vez" : "🏁 Terminar clase") : "Volver a abrir");
      ab.onclick = function () {
        if (s.abierta && Date.now() >= finArmado) { finArmado = Date.now() + 5000; ab.textContent = "¿Terminar? Toca otra vez"; ab.classList.add("armado"); return; }
        finArmado = 0; ab.disabled = true; N.clase.abrir(c, !s.abierta).catch(function () { ab.disabled = false; ab.textContent = "No se pudo. Reintenta"; });
      };
      izq.appendChild(ab);
      var csv = el("button", "boton", "⬇ Descargar Excel (CSV)"); csv.disabled = !res.length;
      csv.onclick = function () { descarga(c, s, res); };
      fila.appendChild(csv);
      cuerpo.appendChild(fila);
      cuerpo.appendChild(resumenClase(c, s, res));
      var errs = erroresGrupo(s);
      if (errs.length) cuerpo.appendChild(cajaErrores(errs));

      var alumnos = {};
      res.forEach(function (r) { var k = r.n.toLowerCase().trim(); alumnos[k] = alumnos[k] || { n: r.n, c: 0 }; alumnos[k].c++; });
      var lista = Object.keys(alumnos).map(function (k) { return alumnos[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n, "es"); });
      cuerpo.appendChild(el("h2", null, lista.length + (lista.length === 1 ? " alumno" : " alumnos") + " · " + res.length + (res.length === 1 ? " juego terminado" : " juegos terminados")));
      if (lista.length) {
        var chips = el("div", "chips");
        lista.forEach(function (a) { chips.appendChild(el("span", "chip", a.n + " · " + a.c)); });
        cuerpo.appendChild(chips);
      }
      var conv = conversaciones(s);
      if (conv.length) cuerpo.appendChild(cajaConversaciones(conv));
      if (!res.length) cuerpo.appendChild(el("p", "nota-reco", "Todavía no llega ningún resultado."));
      else {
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
        cuerpo.appendChild(el("p", "nota-reco", "Descarga el Excel antes de borrar: lo borrado no se recupera."));
      }
      cuerpo.appendChild(botonBorrar("🗑 Borrar esta clase y sus resultados", function (b) {
        N.clase.borrar(c).then(function () { quitarDeLista(c); location.hash = ""; })
          .catch(function () { b.disabled = false; b.textContent = "No se pudo borrar. Inténtalo otra vez."; });
      }));
    });
    quitar = function () { q(); clearInterval(cada); };
  }

  // ---------- Qué están haciendo: presencia de cada alumno (presencia.js escribe alumnos/<uid>/v) ----------
  // Verde: en la actividad (o en el sitio si no hay actividad) · amarillo: en otra parte del sitio · rojo: fuera de la página · gris: sin señal.
  var SIN_SENAL = 80000;
  function ahoraN() { return N.ahora ? N.ahora() : Date.now(); }
  function minSeg(seg) { seg = Math.max(0, Math.round(seg)); return seg < 60 ? seg + " s" : seg < 3600 ? Math.floor(seg / 60) + " min" : Math.floor(seg / 3600) + " h " + Math.floor(seg % 3600 / 60) + " min"; }
  function enActividad(u, a) {
    u = u || ""; var h = (u.split("#")[1] || "").split("/")[0], enJuegos = /^juegos\.html/.test(u);
    if (!a) return true;
    if (a.tipo === "maraton") return enJuegos && (a.juegos || []).indexOf(h) >= 0;
    if (a.tipo === "capitulo") return enJuegos || /^estudiar|tarjetas|gramatica/.test(u);
    if (a.juego) return enJuegos && h === a.juego;
    return true;
  }
  function alertas(v) {
    var l = [], pts = 0;
    if (!v) return { l: l, pts: 0 };
    if (v.xc >= 2) { l.push("⚡ " + v.xc + " salidas rápidas"); pts += v.xc * 2; }
    if (v.x >= 3) { l.push("🚪 Salió " + v.x + " veces (" + minSeg(v.xs || 0) + " fuera)"); pts += 1; }
    if (v.f >= 2) { l.push("🪟 " + v.f + " veces con otra ventana encima"); pts += v.f; }
    if (v.pe) { l.push("📋 Pegó texto " + v.pe + (v.pe === 1 ? " vez" : " veces")); pts += v.pe * 2; }
    if (v.cp >= 2) { l.push("📄 Copió texto " + v.cp + " veces"); pts += 1; }
    if (v.rj) { l.push("⏰ Cambió la hora del celular"); pts += 3; }
    var r = v.r || {};
    if (r.n >= 6 && r.md && r.md < 2500 && r.b / r.n < 0.6) { l.push("⚡ Contesta muy rápido y falla (¿adivina?)"); pts += 2; }
    return { l: l, pts: pts };
  }
  // Ritmo, inactividad, batería y conexión: datos que ayudan a entender, no alertas de trampa.
  // Historial de nombres del celular del alumno (v.nm = [[nombre, hora], …], lo manda presencia.js). Señal, no prueba.
  function sinAcentosN(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function cambiosNombre(v) {
    var l = (v && Array.isArray(v.nm) ? v.nm : []).filter(function (x) { return x && x[0]; });
    if (l.length < 2) return null;
    var antes = l.slice(0, -1).filter(function (x) { return sinAcentosN(x[0]) !== sinAcentosN(l[l.length - 1][0]); });
    var vistos = {}; antes = antes.reverse().filter(function (x) { var k = sinAcentosN(x[0]); if (vistos[k]) return false; vistos[k] = 1; return true; });
    return antes.length ? { veces: l.length - 1, antes: antes, hoy: l[l.length - 1] } : null;
  }
  function fechaCorta(t) { var d = new Date(t); return isNaN(d) ? "" : d.toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function avisosAlumno(v, ah, s) {
    var l = []; if (!v) return l;
    var r = v.r || {};
    if (v.a && v.ia && ah - v.ia > 120000 && ah - v.t < SIN_SENAL) l.push("😴 Sin tocar nada hace " + minSeg((ah - v.ia) / 1000));
    if (v.a && r.n && r.u && enActividad(v.u, s.actividad) && /^juegos\.html#/.test(v.u || "") && ah - r.u > 90000 && ah - (v.e || 0) > 90000) l.push("🐢 Lleva " + minSeg((ah - r.u) / 1000) + " sin contestar (¿atorado?)");
    else if (r.n >= 4 && r.md > 40000) l.push("🐢 Contesta lento (" + Math.round(r.md / 1000) + " s por respuesta)");
    if (v.bt != null && v.bt <= 20 && !v.cg) l.push("🔋 " + v.bt + " % de batería");
    if (v.of) l.push("📶 Se quedó sin internet " + v.of + (v.of === 1 ? " vez" : " veces") + (v.os ? " (" + minSeg(v.os) + ")" : ""));
    var cn = cambiosNombre(v); if (cn) l.push("🪪 Cambió de nombre " + cn.veces + (cn.veces === 1 ? " vez" : " veces") + " · antes: " + cn.antes.map(function (x) { return "«" + x[0] + "» (" + fechaCorta(x[1]) + ")"; }).join(", "));
    return l;
  }
  function estadoAlumno(a, s, ah) {
    var v = a.v;
    if (!v) return { k: "sin", txt: "Entró con el código; esperando su primera señal" };
    var edad = ah - (v.t || 0);
    if (!v.a) return { k: "fuera", txt: "Fuera de la página desde hace " + minSeg((ah - (v.h || v.t)) / 1000) };
    if (edad > SIN_SENAL) {
      var por = v.bt != null && v.bt <= 10 && !v.cg ? "es probable que se le acabó la batería (tenía " + v.bt + " %)" : /2g/.test(v.red || "") || v.of ? "es probable que se quedó sin internet (su señal era mala)" : "cerró el sitio, se apagó el celular o se quedó sin internet";
      return { k: "sin", txt: "Sin señal desde hace " + minSeg(edad / 1000) + ": " + por };
    }
    if (enActividad(v.u, s.actividad)) return { k: "ok", txt: s.actividad ? "En la actividad" : "En el sitio" };
    return { k: "otra", txt: "En otra sección: " + (v.p || "?") };
  }
  function listaMonitor(s) {
    var ah = ahoraN(), al = s.alumnos || {};
    return Object.keys(al).map(function (k) { var a = al[k], e = estadoAlumno(a, s, ah); return { id: k, n: a.n || "?", v: a.v, e: e, al: alertas(a.v), av: avisosAlumno(a.v, ah, s), ah: ah, eq: a.e, fin: acabo(a, s), mano: a.mano, cm: a.cm, llama: a.llama, vl: a.vl }; });
  }
  // «Ya acabé» del alumno: vale si es de la actividad que está puesta ahora (fin.a = actividad.t).
  function acabo(a, s) { return a.fin && s.actividad && a.fin.a === s.actividad.t ? a.fin : null; }
  function resumenMonitor(s) {
    var r = { total: 0, ok: 0, otra: 0, fuera: 0, sin: 0, alerta: 0, fin: 0 };
    listaMonitor(s).forEach(function (x) { r.total++; r[x.e.k]++; if (x.al.pts >= 4) r.alerta++; if (x.fin) r.fin++; });
    return r;
  }
  var ORDEN_K = { fuera: 0, sin: 1, otra: 2, ok: 3 };
  function pintaMonitor(box, s, c, op) {
    box.innerHTML = "";
    var l = listaMonitor(s), r = { ok: 0, otra: 0, fuera: 0, sin: 0 };
    l.forEach(function (x) { r[x.e.k]++; });
    var cont = el("div", "mon-resumen");
    [["ok", "🟢", s.actividad ? "En la actividad" : "En el sitio"], ["otra", "🟡", "En otra sección"], ["fuera", "🔴", "Fuera de la página"], ["sin", "⚫", "Sin señal"]].forEach(function (x) {
      var d = el("div", "mon-cuenta mon-" + x[0]); d.appendChild(el("strong", null, String(r[x[0]]))); d.appendChild(el("span", null, x[1] + " " + x[2])); cont.appendChild(d);
    });
    box.appendChild(cont);
    var nFin = l.filter(function (x) { return x.fin; }).length;
    if (s.actividad && l.length) box.appendChild(el("p", "mon-acabaron", "✅ Ya acabaron " + nFin + " de " + l.length));
    // Manos levantadas, termómetro de comprensión e inactivos.
    var manos = l.filter(function (x) { return x.mano; }), cm = [0, 0, 0, 0], quietos = l.filter(function (x) { return x.av.some(function (t) { return /^😴/.test(t); }); }).length;
    l.forEach(function (x) { if (x.cm && x.cm.v) cm[x.cm.v]++; });
    var renom = l.filter(function (x) { return cambiosNombre(x.v); });
    if (renom.length && op.alertas !== false) box.appendChild(el("p", "mon-nombres", "🪪 Cambiaron de nombre en su celular: " + renom.map(function (x) { var cn = cambiosNombre(x.v); return x.n + " (antes: " + cn.antes.map(function (y) { return y[0]; }).join(", ") + ")"; }).join(" · ") + ". Puede ser un error al escribir; revisa si alguien se hace pasar por otro."));
    if (manos.length) { var pm = el("p", "mon-manos", "✋ Piden ayuda: " + manos.sort(function (a, b) { return a.mano.t - b.mano.t; }).map(function (x) { return x.n; }).join(", ")); box.appendChild(pm); }
    if (cm[1] + cm[2] + cm[3] || quietos) {
      var tm = el("div", "mon-termo");
      if (cm[1] + cm[2] + cm[3]) { tm.appendChild(el("span", null, "¿Cómo van? 😀 " + cm[3])); tm.appendChild(el("span", null, "😐 " + cm[2])); tm.appendChild(el("span", null, "😕 " + cm[1])); }
      if (quietos) tm.appendChild(el("span", null, "😴 " + quietos + (quietos === 1 ? " sin tocar nada" : " sin tocar nada")));
      box.appendChild(tm);
    }
    if (!op.grande) {
      var fila = el("div", "fila-botones");
      var g = el("a", "boton-claro", "📺 Ver en pantalla grande"); g.href = "#monitor/" + c; fila.appendChild(g);
      box.appendChild(fila);
    }
    if (!l.length) { box.appendChild(el("p", "nota-reco", "Todavía no entra nadie con el código " + c + ". En cuanto un alumno entre, aparece aquí.")); return; }
    if (op.grande) l.sort(function (a, b) { return !!a.fin - !!b.fin || a.n.localeCompare(b.n, "es"); });
    else l.sort(function (a, b) { return !!b.mano - !!a.mano || !!a.fin - !!b.fin || (b.al.pts >= 4) - (a.al.pts >= 4) || ORDEN_K[a.e.k] - ORDEN_K[b.e.k] || b.al.pts - a.al.pts || a.n.localeCompare(b.n, "es"); });
    var grid = el("div", "mon-grid"); box.appendChild(grid);
    l.forEach(function (x) {
      var v = x.v || {}, card = el("div", "mon-alumno mon-" + x.e.k + (x.fin ? " mon-acabo" : "") + (x.mano ? " mon-mano" : "") + (x.al.pts >= 4 && op.alertas !== false ? " mon-revisar" : ""));
      var top = el("div", "mon-nombre"); top.appendChild(el("span", "mon-punto")); top.appendChild(el("strong", null, x.n));
      if (x.cm && x.cm.v) top.appendChild(el("span", "mon-cara", ["", "😕", "😐", "😀"][x.cm.v]));
      if (x.mano) top.appendChild(el("span", "mon-cara", "✋"));
      if (x.eq != null && EQUIPOS[x.eq]) top.appendChild(el("span", "mon-eq", EQUIPOS[x.eq][0]));
      card.appendChild(top);
      if (x.fin) card.appendChild(el("p", "mon-fin", "✅ Ya acabó · " + hora(x.fin.t)));
      card.appendChild(el("p", "mon-donde", "📍 " + (v.p || "—")));
      card.appendChild(el("p", "mon-estado", x.e.txt + (v.a && v.e && x.e.k !== "sin" ? " · aquí desde hace " + minSeg((x.ah - v.e) / 1000) : "")));
      if (x.mano) card.appendChild(el("p", "mon-pide", "✋ Pide ayuda desde las " + hora(x.mano.t)));
      if (v.r && v.r.n) card.appendChild(el("p", "mon-estado", "🎯 " + v.r.b + " de " + v.r.n + " bien (" + Math.round(v.r.b / v.r.n * 100) + " %)" + (v.j ? " · 🎮 " + v.j + (v.j === 1 ? " juego" : " juegos") : "")));
      if (x.av.length && (op.alertas !== false || !op.grande)) { var ci = el("div", "mon-info"); x.av.forEach(function (t) { ci.appendChild(el("span", null, t)); }); card.appendChild(ci); }
      if (op.alertas !== false && x.al.l.length) {
        var ch = el("div", "mon-alertas"); x.al.l.forEach(function (t) { ch.appendChild(el("span", null, t)); }); card.appendChild(ch);
      }
      if (x.llama && x.llama.t && !op.grande) card.appendChild(el("p", "mon-estado", "📣 Lo llamaste a las " + hora(x.llama.t) + (x.vl && x.vl >= x.llama.t ? " · ✔ lo vio" : " · aún no lo ve")));
      if (!op.grande) {
        var acc = el("div", "mon-acciones");
        var bl = el("button", "boton-claro chico", "📣 Llamar"); bl.onclick = function () { bl.disabled = true; llamar(c, s, [x.id]).then(function () { bl.textContent = "📣 Llamado"; }); }; acc.appendChild(bl);
        if (x.mano) { var ba = el("button", "boton chico", "✋ Ya lo atendí"); ba.onclick = function () { ba.disabled = true; var o = {}; o["alumnos/" + x.id + "/mano"] = null; N.clase.cambia(c, o); }; acc.appendChild(ba); }
        card.appendChild(acc);
      }
      if (!op.grande && v.s && v.s.length) {
        var det = el("details", "mon-tiempos"); det.appendChild(el("summary", null, "⏱ Tiempo por sección"));
        var ul = el("ul"); v.s.forEach(function (y) { ul.appendChild(el("li", null, y[0] + ": " + minSeg(y[1]))); }); det.appendChild(ul);
        card.appendChild(det);
      }
      grid.appendChild(card);
    });
    if (!op.grande) box.appendChild(el("p", "nota-reco mon-nota", "Las alertas son señales, no pruebas. Una «salida rápida» es salir de la página y volver en menos de 25 s (por ejemplo, para consultar otra app o una IA); «otra ventana encima» es una burbuja de chat, una ventana flotante o la pantalla dividida. Solo se ve a quien entró con el código de esta clase, y a ellos se les avisa que su maestro ve en qué sección están."));
  }
  // ---------- Herramientas del monitor: alumno al azar, llamar, preguntar cómo van y mandar a todos a una sección ----------
  function urlActividad(a) {
    if (!a) return "";
    if (a.tipo === "maraton") return "juegos.html#maraton";
    if (a.juego) return "juegos.html#" + a.juego + (a.sala ? "/" + a.sala : "");
    return "juegos.html";
  }
  function llamar(c, s, ids, m) {
    var o = {}, t = ahoraN(), u = urlActividad(s && s.actividad);
    ids.forEach(function (id) { o["alumnos/" + id + "/llama"] = { t: t, u: u, m: m || "Regresa a la actividad de la clase." }; });
    return N.clase.cambia(c, o);
  }
  var SECCIONES_IR = [["juegos.html", "🎮 Juegos (menú)"], ["estudiar.html", "🧠 Estudiar"], ["estudiar/ruta.html", "🧭 Rutas de Inglés"], ["estudiar/gramatica.html", "📘 Guía de gramática"], ["estudiar/tarjetas.html", "🃏 Tarjetas de repaso"], ["cuentos.html", "📖 Cuentos en inglés"], ["situaciones.html", "🗣️ Situaciones en inglés"], ["laboratorio.html", "🧪 Laboratorio"], ["glosario.html", "🔤 Glosario"], ["tecnicas.html", "💡 Técnicas de estudio"], ["material.html", "📚 Material"], ["juegos.html#avance", "📈 Mi avance"], ["perfil.html", "👤 Mi perfil"]];
  function conectados(s) { return listaMonitor(s).filter(function (x) { return x.e.k !== "sin"; }); }
  function azar(s, enPantalla) {
    var l = conectados(s); if (!l.length) l = listaMonitor(s);
    var f = el("div", "azar-capa" + (enPantalla ? " grande" : "")), caja = el("div", "azar-caja"); f.appendChild(caja); document.body.appendChild(f);
    var nom = el("p", "azar-nombre", "…"); caja.appendChild(el("p", "azar-tit", "🎲 Alumno al azar")); caja.appendChild(nom);
    var fila = el("div", "fila-botones"), otra = el("button", "boton", "🎲 Otra vez"), cer = el("button", "boton-claro", "Cerrar");
    fila.appendChild(otra); fila.appendChild(cer); caja.appendChild(fila);
    cer.onclick = function () { f.remove(); };
    function gira() {
      if (!l.length) { nom.textContent = "Nadie conectado"; return; }
      var n = 0, vueltas = 14 + Math.floor(Math.random() * 6), elegido = l[Math.floor(Math.random() * l.length)];
      otra.disabled = true; nom.classList.remove("listo");
      (function paso() { n++; nom.textContent = n >= vueltas ? elegido.n : l[Math.floor(Math.random() * l.length)].n; if (n < vueltas) setTimeout(paso, 50 + n * 12); else { nom.classList.add("listo"); otra.disabled = false; } })();
    }
    otra.onclick = gira; gira();
  }
  function barraMonitor(c, ultimo) {
    var b = el("div", "mon-barra");
    var msg = el("p", "quiz-explica");
    var bz = el("button", "boton", "🎲 Alumno al azar"); bz.onclick = function () { if (ultimo()) azar(ultimo(), false); };
    var bl = el("button", "boton-claro", "📣 Llamar a quien no está en la actividad");
    bl.onclick = function () {
      var s = ultimo(); if (!s) return;
      var ids = listaMonitor(s).filter(function (x) { return !x.fin && (x.e.k === "fuera" || x.e.k === "otra" || x.av.some(function (t) { return /^😴/.test(t); })); }).map(function (x) { return x.id; });
      if (!ids.length) { msg.textContent = "Todos están en la actividad."; msg.className = "quiz-explica ok"; return; }
      llamar(c, s, ids).then(function () { msg.textContent = "Listo: se llamó a " + ids.length + (ids.length === 1 ? " alumno." : " alumnos."); msg.className = "quiz-explica ok"; });
    };
    var bp = el("button", "boton-claro", "🌡 Preguntar ¿cómo van?");
    bp.onclick = function () {
      var s = ultimo(); if (!s) return; var o = {}, t = ahoraN();
      Object.keys(s.alumnos || {}).forEach(function (id) { o["alumnos/" + id + "/pide"] = { t: t }; o["alumnos/" + id + "/cm"] = null; });
      N.clase.cambia(c, o).then(function () { msg.textContent = "Les salió la pregunta 😀 😐 😕 en el celular."; msg.className = "quiz-explica ok"; });
    };
    var ir = el("div", "mon-ir"), sel = el("select"); sel.setAttribute("aria-label", "Sección a donde mandar a todos");
    var llena = function () {
      var s = ultimo(), v = sel.value; sel.innerHTML = "";
      var ua = urlActividad(s && s.actividad);
      if (ua && ua !== "juegos.html") { var o0 = el("option", null, "📌 La actividad de hoy"); o0.value = ua; sel.appendChild(o0); }
      SECCIONES_IR.forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; sel.appendChild(o); });
      var og = el("optgroup"); og.label = "Un juego"; JUEGOS.forEach(function (x) { var o = el("option", null, x[1]); o.value = "juegos.html#" + x[0]; og.appendChild(o); }); sel.appendChild(og);
      if (v) sel.value = v;
    };
    sel.onfocus = llena; llena();
    var bi = el("button", "boton-claro", "🚀 Mandar a todos");
    bi.onclick = function () {
      var s = ultimo(); if (!s) return; var o = {}, t = ahoraN(), p = sel.options[sel.selectedIndex].textContent.replace(/^📌 /, "");
      Object.keys(s.alumnos || {}).forEach(function (id) { o["alumnos/" + id + "/ir"] = { t: t, u: sel.value, p: p }; });
      N.clase.cambia(c, o).then(function () { msg.textContent = "Listo: a todos se les abre «" + p + "»."; msg.className = "quiz-explica ok"; });
    };
    ir.appendChild(sel); ir.appendChild(bi);
    [bz, bl, bp].forEach(function (x) { b.appendChild(x); }); b.appendChild(ir); b.appendChild(msg);
    return b;
  }

  // ---------- Resumen de la clase (tabla + Excel) y errores más comunes del grupo ----------
  function filasResumen(s, res) {
    var porNombre = {};
    (res || []).forEach(function (r) { var k = sinAcento(r.n); porNombre[k] = (porNombre[k] || 0) + 1; });
    return listaMonitor(s).map(function (x) {
      var v = x.v || {}, act = 0; (v.s || []).forEach(function (y) { act += y[1]; });
      return { n: x.n, act: act, x: v.x || 0, xs: v.xs || 0, xc: v.xc || 0, j: porNombre[sinAcento(x.n)] || v.j || 0, r: v.r || {}, fin: x.fin, cm: x.cm, al: x.al.l.length, of: v.of || 0, ay: v.ay || 0 };
    }).sort(function (a, b) { return a.n.localeCompare(b.n, "es"); });
  }
  function resumenClase(c, s) {
    var res = Object.keys(s.resultados || {}).map(function (k) { return s.resultados[k]; });
    var f = filasResumen(s, res), det = el("details", "resumen-clase");
    det.appendChild(el("summary", null, "📋 Resumen de la clase por alumno (" + f.length + ")"));
    if (!f.length) { det.appendChild(el("p", "nota-reco", "Todavía no entra nadie con el código.")); return det; }
    var CM = ["—", "😕", "😐", "😀"];
    var tabla = el("table", "tabla-clase"), th = el("tr");
    ["Alumno", "En el sitio", "Salidas", "Tiempo fuera", "Juegos", "Aciertos", "¿Acabó?", "¿Cómo va?", "Pidió ayuda", "Alertas"].forEach(function (h) { th.appendChild(el("th", null, h)); }); tabla.appendChild(th);
    f.forEach(function (x) {
      var tr = el("tr");
      [x.n, minSeg(x.act), String(x.x) + (x.xc ? " (" + x.xc + " rápidas)" : ""), minSeg(x.xs), String(x.j), x.r.n ? x.r.b + "/" + x.r.n + " (" + Math.round(x.r.b / x.r.n * 100) + " %)" : "—", x.fin ? "✅ " + hora(x.fin.t) : "—", CM[(x.cm && x.cm.v) || 0], String(x.ay), String(x.al)].forEach(function (t) { tr.appendChild(el("td", null, t)); });
      tabla.appendChild(tr);
    });
    var env = el("div", "tabla-envoltura"); env.appendChild(tabla); det.appendChild(env);
    var b = el("button", "boton", "⬇ Descargar resumen (Excel)");
    b.onclick = function () {
      var q = function (x) { x = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(x) && isNaN(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
      var filas = [["Alumno", "Segundos en el sitio", "Salidas", "Salidas rápidas", "Segundos fuera", "Juegos terminados", "Aciertos", "Respuestas", "Acabó", "Cómo va", "Pidió ayuda", "Alertas", "Veces sin internet"]];
      f.forEach(function (x) { filas.push([x.n, x.act, x.x, x.xc, x.xs, x.j, x.r.b || 0, x.r.n || 0, x.fin ? hora(x.fin.t) : "", ["", "No le entiende", "Más o menos", "Le entiende"][(x.cm && x.cm.v) || 0], x.ay, x.al, x.of]); });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\ufeff" + filas.map(function (r) { return r.map(q).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      a.download = "resumen-clase-" + c + "-" + fecha(s.creado || Date.now()).replace(/\//g, "-") + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
    };
    det.appendChild(b);
    return det;
  }
  function erroresGrupo(s) {
    var m = {};
    listaMonitor(s).forEach(function (x) {
      var vistos = {};
      ((x.v && x.v.er) || []).forEach(function (e) { var k = sinAcento(e[0]); if (vistos[k]) return; vistos[k] = 1; m[k] = m[k] || { q: e[0], a: e[1], n: 0, quien: [] }; m[k].n++; m[k].quien.push(x.n); });
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);
  }
  function cajaErrores(errs) {
    var c = el("div", "papa-config errores-grupo");
    c.appendChild(el("p", "papa-etiqueta", "❌ Errores más comunes del grupo"));
    c.appendChild(el("p", "nota-reco", "Lo que más fallaron en los juegos de esta clase. Sirve para repasarlo juntos."));
    var ol = el("ol");
    errs.forEach(function (e) {
      var li = el("li"); li.appendChild(el("strong", null, e.q));
      if (e.a) li.appendChild(el("span", null, " · Respuesta: " + e.a));
      li.appendChild(el("small", null, " · " + e.n + (e.n === 1 ? " alumno" : " alumnos") + " (" + e.quien.slice(0, 4).join(", ") + (e.quien.length > 4 ? "…" : "") + ")"));
      ol.appendChild(li);
    });
    c.appendChild(ol);
    return c;
  }

  function monitorGrande(c) {
    document.body.classList.add("modo-grande");
    raiz.innerHTML = "";
    var top = el("div", "grande-top");
    var sal = el("a", "boton-claro chico", "← Salir"); sal.href = "#" + c;
    var verA = lee("monitor-alertas", false);
    var bA = el("button", "boton-claro chico", verA ? "⚠ Ocultar alertas" : "⚠ Mostrar alertas");
    var full = el("button", "boton-claro chico", "⛶ Pantalla completa");
    full.onclick = function () { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); };
    var bz = el("button", "boton-claro chico", "🎲 Alumno al azar"); bz.onclick = function () { if (ultimo) azar(ultimo, true); };
    var dch = el("div", "fila-botones"); dch.appendChild(bz); dch.appendChild(bA); dch.appendChild(full);
    top.appendChild(sal); top.appendChild(dch); raiz.appendChild(top);
    var cab = el("div", "grande-cab"); raiz.appendChild(cab);
    var box = el("div", "monitor monitor-grande"); raiz.appendChild(box);
    var ultimo = null;
    function pinta() {
      if (!ultimo) return;
      cab.innerHTML = "";
      var izq = el("div"); izq.appendChild(el("p", "grande-titulo", "👀 " + (ultimo.titulo || "Clase")));
      var j = ultimo.actividad && (ultimo.actividad.juego === "trivia" ? [0, "🎯 Trivia en vivo"] : JUEGOS.filter(function (x) { return x[0] === ultimo.actividad.juego; })[0]);
      izq.appendChild(el("p", "grande-instr", j ? "Actividad: " + j[1] : ultimo.actividad && ultimo.actividad.tipo === "maraton" ? "Actividad: 🏃 Maratón" : "Entra a Juegos → «🏫 ¿Estás en clase?» y escribe el código"));
      cab.appendChild(izq); cab.appendChild(el("p", "grande-codigo", c));
      pintaMonitor(box, ultimo, c, { grande: true, alertas: verA });
    }
    bA.onclick = function () { verA = !verA; guarda("monitor-alertas", verA); bA.textContent = verA ? "⚠ Ocultar alertas" : "⚠ Mostrar alertas"; pinta(); };
    var q = N.clase.escuchar(c, function (s) { if (!s) { cab.innerHTML = ""; cab.appendChild(el("p", null, "No encontré la clase " + c + ".")); return; } ultimo = s; pinta(); });
    var cada = setInterval(pinta, 15000);
    quitar = function () { q(); clearInterval(cada); };
  }

  // ---------- Conversa en equipo: avance en vivo (alumnos/<uid>/cv) y resultados (resultados con cv) por equipo ----------
  function conversaciones(s) {
    var eq = {};
    Object.keys(s.alumnos || {}).forEach(function (u) {
      var v = (s.alumnos[u] || {}).cv; if (!v || !v.sa || Date.now() - v.t > 6 * 36e5) return;
      var e = eq[v.sa]; if (!e || v.t > e.t) eq[v.sa] = Object.assign({ m: (e && e.m) || {} }, v);
    });
    Object.keys(s.resultados || {}).forEach(function (k) {
      var r = s.resultados[k], v = r.cv; if (!v || !v.sa) return;
      var e = eq[v.sa] = eq[v.sa] || { sa: v.sa, ti: v.ti, eq: (v.eq || []).join(", "), t: r.t, m: {} };
      e.f = 1; e.p = v.pe; e.ti = v.ti; e.t = Math.max(e.t || 0, r.t); e.m[r.n] = { p: r.p, l: v.l, sv: v.sv };
      if (v.eq && v.eq.join) e.eq = v.eq.join(", ");
    });
    return Object.keys(eq).map(function (k) { return eq[k]; }).sort(function (a, b) { return (a.f || 0) - (b.f || 0) || b.t - a.t; });
  }
  function cajaConversaciones(conv) {
    var caja = el("div", "profe-conv");
    caja.appendChild(el("h2", null, "👥 Conversaciones en equipo"));
    caja.appendChild(el("p", "nota-reco", "Cada línea que dicen se califica con el reconocimiento de voz. «Sin voz» = el celular no reconocía voz y calificó el equipo."));
    var tabla = el("table", "tabla-clase"), th = el("tr");
    ["Equipo", "Actividad", "Avance", "Equipo %", "Cada quien"].forEach(function (h) { th.appendChild(el("th", null, h)); });
    tabla.appendChild(th);
    conv.forEach(function (e) {
      var tr = el("tr");
      tr.appendChild(el("td", null, e.eq || "?"));
      tr.appendChild(el("td", null, e.ti || ""));
      tr.appendChild(el("td", null, e.f ? "✓ Terminó " + hora(e.t) : "🎤 En curso: " + (e.i || 0) + (e.tot ? " de ~" + e.tot : "") + " líneas (" + hora(e.t) + ")"));
      tr.appendChild(el("td", null, e.p == null ? "—" : e.p + " %"));
      tr.appendChild(el("td", null, Object.keys(e.m || {}).map(function (n) { var m = e.m[n]; return n + ": " + m.p + " %" + (m.sv ? " (" + m.sv + " sin voz)" : ""); }).join(" · ") || "—"));
      tabla.appendChild(tr);
    });
    var env = el("div", "tabla-envoltura"); env.appendChild(tabla); caja.appendChild(env);
    return caja;
  }

  // Botón que pide confirmar con un segundo toque (sin ventanas emergentes).
  // Modo profe: el docente elige un juego (y una materia) y se abre solo en el celular de los alumnos de la clase.
  var JUEGOS = [
    ["reto", "🎯 Reto de la semana"], ["ruleta", "🎡 Ruleta del saber", 1], ["gallina", "🐔 Gallina al otro lado", 1], ["escuadron", "🚀 Escuadrón del saber", 1], ["defensa", "🌎 Defensa de la Tierra", 1], ["pesca", "🎣 Pesca de conceptos", 1], ["liebre", "🐇 Corre, liebre", 1], ["tablero", "🎲 Raíces en Juego", 1], ["memorama", "🧠 Memorama", 1], ["palabra", "🔐 Palabra secreta", 1], ["sopa", "🔤 Sopa de letras", 1],
    ["repaso", "📚 Repaso de inglés"], ["ahorcado", "🌱 Ahorcado científico", 1], ["vof", "⚡ Verdadero o falso relámpago", 1], ["papa", "💣 Papa caliente", 1], ["clasifica", "👆 Clasifica rápido"], ["ecuacion", "⚖️ Balancea la ecuación"],
    ["ordena", "🧩 Ordena la oración"], ["escribe", "✍️ Escribe en inglés"], ["dictado", "🎧 Dictado en inglés"], ["pronuncia", "🎤 Pronuncia"], ["muro", "🧱 Muro de pronunciación"], ["conversa", "👥 Conversa en equipo"], ["habla", "🗣️ Habla y gana"], ["frase", "💬 Phrasal verb del día"]
  ];
  var MATERIAS = ["Desarrollo Sustentable", "Química", "Ecología y medio ambiente", "Inglés"];
  function cajaActividad(c) {
    var caja = el("div", "profe-act");
    caja.appendChild(el("p", "papa-etiqueta", "🎮 Actividad para todos"));
    var actual = el("p", "actual"); caja.appendChild(actual);
    caja.appendChild(el("p", "nota-reco", "Elige un juego y se abrirá solo en el celular de cada alumno que entró con el código."));
    var modo = el("div", "chips"), esMaraton = false;
    var bUno = el("button", "chip activo", "📌 Un juego"), bMar = el("button", "chip", "🏃 Maratón");
    modo.appendChild(bUno); modo.appendChild(bMar); caja.appendChild(modo);
    var mar = el("div"); mar.hidden = true;
    mar.appendChild(el("p", "nota-reco", "Elige los juegos (se juegan en este orden) y el tiempo total."));
    var checks = el("div", "profe-check");
    JUEGOS.forEach(function (j) { var l = el("label"), i = el("input"); i.type = "checkbox"; i.value = j[0]; l.appendChild(i); l.appendChild(el("span", null, j[1])); checks.appendChild(l); });
    mar.appendChild(checks);
    var smin = el("select"); smin.setAttribute("aria-label", "Minutos");
    [5, 10, 15, 20, 30, 45, 60].forEach(function (m) { var o = el("option", null, m + " minutos"); o.value = m; if (m === 15) o.selected = true; smin.appendChild(o); });
    mar.appendChild(smin);
    var sj = el("select"); sj.setAttribute("aria-label", "Juego");
    JUEGOS.forEach(function (j) { var o = el("option", null, j[1]); o.value = j[0]; sj.appendChild(o); });
    var sm = el("select"); sm.setAttribute("aria-label", "Materia");
    MATERIAS.forEach(function (m) { var o = el("option", null, m); o.value = m; sm.appendChild(o); });
    var lm = el("label", "nota-reco", "Materia"); 
    var sn = el("select"); sn.setAttribute("aria-label", "Nivel");
    [["", "Que cada quien elija"], ["facil", "🟢 Fácil"], ["medio", "🟡 Medio"], ["dificil", "🔴 Difícil"]].forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; sn.appendChild(o); });
    caja.appendChild(mar); caja.appendChild(sj); caja.appendChild(lm); caja.appendChild(sm);
    caja.appendChild(el("label", "nota-reco", "Nivel")); caja.appendChild(sn);
    // Capítulo del libro de inglés: los juegos de Inglés de toda la clase usan solo ese capítulo.
    var CAPS = window.LIBRO_CAPS || [];
    var sc = el("select"); sc.setAttribute("aria-label", "Capítulo del libro de inglés");
    var oc = el("option", null, "Sin capítulo (banco general)"); oc.value = ""; sc.appendChild(oc);
    var gr = null, og = null;
    CAPS.forEach(function (x) {
      if (x[3] !== gr) { gr = x[3]; og = el("optgroup"); og.label = x[3] + " · " + x[2]; sc.appendChild(og); }
      var o = el("option", null, x[0] + ". " + x[1]); o.value = x[0]; og.appendChild(o);
    });
    var lc = el("label", "nota-reco", "📖 Capítulo del libro de inglés");
    var capSolo = el("button", "boton-claro", "📖 Solo fijar el capítulo");
    // Conversa en equipo: qué conversación usan los equipos (o ronda de pronunciación con el capítulo elegido).
    var SITS = window.CONVERSA_SITS || [];
    var ss = el("select"); ss.setAttribute("aria-label", "Conversación");
    var os0 = el("option", null, "Que cada equipo elija"); os0.value = ""; ss.appendChild(os0);
    // Al azar: cada equipo sortea la suya (de todas o de una temática); o una conversación fija para todos.
    var TEMAS_C = window.CONVERSA_TEMAS || [];
    var osa = el("option", null, "🎲 Una al azar para cada equipo (de las " + SITS.length + ")"); osa.value = "azar"; ss.appendChild(osa);
    if (TEMAS_C.length) {
      var ogt = el("optgroup"); ogt.label = "🎲 Al azar de una temática";
      TEMAS_C.forEach(function (x) { var n = SITS.filter(function (y) { return y[3] === x[0]; }).length; var o = el("option", null, x[1] + " (" + n + ")"); o.value = "tema:" + x[0]; ogt.appendChild(o); });
      ss.appendChild(ogt);
    }
    var gs = null, ogs = null;
    SITS.forEach(function (x) {
      if (x[3] !== gs) { gs = x[3]; ogs = el("optgroup"); ogs.label = "La misma para todos · " + ((TEMAS_C.filter(function (y) { return y[0] === x[3]; })[0] || [0, x[3]])[1]); ss.appendChild(ogs); }
      var o = el("option", null, x[1] + " (" + x[2] + ")"); o.value = x[0]; ogs.appendChild(o);
    });
    var osr = el("option", null, "🎤 Ronda de pronunciación con el capítulo elegido"); osr.value = "ronda"; ss.appendChild(osr);
    var ls = el("label", "nota-reco", "👥 Conversación de los equipos");
    caja.appendChild(ls); caja.appendChild(ss);
    if (CAPS.length) { caja.appendChild(lc); caja.appendChild(sc); }
    var capNum = function () { return sc.value ? +sc.value : 0; };
    var nombreCap = function (n) { var x = CAPS.filter(function (y) { return y[0] === +n; })[0]; return x ? "Capítulo " + x[0] + " · " + x[1] : ""; };
    var conMateria = function () { var j = JUEGOS.filter(function (x) { return x[0] === sj.value; })[0]; return !!(j && j[2]); };
    sj.onchange = function () { sm.hidden = lm.hidden = !esMaraton && !conMateria(); ss.hidden = ls.hidden = esMaraton || sj.value !== "conversa"; };
    sj.onchange();
    var ponModo = function (m) { esMaraton = m; bMar.classList.toggle("activo", m); bUno.classList.toggle("activo", !m); mar.hidden = !m; sj.hidden = m; sj.onchange(); env.textContent = m ? "🏃 Empezar maratón" : "📌 Enviar a todos"; };
    bUno.onclick = function () { ponModo(false); }; bMar.onclick = function () { ponModo(true); };
    var fila = el("div", "fila-botones");
    var env = el("button", "boton", "📌 Enviar a todos"), lib = el("button", "boton-claro", "Dejar libre");
    var msg = el("p", "quiz-explica");
    env.onclick = function () {
      var datos = { juego: sj.value, materia: conMateria() ? (capNum() ? "Inglés" : sm.value) : "", nivel: sn.value, t: Date.now() };
      if (esMaraton) {
        var js = Array.prototype.filter.call(checks.querySelectorAll("input"), function (i) { return i.checked; }).map(function (i) { return i.value; });
        if (js.length < 2) { msg.textContent = "Elige al menos 2 juegos para el maratón."; msg.className = "quiz-explica mal"; return; }
        var conM = js.some(function (k) { var x = JUEGOS.filter(function (y) { return y[0] === k; })[0]; return x && x[2]; });
        datos = { tipo: "maraton", juego: "maraton", juegos: js, min: +smin.value, materia: conM ? (capNum() ? "Inglés" : sm.value) : "", nivel: sn.value, t: Date.now() };
      }
      if (capNum()) datos.cap = capNum();
      if (!esMaraton && sj.value === "conversa") {
        if (ss.value === "ronda" && !capNum()) { msg.textContent = "Para la ronda de pronunciación elige un capítulo del libro."; msg.className = "quiz-explica mal"; return; }
        if (ss.value) datos.sit = ss.value;
        datos.materia = "";
      }
      env.disabled = true;
      N.clase.actividad(c, datos)
        .then(function () { env.disabled = false; msg.textContent = "Listo. Ya les aparece a tus alumnos."; msg.className = "quiz-explica ok"; })
        .catch(function () { env.disabled = false; msg.textContent = "No se pudo enviar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    };
    lib.onclick = function () { N.clase.actividad(c, null).then(function () { msg.textContent = "Cada quien puede elegir su juego."; msg.className = "quiz-explica"; }); };
    capSolo.onclick = function () {
      if (!capNum()) { msg.textContent = "Primero elige un capítulo del libro."; msg.className = "quiz-explica mal"; return; }
      capSolo.disabled = true;
      N.clase.actividad(c, { tipo: "capitulo", cap: capNum(), t: Date.now() })
        .then(function () { capSolo.disabled = false; msg.textContent = "Listo. Cada alumno elige su juego y los de Inglés usan el " + nombreCap(capNum()) + "."; msg.className = "quiz-explica ok"; })
        .catch(function () { capSolo.disabled = false; msg.textContent = "No se pudo enviar. Revisa tu internet."; msg.className = "quiz-explica mal"; });
    };
    fila.appendChild(env); if (CAPS.length) fila.appendChild(capSolo); fila.appendChild(lib); caja.appendChild(fila); caja.appendChild(msg);
    return {
      caja: caja,
      muestra: function (a) {
        var cap = a && a.cap ? " · 📖 " + nombreCap(a.cap) : "";
        if (a && a.cap && !sc.value) sc.value = String(a.cap);
        if (a && a.tipo === "capitulo") { actual.textContent = "Ahora: juego libre con el 📖 " + nombreCap(a.cap) + " (desde las " + hora(a.t) + ")"; lib.hidden = false; return; }
        if (a && a.juego === "trivia") { actual.textContent = "Ahora: 🎯 Trivia en vivo, sala " + (a.sala || "") + " (desde las " + hora(a.t) + ")"; lib.hidden = false; return; }
        if (a && a.tipo === "maraton") { actual.textContent = "Ahora: 🏃 Maratón de " + a.juegos.length + " juegos, " + a.min + " minutos" + cap + " (desde las " + hora(a.t) + ")"; lib.hidden = false; return; }
        var j = a && JUEGOS.filter(function (x) { return x[0] === a.juego; })[0];
        var sitN = a && a.sit ? (a.sit === "ronda" ? "🎤 Ronda de pronunciación" : a.sit === "azar" ? "🎲 Una al azar para cada equipo"
          : /^tema:/.test(a.sit) ? "🎲 Al azar de " + ((TEMAS_C.filter(function (x) { return "tema:" + x[0] === a.sit; })[0] || [])[1] || "una temática")
          : ((SITS.filter(function (x) { return x[0] === a.sit; })[0] || [])[1] || "")) : "";
        actual.textContent = j ? "Ahora juegan: " + j[1] + (sitN ? " · " + sitN : "") + (a.materia ? " · " + a.materia : "") + (a.nivel ? " · " + { facil: "Fácil", medio: "Medio", dificil: "Difícil" }[a.nivel] : "") + cap + " (desde las " + hora(a.t) + ")" : "Ahora: juego libre.";
        lib.hidden = !j;
      }
    };
  }

  // Torneo por equipos: el docente reparte al azar a los alumnos que entraron con el código.
  var EQUIPOS = [["🔴", "Rojo", "#e03131"], ["🔵", "Azul", "#1971c2"], ["🟢", "Verde", "#2f9e44"], ["🟡", "Amarillo", "#f08c00"], ["🟣", "Morado", "#7048e8"], ["🟠", "Naranja", "#e8590c"]];
  function puntosEquipos(s) {
    var p = []; if (s.equipos && s.equipos.modo === "individual") return p;
    for (var i = 0; i < ((s.equipos && s.equipos.n) || 0); i++) p.push(0);
    Object.keys(s.resultados || {}).forEach(function (k) { var e = s.resultados[k].e; if (e != null && e < p.length) p[e]++; });
    return p;
  }
  // Torneo individual: cada alumno suma un punto por juego terminado desde que empieza el torneo.
  function rankingIndividual(s) {
    var desde = (s.equipos && s.equipos.t) || 0, al = {};
    Object.keys(s.resultados || {}).forEach(function (k) {
      var r = s.resultados[k]; if (r.t < desde) return;
      var key = sinAcento(r.n), a = al[key] = al[key] || { n: r.n, c: 0, u: 0 }; a.c++; a.u = Math.max(a.u, r.t);
    });
    return Object.keys(al).map(function (k) { return al[k]; }).sort(function (a, b) { return b.c - a.c || a.u - b.u; });
  }
  function cajaEquipos(c) {
    var caja = el("div", "profe-act profe-equipos");
    caja.appendChild(el("p", "papa-etiqueta", "🏆 Torneo"));
    var modoT = el("div", "chips"), individual = false, elige = false;
    var bInd = el("button", "chip", "👤 Individual"), bEq = el("button", "chip activo", "🎲 Equipos al azar"), bEli = el("button", "chip", "🙋 Que elijan su equipo");
    modoT.appendChild(bInd); modoT.appendChild(bEq); modoT.appendChild(bEli); caja.appendChild(modoT);
    var info = el("p", "nota-reco"); caja.appendChild(info);
    var filaInd = el("div", "fila-botones"); filaInd.hidden = true; caja.appendChild(filaInd);
    var bEmpI = el("button", "boton", "🏁 Empezar torneo individual"), bFinI = el("button", "boton-claro", "Terminar torneo");
    filaInd.appendChild(bEmpI); filaInd.appendChild(bFinI);
    bEmpI.onclick = function () {
      var cambios = { equipos: { modo: "individual", n: 0, t: Date.now() } };
      Object.keys((ultimo && ultimo.alumnos) || {}).forEach(function (k) { if (ultimo.alumnos[k].e != null) cambios["alumnos/" + k + "/e"] = null; });
      N.clase.equipos(c, cambios);
    };
    bFinI.onclick = function () { N.clase.equipos(c, { equipos: null }); };
    function pintaChips() { bInd.classList.toggle("activo", individual); bEq.classList.toggle("activo", !individual && !elige); bEli.classList.toggle("activo", elige); }
    function ponModoT(m) { individual = m === "ind"; elige = m === "elige"; pintaChips(); if (ultimo) caja.muestra(ultimo); }
    bInd.onclick = function () { ponModoT("ind"); }; bEq.onclick = function () { ponModoT("azar"); }; bEli.onclick = function () { ponModoT("elige"); };
    var sel = el("select"); sel.setAttribute("aria-label", "Número de equipos");
    [2, 3, 4, 5, 6].forEach(function (n) { var o = el("option", null, n + " equipos"); o.value = n; sel.appendChild(o); });
    caja.appendChild(sel);
    var fila = el("div", "fila-botones"); caja.appendChild(fila);
    var bForma = el("button", "boton", "🎲 Formar equipos al azar"), bFalta = el("button", "boton-claro", "Repartir a los nuevos"), bQuita = el("button", "boton-claro", "Quitar equipos");
    var bAbre = el("button", "boton", "🙋 Abrir equipos para que elijan");
    fila.appendChild(bForma); fila.appendChild(bAbre); fila.appendChild(bFalta); fila.appendChild(bQuita);
    bAbre.onclick = function () {
      var cambios = { equipos: { modo: "elige", n: +sel.value, t: Date.now() } };
      Object.keys((ultimo && ultimo.alumnos) || {}).forEach(function (k) { if (ultimo.alumnos[k].e != null) cambios["alumnos/" + k + "/e"] = null; });
      N.clase.equipos(c, cambios);
    };
    var lista = el("div"); caja.appendChild(lista);
    var ultimo = null;
    var filaEq = fila;
    function reparte(todos) {
      var s = ultimo || {}, al = s.alumnos || {}, n = todos ? +sel.value : (s.equipos && s.equipos.n) || +sel.value;
      var ids = Object.keys(al).filter(function (k) { return todos || al[k].e == null; });
      var cuenta = []; for (var i = 0; i < n; i++) cuenta.push(0);
      if (!todos) Object.keys(al).forEach(function (k) { if (al[k].e != null && al[k].e < n) cuenta[al[k].e]++; });
      ids.sort(function () { return Math.random() - .5; });
      var cambios = { equipos: { n: n, t: Date.now() } };
      ids.forEach(function (k) { var m = cuenta.indexOf(Math.min.apply(null, cuenta)); cuenta[m]++; cambios["alumnos/" + k + "/e"] = m; });
      return N.clase.equipos(c, cambios);
    }
    bForma.onclick = function () { if (!ultimo || !Object.keys(ultimo.alumnos || {}).length) { info.textContent = "Todavía no entra ningún alumno con el código."; return; } reparte(true); };
    bFalta.onclick = function () { reparte(false); };
    bQuita.onclick = function () {
      var cambios = { equipos: null }; Object.keys((ultimo && ultimo.alumnos) || {}).forEach(function (k) { cambios["alumnos/" + k + "/e"] = null; });
      N.clase.equipos(c, cambios);
    };
    caja.muestra = function (s) {
        ultimo = s;
        var al = s.alumnos || {}, ids = Object.keys(al);
        if (s.equipos) { individual = s.equipos.modo === "individual"; elige = s.equipos.modo === "elige"; pintaChips(); }
        lista.innerHTML = "";
        sel.hidden = filaEq.hidden = individual; filaInd.hidden = !individual;
        if (individual) {
          var activo = s.equipos && s.equipos.modo === "individual";
          bEmpI.hidden = activo; bFinI.hidden = !activo;
          if (!activo) { info.textContent = "Cada alumno compite por su cuenta: cada juego que termine desde que empieces el torneo le suma un punto. El ranking sale en la pantalla grande."; return; }
          var rk = rankingIndividual(s);
          info.textContent = "Torneo individual desde las " + hora(s.equipos.t) + ". Cada juego terminado suma un punto.";
          if (!rk.length) { lista.appendChild(el("p", "nota-reco", "Todavía nadie termina un juego.")); return; }
          var ol = el("ol");
          rk.forEach(function (a) { ol.appendChild(el("li", null, a.n + " · " + a.c + (a.c === 1 ? " punto" : " puntos"))); });
          lista.appendChild(ol); return;
        }
        if (s.equipos && s.equipos.modo === "individual") { info.textContent = "Hay un torneo individual en curso. Termínalo antes de formar equipos."; filaEq.hidden = true; sel.hidden = true; return; }
        var hay = !!s.equipos;
        bFalta.hidden = bQuita.hidden = !hay;
        bForma.hidden = elige; bAbre.hidden = !elige || hay;
        if (elige) bFalta.hidden = true;
        var sin = ids.filter(function (k) { return al[k].e == null; }).length;
        if (elige) info.textContent = !hay ? "Cada alumno escoge su equipo en su celular. Elige cuántos equipos habrá y ábrelos. Cada juego terminado suma un punto a su equipo." : "Los alumnos escogen su equipo en su celular." + (sin ? " " + sin + (sin === 1 ? " todavía no elige." : " todavía no eligen.") : " Ya eligieron todos.");
        else info.textContent = !hay ? ids.length + (ids.length === 1 ? " alumno conectado." : " alumnos conectados.") + " Elige cuántos equipos y fórmalos al azar. Cada juego terminado suma un punto a su equipo (terminar un maratón suma uno más)." : "Cada juego terminado suma un punto a su equipo (terminar un maratón suma uno más)." + (sin ? " Hay " + sin + " sin equipo: toca «Repartir a los nuevos»." : "");
        if (!hay) return;
        sel.value = s.equipos.n;
        var pts = puntosEquipos(s);
        for (var i = 0; i < s.equipos.n; i++) {
          var q = EQUIPOS[i], col = el("div", "eq-col"); col.style.setProperty("--eq", q[2]);
          var nombres = ids.filter(function (k) { return al[k].e === i; }).map(function (k) { return al[k].n; }).sort();
          col.appendChild(el("strong", null, q[0] + " " + q[1] + " · " + pts[i] + (pts[i] === 1 ? " punto" : " puntos")));
          col.appendChild(el("span", null, nombres.join(", ") || "Sin integrantes"));
          lista.appendChild(col);
        }
    };
    return { caja: caja, muestra: caja.muestra };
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
    var q = function (x) { x = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(x) && isNaN(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    var filas = [["Fecha", "Hora", "Alumno", "Juego", "Materia", "Resultado", "Puntos", "Código"]];
    res.slice().reverse().forEach(function (r) { filas.push([fecha(r.t), hora(r.t), r.n, r.j, r.m, r.r, r.p, r.k]); });
    var texto = "﻿" + filas.map(function (f) { return f.map(q).join(","); }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
    a.download = "clase-" + c + "-" + fecha(s.creado || Date.now()).replace(/\//g, "-") + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- Pantalla grande: marcador en vivo para proyectar ----------
  var sinAcento = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); };
  function grande(c) {
    document.body.classList.add("modo-grande");
    raiz.innerHTML = "";
    var top = el("div", "grande-top");
    var sal = el("a", "boton-claro chico", "← Salir"); sal.href = "#" + c;
    var full = el("button", "boton-claro chico", "⛶ Pantalla completa");
    full.onclick = function () { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); };
    top.appendChild(sal); top.appendChild(full); raiz.appendChild(top);
    var cab = el("div", "grande-cab"); raiz.appendChild(cab);
    var cuerpo = el("div", "grande-cuerpo"); raiz.appendChild(cuerpo);
    cab.appendChild(el("p", null, "Cargando…"));
    var reloj = null;
    quitar = N.clase.escuchar(c, function (s) {
      cab.innerHTML = ""; cuerpo.innerHTML = "";
      if (!s) { cab.appendChild(el("p", null, "No encontré la sesión " + c + ".")); return; }
      var izq = el("div");
      izq.appendChild(el("p", "grande-titulo", s.titulo || "Clase"));
      izq.appendChild(el("p", "grande-instr", "Entra a raices-y-alas.github.io/juegos.html, toca «🏫 ¿Estás en clase?» y escribe:"));
      cab.appendChild(izq);
      cab.appendChild(el("p", "grande-codigo", c));
      var j = s.actividad && (s.actividad.juego === "trivia" ? [0, "🎯 Trivia en vivo"] : JUEGOS.filter(function (x) { return x[0] === s.actividad.juego; })[0]);
      if (j) cuerpo.appendChild(el("p", "grande-act", "Ahora jugamos: " + j[1] + (s.actividad.materia ? " · " + s.actividad.materia : "")));
      var capG = s.actividad && s.actividad.cap && (window.LIBRO_CAPS || []).filter(function (x) { return x[0] === +s.actividad.cap; })[0];
      if (capG) cuerpo.appendChild(el("p", "grande-act", "📖 Libro de inglés: capítulo " + capG[0] + " · " + capG[1]));
      if (s.actividad && s.actividad.tipo === "maraton") cuerpo.appendChild(el("p", "grande-act", "🏃 Maratón: " + s.actividad.juegos.map(function (k) { var x = JUEGOS.filter(function (y) { return y[0] === k; })[0]; return x ? x[1] : k; }).join(" → ") + " · " + s.actividad.min + " min"));
      var indiv = s.equipos && s.equipos.modo === "individual";
      if (s.equipos && !indiv) {
        var pts = puntosEquipos(s), max = Math.max.apply(null, pts), eqd = el("div", "grande-equipos");
        pts.forEach(function (p, i) { var q = EQUIPOS[i], d = el("div", "grande-equipo" + (p === max && p > 0 ? " lider" : "")); d.style.setProperty("--eq", q[2]); d.appendChild(el("strong", null, q[0] + " " + q[1])); d.appendChild(el("span", null, String(p))); eqd.appendChild(d); });
        cuerpo.appendChild(eqd);
      }
      var res = Object.keys(s.resultados || {}).map(function (k) { return s.resultados[k]; }).sort(function (a, b) { return b.t - a.t; });
      var alumnos = {};
      res.forEach(function (r) { var k = sinAcento(r.n); var a = alumnos[k] = alumnos[k] || { n: r.n, c: 0, u: 0 }; a.c++; a.u = Math.max(a.u, r.t); });
      var lista = Object.keys(alumnos).map(function (k) { return alumnos[k]; }).sort(function (a, b) { return b.c - a.c || a.u - b.u; });
      if (indiv) lista = rankingIndividual(s);
      var convG = conversaciones(s);
      if (convG.length) {
        var cv = el("div", "grande-caja grande-conv");
        cv.appendChild(el("h2", null, "👥 Conversaciones en equipo"));
        var olc = el("ol", "grande-ranking");
        convG.slice().sort(function (a, b) { return (b.f || 0) - (a.f || 0) || (b.p || 0) - (a.p || 0); }).slice(0, 8).forEach(function (e, i) {
          var li = el("li", e.f && i < 3 ? "podio p" + i : "");
          li.appendChild(el("span", "pos", e.f ? (["🥇", "🥈", "🥉"][i] || String(i + 1)) : "🎤"));
          li.appendChild(el("span", "nom", e.eq + (e.f ? "" : " · hablando…")));
          li.appendChild(el("span", "num", e.f ? e.p + " %" : (e.i || 0) + "/" + (e.tot || "?")));
          olc.appendChild(li);
        });
        cv.appendChild(olc); cuerpo.appendChild(cv);
      }
      var cols = el("div", "grande-cols");
      var rk = el("div", "grande-caja");
      rk.appendChild(el("h2", null, indiv ? "🏆 Torneo individual" : "🏆 Juegos terminados"));
      if (!lista.length) rk.appendChild(el("p", "grande-vacio", "Esperando al primero…"));
      var ol = el("ol", "grande-ranking");
      lista.slice(0, indiv ? 15 : 10).forEach(function (a, i) {
        var li = el("li", i < 3 ? "podio p" + i : "");
        li.appendChild(el("span", "pos", ["🥇", "🥈", "🥉"][i] || String(i + 1)));
        li.appendChild(el("span", "nom", a.n));
        li.appendChild(el("span", "num", String(a.c)));
        ol.appendChild(li);
      });
      rk.appendChild(ol); cols.appendChild(rk);
      var feed = el("div", "grande-caja");
      feed.appendChild(el("h2", null, "⚡ Lo último"));
      var ul = el("ul", "grande-feed");
      res.slice(0, 7).forEach(function (r, i) {
        var li = el("li", i === 0 && Date.now() - r.t < 15000 ? "nuevo" : "");
        li.appendChild(el("strong", null, r.n));
        li.appendChild(el("span", null, r.j + " · " + r.r));
        li.appendChild(el("small", null, hora(r.t)));
        ul.appendChild(li);
      });
      feed.appendChild(ul); cols.appendChild(feed);
      cuerpo.appendChild(cols);
      cuerpo.appendChild(el("p", "grande-total", lista.length + (lista.length === 1 ? " alumno" : " alumnos") + " · " + res.length + (res.length === 1 ? " juego terminado" : " juegos terminados") + (s.abierta ? "" : " · Clase terminada")));
    });
  }

  // ---------- Estadísticas por alumno (todas las sesiones del docente) ----------
  function estadisticas() {
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Mis sesiones"); v.href = "#"; raiz.appendChild(v);
    raiz.appendChild(el("h2", null, "📊 Estadísticas por alumno"));
    var caja = el("div"); raiz.appendChild(caja);
    caja.appendChild(el("p", "nota-reco", "Cargando todas tus sesiones…"));
    N.clase.todas().then(function (todas) {
      caja.innerHTML = "";
      var grupos = {}, alumnos = {};
      Object.keys(todas).forEach(function (c) {
        var s = todas[c]; if (!s) return;
        var g = s.titulo || c; grupos[g] = true;
        Object.keys(s.resultados || {}).forEach(function (k) {
          var r = s.resultados[k], key = sinAcento(r.n);
          var a = alumnos[key] = alumnos[key] || { n: r.n, res: [], ses: {}, grupos: {} };
          a.res.push({ j: r.j, m: r.m, r: r.r, p: r.p, t: r.t, g: g, c: c }); a.ses[c] = 1; a.grupos[g] = 1;
        });
        // Historial de cada clase: presencia, aciertos, si acabó y cómo dijo que iba.
        Object.keys(s.alumnos || {}).forEach(function (u) {
          var al = s.alumnos[u]; if (!al || !al.n) return;
          var key = sinAcento(al.n), v = al.v || {}, act = 0;
          (v.s || []).forEach(function (y) { act += y[1]; });
          var a = alumnos[key] = alumnos[key] || { n: al.n, res: [], ses: {}, grupos: {} };
          a.ses[c] = 1; a.grupos[g] = 1; a.cl = a.cl || [];
          a.cl.push({ t: s.creado || v.e || 0, g: g, act: act, x: v.x || 0, r: v.r || {}, fin: !!(al.fin && (!s.actividad || al.fin.a === s.actividad.t)), cm: al.cm && al.cm.v, ay: v.ay || 0 });
        });
      });
      var lista = Object.keys(alumnos).map(function (k) { var a = alumnos[k]; a.res.sort(function (x, y) { return x.t - y.t; }); if (a.cl) a.cl.sort(function (x, y) { return x.t - y.t; }); return a; });
      if (!lista.length) { caja.appendChild(el("p", "nota-reco", "Todavía no hay resultados en tus sesiones.")); return; }
      var gs = Object.keys(grupos).sort();
      var filtro = el("select"); filtro.setAttribute("aria-label", "Grupo");
      [""].concat(gs).forEach(function (g) { var o = el("option", null, g || "Todos los grupos"); o.value = g; filtro.appendChild(o); });
      var orden = el("select"); orden.setAttribute("aria-label", "Ordenar");
      [["n", "Ordenar por nombre"], ["c", "Más juegos primero"], ["u", "Menos juegos primero"]].forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; orden.appendChild(o); });
      var bar = el("div", "est-filtros"); bar.appendChild(filtro); bar.appendChild(orden);
      var csv = el("button", "boton-claro", "⬇ Excel"); bar.appendChild(csv);
      caja.appendChild(bar);
      var cont = el("div"); caja.appendChild(cont);
      function visibles() {
        var l = lista.filter(function (a) { return !filtro.value || a.grupos[filtro.value]; });
        if (orden.value === "c") l.sort(function (a, b) { return b.res.length - a.res.length; });
        else if (orden.value === "u") l.sort(function (a, b) { return a.res.length - b.res.length; });
        else l.sort(function (a, b) { return a.n.localeCompare(b.n, "es"); });
        return l;
      }
      function resumen(a) {
        var porJuego = {};
        a.res.forEach(function (r) { (porJuego[r.j] = porJuego[r.j] || []).push(r); });
        var fav = Object.keys(porJuego).sort(function (x, y) { return porJuego[y].length - porJuego[x].length; })[0];
        var ult = a.res.length ? a.res[a.res.length - 1].t : 0;
        (a.cl || []).forEach(function (x) { if (x.t > ult) ult = x.t; });
        return { porJuego: porJuego, fav: fav || "—", sesiones: Object.keys(a.ses).length, ultima: ult };
      }
      function pinta() {
        cont.innerHTML = "";
        var l = visibles();
        cont.appendChild(el("p", "nota-reco", l.length + (l.length === 1 ? " alumno" : " alumnos") + ". Toca un nombre para ver su avance."));
        l.forEach(function (a) {
          var z = resumen(a);
          var d = el("details", "est-alumno"), sm = el("summary");
          sm.appendChild(el("strong", null, a.n));
          sm.appendChild(el("span", null, a.res.length + (a.res.length === 1 ? " juego" : " juegos") + " · " + z.sesiones + (z.sesiones === 1 ? " sesión" : " sesiones") + " · última: " + fecha(z.ultima)));
          d.appendChild(sm);
          d.appendChild(el("p", "nota-reco", "Grupo: " + Object.keys(a.grupos).join(", ") + ". Juego que más jugó: " + z.fav + "."));
          if (a.cl && a.cl.length) {
            d.appendChild(el("p", "papa-etiqueta", "🗓 Historial de clases"));
            var tb = el("table", "tabla-clase"), th = el("tr");
            ["Fecha", "Grupo", "En el sitio", "Salidas", "Aciertos", "¿Acabó?", "¿Cómo iba?", "Pidió ayuda"].forEach(function (h) { th.appendChild(el("th", null, h)); }); tb.appendChild(th);
            a.cl.forEach(function (x) {
              var tr = el("tr");
              [x.t ? fecha(x.t) : "—", x.g, minSeg(x.act), String(x.x), x.r.n ? Math.round(x.r.b / x.r.n * 100) + " % (" + x.r.n + ")" : "—", x.fin ? "✅" : "—", ["—", "😕", "😐", "😀"][x.cm || 0], x.ay ? x.ay + (x.ay === 1 ? " vez" : " veces") : "—"].forEach(function (t) { tr.appendChild(el("td", null, t)); });
              tb.appendChild(tr);
            });
            var env = el("div", "tabla-envoltura"); env.appendChild(tb); d.appendChild(env);
            var con = a.cl.filter(function (x) { return x.r.n >= 3; });
            if (con.length >= 2) {
              var p1 = con[0].r.b / con[0].r.n, p2 = con[con.length - 1].r.b / con[con.length - 1].r.n, dif = Math.round((p2 - p1) * 100);
              d.appendChild(el("p", "nota-reco", dif >= 5 ? "📈 Mejoró " + dif + " puntos de aciertos desde su primera clase registrada." : dif <= -5 ? "📉 Bajó " + (-dif) + " puntos de aciertos desde su primera clase registrada." : "➖ Sus aciertos se mantienen parecidos."));
            }
          }
          Object.keys(z.porJuego).forEach(function (j) {
            var rs = z.porJuego[j];
            var b = el("div", "est-juego");
            b.appendChild(el("p", "papa-etiqueta", j + " · " + rs.length + (rs.length === 1 ? " vez" : " veces")));
            var ul = el("ul");
            rs.forEach(function (r) { ul.appendChild(el("li", null, fecha(r.t) + " " + hora(r.t) + " · " + r.r + (r.m ? " (" + r.m + ")" : ""))); });
            b.appendChild(ul); d.appendChild(b);
          });
          cont.appendChild(d);
        });
      }
      filtro.onchange = orden.onchange = pinta;
      csv.onclick = function () {
        var q = function (x) { x = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(x) && isNaN(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
        var filas = [["Alumno", "Grupo", "Juegos terminados", "Sesiones", "Juego que más jugó", "Última vez"]];
        visibles().forEach(function (a) { var z = resumen(a); filas.push([a.n, Object.keys(a.grupos).join(" / "), a.res.length, z.sesiones, z.fav, fecha(z.ultima)]); });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\ufeff" + filas.map(function (f) { return f.map(q).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
        a.download = "estadisticas-alumnos.csv"; document.body.appendChild(a); a.click(); a.remove();
      };
      pinta();
    }).catch(function () { caja.innerHTML = ""; caja.appendChild(el("p", "quiz-explica mal", "No se pudieron leer tus sesiones. Revisa tu internet o vuelve a pegar las reglas de Firebase.")); });
  }

  // ---------- Alumnos con clave, cupones y rachas (puntos/...). Lógica compartida en puntos.js ----------
  var BAJA = "__baja__";
  // Ciclo escolar: de agosto a julio.
  function cicloActual() { var d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? y + "-" + (y + 1) : (y - 1) + "-" + y; }
  function siguienteCiclo(ci) { var m = /^(\d{4})-(\d{4})$/.exec(ci || ""); return m ? (+m[1] + 1) + "-" + (+m[2] + 1) : cicloActual(); }
  function puntosDocente() {
    var RP = window.RAPuntos;
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Mis sesiones"); v.href = "#"; raiz.appendChild(v);
    raiz.appendChild(el("h2", null, "🎟 Alumnos, cupones y rachas"));
    raiz.appendChild(el("p", "nota-reco", "Cupón: 1 a 3 puntos al ganar en difícil (Raíces en Juego: 5), máximo " + RP.REGLAS.porDia + " al día (uno por juego) y " + RP.REGLAS.tope + " puntos por parcial. Racha: el día cuenta si terminan " + RP.REGLAS.mision + " juegos; cada " + RP.REGLAS.cada + " días seguidos = 1 punto. La cuenta es opcional para el alumno."));
    var cuerpo = el("div"); raiz.appendChild(cuerpo);
    var P = N.puntos, D = {}, grupoSel = lee("puntos-grupo", "");
    function carga() {
      cuerpo.innerHTML = ""; cuerpo.appendChild(el("p", "nota-reco", "Cargando…"));
      P.todo().then(function (d) { D = d || {}; pinta(); })
        .catch(function () { cuerpo.innerHTML = ""; cuerpo.appendChild(el("p", "quiz-explica mal", "No se pudieron leer los puntos. Revisa tu internet o vuelve a pegar las reglas de Firebase.")); });
    }
    function alumnos() {
      var cl = D.claves || {};
      return Object.keys(cl).map(function (c) {
        var a = cl[c], ra = RP.racha((D.dias || {})[c]), rev = RP.revisa((D.cupones || {})[c], D.parcial);
        var cons = (D.constancias || {})[c] || {}, ks = Object.keys(cons), ult = 0;
        ks.forEach(function (k) { ult = Math.max(ult, cons[k].t || 0); });
        var err = (D.errores || {})[c] || {};
        return { c: c, n: a.n, g: a.g || "", ci: a.ci || "", baja: !!a.baja, h: a.h || {}, pin: !!a.p, ra: ra, rev: rev, juegos: ks.length, ult: ult, cons: cons, caps: RP.capitulos(cons), nivel: RP.nivel(cons), err: err, perfil: (D.perfil || {})[c] || null, dias: (D.dias || {})[c] || {} };
      }).sort(function (a, b) { return a.n.localeCompare(b.n, "es"); });
    }
    function pinta() {
      cuerpo.innerHTML = "";
      var lista = alumnos();
      // Parcial
      var cp = el("div", "papa-config");
      cp.appendChild(el("p", "papa-etiqueta", "Parcial actual"));
      cp.appendChild(el("p", null, D.parcial ? D.parcial.n + " (desde el " + fecha(D.parcial.desde) + "). Los cupones de antes ya no suman." : "Todavía no marcas el inicio de un parcial: cuentan todos los cupones."));
      var fp = el("form", "escribe"), ip = el("input"); ip.maxLength = 30; ip.placeholder = "Nombre (ej. Parcial 2)";
      var bp = el("button", "boton-claro", "Empezar parcial nuevo hoy"); bp.type = "submit";
      fp.appendChild(ip); fp.appendChild(bp); cp.appendChild(fp);
      fp.onsubmit = function (e) {
        e.preventDefault(); var n = ip.value.trim(); if (!n) return ip.focus();
        if (!bp.dataset.ok) { bp.dataset.ok = "1"; bp.textContent = "¿Seguro? Toca otra vez para empezar «" + n + "»"; return; }
        bp.disabled = true;
        // El parcial anterior se guarda en el historial (se puede borrar abajo).
        var t = P.ahora(), o = { parcial: { n: n, desde: t } };
        if (D.parcial) o["parciales/p" + D.parcial.desde] = { n: D.parcial.n, desde: D.parcial.desde, hasta: t };
        P.cambia(o).then(carga);
      };
      // Corregir o quitar el parcial actual
      var diaInput = function (t) { return RP.dia(t); };
      var desdeDia = function (v) { return Date.parse(v + "T00:00:00Z") + 216e5; };
      if (D.parcial) {
        var ed = el("details"); ed.appendChild(el("summary", "nota-reco", "✏️ Corregir o quitar el parcial actual"));
        var fe = el("form", "escribe"), en = el("input"), ef = el("input"), eb = el("button", "boton-claro chico", "Guardar cambios");
        en.maxLength = 30; en.value = D.parcial.n; ef.type = "date"; ef.value = diaInput(D.parcial.desde); eb.type = "submit";
        fe.appendChild(en); fe.appendChild(ef); fe.appendChild(eb); ed.appendChild(fe);
        fe.onsubmit = function (e) { e.preventDefault(); var n = en.value.trim(); if (!n || !ef.value) return; eb.disabled = true; P.ponParcial({ n: n, desde: desdeDia(ef.value) }).then(carga); };
        ed.appendChild(botonBorrar("🗑 Quitar el parcial actual (vuelven a contar todos los cupones)", function () { P.ponParcial(null).then(carga); }));
        cp.appendChild(ed);
      }
      // Parciales anteriores
      var hist = D.parciales || {}, hk = Object.keys(hist).sort().reverse();
      if (hk.length) {
        var hd = el("details"); hd.appendChild(el("summary", "nota-reco", "🗂 Parciales anteriores (" + hk.length + ")"));
        hk.forEach(function (k) {
          var x = hist[k], row = el("div", "cupon-doc");
          row.appendChild(el("span", null, x.n + " · del " + fecha(x.desde) + " al " + fecha(x.hasta)));
          var vu = el("button", "boton-claro chico", "↩ Volver a usarlo");
          vu.onclick = function () { var o = { parcial: { n: x.n, desde: x.desde } }; o["parciales/" + k] = null; if (D.parcial) o["parciales/p" + D.parcial.desde] = { n: D.parcial.n, desde: D.parcial.desde, hasta: P.ahora() }; vu.disabled = true; P.cambia(o).then(carga); };
          row.appendChild(vu);
          row.appendChild(botonBorrar("🗑 Borrar", function () { var o = {}; o["parciales/" + k] = null; P.cambia(o).then(carga); }));
          hd.appendChild(row);
        });
        cp.appendChild(hd);
      }
      cuerpo.appendChild(cp);
      // Verificar cupón
      var cv = el("div", "papa-config");
      cv.appendChild(el("p", "papa-etiqueta", "Verificar un cupón"));
      var fv = el("form", "escribe"), iv = el("input"); iv.maxLength = 6; iv.placeholder = "Código del cupón"; iv.setAttribute("autocapitalize", "characters"); iv.autocomplete = "off";
      var bv = el("button", "boton", "Verificar"); bv.type = "submit";
      fv.appendChild(iv); fv.appendChild(bv); cv.appendChild(fv);
      var rv = el("div", "verif-res"); cv.appendChild(rv);
      fv.onsubmit = function (e) {
        e.preventDefault(); rv.innerHTML = "";
        var k = iv.value.toUpperCase().replace(/[^A-Z0-9]/g, ""), hall = null;
        lista.forEach(function (a) { a.rev.lista.forEach(function (x) { if (x.k === k) hall = { a: a, x: x }; }); });
        if (!hall) { rv.appendChild(el("p", "quiz-explica mal", "✗ No existe el cupón " + k + ". Puede ser falso o estar mal escrito.")); return; }
        rv.appendChild(tarjetaCupon(hall.a, hall.x, true));
      };
      cuerpo.appendChild(cv);
      // Misiones de la semana (premio: cupón)
      var cmi = el("details", "papa-config");
      var todasM = Object.keys(D.misiones || {}).map(function (k) { return Object.assign({ id: k }, D.misiones[k]); }).filter(function (m) { return m.hasta > P.ahora(); });
      cmi.appendChild(el("summary", "papa-etiqueta", "🗓 Misiones de la semana (" + todasM.length + (todasM.length === 1 ? " activa)" : " activas)")));
      todasM.forEach(function (m) {
        var del = lista.filter(function (a) { return !a.baja && (!m.g || a.g === m.g); });
        var listos = del.filter(function (a) { return RP.avanceMision(m, a.cons) >= m.n; }).length;
        var row = el("div", "cupon-doc valido");
        row.appendChild(el("span", "cupon-doc-cod", (m.txt || RP.textoMision(m)) + " · " + m.p + (m.p === 1 ? " punto" : " puntos")));
        row.appendChild(el("span", null, (m.g || "Todos los grupos") + " · hasta el " + fecha(m.hasta - 1) + " · la han cumplido " + listos + " de " + del.length));
        var bx = el("button", "boton-claro chico", "Quitar"); bx.onclick = function () { bx.disabled = true; P.ponMision(m.id, null).then(carga); }; row.appendChild(bx);
        cmi.appendChild(row);
      });
      var fm = el("div", "mision-form"), gsM = {}; lista.forEach(function (a) { if (!a.baja && a.g) gsM[a.g] = 1; });
      var sg = el("select"); [""].concat(Object.keys(gsM).sort()).forEach(function (g) { var o = el("option", null, g || "Todos los grupos"); o.value = g; sg.appendChild(o); });
      var st = el("select"); Object.keys(RP.TIPOS_MISION).forEach(function (k) { var o = el("option", null, RP.TIPOS_MISION[k]); o.value = k; st.appendChild(o); });
      var sv = el("select"), sn = el("select"), sp = el("select");
      for (var q = 1; q <= 20; q++) { var o1 = el("option", null, q + (q === 1 ? " juego" : " juegos")); o1.value = q; if (q === 5) o1.selected = true; sn.appendChild(o1); }
      [1, 2, 3].forEach(function (q) { var o2 = el("option", null, "Premio: " + q + (q === 1 ? " punto" : " puntos")); o2.value = q; if (q === 2) o2.selected = true; sp.appendChild(o2); });
      function opcionesV() {
        sv.innerHTML = ""; sv.hidden = st.value !== "cap" && st.value !== "materia";
        if (st.value === "cap") (window.LIBRO_CAPS || []).forEach(function (x) { var o = el("option", null, "Capítulo " + x[0] + " · " + x[1]); o.value = x[0]; sv.appendChild(o); });
        if (st.value === "materia") MATERIAS.forEach(function (m) { var o = el("option", null, m); o.value = m; sv.appendChild(o); });
      }
      st.onchange = opcionesV; opcionesV();
      var bm = el("button", "boton", "Poner misión por 7 días");
      bm.onclick = function () {
        var t = P.ahora(), m = { g: sg.value, tipo: st.value, v: sv.hidden ? "" : sv.value, n: +sn.value, p: +sp.value, desde: t, hasta: t + 7 * 864e5 };
        m.txt = RP.textoMision(m); bm.disabled = true;
        P.ponMision("m" + t.toString(36), m).then(carga).catch(function () { bm.disabled = false; bm.textContent = "No se pudo. Revisa las reglas de Firebase"; });
      };
      [sg, st, sv, sn, sp, bm].forEach(function (x) { fm.appendChild(x); });
      cmi.appendChild(el("p", "nota-reco", "Nueva misión: el alumno ve su avance en «Mis puntos» y, al cumplirla, reclama un cupón (cuenta para el tope de 10)."));
      cmi.appendChild(fm);
      cuerpo.appendChild(cmi);
      // Entregas de trabajos de los alumnos
      var ESTADOS_E = [["", "⏳ Sin revisar"], ["ok", "✅ Aprobado"], ["cambia", "✏️ Hacerle cambios"], ["no", "❌ No aprobado"], ["pub", "🌐 Publicado en el sitio"]];
      var TIPOS_E = { escrito: "📝 Escrito", cartel: "🖼 Cartel", proyecto: "🔬 Proyecto" };
      var ents = [], porClave = {}; lista.forEach(function (a) { porClave[a.c] = a; });
      Object.keys(D.entregas || {}).forEach(function (c) { Object.keys(D.entregas[c] || {}).forEach(function (id) { var x = D.entregas[c][id]; if (x && typeof x === "object") ents.push({ c: c, id: id, x: x, a: porClave[c] || { n: c, g: "" } }); }); });
      if (grupoSel && grupoSel !== BAJA) ents = ents.filter(function (e) { return e.a.g === grupoSel; });
      ents.sort(function (p, q) { return (p.x.e ? 1 : 0) - (q.x.e ? 1 : 0) || (q.x.t || 0) - (p.x.t || 0); });
      var sinRev = ents.filter(function (e) { return !e.x.e; }).length;
      var cen = el("details", "papa-config");
      cen.appendChild(el("summary", "papa-etiqueta", "📥 Entregas de trabajos" + (grupoSel && grupoSel !== BAJA ? " · " + grupoSel : "") + " (" + sinRev + " sin revisar de " + ents.length + ")"));
      cen.appendChild(el("p", "nota-reco", "Los alumnos con cuenta mandan su trabajo desde «Mis puntos» → «Entregar un trabajo». Revísalo, déjale una nota y, si lo quieres en el sitio, descárgalo y pásamelo para publicarlo."));
      if (!ents.length) cen.appendChild(el("p", "nota-reco", "Todavía no hay entregas."));
      ents.forEach(function (e) {
        var x = e.x, it = el("details", "entrega-doc" + (x.e ? "" : " nueva"));
        it.appendChild(el("summary", null, (x.e ? "" : "🆕 ") + x.ti + " · " + e.a.n + (e.a.g ? " (" + e.a.g + ")" : "") + " · " + fecha(x.t)));
        it.appendChild(el("p", "constancia-dato", (TIPOS_E[x.tp] || x.tp || "") + " · Clave " + e.c));
        if (x.d) { var tx = el("p", "entrega-texto", x.d); it.appendChild(tx); }
        if (x.l) { var li = el("a", null, "🔗 " + x.l); li.href = x.l; li.target = "_blank"; li.rel = "noopener noreferrer"; it.appendChild(el("p")).appendChild(li); }
        var zi = el("div", "entrega-vista"); it.appendChild(zi);
        var imgDat = null;
        if (x.im) {
          var bi = el("button", "boton-claro chico", "🖼 Ver imagen");
          bi.onclick = function () { bi.disabled = true; P.imagenEntrega(e.c, e.id).then(function (d) { bi.remove(); if (!d) { zi.appendChild(el("p", "nota-reco", "La imagen ya no está.")); return; } imgDat = d; var im = el("img"); im.src = d; im.alt = x.ti; zi.appendChild(im); }).catch(function () { bi.disabled = false; }); };
          zi.appendChild(bi);
        }
        var fr = el("div", "mision-form"), se = el("select"), no = el("input"), bg = el("button", "boton", "Guardar");
        ESTADOS_E.forEach(function (s) { var o = el("option", null, s[1]); o.value = s[0]; if ((x.e || "") === s[0]) o.selected = true; se.appendChild(o); });
        no.maxLength = 200; no.placeholder = "Nota para el alumno (opcional)"; no.value = x.no || "";
        bg.onclick = function () { bg.disabled = true; P.revisaEntrega(e.c, e.id, se.value, no.value.trim()).then(carga).catch(function () { bg.disabled = false; bg.textContent = "No se pudo. Revisa las reglas de Firebase"; }); };
        [se, no, bg].forEach(function (n) { fr.appendChild(n); }); it.appendChild(fr);
        var bd = el("button", "boton-claro chico", "⬇️ Descargar para publicar");
        bd.onclick = function () {
          (x.im && !imgDat ? P.imagenEntrega(e.c, e.id) : Promise.resolve(imgDat)).then(function (d) {
            var o = { titulo: x.ti, tipo: x.tp, autor: e.a.n, grupo: e.a.g, fecha: new Date(x.t).toISOString().slice(0, 10), texto: x.d || "", enlace: x.l || "", imagen: d || "" };
            var a = el("a"); a.download = "entrega-" + e.c + "-" + e.id + ".json";
            a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type: "application/json" })); document.body.appendChild(a); a.click(); a.remove();
          });
        };
        it.appendChild(bd);
        var bp = el("button", "boton-claro chico", "🌐 Publicar en Trabajos");
        bp.onclick = function () {
          bp.disabled = true;
          (x.im && !imgDat ? P.imagenEntrega(e.c, e.id) : Promise.resolve(imgDat)).then(function (d) {
            desdeEntrega = { ti: x.ti, tp: x.tp, au: [e.a.n], tx: x.d || "", l: x.l || "", img: d || null, en: e.c + "/" + e.id, f: new Date(x.t || Date.now()).toISOString().slice(0, 10) };
            location.hash = "trabajos";
          }).catch(function () { bp.disabled = false; });
        };
        it.appendChild(bp);
        it.appendChild(botonBorrar("🗑 Borrar entrega", function () { P.quitaEntrega(e.c, e.id).then(carga); }));
        cen.appendChild(it);
      });
      cuerpo.appendChild(cen);
      // Alta de alumnos
      var ca = el("details", "papa-config"); ca.appendChild(el("summary", "papa-etiqueta", "➕ Dar de alta alumnos (claves)"));
      ca.appendChild(el("p", "nota-reco", "Escribe el grupo y pega la lista (un alumno por renglón). Cada uno recibe una clave corta, como ANA27. La primera vez que entra, él elige su PIN de 4 números."));
      var ig = el("input"); ig.maxLength = 30; ig.placeholder = "Grupo (ej. Inglés III A)"; ig.value = grupoSel && grupoSel !== BAJA ? grupoSel : ""; ca.appendChild(ig);
      var ic = el("input"); ic.maxLength = 12; ic.placeholder = "Ciclo (ej. 2026-2027)"; ic.value = lee("puntos-ciclo", cicloActual()); ca.appendChild(ic);
      var ta = el("textarea", "cuenta-lista"); ta.rows = 8; ta.placeholder = "Ana López Pérez\nLuis Martínez\n…"; ca.appendChild(ta);
      var ba = el("button", "boton", "Crear claves"); ca.appendChild(ba);
      var ma = el("p", "quiz-explica"); ca.appendChild(ma);
      ba.onclick = function () {
        var g = ig.value.trim(), ci = ic.value.trim(), ns = ta.value.split(/\n/).map(function (x) { return x.replace(/\s+/g, " ").trim().slice(0, 40); }).filter(Boolean);
        if (!g) return ig.focus(); if (!ns.length) return ta.focus();
        var usadas = {}; Object.keys(D.claves || {}).forEach(function (c) { usadas[c] = 1; });
        // La clave es para siempre: si el alumno ya tiene una (de otro grupo o ciclo), no se repite.
        var ya = {}; lista.forEach(function (a) { ya[sinAcento(a.n)] = a; });
        var repetidos = ns.filter(function (n) { return ya[sinAcento(n)]; }).map(function (n) { var a = ya[sinAcento(n)]; return a.n + " (" + a.c + ", " + (a.baja ? "dado de baja" : a.g) + ")"; });
        var nuevos = ns.filter(function (n) { return !ya[sinAcento(n)]; }).map(function (n) { var c = RP.clave(n, usadas); usadas[c] = 1; return { c: c, n: n, g: g, ci: ci }; });
        var aviso = repetidos.length ? "Ya tenían clave y no se repitió: " + repetidos.join(", ") + ". Para pasarlos a este grupo usa «Cambiar de grupo» en su ficha o «Pasar el grupo completo»." : "";
        if (!nuevos.length) { ma.className = "quiz-explica mal"; ma.textContent = aviso || "No hay alumnos nuevos."; return; }
        ba.disabled = true; if (ci) guarda("puntos-ciclo", ci);
        P.alta(nuevos).then(function () { grupoSel = g; guarda("puntos-grupo", g); guarda("puntos-aviso", aviso); carga(); })
          .catch(function () { ba.disabled = false; ma.className = "quiz-explica mal"; ma.textContent = "No se pudieron guardar. Revisa tu internet o las reglas de Firebase."; });
      };
      cuerpo.appendChild(ca);
      // Lista por grupo
      var avisoAlta = lee("puntos-aviso", ""); if (avisoAlta) { guarda("puntos-aviso", ""); ma.className = "quiz-explica"; ma.textContent = avisoAlta; ca.open = true; }
      var grupos = {}, ciclos = {}; lista.forEach(function (a) { if (!a.baja) { grupos[a.g] = 1; if (a.ci) ciclos[a.g] = a.ci; } });
      var gs = Object.keys(grupos).sort(), hayBajas = lista.some(function (a) { return a.baja; });
      if (!lista.length) { cuerpo.appendChild(el("p", "nota-reco", "Todavía no das de alta alumnos.")); return; }
      if (grupoSel && !grupos[grupoSel] && !(grupoSel === BAJA && hayBajas)) grupoSel = "";
      var bar = el("div", "est-filtros"), fg = el("select"); fg.setAttribute("aria-label", "Grupo");
      [""].concat(gs, hayBajas ? [BAJA] : []).forEach(function (g) { var o = el("option", null, g === BAJA ? "🗄 Dados de baja" : g ? g + (ciclos[g] ? " · " + ciclos[g] : "") : "Todos los grupos"); o.value = g; if (g === grupoSel) o.selected = true; fg.appendChild(o); });
      var csv = el("button", "boton-claro", "⬇ Excel"), imp = el("button", "boton-claro", "🖨 Imprimir claves"), rep = el("button", "boton-claro", "📄 Reportes PDF del grupo");
      rep.onclick = function () { reporte(visibles()); };
      bar.appendChild(fg); bar.appendChild(csv); bar.appendChild(imp); bar.appendChild(rep); cuerpo.appendChild(bar);
      // Pasar un grupo completo al siguiente ciclo (conserva claves, racha, cupones e historial).
      var pasa = el("div"); cuerpo.appendChild(pasa);
      function cajaPasar() {
        pasa.innerHTML = "";
        if (!grupoSel || grupoSel === BAJA) return;
        var dd = el("details", "papa-config"); dd.appendChild(el("summary", "papa-etiqueta", "⏭ Pasar el grupo completo al siguiente ciclo"));
        dd.appendChild(el("p", "nota-reco", "Todos los alumnos de " + grupoSel + " conservan su clave, su PIN, su racha y su historial; solo cambian de grupo. A los que no pasen, dales de baja o cámbialos de grupo en su ficha."));
        var ng = el("input"); ng.maxLength = 30; ng.placeholder = "Nuevo grupo (ej. Inglés IV A)"; dd.appendChild(ng);
        var nc = el("input"); nc.maxLength = 12; nc.placeholder = "Nuevo ciclo"; nc.value = siguienteCiclo(ciclos[grupoSel] || cicloActual()); dd.appendChild(nc);
        var bp = el("button", "boton", "Pasar a " + visibles().length + " alumnos"); dd.appendChild(bp);
        var mp = el("p", "quiz-explica"); dd.appendChild(mp);
        bp.onclick = function () {
          var g2 = ng.value.trim(), c2 = nc.value.trim(); if (!g2) return ng.focus();
          if (!bp.dataset.ok) { bp.dataset.ok = "1"; bp.textContent = "¿Seguro? Toca otra vez para pasarlos a " + g2; return; }
          var o = {}, t = P.ahora();
          visibles().forEach(function (a) { o["claves/" + a.c + "/h/" + t] = { g: a.g, ci: a.ci || "" }; o["claves/" + a.c + "/g"] = g2; o["claves/" + a.c + "/ci"] = c2; });
          bp.disabled = true;
          P.cambia(o).then(function () { grupoSel = g2; guarda("puntos-grupo", g2); if (c2) guarda("puntos-ciclo", c2); carga(); })
            .catch(function () { bp.disabled = false; mp.className = "quiz-explica mal"; mp.textContent = "No se pudo. Revisa tu internet o las reglas de Firebase."; });
        };
        pasa.appendChild(dd);
      }
      var cont = el("div"); cuerpo.appendChild(cont);
      function visibles() { return lista.filter(function (a) { return grupoSel === BAJA ? a.baja : !a.baja && (!grupoSel || a.g === grupoSel); }); }
      function tabla() {
        cont.innerHTML = "";
        var l = visibles();
        cont.appendChild(el("p", "nota-reco", l.length + (l.length === 1 ? " alumno" : " alumnos") + ". Toca un nombre para ver sus cupones, su racha y restablecer su PIN."));
        l.forEach(function (a) {
          var d = el("details", "est-alumno"), sm = el("summary");
          var av = RP.avatar(a.perfil), avn = el("span", "avatar chico", av.ico); avn.style.background = av.fondo;
          var st0 = el("strong"); st0.appendChild(avn); st0.appendChild(document.createTextNode(" " + a.n)); sm.appendChild(st0);
          sm.appendChild(el("span", null, a.c + " · 🔥 " + a.ra.actual + (a.ra.actual === 1 ? " día (" : " días (") + a.ra.puntos + " pts) · 🎟 " + a.rev.suma + "/" + RP.REGLAS.tope + " pts" + (a.pin ? "" : " · sin entrar aún")));
          d.appendChild(sm);
          d.appendChild(el("p", "nota-reco", "Grupo: " + (a.g || "—") + ". Mejor racha: " + a.ra.mejor + (a.ra.mejor === 1 ? " día." : " días.") + " Días cumplidos: " + a.ra.total + ". Juegos terminados con su cuenta: " + a.juegos + (a.ult ? " (último: " + fecha(a.ult) + " " + hora(a.ult) + ")" : "") + "."));
          var nv = a.nivel, dom = Object.keys(a.caps).filter(function (n) { return a.caps[n].domina; }).map(Number).sort(function (x, y) { return x - y; });
          d.appendChild(el("p", "nota-reco", "🇬🇧 Nivel de inglés: " + (nv.alto ? nv.alto.n + " (" + fecha(nv.alto.t) + ")" + (nv.primero && nv.primero !== nv.alto ? ", empezó con " + nv.primero.n + " el " + fecha(nv.primero.t) : "") : "sin examen aprobado") + (nv.examenes.length ? " · " + nv.examenes.length + (nv.examenes.length === 1 ? " examen" : " exámenes") : "") + "."));
          d.appendChild(el("p", "nota-reco", "📖 Capítulos dominados: " + (dom.length ? dom.join(", ") : "ninguno") + ". Jugados: " + (Object.keys(a.caps).sort(function (x, y) { return x - y; }).map(function (n) { return n + " (" + a.caps[n].juegos + ")"; }).join(", ") || "ninguno") + "."));
          var eks = Object.keys(a.err).sort(function (x, y) { return (a.err[y].n || 0) - (a.err[x].n || 0); });
          if (eks.length) {
            d.appendChild(el("p", "papa-etiqueta", "📒 Cuaderno de errores (" + eks.length + "): lo que más falla"));
            var ue = el("ul", "clas-errores");
            eks.slice(0, 6).forEach(function (k) { var x = a.err[k]; ue.appendChild(el("li", null, x.q + (x.a ? " → " + x.a : "") + " (" + x.n + "×)")); });
            d.appendChild(ue);
          }
          var cal = el("div", "cuenta-cal"), hoyK = RP.dia(), dias = (D.dias || {})[a.c] || {};
          for (var i = 27; i >= 0; i--) { var k = RP.diaAntes(hoyK, i); var dd = el("span", "cuenta-dia" + (RP.cumplido(dias, k) ? " ok" : "") + (k === hoyK ? " hoy" : ""), String(+k.slice(8))); dd.title = k + (dias[k] ? " · " + dias[k].j + " juegos" : ""); cal.appendChild(dd); }
          d.appendChild(cal);
          var cups = a.rev.lista.slice().reverse();
          d.appendChild(el("p", "papa-etiqueta", "Cupones (" + cups.length + ")"));
          cups.forEach(function (x) { d.appendChild(tarjetaCupon(a, x, false)); });
          var aj = el("button", "boton-claro chico", "➕ Agregar puntos con un motivo");
          aj.onclick = function () {
            var sp = el("select"); sp.setAttribute("aria-label", "Puntos"); [1, 2, 3].forEach(function (q) { var o = el("option", null, q + (q === 1 ? " punto" : " puntos")); o.value = q; sp.appendChild(o); });
            pideMotivo(aj, "Motivo del ajuste", sp, function (m) { var o = {}; o["cupones/" + a.c + "/" + RP.codigoNuevo()] = { id: "ajuste", j: "Ajuste de tu maestro: " + m, p: +sp.value, t: P.ahora(), par: D.parcial && D.parcial.n || "" }; return P.cambia(o).then(carga); });
          };
          d.appendChild(aj);
          var hs = Object.keys(a.h).sort();
          d.appendChild(el("p", "nota-reco", "🎓 " + (hs.length ? hs.map(function (k) { return a.h[k].g + (a.h[k].ci ? " (" + a.h[k].ci + ")" : ""); }).join(" → ") + " → " : "") + (a.g || "—") + (a.ci ? " (" + a.ci + ")" : "") + (a.baja ? " · dado de baja" : "")));
          var acc = el("div", "est-filtros");
          var cg = el("button", "boton-claro chico", "🔀 Cambiar de grupo");
          cg.onclick = function () {
            var f = el("form", "escribe"), i1 = el("input"), i2 = el("input"), ok = el("button", "boton chico", "Guardar");
            i1.placeholder = "Grupo nuevo"; i1.maxLength = 30; i2.placeholder = "Ciclo"; i2.maxLength = 12; i2.value = a.ci || lee("puntos-ciclo", cicloActual()); ok.type = "submit";
            f.appendChild(i1); f.appendChild(i2); f.appendChild(ok); cg.replaceWith(f); i1.focus();
            f.onsubmit = function (e) { e.preventDefault(); var g2 = i1.value.trim(); if (!g2) return; var o = {}, t = P.ahora(); o["claves/" + a.c + "/h/" + t] = { g: a.g, ci: a.ci || "" }; o["claves/" + a.c + "/g"] = g2; o["claves/" + a.c + "/ci"] = i2.value.trim(); o["claves/" + a.c + "/baja"] = null; ok.disabled = true; P.cambia(o).then(carga); };
          };
          var bj = el("button", "boton-claro chico", a.baja ? "↩ Reactivar" : "🗄 Dar de baja");
          bj.onclick = function () { var o = {}; o["claves/" + a.c + "/baja"] = a.baja ? null : true; if (!a.baja) o["sesiones/" + a.c] = null; bj.disabled = true; P.cambia(o).then(carga); };
          var rpdf = el("button", "boton-claro chico", "📄 Reporte PDF"); rpdf.onclick = function () { reporte([a]); };
          acc.appendChild(rpdf); acc.appendChild(cg); acc.appendChild(bj);
          var rp = el("button", "boton-claro chico", a.pin ? "🔑 Restablecer PIN" : "🔑 PIN pendiente");
          rp.disabled = !a.pin;
          rp.onclick = function () { if (!rp.dataset.ok) { rp.dataset.ok = "1"; rp.textContent = "¿Seguro? Se cerrará su sesión en sus celulares"; return; } rp.disabled = true; P.restablece(a.c).then(carga); };
          var bo = el("button", "boton-claro chico", "🗑 Borrar alumno");
          bo.onclick = function () { if (!bo.dataset.ok) { bo.dataset.ok = "1"; bo.textContent = "¿Seguro? Se borran su racha y sus cupones"; return; } bo.disabled = true; P.borra(a.c).then(carga); };
          acc.appendChild(rp); acc.appendChild(bo); d.appendChild(acc);
          cont.appendChild(d);
        });
      }
      var resumenLibro = el("div"); cuerpo.appendChild(resumenLibro);
      function libro() {
        resumenLibro.innerHTML = "";
        var CAPS = window.LIBRO_CAPS || [], l = visibles(); if (!CAPS.length || !l.length) return;
        var dd = el("details", "papa-config"); dd.appendChild(el("summary", "papa-etiqueta", "📖 Libro de inglés por capítulo" + (grupoSel ? " · " + grupoSel : "")));
        var t = el("table", "tabla-clase"), th = el("tr");
        ["Capítulo", "Lo dominan", "Lo han jugado"].forEach(function (x) { th.appendChild(el("th", null, x)); }); t.appendChild(th);
        CAPS.forEach(function (x) {
          var dom = l.filter(function (a) { return a.caps[x[0]] && a.caps[x[0]].domina; }), jug = l.filter(function (a) { return a.caps[x[0]]; });
          var tr = el("tr"); tr.appendChild(el("td", null, x[0] + ". " + x[1])); tr.appendChild(el("td", null, dom.length + " de " + l.length)); tr.appendChild(el("td", null, String(jug.length)));
          tr.title = dom.map(function (a) { return a.n; }).join(", "); t.appendChild(tr);
        });
        dd.appendChild(t); resumenLibro.appendChild(dd);
      }
      fg.onchange = function () { grupoSel = fg.value; guarda("puntos-grupo", grupoSel); tabla(); libro(); cajaPasar(); };
      csv.onclick = function () {
        var q = function (x) { x = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(x) && isNaN(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
        var filas = [["Alumno", "Grupo", "Clave", "Ya entró", "Racha actual", "Mejor racha", "Puntos de racha", "Puntos de cupones (parcial)", "Cupones canjeados", "Juegos terminados", "Última vez", "Nivel de inglés", "Capítulos dominados", "Errores en su cuaderno", "Ciclo", "Grupos anteriores"]];
        visibles().forEach(function (a) { filas.push([a.n, a.g, a.c, a.pin ? "Sí" : "No", a.ra.actual, a.ra.mejor, a.ra.puntos, a.rev.suma, a.rev.lista.filter(function (x) { return x.c; }).length, a.juegos, a.ult ? fecha(a.ult) : "", a.nivel.alto ? a.nivel.alto.n : "", Object.keys(a.caps).filter(function (n) { return a.caps[n].domina; }).length, Object.keys(a.err).length, a.ci, Object.keys(a.h).sort().map(function (k) { return a.h[k].g; }).join(" / ")]); });
        var b = document.createElement("a");
        b.href = URL.createObjectURL(new Blob(["﻿" + filas.map(function (f) { return f.map(q).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
        b.download = "puntos-" + (grupoSel || "todos").replace(/\s+/g, "-") + ".csv"; document.body.appendChild(b); b.click(); b.remove();
      };
      imp.onclick = function () {
        var w = window.open("", "_blank"); if (!w) return;
        var e = function (t) { return String(t).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); };
        var filas = visibles().map(function (a) { return "<div class='t'><b>" + e(a.n) + "</b><span>" + e(a.g) + "</span><big>" + e(a.c) + "</big><small>Entra en Juegos → Mis puntos. La primera vez eliges un PIN de 4 números.</small></div>"; }).join("");
        w.document.write("<!DOCTYPE html><meta charset='utf-8'><title>Claves</title><style>body{font-family:sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10mm}.t{border:1px dashed #555;padding:8px;display:flex;flex-direction:column;gap:2px;break-inside:avoid}big{font-size:22px;letter-spacing:3px;font-family:monospace}small{color:#444}</style>" + filas + "<script>print()<\/script>");
        w.document.close();
      };
      tabla(); libro(); cajaPasar();
    }
    // Reporte por alumno para imprimir o guardar como PDF (juntas con papás, justificar puntos).
    function reporte(l) {
      var w = window.open("", "_blank"); if (!w) return;
      var e = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
      var hoyK = RP.dia(), CAPS = window.LIBRO_CAPS || [];
      var hojas = l.map(function (a) {
        var porMat = {}; Object.keys(a.cons).forEach(function (k) { var m = a.cons[k].m || "Otros"; porMat[m] = (porMat[m] || 0) + 1; });
        var cal = ""; for (var i = 55; i >= 0; i--) { var k = RP.diaAntes(hoyK, i); cal += "<i class='" + (RP.cumplido(a.dias, k) ? "ok" : "") + "' title='" + k + "'>" + (+k.slice(8)) + "</i>"; }
        var cups = a.rev.lista.filter(function (x) { return x.motivo !== "De un parcial anterior"; });
        var dom = Object.keys(a.caps).filter(function (n) { return a.caps[n].domina; }).map(Number).sort(function (x, y) { return x - y; });
        var errs = Object.keys(a.err).sort(function (x, y) { return (a.err[y].n || 0) - (a.err[x].n || 0); }).slice(0, 8);
        var hs = Object.keys(a.h).sort().map(function (k) { return e(a.h[k].g) + (a.h[k].ci ? " (" + e(a.h[k].ci) + ")" : ""); });
        var av = RP.avatar(a.perfil);
        return "<section class='hoja'><header><span class='av' style='background:" + e(av.fondo) + "'>" + av.ico + "</span><div><h1>" + e(a.n) + "</h1><p>" + e(a.g) + (a.ci ? " · Ciclo " + e(a.ci) : "") + " · Clave " + e(a.c) + "</p></div><div class='marca'>Raíces y Alas<br><small>Reporte del " + fecha(Date.now()) + "</small></div></header>" +
          (hs.length ? "<p class='nota'>Grupos anteriores: " + hs.join(" → ") + "</p>" : "") +
          "<div class='datos'><div><b>" + a.ra.actual + "</b>días de racha</div><div><b>" + a.ra.mejor + "</b>mejor racha</div><div><b>" + a.ra.puntos + "</b>puntos de racha</div><div><b>" + a.rev.suma + "/" + RP.REGLAS.tope + "</b>puntos de cupones" + (D.parcial ? "<br><small>" + e(D.parcial.n) + "</small>" : "") + "</div><div><b>" + a.juegos + "</b>juegos terminados</div><div><b>" + (a.nivel.alto ? a.nivel.alto.n : "—") + "</b>nivel de inglés</div></div>" +
          "<h2>Constancia diaria (últimas 8 semanas)</h2><div class='cal'>" + cal + "</div><p class='nota'>Naranja: día con la misión cumplida (" + RP.REGLAS.mision + " juegos). Días cumplidos en total: " + a.ra.total + ".</p>" +
          "<h2>Cupones del parcial</h2>" + (cups.length ? "<table><tr><th>Código</th><th>Juego</th><th>Fecha</th><th>Puntos</th><th>Estado</th></tr>" + cups.map(function (x) { return "<tr><td>" + e(x.k) + "</td><td>" + e(x.j) + "</td><td>" + fecha(x.t) + "</td><td>" + x.cuenta + (x.cuenta !== x.p ? " de " + x.p : "") + "</td><td>" + (x.anulado ? e(x.motivo.replace("por tu maestro", "por el maestro")) : x.c ? "Canjeado" : x.cuenta ? "Válido" : e(x.motivo || "")) + "</td></tr>"; }).join("") + "</table>" : "<p class='nota'>Sin cupones en este parcial.</p>") +
          "<h2>Juegos por materia</h2><p>" + (Object.keys(porMat).map(function (m) { return e(m) + ": " + porMat[m]; }).join(" · ") || "Sin juegos con su cuenta.") + "</p>" +
          (CAPS.length ? "<h2>Libro de inglés</h2><p>Capítulos dominados (" + dom.length + " de " + CAPS.length + "): " + (dom.length ? dom.join(", ") : "ninguno todavía") + ".</p>" : "") +
          (a.nivel.examenes.length ? "<p>Exámenes de nivel: " + a.nivel.examenes.map(function (x) { return x.n + (x.ok ? " ✓" : " ✗") + " (" + fecha(x.t) + ")"; }).join(", ") + ".</p>" : "") +
          (errs.length ? "<h2>Lo que más se le dificulta</h2><ul>" + errs.map(function (k) { var x = a.err[k]; return "<li>" + e(x.q) + (x.a ? " → <b>" + e(x.a) + "</b>" : "") + " <small>(" + e(x.m) + ", " + x.n + "×)</small></li>"; }).join("") + "</ul>" : "") +
          "<footer>Datos registrados por el alumno en los juegos del sitio Raíces y Alas con su clave personal.</footer></section>";
      }).join("");
      w.document.write("<!DOCTYPE html><html lang='es'><meta charset='utf-8'><title>Reporte" + (l.length === 1 ? " · " + e(l[0].n) : "s del grupo") + "</title><style>" +
        "body{font-family:system-ui,sans-serif;color:#222;margin:0}.hoja{padding:12mm 14mm;page-break-after:always}header{display:flex;gap:12px;align-items:center;border-bottom:3px solid #2b8a3e;padding-bottom:8px}" +
        "header h1{margin:0;font-size:22px}header p{margin:2px 0;color:#555}.marca{margin-left:auto;text-align:right;font-weight:800;color:#2b8a3e}.av{font-size:30px;width:50px;height:50px;border-radius:50%;display:grid;place-items:center}" +
        ".datos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0}.datos div{border:1px solid #ddd;border-radius:8px;padding:6px;text-align:center;font-size:12px}.datos b{display:block;font-size:20px}" +
        "h2{font-size:15px;margin:12px 0 4px;color:#2b8a3e}.cal{display:grid;grid-template-columns:repeat(14,1fr);gap:2px}.cal i{font-style:normal;font-size:10px;text-align:center;border:1px solid #eee;border-radius:3px;padding:2px 0}.cal i.ok{background:#f76707;color:#fff}" +
        "table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #ddd;padding:3px 5px;text-align:left}.nota{font-size:12px;color:#555}ul{font-size:12px}footer{margin-top:14px;font-size:10px;color:#777}" +
        "@media print{.hoja{padding:8mm 10mm}}</style>" + hojas + "<script>setTimeout(function(){print()},300)<\/script></html>");
      w.document.close();
    }
    // Pide el motivo de una corrección; sin motivo no se guarda. El alumno lo ve en «Mis puntos».
    function pideMotivo(boton, pregunta, extra, guardaM) {
      var f = el("form", "escribe"), i = el("input"), ok = el("button", "boton chico", "Guardar"), msg = el("p", "quiz-explica");
      i.placeholder = pregunta; i.setAttribute("aria-label", pregunta); i.maxLength = 60; i.required = true; ok.type = "submit";
      if (extra) f.appendChild(extra); f.appendChild(i); f.appendChild(ok); f.appendChild(msg); boton.replaceWith(f); i.focus();
      f.onsubmit = function (e) { e.preventDefault(); var m = i.value.trim(); if (!m) return i.focus(); ok.disabled = true; guardaM(m).catch(function () { ok.disabled = false; msg.className = "quiz-explica mal"; msg.textContent = "No se pudo guardar. Revisa tu internet."; }); };
    }
    function tarjetaCupon(a, x, grande) {
      var c = el("div", "cupon-doc" + (x.anulado ? " no-cuenta" : x.c ? " canjeado" : x.cuenta ? " valido" : " no-cuenta"));
      c.appendChild(el(grande ? "p" : "span", "cupon-doc-cod", (x.anulado ? "✗ " : x.c ? "✓ " : x.cuenta ? "✓ " : "⚠ ") + x.k + " · " + x.p + (x.p === 1 ? " punto" : " puntos")));
      if (grande) c.appendChild(el("p", null, a.n + " · " + (a.g || "") + " · clave " + a.c));
      c.appendChild(el("span", null, " " + x.j + " · " + fecha(x.t) + " " + hora(x.t) + (x.par ? " · " + x.par : "")));
      c.appendChild(el("span", "constancia-dato", " " + (x.anulado ? "No cuenta" : x.c ? "Canjeado el " + fecha(x.c) : x.cuenta ? "Válido: cuenta " + x.cuenta : "No cuenta") + (x.motivo ? " · " + x.motivo.replace("por tu maestro", "por ti") : "")));
      RP.cambiosCupon(x).forEach(function (h) { c.appendChild(el("span", "constancia-dato", " " + fecha(h.t) + " " + hora(h.t) + ": " + (h.q === "anula" ? "lo anulaste" : "lo volviste a contar") + " (" + h.m + ")")); });
      var b = el("button", "boton-claro chico", x.c ? "Quitar canje" : "Marcar canjeado");
      b.onclick = function () { b.disabled = true; P.canjea(a.c, x.k, !x.c).then(function () { x.c = x.c ? null : P.ahora(); var n = tarjetaCupon(a, x, grande); c.replaceWith(n); }).catch(function () { b.disabled = false; b.textContent = "No se pudo. Reintenta"; }); };
      if (!x.anulado) c.appendChild(b);
      var an = el("button", "boton-claro chico", x.anulado ? "↩ Volver a contarlo" : "Anular");
      an.onclick = function () { pideMotivo(an, x.anulado ? "¿Por qué vuelve a contar?" : "¿Por qué lo anulas?", null, function (m) { var o = {}, t = P.ahora(); o["cupones/" + a.c + "/" + x.k + "/hs/" + t] = { q: x.anulado ? "vuelve" : "anula", m: m, t: t }; return P.cambia(o).then(carga); }); };
      c.appendChild(an);
      return c;
    }
    carga();
  }

  // ---------- Subir trabajos al sitio (#trabajos) ----------
  // Lo que sube el docente se guarda en Firebase (publicados/<id> y publicados-img/<id>) y sale solo en trabajos.html
  // con sus filtros (tipo, nivel, materia y generación) y en su propia página trabajo.html?id=<id>.
  var desdeEntrega = null;
  var TIPOS_T = [["escrito", "📝 Escrito"], ["cartel", "🖼 Cartel"], ["proyecto", "🔬 Proyecto"]];
  var NIVELES_T = ["Preparatoria", "Universidad"];
  function hoyISO() { var d = new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }
  function lista(v) { return Array.isArray(v) ? v.filter(Boolean) : v && typeof v === "object" ? Object.keys(v).map(function (k) { return v[k]; }) : v ? [String(v)] : []; }
  // Achica una imagen a JPEG con lado mayor ≤ lado y menos de max caracteres.
  function jpeg(fuente, lado, max) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = typeof fuente === "string" ? fuente : URL.createObjectURL(fuente);
      img.onload = function () {
        var k = Math.min(1, lado / Math.max(img.width, img.height)), cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
        if (typeof fuente !== "string") URL.revokeObjectURL(url);
        var q = 0.85, d = cv.toDataURL("image/jpeg", q);
        while (d.length > max && q > 0.35) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
        if (d.length > max) return rej(new Error("grande"));
        res(d);
      };
      img.onerror = function () { rej(new Error("imagen")); };
      img.src = url;
    });
  }
  function trabajosDocente(editar) {
    var T = N.publicados;
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Mis sesiones"); v.href = "#"; raiz.appendChild(v);
    raiz.appendChild(el("h2", null, "📰 Subir trabajos al sitio"));
    raiz.appendChild(el("p", "nota-reco", "Solo tú ves este panel. Lo que publiques aquí sale al momento en la sección Trabajos, con sus filtros, y tiene su propia página para compartir."));
    var previo = editar || null, entrega = null;
    if (!previo && desdeEntrega) { entrega = desdeEntrega; desdeEntrega = null; }
    var base = previo ? previo.x : (entrega || {});

    var caja = el("div", "papa-config"); raiz.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", previo ? "✏️ Editar trabajo" : entrega ? "🌐 Publicar la entrega de " + (entrega.au[0] || "un alumno") : "➕ Nuevo trabajo"));
    if (entrega) caja.appendChild(el("p", "nota-reco", "Llené lo que mandó el alumno. Revisa el texto y completa lo que falta (nivel, materia, generación y resumen)."));
    var f = el("form", "entrega-form trabajo-form"); caja.appendChild(f);
    function campo(txt, nodo, ayuda) { var l = el("label", "entrega-campo"); l.appendChild(el("span", null, txt)); l.appendChild(nodo); if (ayuda) l.appendChild(el("small", "nota-reco", ayuda)); f.appendChild(l); return nodo; }
    var fila = function () { var d = el("div", "trabajo-fila"); f.appendChild(d); return d; };
    var ti = campo("Título *", el("input")); ti.maxLength = 150; ti.required = true; ti.value = base.ti || "";
    var au = campo("Autores * (uno por renglón)", el("textarea"), "Nombre como debe aparecer. No pongas el nombre de la escuela."); au.rows = 3; au.required = true; au.value = lista(base.au).join("\n");
    var f1 = fila();
    function enFila(d, txt, nodo) { var l = el("label", "entrega-campo"); l.appendChild(el("span", null, txt)); l.appendChild(nodo); d.appendChild(l); return nodo; }
    var tp = enFila(f1, "Tipo *", el("select")); TIPOS_T.forEach(function (x) { var o = el("option", null, x[1]); o.value = x[0]; tp.appendChild(o); }); tp.value = base.tp || "escrito";
    var ni = enFila(f1, "Nivel *", el("select")); NIVELES_T.forEach(function (x) { var o = el("option", null, x); o.value = x; ni.appendChild(o); }); ni.value = base.ni || "Preparatoria";
    var f2 = fila();
    var ma = enFila(f2, "Materia *", el("input")); ma.maxLength = 60; ma.required = true; ma.value = base.ma || ""; ma.setAttribute("list", "trabajo-materias"); ma.placeholder = "Escribe o elige";
    var dl = el("datalist"); dl.id = "trabajo-materias"; f.appendChild(dl);
    var ge = enFila(f2, "Generación *", el("input")); ge.type = "number"; ge.min = 2000; ge.max = 2100; ge.required = true; ge.value = base.ge || ""; ge.placeholder = "Año de egreso (ej. 2027)";
    var fe = enFila(f2, "Fecha de publicación", el("input")); fe.type = "date"; fe.value = base.f || hoyISO();
    var re = campo("Resumen * (2 o 3 líneas)", el("textarea"), "Sale en la tarjeta del muro y en el buscador de Google al compartir."); re.rows = 3; re.maxLength = 400; re.required = true; re.value = base.re || "";
    var pc = campo("Palabras clave (separadas por comas)", el("input")); pc.maxLength = 200; pc.value = lista(base.pc).join(", ");
    var tx = campo("Texto del trabajo", el("textarea"), "Deja un renglón en blanco entre párrafos. Para un subtítulo empieza la línea con ## . Para una lista, empieza cada línea con - . **Así** queda en negritas."); tx.rows = 12; tx.maxLength = 60000; tx.value = base.tx || "";
    var li = campo("Enlace al documento (opcional)", el("input"), "PDF en Drive, Zenodo, Canva… Debe empezar con https://"); li.type = "url"; li.maxLength = 400; li.placeholder = "https://"; li.value = base.l || "";
    var fi = el("input"); fi.type = "file"; fi.accept = "image/*"; campo(tp.value === "cartel" ? "Imagen del cartel *" : "Imagen o foto (opcional)", fi, "Obligatoria en carteles. Sin rostros de alumnos ni datos personales.");
    var etqImg = fi.parentNode.querySelector("span");
    tp.onchange = function () { etqImg.textContent = tp.value === "cartel" ? "Imagen del cartel *" : "Imagen o foto (opcional)"; };
    var vista = el("div", "entrega-vista"); f.appendChild(vista);
    var img = { m: null, g: null }, imgCambio = false, tieneImg = !!(previo && previo.x.im);
    function muestraImg(src) {
      vista.innerHTML = "";
      if (!src) return;
      var im = el("img"); im.src = src; im.alt = "Vista previa"; vista.appendChild(im);
      var q = el("button", "boton-claro chico", "Quitar imagen"); q.type = "button";
      q.onclick = function () { img = { m: null, g: null }; imgCambio = true; tieneImg = false; fi.value = ""; vista.innerHTML = ""; };
      vista.appendChild(q);
    }
    function preparaImg(fuente) {
      vista.innerHTML = ""; vista.appendChild(el("p", "nota-reco", "Preparando la imagen…"));
      return Promise.all([jpeg(fuente, 1600, 1100000), jpeg(fuente, 560, 90000)]).then(function (r) {
        img = { g: r[0], m: r[1] }; imgCambio = true; tieneImg = true; muestraImg(r[0]);
      }).catch(function () { vista.innerHTML = ""; fi.value = ""; vista.appendChild(el("p", "quiz-explica mal", "No pude usar esa imagen. Prueba con otra.")); });
    }
    fi.onchange = function () { if (fi.files[0]) preparaImg(fi.files[0]); };
    if (entrega && entrega.img) preparaImg(entrega.img);
    if (previo && previo.x.im) T.imagen(previo.id, "g").then(function (d) { if (d && !imgCambio) muestraImg(d); }).catch(function () {});

    var lp = el("label", "trabajo-permiso"), pe = el("input"); pe.type = "checkbox"; pe.required = true; pe.checked = !!base.pe;
    lp.appendChild(pe); lp.appendChild(el("span", null, "Tengo guardada la autorización de los autores (y de su madre, padre o tutor si son menores) para publicar su nombre, el trabajo y sus imágenes. Las imágenes son suyas o llevan su crédito."));
    f.appendChild(lp);
    var msg = el("p", "quiz-explica"); msg.setAttribute("role", "status"); f.appendChild(msg);
    var acc = el("div", "trabajo-fila"); f.appendChild(acc);
    var b = el("button", "boton", previo ? "💾 Guardar cambios" : "🌐 Publicar"); b.type = "submit"; acc.appendChild(b);
    if (previo || entrega) { var cx = el("button", "boton-claro", "Cancelar"); cx.type = "button"; cx.onclick = function () { trabajosDocente(); }; acc.appendChild(cx); }
    f.onsubmit = function (e) {
      e.preventDefault();
      var mal = function (t, n) { msg.textContent = t; msg.className = "quiz-explica mal"; if (n) n.focus(); };
      var autores = au.value.split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean);
      var g = String(ge.value || "").trim(), l = li.value.trim();
      if (!ti.value.trim()) return mal("Falta el título.", ti);
      if (!autores.length) return mal("Falta al menos un autor.", au);
      if (!ma.value.trim()) return mal("Falta la materia.", ma);
      if (!/^\d{4}$/.test(g)) return mal("La generación debe ser un año, por ejemplo 2027.", ge);
      if (!re.value.trim()) return mal("Falta el resumen.", re);
      if (l && !/^https:\/\/\S+$/.test(l)) return mal("El enlace debe empezar con https://", li);
      if (tp.value === "cartel" && !tieneImg) return mal("Los carteles necesitan su imagen.", fi);
      if (!tx.value.trim() && !l && !tieneImg) return mal("Agrega el texto, un enlace o una imagen del trabajo.", tx);
      var d = {
        ti: ti.value.trim(), au: autores.slice(0, 30), tp: tp.value, ni: ni.value, ma: ma.value.trim().replace(/\s+/g, " "), ge: g,
        f: fe.value || hoyISO(), re: re.value.trim(),
        pc: pc.value.split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 15),
        t: previo ? (previo.x.t || Date.now()) : Date.now(), u: Date.now()
      };
      if (!pe.checked) return mal("Marca la casilla de autorización antes de publicar.", pe);
      d.pe = true;
      if (tx.value.trim()) d.tx = tx.value.trim();
      if (l) d.l = l;
      if (tieneImg) d.im = true;
      if (previo && previo.x.oc) d.oc = true;
      var en = previo ? previo.x.en : entrega && entrega.en; if (en) d.en = en;
      if (!d.pc.length) delete d.pc;
      var id = previo ? previo.id : "p" + Date.now().toString(36);
      b.disabled = true; msg.textContent = "Publicando…"; msg.className = "quiz-explica";
      T.guarda(id, d, imgCambio ? (img.g ? { m: img.m, g: img.g } : null) : undefined).then(function () {
        // Si venía de una entrega de alumno, la marca como «Publicado en el sitio».
        var k = entrega && entrega.en ? entrega.en.split("/") : null;
        return k ? N.puntos.revisaEntrega(k[0], k[1], "pub", "").catch(function () {}) : null;
      }).then(function () {
        trabajosDocente(); 
        var ok = raiz.querySelector(".trabajo-ok"); if (ok) { ok.hidden = false; ok.querySelector("a").href = "trabajo.html?id=" + id; }
      }).catch(function (er) {
        b.disabled = false;
        mal(/PERMISSION/i.test(er && (er.code || er.message) || "") ? "Firebase no dejó guardar. Pega las reglas nuevas (herramientas/firebase/reglas.json) en Realtime Database → Reglas." : "No se pudo publicar. Revisa tu internet e inténtalo otra vez.");
      });
    };
    var ok = el("p", "quiz-explica ok trabajo-ok", "✅ ¡Listo! Ya está en Trabajos. "); ok.hidden = true;
    var vo = el("a", null, "Verlo en el sitio"); vo.target = "_blank"; ok.appendChild(vo);
    raiz.insertBefore(ok, caja);

    // Lista de lo publicado
    var cl = el("div", "papa-config"); raiz.appendChild(cl);
    cl.appendChild(el("p", "papa-etiqueta", "📚 Publicados desde el panel"));
    var ul = el("div"); cl.appendChild(ul); ul.appendChild(el("p", "nota-reco", "Cargando…"));
    var materias = {}; (window.RA_MATERIAS || []).forEach(function (m) { materias[m] = 1; });
    function llenaMaterias() { dl.innerHTML = ""; Object.keys(materias).sort(function (a, c) { return a.localeCompare(c, "es"); }).forEach(function (m) { var o = el("option"); o.value = m; dl.appendChild(o); }); }
    llenaMaterias();
    T.lista().then(function (todos) {
      ul.innerHTML = "";
      var ids = Object.keys(todos || {}).filter(function (id) { return todos[id] && todos[id].ti; });
      ids.forEach(function (id) { if (todos[id].ma) materias[todos[id].ma] = 1; }); llenaMaterias();
      ids.sort(function (a, c) { return String(todos[c].f || "").localeCompare(String(todos[a].f || "")) || (todos[c].t || 0) - (todos[a].t || 0); });
      if (!ids.length) { ul.appendChild(el("p", "nota-reco", "Todavía no subes trabajos desde aquí.")); return; }
      ids.forEach(function (id) {
        var x = todos[id], it = el("div", "entrega-item" + (x.oc ? " oculto" : ""));
        it.appendChild(el("strong", null, (x.oc ? "🙈 " : "") + x.ti));
        it.appendChild(el("p", "constancia-dato", lista(x.au).join(", ") + " · " + ({ escrito: "Escrito", cartel: "Cartel", proyecto: "Proyecto" }[x.tp] || x.tp) + " · " + x.ni + " · " + x.ma + " · Gen. " + x.ge + " · " + (x.f || "")));
        var bs = el("div", "trabajo-fila");
        var ve = el("a", "boton-claro chico", "👁 Ver"); ve.href = "trabajo.html?id=" + id; ve.target = "_blank"; bs.appendChild(ve);
        var ed = el("button", "boton-claro chico", "✏️ Editar"); ed.onclick = function () { trabajosDocente({ id: id, x: x }); scrollTo(0, 0); }; bs.appendChild(ed);
        var oc = el("button", "boton-claro chico", x.oc ? "👀 Volver a mostrar" : "🙈 Ocultar del sitio");
        oc.onclick = function () { oc.disabled = true; T.oculta(id, !x.oc).then(function () { trabajosDocente(); }).catch(function () { oc.disabled = false; }); };
        bs.appendChild(oc);
        bs.appendChild(botonBorrar("🗑 Borrar", function () { T.borra(id).then(function () { trabajosDocente(); }); }));
        it.appendChild(bs);
        ul.appendChild(it);
      });
    }).catch(function () { ul.innerHTML = ""; ul.appendChild(el("p", "quiz-explica mal", "No se pudo leer la lista. Revisa tu internet o pega las reglas nuevas de Firebase.")); });
  }

  // ---------- Datos y privacidad (#datos): cuánto hay guardado y borrar lo viejo ----------
  var DIA = 864e5;
  function datosDocente() {
    raiz.innerHTML = "";
    barraDocente();
    var v = el("a", "volver", "← Panel del docente"); v.href = "#"; raiz.appendChild(v);
    raiz.appendChild(el("h2", null, "🔐 Datos y privacidad"));
    var p = el("p", "nota-reco", "Conserva solo lo que uses. El detalle de qué se guarda, dónde y quién lo ve está en el "), a = el("a", null, "aviso de privacidad"); a.href = "privacidad.html"; p.appendChild(a); p.appendChild(document.createTextNode(".")); raiz.appendChild(p);
    var cc = el("div", "papa-config"); raiz.appendChild(cc);
    function clases() {
      cc.innerHTML = ""; cc.appendChild(el("p", "papa-etiqueta", "🏫 Clases guardadas"));
      var m = el("p", "nota-reco", "Contando…"); cc.appendChild(m);
      N.clase.todas().then(function (t) {
        var ks = Object.keys(t || {}), vie = function (dias) { return ks.filter(function (k) { return Date.now() - Math.max(t[k].creado || 0, t[k].reab || 0) > dias * DIA; }); };
        m.textContent = ks.length ? "Hay " + ks.length + (ks.length === 1 ? " clase" : " clases") + " con nombres, resultados y presencia. " + vie(180).length + " con más de 6 meses. Descarga antes el Excel de las que quieras conservar: también salen de Estadísticas." : "No hay clases guardadas.";
        [[180, "más de 6 meses"], [30, "más de 30 días"]].forEach(function (x) {
          var l = vie(x[0]); if (!l.length) return;
          cc.appendChild(botonBorrar("🗑 Borrar las " + l.length + " con " + x[1], function (b) {
            Promise.all(l.map(function (k) { return N.clase.borrar(k).then(function () { quitarDeLista(k); }); })).then(clases).catch(function () { b.disabled = false; b.textContent = "No se pudieron borrar todas. Reintenta"; });
          }));
        });
      }).catch(function () { m.className = "quiz-explica mal"; m.textContent = "No se pudieron leer las clases. Revisa tu internet."; });
    }
    clases();
    var cs = el("div", "papa-config"); raiz.appendChild(cs);
    function salas() {
      cs.innerHTML = ""; cs.appendChild(el("p", "papa-etiqueta", "🎮 Salas de juego"));
      var m = el("p", "nota-reco", "Contando…"); cs.appendChild(m);
      N.limpiaSalas.lista().then(function (t) {
        var ks = Object.keys(t), l = ks.filter(function (k) { var s = t[k] || {}; return Date.now() - Math.max(s.creado || 0, s.t || 0, s.ts || 0) > DIA; });
        m.textContent = ks.length ? "Hay " + ks.length + (ks.length === 1 ? " sala" : " salas") + " con los nombres que escribieron los jugadores; " + l.length + " de hace más de un día, que ya no sirven." : "No hay salas guardadas.";
        if (l.length) cs.appendChild(botonBorrar("🗑 Borrar las " + l.length + " salas viejas", function (b) { N.limpiaSalas.borra(l).then(salas).catch(function () { b.disabled = false; b.textContent = "No se pudo. Reintenta"; }); }));
      }).catch(function (er) { m.className = "quiz-explica mal"; m.textContent = /permission/i.test(String(er && (er.code || er.message))) ? "Para limpiar las salas, pega las reglas nuevas en Firebase (Realtime Database → Reglas)." : "No se pudieron leer las salas. Revisa tu internet."; });
    }
    salas();
    var ca = el("div", "papa-config"); raiz.appendChild(ca);
    ca.appendChild(el("p", "papa-etiqueta", "👤 Un alumno pide su copia o que borres sus datos"));
    ca.appendChild(el("p", "nota-reco", "Copia: en «Alumnos, cupones y rachas», abre su ficha y usa «📄 Reporte PDF». Borrado: en la misma ficha, «Borrar alumno» quita su clave, PIN, cupones, constancias, errores, perfil y entregas. Lo que hizo en clases con código se borra al borrar esas clases, y un trabajo publicado se quita en «Subir trabajos al sitio»."));
  }

  function ruta() {
    if (quitar) { quitar(); quitar = null; }
    document.body.classList.remove("modo-grande");
    if (Q.puesto() && !/^#grande\/[a-z0-9]{5}$/i.test(location.hash)) { document.querySelectorAll(".azar-capa").forEach(function (x) { x.remove(); }); return candado(); }
    if (!yo) { raiz.innerHTML = ""; raiz.appendChild(el("p", "nota-reco", "Cargando…")); return N.docente.actual().then(function (u) { if (u) { yo = u; guarda("docente", 1); ruta(); } else acceso(); }).catch(function () { acceso("No se pudo conectar. Revisa tu internet."); }); }
    var h = location.hash.slice(1).toUpperCase();
    if (/^GRANDE\/[A-Z0-9]{5}$/.test(h)) grande(h.slice(7));
    else if (h === "ESTADISTICAS") estadisticas();
    else if (h === "PUNTOS") puntosDocente();
    else if (h === "TRABAJOS") trabajosDocente();
    else if (h === "DATOS") datosDocente();
    else if (/^MONITOR\/[A-Z0-9]{5}$/.test(h)) monitorGrande(h.slice(8));
    else if (/^[A-Z0-9]{5}$/.test(h)) sesion(h); else inicio();
  }
  window.addEventListener("hashchange", ruta);
  ruta();
})();
