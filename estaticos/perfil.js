/* Página «Mi perfil» (perfil.html): junta en un solo lugar el carné de logros, los números de cada sección,
   las insignias recientes, el historial de avance (rap-avance y rap-avance-clases), las últimas constancias
   (ra-progreso) y un botón para borrar TODO el progreso de este celular con doble confirmación.
   Lee lo que ya guarda cada sección; no guarda nada propio. Los logros los da window.RALogros (logros.js). */
(function () {
  "use strict";
  var yo0 = document.currentScript && document.currentScript.src;
  var BASE = yo0 ? yo0.replace(/[^\/]*$/, "") : "";

  function lee(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function dosD(n) { return (n < 10 ? "0" : "") + n; }
  function clave(d) { return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }
  function fecha(t, hora) {
    var d = new Date(t); if (isNaN(d)) return "";
    var o = { day: "numeric", month: "short" }; if (hora) { o.hour = "2-digit"; o.minute = "2-digit"; }
    return d.toLocaleString("es-MX", o);
  }

  // ---------- Qué se borra y qué se queda ----------
  // Se borra todo lo que empieza con ra- o rap- salvo lo de esta lista: ajustes de accesibilidad, la app instalada,
  // la sesión de la cuenta de puntos y de la clase, los identificadores internos, el nombre y lo del docente.
  var SE_QUEDA = /^(ra-(ajustes|instalar|visitas|cuenta|cuenta-.+|puntos-.+|clase|clase-fin|clase-local-.+|clases|mis-clases|panel-tab|monitor-alertas|docente|docente-local|cartas-nombre|capitulo|tema-hoy|cuentos-aj|.*-id|id-.+|.+-local|sala-.+|__VERSION__)|rap-(presencia|oculto|visto|nombres))$/;
  function clavesDeProgreso() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && /^rap?-/.test(k) && !SE_QUEDA.test(k)) out.push(k);
      }
    } catch (e) {}
    return out;
  }
  function borraTodo() {
    var ks = clavesDeProgreso();
    ks.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    // logros.js tiene su estado en memoria: lo reinicia para que no vuelva a guardar lo de antes.
    if (window.RALogros && RALogros.reinicia) RALogros.reinicia(true);
    try { sessionStorage.setItem("rap-perfil-borrado", String(ks.length)); } catch (e) {}
    return ks.length;
  }

  // ---------- Nombre ----------
  // Se guarda en ra-cartas-nombre (lo usan todos los juegos y las constancias); si está en clase, también en ra-clase.
  // presencia.js anota cada cambio en rap-nombres y el docente lo ve en el panel.
  function claseActiva() { var c = lee("ra-clase", null); return c && c.c && Date.now() - (c.t || 0) < 8 * 36e5 ? c : null; }
  function miNombre() { var cu = lee("ra-cuenta", null); if (cu && cu.n) return cu.n; var c = claseActiva(); return (c && c.n) || lee("ra-cartas-nombre", "") || ""; }
  function nombreHTML(editando) {
    var cu = lee("ra-cuenta", null), n = miNombre();
    if (cu && cu.c && cu.n) {
      return '<div class="pf-nombre"><span aria-hidden="true">🪪</span><div><small>Tu nombre</small><strong>' + esc(cu.n) + "</strong>" +
        '<p class="nota-reco">Lo puso tu maestro con tu clave ' + esc(cu.c) + ". Si está mal escrito, pídele que lo corrija.</p></div></div>";
    }
    if (editando || !n) {
      return '<form class="pf-nombre pf-nombre-form" id="pf-nombre-form"><label for="pf-nombre-in"><span aria-hidden="true">🪪</span> ' + (n ? "Cambia tu nombre" : "Escribe tu nombre") + "</label>" +
        '<div class="pf-nombre-fila"><input id="pf-nombre-in" maxlength="30" autocomplete="off" placeholder="Nombre y apellido" value="' + esc(n) + '">' +
        '<button type="submit" class="pf-v-si pf-guardar">Guardar</button>' + (n ? '<button type="button" class="pf-v-no" data-cancela>Cancelar</button>' : "") + "</div>" +
        '<p class="nota-reco">Usa tu nombre real: es el que sale en tus constancias y el que ve tu maestro. Tu maestro puede ver si lo cambias.</p></form>';
    }
    return '<div class="pf-nombre"><span aria-hidden="true">🪪</span><div><small>Tu nombre</small><strong>' + esc(n) + '</strong></div><button type="button" class="pf-v-no pf-cambia" data-cambia>✏️ Cambiar</button></div>';
  }
  function guardaNombre(n) {
    n = n.replace(/\s+/g, " ").trim().slice(0, 30); if (!n) return false;
    try {
      localStorage.setItem("ra-cartas-nombre", JSON.stringify(n));
      var c = claseActiva(); if (c) { c.n = n; localStorage.setItem("ra-clase", JSON.stringify(c)); }
    } catch (e) { return false; }
    return true;
  }
  function conectaNombre(app) {
    var caja = document.getElementById("pf-nombre-caja"); if (!caja) return;
    function pinta(ed) {
      caja.innerHTML = nombreHTML(ed);
      var mu = document.getElementById("pf-muestra-n"); if (mu) mu.textContent = miNombre() || "Escribe tu nombre para verlo aquí";
      var f = caja.querySelector("#pf-nombre-form"), b = caja.querySelector("[data-cambia]");
      if (b) b.onclick = function () { pinta(true); var i = caja.querySelector("input"); i.focus(); i.select(); };
      if (f) {
        var x = f.querySelector("[data-cancela]"); if (x) x.onclick = function () { pinta(false); };
        f.onsubmit = function (e) {
          e.preventDefault();
          var i = f.querySelector("input");
          if (!guardaNombre(i.value)) { i.focus(); return; }
          arranca(); document.getElementById("editar").open = true; var ok = document.getElementById("pf-nombre-caja"); if (ok) { var m = document.createElement("p"); m.className = "pf-listo"; m.setAttribute("role", "status"); m.textContent = "✓ Listo, tu nombre se guardó."; ok.appendChild(m); }
        };
      }
    }
    pinta(false);
  }

  // ---------- Partes de la página ----------
  function cuentaHTML() {
    var c = lee("ra-cuenta", null);
    if (c && c.c) {
      return '<a class="pf-cuenta" href="' + BASE + 'juegos.html#puntos"><span aria-hidden="true">🔑</span><span><strong>Cuenta de puntos: ' + esc(c.c) + "</strong>" +
        "<small>Cupones, misiones, capítulos del libro y tu tienda. Ver mis puntos ›</small></span></a>";
    }
    return '<a class="pf-cuenta sin" href="' + BASE + 'juegos.html#puntos"><span aria-hidden="true">🔑</span><span><strong>¿Tu maestro te dio una clave?</strong>' +
      "<small>Entra con ella para juntar cupones y misiones. Es opcional ›</small></span></a>";
  }

  // ---------- Qué hacer hoy ----------
  // Tres caminos opcionales (repasar, aprender y aplicar) según lo que ya hay guardado; con el perfil vacío también
  // dice por dónde empezar. Lo primero de la lista sale en grande. window.RAPF.lecciones: [slug, título, partes].
  function hoyHTML() {
    var ops = [], es = lee("ra-estudiar", {}) || {}, leido = es.leido || {}, L = (window.RAPF || {}).lecciones || [], c = claseActiva();
    function suma(ico, tipo, titulo, texto, url, boton) { ops.push({ i: ico, k: tipo, t: titulo, d: texto, u: url, b: boton }); }
    function faltan(l) { return l[2] - (leido[l[0]] || []).length; }
    if (c) suma("🏫", "Tu clase", "Estás en la clase " + c.c, "Abre Juegos para ver la actividad que puso tu maestro.", "juegos.html", "Ir a mi clase");
    // Repasar: errores del cuaderno que tocan hoy.
    var cu = lee("ra-cuaderno", {}) || {}, hoy = clave(new Date()), pend = Object.keys(cu).filter(function (k) { return cu[k] && (cu[k].p || "0") <= hoy; }).length;
    // Repaso de una ruta de Inglés (estudiar/ruta.html): toca días después de aprobar su cierre.
    var ru = (lee("ra-rutas", {}) || {}).c || {}, rt = Object.keys(ru).filter(function (k) { return ru[k] && ru[k].toca && ru[k].toca <= hoy && (ru[k].rep || 0) < 2; });
    if (rt.length) suma("🧭", "Repasar · 5 min", "Te toca el repaso de tu ruta del capítulo " + rt[0], "Son 10 preguntas para ver si todavía lo recuerdas.", "estudiar/ruta.html#cap-" + rt[0], "Repasar");
    var repasa = pend ? ["🧠", "Repasar · 5 min", pend === 1 ? "Tienes 1 error por repasar" : "Tienes " + pend + " errores por repasar", "Son preguntas que fallaste y que hoy conviene volver a ver.", "juegos.html#repasa", "Repasar"] : null;
    // Aprender: la clase empezada más reciente o la siguiente que no ha abierto.
    var emp = L.filter(function (l) { return (leido[l[0]] || []).length && faltan(l) > 0; });
    var act = emp.filter(function (l) { return l[0] === es.ult; })[0] || emp[emp.length - 1];
    var hechas = L.filter(function (l) { return faltan(l) <= 0; }), sig = L[0];
    if (hechas.length) { var u = L.indexOf(hechas[hechas.length - 1]); sig = L.slice(u + 1).concat(L).filter(function (l) { return faltan(l) > 0; })[0]; }
    if (act) suma("📖", "Continuar aprendiendo", act[1], "Llevas " + (act[2] - faltan(act)) + " de " + act[2] + " partes.", "estudiar/" + act[0] + ".html#sigue", "Continuar");
    if (repasa) suma.apply(null, repasa);
    if (!act && sig) suma("📖", "Aprender · 10 min", hechas.length ? "Sigue con: " + sig[1] : "Completa tu primera clase", hechas.length ? "Ya terminaste " + hechas.length + (hechas.length === 1 ? " clase." : " clases.") : sig[1] + ". Va en partes cortas y puedes parar cuando quieras.", "estudiar/" + sig[0] + ".html", hechas.length ? "Abrir la clase" : "Empezar");
    // Aplicar: el reto de la semana la primera vez; después, usar el inglés en una situación.
    var p = lee("ra-progreso", {}) || {};
    if (!p.total) suma("🎮", "Aplicar · 3 min", "Haz tu primer reto", "Son 5 preguntas. Al terminar te sale tu constancia.", "juegos.html#reto", "Jugar");
    else suma("🗣️", "Aplicar · 5 min", "Usa tu inglés en una situación", "Practica un diálogo de la vida real a tu nivel.", "situaciones.html", "Practicar");
    return '<section class="pf-hoy" aria-labelledby="pf-hoy-t"><h2 id="pf-hoy-t">Qué puedes hacer hoy</h2>' + ops.slice(0, 3).map(function (o, i) {
      return '<a class="pf-paso' + (i ? "" : " primero") + '" href="' + BASE + o.u + '"><span class="pf-paso-ico" aria-hidden="true">' + o.i + '</span><span class="pf-paso-txt"><small>' + esc(o.k) + "</small><strong>" + esc(o.t) + "</strong><span>" + esc(o.d) + '</span></span><b class="pf-paso-b">' + esc(o.b) + " ›</b></a>";
    }).join("") + '<p class="nota-reco">Elige lo que quieras; nada es obligatorio.</p></section>';
  }

  // Días jugados: la racha de hoy y la más larga. La más larga no baja si el alumno falta.
  function rachas(dias) {
    var hoy = 0, d = new Date(), mejor = 0, va = 0, antes = null;
    if (!dias[clave(d)]) d.setDate(d.getDate() - 1);
    while (dias[clave(d)]) { hoy++; d.setDate(d.getDate() - 1); }
    Object.keys(dias).sort().forEach(function (k) {
      var t = Date.parse(k + "T12:00:00Z"); va = antes != null && Math.round((t - antes) / 864e5) === 1 ? va + 1 : 1; antes = t; mejor = Math.max(mejor, va);
    });
    return { hoy: hoy, mejor: mejor, total: Object.keys(dias).length };
  }

  // Solo salen en números las secciones empezadas; las demás dicen cómo se estrenan.
  function numerosHTML() {
    var N = window.RALogros && RALogros.numeros ? RALogros.numeros() : {};
    var p = lee("ra-progreso", {}) || {}, r = rachas(p.dias || {}), rc = (lee("ra-rutas", {}) || {}).c || {};
    var rutas = Object.keys(rc).filter(function (k) { return rc[k] && rc[k].ci && rc[k].ci.ok; }).length;
    var datos = [
      ["🎮", p.total || 0, "juego terminado", "juegos terminados", "juegos.html", "Termina un juego"],
      ["📅", r.total, "día de práctica", "días de práctica", "juegos.html", ""],
      ["🔥", r.mejor > 1 ? r.mejor : 0, "", "días seguidos, tu mejor racha" + (r.hoy > 1 ? " (ahora vas en " + r.hoy + ")" : ""), "juegos.html", ""],
      ["🎒", N.clases || 0, "clase terminada en Estudiar", "clases terminadas en Estudiar", "estudiar.html", "Completa una clase"],
      ["🧭", rutas, "ruta de inglés con cierre aprobado", "rutas de inglés con cierre aprobado", "estudiar/ruta.html", "Empieza una ruta de inglés"],
      ["🃏", N.tarjetas || 0, "tarjeta que ya te sabes", "tarjetas que ya te sabes", "estudiar/tarjetas.html", "Marca una tarjeta como «Ya me la sé»"],
      ["📕", N.finales || 0, "final de cuento", "finales de cuentos", "cuentos.html", "Llega al final de un cuento"],
      ["🗣️", N.situaciones || 0, "situación en inglés", "situaciones en inglés", "situaciones.html", "Practica un diálogo"],
      ["⚗️", N.reacciones || 0, "reacción descubierta", "reacciones descubiertas", "laboratorio.html#mezclas", "Descubre una reacción"],
      ["🧷", N.frases || 0, "frase del día perfecta", "frases del día perfectas", "juegos.html#frase", "Saca 6 de 6 en la frase del día"],
      ["🧱", N.muro || 0, "ladrillo del muro al 90 %", "ladrillos del muro al 90 %", "juegos.html#muro", "Pronuncia una frase al 90 %"]
    ];
    var si = datos.filter(function (x) { return x[1]; }), no = datos.filter(function (x) { return !x[1] && x[5]; });
    var h = si.length ? '<h2 class="pf-h2">📊 Lo que llevas</h2><div class="pf-numeros">' + si.map(function (x) {
      return '<a class="pf-num" href="' + BASE + x[4] + '"><span aria-hidden="true">' + x[0] + "</span><strong>" + x[1] + "</strong><small>" + esc(x[1] === 1 ? x[2] : x[3]) + "</small></a>";
    }).join("") + "</div>" : "";
    if (no.length) h += '<h2 class="pf-h2">🌱 Por estrenar</h2><div class="pf-estrena">' + no.slice(0, 4).map(function (x) {
      return '<a href="' + BASE + x[4] + '"><span aria-hidden="true">' + x[0] + "</span> " + esc(x[5]) + " ›</a>";
    }).join("") + "</div>";
    return h;
  }

  // Nombre, avatar, marco y título van aparte para no competir con el estudio.
  function identidadHTML() {
    return '<details id="editar" class="pf-config pf-editar"><summary>✏️ Editar perfil: nombre, avatar y título</summary>' +
      '<div id="pf-nombre-caja"></div><p class="pf-cambiar"><a href="' + BASE + 'logros.html#recompensas">🎨 Cambiar avatar, marco o título</a></p>' +
      '<div class="pf-muestra"><small>Así sale tu nombre en las constancias</small><strong>📋 Constancia</strong><span id="pf-muestra-n"></span></div></details>';
  }

  function descubristeHTML() {
    var N = window.RALogros && RALogros.numeros ? RALogros.numeros() : {};
    var items = [
      [N.perfilEstudio, "💡", "Tu forma de estudiar", N.perfilEstudio ? "Ya hiciste el test. Vuelve a ver tus técnicas ›" : "Haz el test de 15 frases ›", "tecnicas.html"],
      [N.orientacion, "🧭", "Orientación vocacional", N.orientacion ? "Ya tienes tu resultado. Velo otra vez ›" : "Descubre qué carreras van contigo ›", "orientacion.html"]
    ];
    return '<div class="pf-tarjetas">' + items.map(function (x) {
      return '<a class="pf-tarj' + (x[0] ? " hecho" : "") + '" href="' + BASE + x[4] + '"><span aria-hidden="true">' + x[1] + "</span><span><strong>" + (x[0] ? "✓ " : "") + esc(x[2]) + "</strong><small>" + esc(x[3]) + "</small></span></a>";
    }).join("") + "</div>";
  }

  function insigniasHTML() {
    if (!window.RALogros || !RALogros.recientes) return "";
    var r = RALogros.recientes(8);
    var cab = '<div class="pf-titulo"><h2>🏅 Mis insignias</h2><a href="' + BASE + 'logros.html">Ver los ' + RALogros.LOGROS.length + " logros ›</a></div>";
    if (!r.length) return cab + '<p class="nota-reco">La primera llega al terminar un juego, una clase o un experimento del laboratorio.</p>';
    return cab + '<div class="pf-insignias">' + r.map(function (o) {
      var l = o.l;
      return '<a class="pf-ins r-' + l[5] + '" href="' + BASE + "logros.html#" + l[0] + '" title="' + esc(l[4]) + '"><span class="pf-ins-ico" aria-hidden="true">' + l[2] + "</span><strong>" + esc(l[3]) + "</strong><small>" + fecha(o.t) + "</small></a>";
    }).join("") + "</div>";
  }

  function semanas(nSem) {
    var a = lee("rap-avance", {}) || {}, hoy = new Date(), out = [];
    for (var w = nSem - 1; w >= 0; w--) {
      var b = 0, n = 0, j = 0, d = new Date(hoy); d.setDate(d.getDate() - w * 7 - 6);
      for (var i = 0; i < 7; i++) { var x = a[clave(d)]; if (x) { b += x[0]; n += x[1]; j += x[2]; } d.setDate(d.getDate() + 1); }
      out.push({ b: b, n: n, j: j, p: n >= 5 ? Math.round(b / n * 100) : null, w: w });
    }
    return out;
  }
  function avanceHTML() {
    var sem = semanas(6), hay = sem.some(function (x) { return x.n || x.j; });
    var h = '<div class="pf-titulo"><h2>📈 Historial de avance</h2><a href="' + BASE + 'juegos.html#avance">Ver detalle ›</a></div>';
    if (!hay) return h + '<p class="nota-reco">Cuando contestes preguntas en los juegos, aquí verás cómo cambian tus aciertos semana a semana.</p>';
    var v = sem.filter(function (x) { return x.p != null; }), msg = "";
    if (v.length >= 2) {
      var u = v[v.length - 1].p, a = v[v.length - 2].p;
      msg = u - a >= 3 ? "👏 Subiste de " + a + " % a " + u + " % de aciertos. ¡Muy bien!" : a - u >= 3 ? "💪 Esta vez fueron menos (de " + a + " % a " + u + " %). Repasa tu cuaderno de errores y vuelve a intentarlo." : "🙂 Vas parejo, con " + u + " % de aciertos.";
    }
    h += (msg ? '<p class="pf-msg">' + msg + "</p>" : "") + '<div class="pf-barras" role="img" aria-label="Porcentaje de aciertos en las últimas 6 semanas">' + sem.map(function (x, i) {
      return '<div class="pf-col' + (i === sem.length - 1 ? " hoy" : "") + '"><strong>' + (x.p == null ? "—" : x.p + " %") + '</strong><div class="pf-barra"><i style="height:' + (x.p || 0) + '%"></i></div>' +
        "<small>" + (x.w === 0 ? "Esta semana" : x.w === 1 ? "Pasada" : "Hace " + x.w) + "</small><small>" + x.j + (x.j === 1 ? " juego" : " juegos") + "</small></div>";
    }).join("") + "</div>";
    h += '<p class="nota-reco">Cada barra es una semana y mide qué parte de tus respuestas en los juegos fue correcta. «—» significa que hubo menos de 5 respuestas: son muy pocas para sacar un porcentaje, no quiere decir que te fue mal.</p>';
    var cls = (lee("rap-avance-clases", []) || []).filter(function (x) { return x && (x.n || x.j || x.act); }).slice(-4).reverse();
    if (cls.length) {
      h += '<h3 class="pf-h3">Mis últimas clases</h3><ul class="pf-lista">' + cls.map(function (x) {
        return "<li><strong>" + fecha(x.t) + "</strong><span>" + (x.n ? Math.round(x.b / x.n * 100) + " % de aciertos" : "Sin preguntas") + " · " + (x.j || 0) + ((x.j || 0) === 1 ? " juego" : " juegos") + "</span></li>";
      }).join("") + "</ul>";
    }
    return h;
  }

  function constanciasHTML() {
    var hist = ((lee("ra-progreso", {}) || {}).historial || []).slice(0, 6);
    var h = '<div class="pf-titulo"><h2>🧾 Últimas constancias</h2><a href="' + BASE + 'juegos.html#progreso">Ver todas ›</a></div>';
    if (!hist.length) return h + '<p class="nota-reco">Al terminar un juego, aquí queda su constancia con la fecha y el resultado.</p>';
    return h + '<ul class="pf-lista">' + hist.map(function (x) {
      return "<li><strong>" + esc(x.j) + (x.m ? " · " + esc(x.m) : "") + "</strong><span>" + esc(x.r) + "</span><small>" + fecha(x.t, true) + (x.k ? " · Código " + esc(x.k) : "") + "</small></li>";
    }).join("") + "</ul>";
  }

  // ---------- Copia del progreso: descargar y restaurar ----------
  // Archivo: { app, v (versión del formato), f (fecha), datos: { clave: texto tal como está en localStorage } }.
  // Lleva las mismas claves que borra «Borrar mi progreso»; nunca la sesión de la cuenta, la clase ni el nombre.
  var COPIA_V = 1;
  function valida(o) {
    if (!o || o.app !== "raices-y-alas" || !o.datos || typeof o.datos !== "object") throw new Error("Ese archivo no es una copia de Raíces y Alas.");
    if (!(o.v >= 1 && o.v <= COPIA_V)) throw new Error("Esa copia es de una versión más nueva del sitio. Recarga la página e inténtalo otra vez.");
    var d = {};
    Object.keys(o.datos).forEach(function (k) {
      var v = o.datos[k];
      if (!/^rap?-[\w|áéíóúñü .-]{1,80}$/i.test(k) || SE_QUEDA.test(k) || typeof v !== "string") return;
      try { JSON.parse(v); } catch (e) { return; }
      d[k] = v.replace(/</g, "‹"); // una copia ajena no puede meter HTML en la página
    });
    if (!Object.keys(d).length) throw new Error("Esa copia no trae progreso.");
    return d;
  }
  function hazCopia() {
    var datos = {}; clavesDeProgreso().forEach(function (k) { datos[k] = localStorage.getItem(k); });
    return { app: "raices-y-alas", v: COPIA_V, f: new Date().toISOString(), datos: datos };
  }
  function descargaCopia() {
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(hazCopia())], { type: "application/json" }));
    a.href = url; a.download = "mi-progreso-raices-y-alas-" + clave(new Date()) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  // Cambia el progreso de este aparato por el de la copia. Si no cabe, deja todo como estaba.
  function restaura(d) {
    var antes = hazCopia().datos;
    function pon(x) { clavesDeProgreso().forEach(function (k) { localStorage.removeItem(k); }); Object.keys(x).forEach(function (k) { localStorage.setItem(k, x[k]); }); }
    try { pon(d); } catch (e) { try { pon(antes); } catch (e2) {} throw new Error("No hay espacio en este navegador para restaurar la copia. Tu progreso quedó como estaba."); }
    try { sessionStorage.setItem("rap-perfil-restaurado", "1"); } catch (e) {}
  }
  function eligeCopia(archivo, msg) {
    function mal(t) { msg.className = "pf-msg pf-mal"; msg.textContent = t; }
    if (archivo.size > 6e6) return mal("Ese archivo es demasiado grande para ser una copia.");
    archivo.text().then(function (t) {
      var o, d; try { o = JSON.parse(t); } catch (e) { return mal("Ese archivo no es una copia de Raíces y Alas."); }
      try { d = valida(o); } catch (e) { return mal(e.message); }
      var hay = clavesDeProgreso().length;
      ventana('<p class="pf-v-ico" aria-hidden="true">📂</p><h2 id="pf-v-t">¿Restaurar esta copia?</h2><div id="pf-v-d"><p>Es del ' + esc(new Date(o.f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })) + ".</p>" +
        (hay ? "<p>Va a <strong>reemplazar</strong> el progreso que tienes ahora en este aparato; no se suman.</p>" : "") + "</div>" +
        '<div class="pf-v-botones"><button type="button" class="pf-v-no" data-no>Cancelar</button><button type="button" class="pf-v-si pf-guardar" data-si>Restaurar</button></div>',
        function (capa, cierra) {
          capa.querySelector("[data-no]").onclick = cierra; capa.querySelector("[data-no]").focus();
          capa.querySelector("[data-si]").onclick = function () { try { restaura(d); } catch (e) { cierra(); return mal(e.message); } location.reload(); };
        });
    }).catch(function () { mal("No se pudo leer el archivo."); });
  }

  function configHTML() {
    return '<details class="pf-config" id="configuracion"><summary>⚙️ Configuración: copia y borrado de mis datos</summary>' +
      '<section class="pf-copia" aria-labelledby="pf-copia-t"><h2 id="pf-copia-t">💾 Copia de mi progreso</h2>' +
      "<p>Tu progreso vive solo en este aparato. Descarga una copia para no perderlo si cambias de celular o se borran los datos del navegador.</p>" +
      '<div class="pf-v-botones"><button type="button" class="pf-v-si pf-guardar" id="pf-copia">Descargar copia</button>' +
      '<button type="button" class="pf-v-no" id="pf-restaura">Restaurar una copia</button></div><input type="file" id="pf-archivo" accept=".json,application/json" hidden>' +
      '<p id="pf-copia-msg" class="pf-msg" role="status"></p>' +
      '<p class="nota-reco">La copia no lleva tu clave ni tu PIN. <a href="' + BASE + 'privacidad.html">Qué se guarda y quién lo ve ›</a></p></section>' + peligroHTML() + "</details>";
  }
  function peligroHTML() {
    return '<section class="pf-peligro" aria-labelledby="pf-peligro-t"><h2 id="pf-peligro-t">🗑 Borrar mi progreso</h2>' +
      "<p><strong>Se borra</strong> de este celular o computadora todo lo que llevas en el sitio: insignias y logros, nivel y recompensas, historial de avance, constancias, récords, " +
      "clases leídas, tarjetas, cuentos, situaciones, laboratorio, tests y cuaderno de errores.</p>" +
      '<p class="nota-reco"><strong>Se queda aquí:</strong> tus ajustes del botón Aa, tu nombre y tu sesión. <strong>Se queda en internet:</strong> tu cuenta de puntos y lo que mandaste en clase, que ve tu maestro. Para borrar eso, pídeselo a tu maestro.</p>' +
      '<button type="button" class="pf-borrar" id="pf-borrar">Borrar todo mi progreso</button></section>';
  }

  // ---------- Ventanas de confirmación (dos pasos) ----------
  function ventana(html, alAbrir) {
    var previo = document.activeElement;
    var capa = document.createElement("div");
    capa.className = "pf-capa";
    capa.innerHTML = '<div class="pf-ventana" role="alertdialog" aria-modal="true" aria-labelledby="pf-v-t" aria-describedby="pf-v-d">' + html + "</div>";
    document.body.appendChild(capa);
    document.documentElement.classList.add("pf-sin-scroll");
    function cierra() {
      capa.remove(); document.documentElement.classList.remove("pf-sin-scroll");
      document.removeEventListener("keydown", tecla, true);
      if (previo && previo.focus) previo.focus();
    }
    function tecla(e) {
      if (e.key === "Escape") { e.preventDefault(); cierra(); return; }
      if (e.key !== "Tab") return;
      var f = capa.querySelectorAll("button:not([disabled]), input");
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    document.addEventListener("keydown", tecla, true);
    capa.addEventListener("click", function (e) { if (e.target === capa) cierra(); });
    alAbrir(capa, cierra);
  }
  function confirma1() {
    var n = clavesDeProgreso().length;
    ventana('<p class="pf-v-ico" aria-hidden="true">⚠️</p><h2 id="pf-v-t">¿Borrar todo tu progreso?</h2>' +
      '<div id="pf-v-d"><p>Vas a perder tus insignias, tu nivel, tu historial de avance y todo lo que has hecho en el sitio desde este aparato.</p>' +
      (n ? '<p><button type="button" class="pf-v-no" data-copia>💾 Descargar una copia antes</button></p>' : '<p class="nota-reco">Por ahora no hay progreso guardado aquí.</p>') + "</div>" +
      '<div class="pf-v-botones"><button type="button" class="pf-v-no" data-no>No, conservarlo</button><button type="button" class="pf-v-si" data-si>Sí, quiero borrarlo</button></div>',
      function (capa, cierra) {
        capa.querySelector("[data-no]").onclick = cierra;
        capa.querySelector("[data-si]").onclick = function () { cierra(); confirma2(); };
        var cp = capa.querySelector("[data-copia]"); if (cp) cp.onclick = function () { descargaCopia(); cp.textContent = "✓ Copia descargada"; };
        capa.querySelector("[data-no]").focus();
      });
  }
  function confirma2() {
    ventana('<p class="pf-v-ico" aria-hidden="true">🛑</p><h2 id="pf-v-t">Última confirmación</h2>' +
      '<div id="pf-v-d"><p><strong>Sin una copia, esto no se puede deshacer.</strong> Para borrar, escribe <b>BORRAR</b> en el cuadro.</p></div>' +
      '<label class="pf-v-campo">Escribe BORRAR<input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" data-txt></label>' +
      '<div class="pf-v-botones"><button type="button" class="pf-v-no" data-no>Cancelar</button><button type="button" class="pf-v-si" data-si disabled>Borrar para siempre</button></div>',
      function (capa, cierra) {
        var txt = capa.querySelector("[data-txt]"), si = capa.querySelector("[data-si]");
        txt.addEventListener("input", function () { si.disabled = txt.value.trim().toUpperCase() !== "BORRAR"; });
        capa.querySelector("[data-no]").onclick = cierra;
        si.onclick = function () { if (si.disabled) return; borraTodo(); cierra(); location.reload(); };
        txt.focus();
      });
  }

  // ---------- Arranque ----------
  function abreEditar() { var e = document.getElementById("editar"); if (e) { e.open = true; e.scrollIntoView(); } }
  function arranca() {
    var app = document.getElementById("perfil-app"); if (!app) return;
    var aviso = "";
    try {
      var b = sessionStorage.getItem("rap-perfil-borrado");
      if (sessionStorage.getItem("rap-perfil-restaurado")) { sessionStorage.removeItem("rap-perfil-restaurado"); aviso = '<p class="pf-listo" role="status">📂 Listo: tu copia se restauró.</p>'; }
      if (b != null) { sessionStorage.removeItem("rap-perfil-borrado"); aviso = '<p class="pf-listo" role="status">🧹 Listo: tu progreso se borró. Empiezas de cero.</p>'; }
    } catch (e) {}
    try { localStorage.setItem("rap-prueba", "1"); localStorage.removeItem("rap-prueba"); }
    catch (e) { aviso += '<p class="pf-listo pf-mal" role="alert">⚠️ Este navegador no está guardando tu avance: está lleno o en modo privado. Ábrelo en una ventana normal o libera espacio.</p>'; }
    var carne = window.RALogros && RALogros.carne ? RALogros.carne() : "";
    app.innerHTML = aviso + carne +
      hoyHTML() +
      numerosHTML() +
      insigniasHTML() +
      (window.RALogros && RALogros.cercanos ? RALogros.cercanos() : "") +
      avanceHTML() +
      constanciasHTML() +
      '<h2 class="pf-h2">🧭 Lo que descubriste de ti</h2>' + descubristeHTML() +
      '<h2 class="pf-h2">🪪 Tu cuenta y tus datos</h2>' + cuentaHTML() + identidadHTML() + configHTML();
    if (location.hash === "#editar") abreEditar();
    document.getElementById("pf-borrar").addEventListener("click", confirma1);
    document.getElementById("pf-copia").addEventListener("click", function () {
      var m = document.getElementById("pf-copia-msg"), n = clavesDeProgreso().length; m.className = "pf-msg";
      if (!n) { m.textContent = "Todavía no hay progreso que guardar."; return; }
      descargaCopia(); m.textContent = "✓ Copia descargada. Guárdala en un lugar que recuerdes.";
    });
    var ar = document.getElementById("pf-archivo");
    document.getElementById("pf-restaura").addEventListener("click", function () { ar.value = ""; ar.click(); });
    ar.addEventListener("change", function () { if (ar.files[0]) eligeCopia(ar.files[0], document.getElementById("pf-copia-msg")); });
    if (location.hash === "#configuracion") { var cf = document.getElementById("configuracion"); cf.open = true; cf.scrollIntoView(); }
    conectaNombre(app);
  }
  // logros.js también va con defer y puede cargar después: DOMContentLoaded espera a los dos (si no, a veces faltaba el carné).
  if (document.readyState !== "complete") document.addEventListener("DOMContentLoaded", arranca); else arranca();

  window.addEventListener("hashchange", function () { if (location.hash === "#editar") abreEditar(); var c = document.getElementById("configuracion"); if (c && location.hash === "#configuracion") { c.open = true; c.scrollIntoView(); } });
  window.RAPerfil = { claves: clavesDeProgreso, SE_QUEDA: SE_QUEDA };
})();
