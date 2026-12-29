/* Rutas de Inglés (estudiar/ruta.html): un camino por capítulo del libro con diagnóstico, clase, práctica con pistas,
   prueba de cierre y repaso días después. Datos en window.RUTAS (build.py: contenido/rutas-ingles.yaml y el banco).
   #cap-N abre la ruta de ese capítulo. Todo se guarda solo en el teléfono, en "ra-rutas":
   { ult: n, c: { n: { dx: {b, t, f}, pr: {v, b, t, f}, ci: {v, b, t, f, ok: fecha, falta: true si hay que practicar antes de repetir},
     deb: [tipos por reforzar], rep: repasos aprobados (0-2), toca: fecha del repaso, mal: [huellas falladas], vis: [huellas vistas] } } }. */
(function () {
  "use strict";
  var D = window.RUTAS || { caps: [] }, zona = document.getElementById("rt-zona");
  if (!zona) return;
  // Criterio de avance. Un acierto no alcanza para decir que un tema se domina: hace falta aprobar el cierre
  // y volver a contestar bien, con otras preguntas, en otro día.
  var REGLAS = { dx: 8, dxAlto: 7, pr: 10, ci: 10, rep: 10, pasa: 8, dias: [3, 7] };
  var CLAVE = "ra-rutas", TIPOS = {
    "Gramática": "la gramática", "Vocabulario": "el vocabulario", "Verbos": "los verbos", "Oraciones": "el orden de las palabras", "Ortografía": "la ortografía"
  };

  // ---------- Utilidades ----------
  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
  function de(n) { return (lee().c || {})[n] || {}; }
  function cambia(n, fn) { var d = lee(); d.c = d.c || {}; var x = d.c[n] || {}; fn(x); d.c[n] = x; d.ult = n; guarda(d); return x; }
  function leeOtro(k, def) { try { return JSON.parse(localStorage.getItem(k) || "null") || def; } catch (e) { return def; } }
  function el(t, cls, txt) { var x = document.createElement(t); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  function enlace(txt, url, cls, cap) { var a = el("a", cls || "boton-claro", txt); a.href = url; if (cap) a.dataset.cap = cap; return a; }
  function clave(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function hoy() { return clave(new Date()); }
  function enDias(n) { var d = new Date(); d.setDate(d.getDate() + n); return clave(d); }
  function fecha(k) { var p = k.split("-"); return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString("es-MX", { day: "numeric", month: "long" }); }
  function mezcla(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function huella(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); }
  function cap(n) { return D.caps.filter(function (c) { return c.n === n; })[0]; }
  function lista(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " y " + a[a.length - 1]; }

  // ---------- Estado de una ruta ----------
  function claseHecha(c) { return ((leeOtro("ra-estudiar", {}).leido || {})[c.s] || []).length >= c.k; }
  function estado(n) {
    var x = de(n);
    if (x.ci && x.ci.ok) return x.rep >= 1 ? ["dom", "Dominio estimado"] : ["ok", "Cierre aprobado"];
    if (x.dx || x.pr || x.ci || claseHecha(cap(n))) return ["pr", "En práctica"];
    return ["", "Sin empezar"];
  }
  function tocaRepaso(x) { return !!(x.ci && x.ci.ok && (x.rep || 0) < REGLAS.dias.length && x.toca && x.toca <= hoy()); }

  // ---------- Banco ----------
  var bancos = {};
  function banco(c) {
    if (bancos[c.n]) return Promise.resolve(bancos[c.n]);
    if (window.RAPorque) RAPorque.baja(D.sentidos);
    return fetch(c.u).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (d) {
      return (bancos[c.n] = d.q.map(function (q) { return { p: q[0], o: q[1].map(String), r: q[2], e: q[3], t: q[4], h: huella(q[0] + "|" + q[1][q[2]]) }; }));
    });
  }
  // Escoge preguntas: primero las de «antes», luego por tipo según «reparto», dando preferencia a las no vistas.
  function escoge(b, x, total, reparto, antes) {
    var vis = x.vis || [], salen = [], temas = {};
    function mete(q) {
      var k = String(q.o[q.r]).toLowerCase() + "|" + q.t; // que no salgan dos con la misma respuesta
      if (salen.length >= total || temas[k]) return false;
      temas[k] = 1; salen.push(q); return true;
    }
    function orden(l) { return mezcla(l.filter(function (q) { return vis.indexOf(q.h) < 0; })).concat(mezcla(l.filter(function (q) { return vis.indexOf(q.h) >= 0; }))); }
    (antes || []).forEach(mete);
    Object.keys(reparto).forEach(function (t) {
      var n = 0; orden(b.filter(function (q) { return q.t === t; })).some(function (q) { if (n >= reparto[t]) return true; if (mete(q)) n++; return false; });
    });
    orden(b.filter(function (q) { return q.t === "Gramática"; })).concat(orden(b)).forEach(function (q) { if (salen.length < total && salen.indexOf(q) < 0) mete(q); });
    return mezcla(salen).map(function (q) {
      var i = mezcla([0, 1, 2, 3].slice(0, q.o.length));
      return { p: q.p, o: i.map(function (k) { return q.o[k]; }), r: i.indexOf(q.r), e: q.e, t: q.t, h: q.h };
    });
  }
  // Más preguntas de lo que le cuesta, sin dejar fuera lo demás.
  function repartoPractica(deb) {
    var r = { "Gramática": 4, "Vocabulario": 2, "Verbos": 2, "Oraciones": 1, "Ortografía": 1 };
    (deb || []).forEach(function (t) { r[t] += 2; });
    if (deb && deb.length) Object.keys(r).forEach(function (t) { if (deb.indexOf(t) < 0) r[t] = Math.max(1, r[t] - 1); });
    return r;
  }
  function anota(n, resp, extra) {
    return cambia(n, function (x) {
      var hs = resp.map(function (z) { return z.q.h; });
      x.vis = (x.vis || []).filter(function (h) { return hs.indexOf(h) < 0; }).concat(hs).slice(-150);
      x.mal = (x.mal || []).filter(function (h) { return !resp.some(function (z) { return z.ok && z.q.h === h; }) && hs.indexOf(h) < 0; })
        .concat(resp.filter(function (z) { return !z.ok; }).map(function (z) { return z.q.h; })).slice(-20);
      extra(x);
    });
  }
  function debiles(resp) {
    var m = {}; resp.forEach(function (z) { if (!z.ok) m[z.q.t] = (m[z.q.t] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
  }

  // ---------- Preguntas ----------
  // guiado: al fallar da el porqué y una pista, y deja intentar otra vez. Si no, la corrección sale al final.
  function preguntas(titulo, nota, qs, guiado, alTerminar) {
    var n = 0, resp = [];
    zona.innerHTML = "";
    var caja = el("section", "rt-quiz"); zona.appendChild(caja);
    var cab = el("div", "rt-quiz-cab"); caja.appendChild(cab);
    cab.appendChild(el("h2", null, titulo)); cab.appendChild(boton("✕ Salir", "boton-claro rt-salir", pinta));
    caja.appendChild(el("p", "rt-nota", nota));
    var barra = el("div", "es-mini-barra rt-barra"), rell = el("span"); barra.setAttribute("aria-hidden", "true"); barra.appendChild(rell); caja.appendChild(barra);
    var cuerpo = el("div"); caja.appendChild(cuerpo);
    function una() {
      var q = qs[n], intentos = 0; cuerpo.innerHTML = "";
      rell.style.width = Math.round(n * 100 / qs.length) + "%";
      cuerpo.appendChild(el("p", "rt-cuenta", "Pregunta " + (n + 1) + " de " + qs.length));
      var p = el("h3", "rt-pregunta", q.p); p.tabIndex = -1; cuerpo.appendChild(p);
      var ops = el("div", "es-ops"); cuerpo.appendChild(ops);
      var fb = el("div", "rt-fb"); fb.setAttribute("role", "status"); cuerpo.appendChild(fb);
      function sigue(ok, i) { resp.push({ q: q, ok: ok, i: i }); n++; if (n < qs.length) una(); else alTerminar(resp); }
      q.o.forEach(function (o, i) {
        var b = boton(o, "es-op", function () {
          if (!guiado) return sigue(i === q.r, i);
          intentos++; fb.innerHTML = "";
          var bien = i === q.r;
          b.classList.add(bien ? "ok" : "mal"); b.disabled = true;
          if (!bien && intentos < 2) {
            fb.className = "rt-fb mal";
            var por = window.RAPorque ? RAPorque.de(q, i) : "", pi = window.RAPorque ? RAPorque.pista(q) : "";
            fb.appendChild(el("p", null, "Todavía no. " + por));
            if (pi) fb.appendChild(el("p", null, "💡 Pista: " + pi));
            fb.appendChild(el("p", null, "Intenta otra vez."));
            return;
          }
          [].forEach.call(ops.children, function (x, j) { x.disabled = true; if (j === q.r) x.classList.add("ok"); });
          fb.className = "rt-fb " + (bien ? "bien" : "mal");
          fb.appendChild(el("p", null, bien ? (intentos === 1 ? "¡Correcto! " : "¡Eso es! Lo sacaste con la pista. ") + q.e : "La respuesta es «" + q.o[q.r] + "». " + q.e));
          var s = boton(n + 1 < qs.length ? "Siguiente →" : "Ver cómo me fue", "boton", function () { sigue(bien && intentos === 1, i); });
          fb.appendChild(s); s.focus({ preventScroll: true }); s.scrollIntoView({ block: "nearest" });
        });
        ops.appendChild(b);
      });
      if (!guiado) cuerpo.appendChild(boton("No lo sé", "boton-claro rt-nose", function () { sigue(false, -1); }));
      if (n) p.focus({ preventScroll: true });
      if (n === 0) caja.scrollIntoView({ block: "start" }); else if (p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: "center" });
    }
    una();
  }
  function corregidas(resp) {
    var mal = resp.filter(function (z) { return !z.ok; });
    if (!mal.length) return null;
    var s = el("section", "rt-corrige"); s.appendChild(el("h3", null, "Lo que hay que ver otra vez"));
    var ul = el("ul"); s.appendChild(ul);
    mal.forEach(function (z) {
      var li = el("li"), por = window.RAPorque && z.i >= 0 ? RAPorque.de(z.q, z.i) : ""; ul.appendChild(li);
      li.appendChild(el("strong", null, z.q.p));
      if (z.i >= 0 && z.i !== z.q.r) li.appendChild(el("span", "rt-tu", "Tu respuesta: " + z.q.o[z.i] + (por ? " · " + por : "")));
      li.appendChild(el("span", "rt-era", "Respuesta: " + z.q.o[z.q.r]));
      li.appendChild(el("span", null, z.q.e));
    });
    return s;
  }
  function resultado(c, titulo, texto, resp, acciones) {
    zona.innerHTML = "";
    var s = el("section", "rt-fin"); zona.appendChild(s);
    var h = el("h2", null, titulo); h.tabIndex = -1; s.appendChild(h);
    s.appendChild(el("p", "rt-puntos", resp.filter(function (z) { return z.ok; }).length + " de " + resp.length));
    texto.forEach(function (t) { s.appendChild(el("p", null, t)); });
    var k = corregidas(resp); if (k) s.appendChild(k);
    var f = el("div", "es-herramientas"); acciones.forEach(function (a) { f.appendChild(a); }); f.appendChild(boton("Ver mi ruta", acciones.length ? "boton-claro" : "boton", pinta)); s.appendChild(f);
    h.focus({ preventScroll: true }); s.scrollIntoView({ block: "start" });
  }
  function bien(resp) { return resp.filter(function (z) { return z.ok; }).length; }

  function empieza(c, tipo) {
    zona.setAttribute("aria-busy", "true");
    banco(c).then(function (b) { zona.removeAttribute("aria-busy"); ({ dx: diagnostico, pr: practica, ci: cierre, rep: repaso })[tipo](c, b); }, function () {
      zona.removeAttribute("aria-busy"); pinta();
      var a = el("p", "rt-aviso", "No se pudieron bajar las preguntas. Revisa tu internet e inténtalo otra vez."); a.setAttribute("role", "alert"); zona.insertBefore(a, zona.firstChild);
    });
  }
  function diagnostico(c, b) {
    var qs = escoge(b, de(c.n), REGLAS.dx, { "Gramática": 3, "Vocabulario": 2, "Verbos": 1, "Oraciones": 1, "Ortografía": 1 });
    preguntas("¿Qué ya sabes?", "Contesta sin ayuda. Si no sabes una, toca «No lo sé»: sirve para saber por dónde empezar.", qs, false, function (resp) {
      var k = bien(resp), deb = debiles(resp), alto = k >= REGLAS.dxAlto;
      anota(c.n, resp, function (x) { x.dx = { b: k, t: resp.length, f: hoy() }; x.deb = deb.slice(0, 2); });
      resultado(c, alto ? "Ya sabes buena parte de este tema" : "Ya sabemos por dónde empezar",
        alto ? ["Puedes ir directo a la prueba de cierre. Si prefieres repasar antes, ahí están la clase y la práctica."]
          : ["Te conviene reforzar " + lista(deb.slice(0, 2).map(function (t) { return TIPOS[t]; })) + ". Empieza por la clase y luego haz la práctica."],
        resp, alto ? [boton("Hacer el cierre", "boton", function () { empieza(c, "ci"); })] : [enlace("Abrir la clase", c.s + ".html#sigue", "boton")]);
    });
  }
  function practica(c, b) {
    var x = de(c.n), mal = b.filter(function (q) { return (x.mal || []).indexOf(q.h) >= 0; });
    var qs = escoge(b, x, REGLAS.pr, repartoPractica(x.deb), mezcla(mal).slice(0, 4));
    preguntas("Práctica con pistas", "Sin reloj. Si fallas, te digo por qué, te doy una pista y lo intentas otra vez.", qs, true, function (resp) {
      var k = bien(resp), deb = debiles(resp);
      anota(c.n, resp, function (y) { y.pr = { v: ((y.pr || {}).v || 0) + 1, b: k, t: resp.length, f: hoy() }; y.deb = deb.slice(0, 2); if (y.ci) delete y.ci.falta; });
      var listo = k >= 7, ya = (x.ci || {}).ok;
      resultado(c, "Terminaste la práctica", ["Cuentan las que sacaste a la primera, sin pista.", ya ? "Ya aprobaste el cierre; esta práctica te ayuda a no olvidarlo." : listo ? "Vas bien. Ya puedes intentar la prueba de cierre." : "Todavía te conviene practicar " + lista(deb.slice(0, 2).map(function (t) { return TIPOS[t]; })) + ". En la siguiente ronda salen más preguntas de eso."],
        resp, ya ? [] : listo ? [boton("Hacer el cierre", "boton", function () { empieza(c, "ci"); }), boton("Practicar otra vez", "boton-claro", function () { empieza(c, "pr"); })] : [boton("Practicar otra vez", "boton", function () { empieza(c, "pr"); })]);
    });
  }
  function cierre(c, b) {
    var qs = escoge(b, de(c.n), REGLAS.ci, { "Gramática": 4, "Vocabulario": 2, "Verbos": 2, "Oraciones": 1, "Ortografía": 1 });
    preguntas("Prueba de cierre", "Son " + REGLAS.ci + " preguntas nuevas, sin reloj y sin pistas. Se aprueba con " + REGLAS.pasa + ". Al final ves la corrección.", qs, false, function (resp) {
      var k = bien(resp), paso = k >= REGLAS.pasa, deb = debiles(resp);
      anota(c.n, resp, function (x) {
        var a = x.ci || {}; x.ci = { v: (a.v || 0) + 1, b: k, t: resp.length, f: hoy() };
        if (a.ok) x.ci.ok = a.ok; else if (paso) { x.ci.ok = hoy(); x.rep = 0; x.toca = enDias(REGLAS.dias[0]); }
        if (!paso && !a.ok) x.ci.falta = true;
        x.deb = deb.slice(0, 2);
      });
      resultado(c, paso ? "🎉 Aprobaste el cierre" : "Todavía no, pero ya casi", paso ?
        ["Falta comprobar que no se te olvide: vuelve el " + fecha(de(c.n).toca) + " y contesta otras " + REGLAS.rep + ". Si te salen " + REGLAS.pasa + ", la ruta queda en «Dominio estimado»."] :
        ["Para aprobar se necesitan " + REGLAS.pasa + ". Lee por qué fallaste cada una, haz una práctica y vuelve a intentarlo con otras preguntas."],
        resp, paso ? [] : [boton("Practicar lo que fallé", "boton", function () { empieza(c, "pr"); })]);
    });
  }
  function repaso(c, b) {
    var x = de(c.n), mal = b.filter(function (q) { return (x.mal || []).indexOf(q.h) >= 0; }), rep = { "Gramática": 4, "Vocabulario": 2, "Verbos": 1, "Oraciones": 1, "Ortografía": 1 };
    // Las que falló y otras del mismo tipo: así se ve si aprendió la regla y no solo esa pregunta.
    mal.slice(0, 4).forEach(function (q) { rep[q.t]++; });
    var qs = escoge(b, x, REGLAS.rep, rep, mezcla(mal).slice(0, 4));
    preguntas("Repaso", "Para ver si todavía lo recuerdas, sin pistas. Salen las que fallaste y otras parecidas.", qs, false, function (resp) {
      var k = bien(resp), paso = k >= REGLAS.pasa;
      anota(c.n, resp, function (y) {
        y.rep = paso ? Math.min(REGLAS.dias.length, (y.rep || 0) + 1) : 0; y.toca = paso ? (y.rep < REGLAS.dias.length ? enDias(REGLAS.dias[y.rep]) : "") : enDias(1);
        y.deb = debiles(resp).slice(0, 2);
      });
      var z = de(c.n);
      resultado(c, paso ? "Lo recuerdas" : "Se te olvidó una parte, es normal", [paso ? (z.toca ? "Tu ruta está en «Dominio estimado». El último repaso te toca el " + fecha(z.toca) + "." : "Lo recordaste en dos repasos separados por varios días. Puedes volver cuando quieras.") : "Haz una práctica corta y vuelve a intentar el repaso desde mañana."],
        resp, paso ? [] : [boton("Practicar", "boton", function () { empieza(c, "pr"); })]);
    });
  }

  // ---------- Una ruta ----------
  function ruta(c) {
    var x = de(c.n), est = estado(c.n), leida = claseHecha(c), alto = x.dx && x.dx.b >= REGLAS.dxAlto, ok = x.ci && x.ci.ok;
    document.title = "Ruta: " + c.t + " · Raíces y Alas";
    zona.innerHTML = "";
    zona.appendChild(enlace("← Todas las rutas", "#", "es-volver"));
    var cab = el("header", "rt-cab"); zona.appendChild(cab);
    cab.appendChild(el("p", "es-leccion-materia", c.g + " · Capítulo " + c.n));
    var h = el("h2", "rt-titulo", c.t); h.tabIndex = -1; cab.appendChild(h);
    cab.appendChild(el("span", "rt-estado " + est[0], est[1]));
    var ob = el("div", "rt-objetivos"); ob.appendChild(el("h3", null, "Al terminar vas a poder")); var ul = el("ul"); c.o.forEach(function (t) { ul.appendChild(el("li", null, t)); }); ob.appendChild(ul); zona.appendChild(ob);

    var paso = tocaRepaso(x) ? 4 : ok ? -1 : !x.dx ? 0 : (x.ci && x.ci.falta) ? 2 : alto ? 3 : !leida ? 1 : !x.pr || x.pr.b < 7 ? 2 : 3;
    var ol = el("ol", "rt-pasos"); zona.appendChild(ol);
    function pon(i, titulo, texto, hecho, acciones, mas) {
      var li = el("li", "rt-paso" + (hecho ? " hecho" : "") + (paso === i ? " toca" : "")); ol.appendChild(li);
      var hh = el("h3", null, titulo); li.appendChild(hh);
      if (hecho) hh.appendChild(el("span", "rt-hecho", "✓ " + hecho));
      if (paso === i) hh.appendChild(el("span", "rt-aqui", "Sigue aquí"));
      li.appendChild(el("p", null, texto));
      if (acciones.length) { var f = el("div", "es-herramientas"); acciones.forEach(function (a) { f.appendChild(a); }); li.appendChild(f); }
      if (mas) li.appendChild(mas);
    }
    function cls(i) { return paso === i ? "boton" : "boton-claro"; }
    pon(0, "¿Qué ya sabes?", REGLAS.dx + " preguntas para saber por dónde empezar. No es examen.", x.dx ? x.dx.b + " de " + x.dx.t : "",
      [boton(x.dx ? "Repetir" : "Empezar", cls(0), function () { empieza(c, "dx"); })]);
    pon(1, "La clase", "Va en " + c.k + " partes cortas con ejemplos y audio.", leida ? "Leída" : "", [enlace(leida ? "Volver a leerla" : "Abrir la clase", c.s + ".html" + (leida ? "" : "#sigue"), cls(1))]
      .concat(c.gr.map(function (t) { return enlace("📘 " + t[1], "gramatica.html#" + t[0]); })));
    var mas = el("details", "rt-mas"); mas.appendChild(el("summary", null, "Practicar jugando"));
    var ju = el("div", "es-herramientas"); mas.appendChild(ju);
    ju.appendChild(enlace("🃏 Tarjetas", "tarjetas.html#cap-" + c.n));
    [["escribe", "✍️ Escribe en inglés"], ["ordena", "🧩 Ordena la oración"], ["dictado", "🎧 Dictado"], ["gallina", "🐔 Gallina"], ["muro/cap-" + c.n, "🧱 Muro de pronunciación"]].forEach(function (j) { ju.appendChild(enlace(j[1], "../juegos.html#" + j[0], "boton-claro", c.n)); });
    pon(2, "Práctica con pistas", REGLAS.pr + " preguntas. Si fallas, ves por qué, recibes una pista y lo intentas otra vez." + (x.deb && x.deb.length ? " Van más preguntas de " + lista(x.deb.map(function (t) { return TIPOS[t].replace(/^el /, "").replace(/^(la|los) /, ""); })) + "." : ""),
      x.pr ? x.pr.b + " de " + x.pr.t + " a la primera" : "", [boton(x.pr ? "Practicar otra vez" : "Practicar", cls(2), function () { empieza(c, "pr"); })], mas);
    var falta = x.ci && x.ci.falta && !ok;
    pon(3, "Prueba de cierre", falta ? "Sacaste " + x.ci.b + " de " + x.ci.t + ". Haz una práctica y se vuelve a abrir con otras preguntas." : REGLAS.ci + " preguntas nuevas, sin pistas y sin reloj. Se aprueba con " + REGLAS.pasa + ".",
      ok ? "Aprobada" : "", falta ? [] : [boton(x.ci ? "Hacerla otra vez" : "Hacer el cierre", cls(3), function () { empieza(c, "ci"); })]);
    var toca = tocaRepaso(x), fin = ok && x.rep >= REGLAS.dias.length;
    pon(4, "Repaso en otro día", !ok ? "Se abre " + REGLAS.dias[0] + " días después de aprobar el cierre, para ver si lo sigues recordando." : toca ? "Hoy te toca: " + REGLAS.rep + " preguntas con lo que fallaste y otras parecidas." : fin ? "Ya hiciste los dos repasos. Puedes repetirlo cuando quieras." : "Te toca el " + fecha(x.toca) + ".",
      x.rep ? (x.rep === 1 ? "1 de 2" : "2 de 2") : "", toca || fin ? [boton("Repasar", cls(4), function () { empieza(c, "rep"); })] : []);
  }

  // ---------- Todas las rutas ----------
  function todas() {
    document.title = "Rutas de Inglés · Raíces y Alas";
    zona.innerHTML = "";
    var d = lee(), rep = D.caps.filter(function (c) { return tocaRepaso(de(c.n)); });
    if (rep.length) {
      var a = el("div", "rt-hoy"); a.appendChild(el("strong", null, "🔁 Hoy te toca repasar")); var f = el("div", "es-herramientas");
      rep.slice(0, 3).forEach(function (c) { f.appendChild(enlace(c.t, "#cap-" + c.n, "boton")); }); a.appendChild(f); zona.appendChild(a);
    } else if (d.ult && cap(d.ult) && !(de(d.ult).ci || {}).ok) {
      var s = el("div", "rt-hoy"); s.appendChild(el("strong", null, "Continúa donde te quedaste")); s.appendChild(enlace(cap(d.ult).t, "#cap-" + d.ult, "boton")); zona.appendChild(s);
    }
    var grupos = [], por = {};
    D.caps.forEach(function (c) { if (!por[c.g]) { por[c.g] = []; grupos.push(c.g); } por[c.g].push(c); });
    var abierto = (cap(d.ult) || D.caps[0] || {}).g;
    grupos.forEach(function (g) {
      var de_ = el("details", "es-grupo"); de_.open = g === abierto; zona.appendChild(de_);
      var su = el("summary"); su.appendChild(el("strong", null, g));
      var ok = por[g].filter(function (c) { return (de(c.n).ci || {}).ok; }).length;
      su.appendChild(el("small", null, ok ? ok + " de " + por[g].length + " con cierre aprobado" : por[g].length + " rutas")); de_.appendChild(su);
      var l = el("div", "es-grupo-lista"); de_.appendChild(l);
      por[g].forEach(function (c) {
        var e = estado(c.n), t = enlace("", "#cap-" + c.n, "es-leccion rt-tarjeta");
        t.appendChild(el("span", "es-leccion-materia", "Capítulo " + c.n)); t.appendChild(el("strong", null, c.t)); t.appendChild(el("small", null, c.m)); t.appendChild(el("span", "rt-estado " + e[0], tocaRepaso(de(c.n)) ? "🔁 Repaso hoy" : e[1]));
        l.appendChild(t);
      });
    });
  }

  function pinta(ev) {
    var m = /^#cap-(\d+)$/.exec(location.hash), c = m && cap(+m[1]), intro = document.getElementById("rt-intro");
    if (intro) intro.hidden = !!c;
    // Dentro de una ruta el encabezado no se ve, pero la página conserva su título para lectores de pantalla.
    var h1 = document.getElementById("rt-h1"); if (h1) h1.hidden = !c;
    if (c) ruta(c); else todas();
    if (ev) { var h = zona.querySelector(".rt-titulo") || document.querySelector("#rt-intro h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } (c ? zona : document.body).scrollIntoView({ block: "start" }); }
  }
  window.addEventListener("hashchange", pinta);
  window.addEventListener("pageshow", function (e) { if (e.persisted) pinta(); });
  pinta();
})();
