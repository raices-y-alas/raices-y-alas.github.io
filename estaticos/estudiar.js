/* Sección «Estudiar». Datos en window.ESTUDIO (los manda build.py desde contenido/estudiar.yaml).
   Todo se guarda solo en el teléfono, en "ra-estudiar":
   { materia, modo, dif: [ids], leido: { slug: [índices] }, una: true|false, enfoque: true|false }.
   Las dificultades marcadas se juntan en "ajustes" y cambian cómo se ven las clases
   (una parte a la vez, lectura fácil, escuchar, pausas, preguntas de repaso, traducción…). */
(function () {
  "use strict";
  var E = window.ESTUDIO || { materias: [], dificultades: [], modos: [], lecciones: {} };
  var h = document.documentElement;
  var CLAVE = "ra-estudiar";
  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
  function cambia(k, v) { var d = lee(); d[k] = v; guarda(d); }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function dosD(n) { return (n < 10 ? "0" : "") + n; }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }

  // Junta los ajustes de todas las dificultades marcadas.
  function ajustes() {
    var dif = lee().dif || [], a = {};
    E.dificultades.forEach(function (d) {
      if (dif.indexOf(d.id) < 0) return;
      Object.keys(d.ajustes || {}).forEach(function (k) {
        var v = d.ajustes[k];
        if (k === "descanso") a[k] = a[k] ? Math.min(a[k], v) : v;
        else if (k === "facil") a[k] = a[k] === "od" ? "od" : v; // la de dislexia gana
        else a[k] = v;
      });
    });
    return a;
  }

  // ---------- Lectura fácil ----------
  // Si el alumno ya eligió algo en Aa (o con este botón), se respeta. Si no, se activa sola cuando
  // alguna dificultad lo pide, solo en las páginas de Estudiar.
  function ajustesSitio() { try { return JSON.parse(localStorage.getItem("ra-ajustes") || "{}") || {}; } catch (e) { return {}; } }
  function aplicaFacil() {
    var s = ajustesSitio(), a = ajustes(), v;
    if (s.facil !== undefined) v = s.facil; else v = a.facil || false;
    h.classList.toggle("facil", !!v);
    h.classList.toggle("facil-od", v === "od");
    $$("[data-facil]").forEach(function (b) { b.setAttribute("aria-pressed", v ? "true" : "false"); });
    return v;
  }
  $$("[data-facil]").forEach(function (b) {
    b.addEventListener("click", function () {
      var actual = h.classList.contains("facil"), nuevo = actual ? false : (ajustes().facil || "atk");
      if (window.RAAcc && RAAcc.cambia) RAAcc.cambia("facil", nuevo);
      else { var s = ajustesSitio(); s.facil = nuevo; try { localStorage.setItem("ra-ajustes", JSON.stringify(s)); } catch (e) {} }
      aplicaFacil();
    });
  });
  document.addEventListener("ra-ajustes", function () { setTimeout(aplicaFacil, 0); });
  aplicaFacil();

  // Al abrir un juego de inglés desde aquí, Inglés queda como materia de hoy en Juegos.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-ingles]");
    if (a) try { localStorage.setItem("ra-tema-hoy", JSON.stringify({ m: "Inglés", d: hoy() })); } catch (err) {}
    var c = e.target.closest && e.target.closest("a[data-cap]");
    if (c) try {
      localStorage.setItem("ra-capitulo", JSON.stringify({ n: +c.dataset.cap, d: hoy() }));
      localStorage.setItem("ra-tema-hoy", JSON.stringify({ m: "Inglés", d: hoy() }));
    } catch (err) {}
  });

  // Preguntas de opción (las de cada parte, la prueba de práctica y la guía de gramática). Al primer error salen
  // el porqué y una pista (porque.js) y se puede intentar otra vez; al segundo, la respuesta con su explicación.
  // Para el total de la prueba solo cuenta el primer intento.
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".es-op"); if (!b) return;
    var caja = b.closest(".es-op-caja"); if (!caja || caja.dataset.fin || b.getAttribute("aria-disabled") === "true") return;
    var ops = $$(".es-op", caja), i = +b.dataset.i, r = +caja.dataset.correcta, bien = i === r, primero = !caja.dataset.r, expl = $(".es-explica", caja), P = window.RAPorque;
    if (P && E.sentidos) P.baja((/\/estudiar\//.test(location.pathname) ? "../" : "") + E.sentidos);
    if (primero) caja.dataset.r = bien ? "1" : "0";
    b.classList.add(bien ? "ok" : "mal");
    var pista = $(".es-pista", caja);
    if (!pista) { pista = document.createElement("div"); pista.className = "es-pista"; pista.setAttribute("role", "status"); caja.insertBefore(pista, expl); }
    pista.textContent = "";
    function linea(t) { var x = document.createElement("p"); x.textContent = t; pista.appendChild(x); }
    if (!bien && primero && P && ops.length > 2) {
      var q = { p: $("p", caja).textContent, o: ops.map(function (x) { return x.textContent; }), r: r, e: expl.textContent }, por = P.de(q, i);
      b.setAttribute("aria-disabled", "true");
      linea("Todavía no. " + (por ? por + " " : "") + "Intenta otra vez.");
      linea("💡 Pista: " + P.pista(q));
      return;
    }
    caja.dataset.fin = "1";
    ops.forEach(function (x) { x.setAttribute("aria-disabled", "true"); });
    ops[r].classList.add("ok"); expl.hidden = false;
    linea(bien ? (primero ? "¡Correcto!" : "¡Eso es! Lo sacaste con la pista.") : "La respuesta es «" + ops[r].textContent + "».");
    var prueba = caja.closest(".es-prueba");
    if (prueba) {
      var todas = $$(".es-op-caja", prueba), hechas = todas.filter(function (x) { return x.dataset.fin; });
      var bienes = hechas.filter(function (x) { return x.dataset.r === "1"; }).length;
      $(".es-prueba-total", prueba).textContent = hechas.length < todas.length
        ? "Llevas " + hechas.length + " de " + todas.length + "."
        : (bienes >= todas.length * 0.8 ? "🎉 " : "💪 ") + "Te salieron " + bienes + " de " + todas.length + " a la primera." +
          (bienes >= todas.length * 0.8 ? " ¡Muy bien! Para comprobar que no se te olvida, haz el cierre y el repaso en la ruta de este tema." : " Lee otra vez las partes donde fallaste y vuelve a intentarlo mañana.");
    }
  });

  function avance(slug) { var l = (lee().leido || {})[slug] || []; return { n: l.length, total: E.lecciones[slug] || 0 }; }
  function tocaRepasar(slug) {
    var d = lee(); if (!ajustes().repaso || !d.term || !d.term[slug]) return false;
    var r = (d.rep || {})[slug] || 0, dias = Math.round((new Date(hoy()) - new Date(d.term[slug])) / 864e5);
    return [1, 3, 7][r] !== undefined && dias >= [1, 3, 7][r];
  }
  function pintaMiniBarras() {
    $$(".es-leccion[data-slug]").forEach(function (a) {
      var av = avance(a.dataset.slug), pct = av.total ? Math.round(av.n * 100 / av.total) : 0;
      var barra = $(".es-mini-barra span", a); if (barra) barra.style.width = pct + "%";
      var t = $(".es-leccion-avance", a);
      if (t) t.textContent = av.n === 0 ? av.total + " partes cortas" : (av.n >= av.total ? (tocaRepasar(a.dataset.slug) ? "🔁 Hoy te toca repasarla" : "✓ Terminada") : "Llevas " + av.n + " de " + av.total);
    });
  }

  if ($(".es-clase")) clase(); else if ($("#es-plan")) portada();

  // ================= estudiar.html =================
  function portada() {
    var d = lee();
    // Materia
    var activas = E.materias.filter(function (m) { return m.activa; });
    if (!d.materia && activas.length === 1) { d.materia = activas[0].id; guarda(d); }
    $$(".es-materia[data-materia]").forEach(function (b) {
      b.addEventListener("click", function () { cambia("materia", b.dataset.materia); pintaMateria(); });
    });
    function pintaMateria() {
      var m = lee().materia;
      $$(".es-materia[data-materia]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.materia === m ? "true" : "false"); });
      $$(".es-recursos").forEach(function (r) { r.hidden = r.dataset.materia !== m; });
      $("#es-sin-materia").hidden = !!m;
      $(".es-modos").setAttribute("aria-disabled", m ? "false" : "true");
    }

    // Dificultades
    var casillas = $$('input[name="dif"]');
    casillas.forEach(function (c) {
      c.checked = (d.dif || []).indexOf(c.value) >= 0;
      c.addEventListener("change", function () {
        cambia("dif", casillas.filter(function (x) { return x.checked; }).map(function (x) { return x.value; }));
        pintaPlan(); pintaModos(); aplicaFacil();
      });
    });
    function pintaPlan() {
      var dif = lee().dif || [], caja = $("#es-plan");
      var elegidas = E.dificultades.filter(function (x) { return dif.indexOf(x.id) >= 0; });
      if (!elegidas.length) { caja.hidden = true; caja.innerHTML = ""; return; }
      var reco = recomendados();
      var nombres = reco.slice(0, 2).map(function (id) { var m = E.modos.filter(function (x) { return x.id === id; })[0]; return m ? m.nombre.toLowerCase() : id; });
      caja.innerHTML = "<h3>Así se adapta el material para ti</h3><ul></ul>" +
        (nombres.length ? "<p>Te recomendamos empezar por <strong>" + nombres.join("</strong> y <strong>") + "</strong>.</p>" : "");
      var ul = $("ul", caja);
      elegidas.forEach(function (x) { var li = document.createElement("li"); li.textContent = x.ayuda; ul.appendChild(li); });
      caja.hidden = false;
    }

    // Modos: los recomendados por las dificultades marcadas van primero.
    function recomendados() {
      var dif = lee().dif || [], puntos = {};
      E.dificultades.forEach(function (x) {
        if (dif.indexOf(x.id) < 0) return;
        (x.recomienda || []).forEach(function (m, i) { puntos[m] = (puntos[m] || 0) + (i === 0 ? 2 : 1); });
      });
      return Object.keys(puntos).sort(function (a, b) { return puntos[b] - puntos[a]; });
    }
    var fila = $(".es-modos"), botones = $$(".es-modo", fila), orden = botones.slice();
    function pintaModos() {
      var reco = recomendados(), top = reco.slice(0, 2);
      orden.slice().sort(function (a, b) {
        var ia = top.indexOf(a.dataset.modo), ib = top.indexOf(b.dataset.modo);
        return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib) || orden.indexOf(a) - orden.indexOf(b);
      }).forEach(function (b) { fila.appendChild(b); });
      botones.forEach(function (b) { $(".es-reco", b).hidden = top.indexOf(b.dataset.modo) < 0; });
    }
    function eligeModo(id, enfoca) {
      cambia("modo", id);
      botones.forEach(function (b) { var si = b.dataset.modo === id; b.setAttribute("aria-selected", si ? "true" : "false"); b.tabIndex = si ? 0 : -1; if (si && enfoca) b.focus(); });
      $$(".es-panel").forEach(function (p) { p.hidden = p.dataset.modo !== id; });
    }
    botones.forEach(function (b) {
      b.addEventListener("click", function () { eligeModo(b.dataset.modo); });
      b.addEventListener("keydown", function (e) {
        var lista = $$(".es-modo", fila), i = lista.indexOf(b);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); eligeModo(lista[(i + 1) % lista.length].dataset.modo, true); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); eligeModo(lista[(i - 1 + lista.length) % lista.length].dataset.modo, true); }
      });
    });

    pintaMateria(); pintaPlan(); pintaModos(); pintaMiniBarras();
    var inicial = lee().modo || recomendados()[0] || (botones[0] && botones[0].dataset.modo);
    if (inicial) eligeModo(inicial);
    window.addEventListener("pageshow", pintaMiniBarras);
  }

  // ================= Una clase en partes cortas =================
  function clase() {
    var art = $(".es-clase"), slug = art.dataset.slug, partes = $$(".es-parte", art), total = partes.length;
    var a = ajustes(), d = lee();
    var actual = 0;

    function leidas() { return ((lee().leido || {})[slug] || []).slice(); }
    function marca(i, si) {
      var dd = lee(); dd.leido = dd.leido || {}; var l = dd.leido[slug] || [];
      if (si && l.indexOf(i) < 0) l.push(i);
      if (!si) l = l.filter(function (x) { return x !== i; });
      dd.leido[slug] = l; guarda(dd); pinta();
    }
    function pinta() {
      var l = leidas();
      partes.forEach(function (p, i) {
        var hecho = l.indexOf(i) >= 0, b = $(".es-leido", p);
        p.classList.toggle("hecha", hecho);
        b.setAttribute("aria-pressed", hecho ? "true" : "false");
        b.textContent = hecho ? "✓ Ya lo leí" : "☐ Ya lo leí";
      });
      var n = l.length, pct = total ? Math.round(n * 100 / total) : 0, av = $(".es-avance");
      $(".es-avance-barra span").style.width = pct + "%";
      $(".es-avance-texto").textContent = n + " de " + total + " partes";
      av.setAttribute("aria-valuenow", n);
      $("#es-fin").hidden = n < total;
      art.classList.toggle("terminada", n >= total);
      if (n >= total) repaso();
    }

    // --- Una parte a la vez ---
    var una = d.una !== undefined ? d.una : !!a.una_parte;
    function irA(i, enfoca) {
      actual = Math.max(0, Math.min(total - 1, i));
      partes.forEach(function (p, j) { p.classList.toggle("actual", j === actual); });
      partes.forEach(function (p, j) {
        $(".es-ant", p).disabled = j === 0;
        $(".es-sig", p).textContent = j === total - 1 ? "Terminar ✓" : "Siguiente parte →";
      });
      if (enfoca && una) { var t = $("h2", partes[actual]); t.tabIndex = -1; t.focus({ preventScroll: true }); art.scrollIntoView({ block: "start" }); }
    }
    function pintaUna() {
      art.classList.toggle("una-parte", una);
      $(".es-boton-una").setAttribute("aria-pressed", una ? "true" : "false");
      if (una) { var l = leidas(), primera = 0; while (l.indexOf(primera) >= 0 && primera < total - 1) primera++; irA(primera); }
    }
    $(".es-boton-una").addEventListener("click", function () { una = !una; cambia("una", una); pintaUna(); });
    partes.forEach(function (p, i) {
      $(".es-ant", p).addEventListener("click", function () { irA(i - 1, true); });
      $(".es-sig", p).addEventListener("click", function () {
        marca(i, true);
        if (i === total - 1) { $("#es-fin").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        irA(i + 1, true);
      });
    });

    // --- Sin distracciones ---
    var enfoque = d.enfoque !== undefined ? d.enfoque : !!a.sin_distraccion;
    function pintaEnfoque() { h.classList.toggle("es-enfoque", enfoque); $(".es-boton-enfoque").setAttribute("aria-pressed", enfoque ? "true" : "false"); }
    $(".es-boton-enfoque").addEventListener("click", function () { enfoque = !enfoque; cambia("enfoque", enfoque); pintaEnfoque(); });

    // --- Ya lo leí y pregunta de repaso ---
    partes.forEach(function (p, i) {
      $(".es-leido", p).addEventListener("click", function () {
        var ya = leidas().indexOf(i) >= 0;
        marca(i, !ya);
        var q = $(".es-pregunta", p);
        if (!ya && q && a.repaso) { q.hidden = false; q.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
      });
    });

    // --- Escuchar ---
    var s = window.speechSynthesis, leyendo = null;
    function voz(lang) {
      var vs = s.getVoices(), re = lang === "en" ? /^en[-_](US|GB)/i : /^es[-_]MX/i, base = lang === "en" ? /^en/i : /^es/i;
      return vs.filter(function (v) { return re.test(v.lang); })[0] || vs.filter(function (v) { return base.test(v.lang); })[0];
    }
    function trozos(t) {
      var out = [], frases = t.replace(/\s+/g, " ").match(/[^.!?¿¡]+[.!?]*|\S+/g) || [], act = "";
      frases.forEach(function (f) { if ((act + f).length > 200) { if (act) out.push(act); act = f; } else act += f; });
      if (act.trim()) out.push(act);
      return out;
    }
    function para() {
      if (s) s.cancel();
      if (leyendo) { leyendo.classList.remove("leyendo"); var b = $(".es-escuchar", leyendo); b.textContent = "🔊 Escuchar"; b.setAttribute("aria-pressed", "false"); }
      leyendo = null;
    }
    function escucha(p) {
      if (leyendo === p) { para(); return; }
      para();
      var en = p.dataset.idioma === "en", lang = en ? "en" : "es", v = voz(lang);
      var texto = $("h2", p).textContent + ". " + $(".es-texto", p).innerText;
      var rate = en ? (a.lento ? 0.72 : 0.9) : 0.95;
      leyendo = p; p.classList.add("leyendo");
      var b = $(".es-escuchar", p); b.textContent = "⏹ Detener"; b.setAttribute("aria-pressed", "true");
      RAVoz.siFalla(b, function () { if (leyendo === p) para(); }, true);
      var lista = trozos(texto);
      lista.forEach(function (t, i) {
        var u = new SpeechSynthesisUtterance(t);
        u.lang = v ? v.lang : (en ? "en-US" : "es-MX"); if (v) u.voice = v; u.rate = rate;
        if (i === lista.length - 1) u.onend = u.onerror = function () { if (leyendo === p) para(); };
        RAVoz.lanza(u);
      });
    }
    if (!s) {
      $$(".es-escuchar").forEach(function (b) { b.disabled = true; b.textContent = "🔇 Tu navegador no puede leer en voz alta"; });
    } else {
      if (s.getVoices().length === 0 && s.addEventListener) s.addEventListener("voiceschanged", function () {});
      partes.forEach(function (p) { $(".es-escuchar", p).addEventListener("click", function () { escucha(p); }); });
      window.addEventListener("pagehide", para);
    }
    h.classList.toggle("es-grande", !!a.escuchar);
    // Ejemplos en inglés: cada uno con su 🔊 (grabación si existe; si no, voz del navegador en inglés).
    $$(".es-di").forEach(function (b) {
      b.addEventListener("click", function () {
        var txt = b.dataset.t, rate = a.lento ? 0.7 : 0.9;
        para();
        if (window.RAVoz && RAVoz.di(txt, rate, function () { dice(txt, rate); })) return;
        dice(txt, rate);
      });
    });
    function dice(txt, rate) {
      if (!s) return RAVoz.lanza();
      var v = voz("en"), u = new SpeechSynthesisUtterance(txt);
      u.lang = v ? v.lang : "en-US"; if (v) u.voice = v; u.rate = rate; s.cancel(); RAVoz.lanza(u);
    }

    // --- Traducción y resumen ---
    if (a.traduccion) $$(".es-traduccion").forEach(function (t) { t.open = true; });
    var resumen = $("#es-resumen"); if (resumen && a.resumen) resumen.open = true;

    // --- Aviso de cómo se adaptó ---
    var dif = d.dif || [], cambios = E.dificultades.filter(function (x) { return dif.indexOf(x.id) >= 0; });
    var caja = $("#es-adaptado");
    if (cambios.length) {
      caja.innerHTML = '<p>✨ <strong>Adaptada para ti:</strong> <span></span> <a href="../estudiar.html#dificultades">Cambiar</a></p>';
      $("span", caja).textContent = cambios.map(function (x) { return x.texto.toLowerCase(); }).join(", ") + ".";
      caja.hidden = false;
    }

    // --- Meta corta: 5 minutos y por dónde empezar ---
    if (a.meta_corta && leidas().length < total) {
      var l0 = leidas(), primera = 0; while (l0.indexOf(primera) >= 0) primera++;
      var meta = document.createElement("div"); meta.className = "es-meta no-leer";
      meta.innerHTML = "<p>🎯 <strong>Meta de hoy: solo 5 minutos.</strong> Empieza por la parte " + (primera + 1) + ". Si al terminar quieres seguir, adelante.</p>";
      var bm = document.createElement("button"); bm.type = "button"; bm.className = "boton chico"; bm.textContent = "Empezar ahora";
      bm.onclick = function () { if (una) irA(primera, true); else partes[primera].scrollIntoView({ behavior: "smooth", block: "start" }); meta.remove(); };
      meta.appendChild(bm);
      caja.parentNode.insertBefore(meta, caja.nextSibling);
    }

    // --- Pausas ---
    if (a.descanso) {
      var pausa = $("#es-pausa"), ms = a.descanso * 60000;
      var reloj = setTimeout(function avisa() {
        if (document.hidden) { reloj = setTimeout(avisa, 30000); return; }
        para(); pausa.hidden = false; $("#es-pausa-ok").focus();
      }, ms);
      $("#es-pausa-ok").addEventListener("click", function () { pausa.hidden = true; clearTimeout(reloj); reloj = setTimeout(function () { pausa.hidden = false; $("#es-pausa-ok").focus(); }, ms); });
    }

    // --- Repaso espaciado: al terminar se anota la fecha; si el alumno marcó "no retengo",
    // la clase le pide volver al día siguiente, a los 3 días y a la semana. ---
    function repaso() {
      var dd = lee(); dd.term = dd.term || {}; dd.rep = dd.rep || {};
      if (!dd.term[slug]) { dd.term[slug] = hoy(); dd.rep[slug] = 0; guarda(dd); }
      var caja = $("#es-fin"), nota = $(".es-repaso", caja);
      if (!a.repaso) return;
      if (!nota) { nota = document.createElement("p"); nota.className = "es-repaso"; caja.insertBefore(nota, caja.lastElementChild); }
      nota.textContent = "🔁 Para que no se te olvide, vuelve a leer el resumen y hacer la prueba mañana, en 3 días y en una semana. Te avisaremos en Estudiar cuando toque.";
    }
    if (leidas().length >= total) {
      var dd0 = lee(), dias = dd0.term && dd0.term[slug] ? Math.round((new Date(hoy()) - new Date(dd0.term[slug])) / 864e5) : 0, r = (dd0.rep || {})[slug] || 0;
      if ([1, 3, 7][r] !== undefined && dias >= [1, 3, 7][r]) { dd0.rep[slug] = r + 1; dd0.term[slug] = dd0.term[slug]; guarda(dd0); if (resumen) resumen.open = true; }
    }

    pinta(); pintaUna(); pintaEnfoque();

    // Mi perfil → «Continuar aprendiendo»: recuerda la última clase y #sigue abre la primera parte sin leer.
    cambia("ult", slug);
    if (location.hash === "#sigue") {
      var ya = leidas(), falta = 0; while (falta < total - 1 && ya.indexOf(falta) >= 0) falta++;
      irA(falta, false);
      var ts = $("h2", partes[falta]); if (ts) { ts.tabIndex = -1; ts.focus({ preventScroll: true }); }
      setTimeout(function () { partes[falta].scrollIntoView({ block: "start" }); }, 60);
    }
  }
})();
