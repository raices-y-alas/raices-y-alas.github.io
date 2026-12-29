// Cuentos interactivos en inglés (cuentos.html). Datos en window.CUENTOS (build.py, contenido/cuentos.yaml).
// El alumno elige qué pasa en cada escena, oye el texto (voz del navegador en inglés o grabación de RAVoz
// para palabras sueltas), toca las palabras marcadas para ver su significado y busca todos los finales.
// Se guarda solo en el teléfono: ra-cuentos {slug: {f: [finales encontrados], q: mejor resultado}} y ra-cuentos-aj {trad, lento}.
(function () {
  var C = window.CUENTOS || [], porSlug = {};
  C.forEach(function (c) { porSlug[c.slug] = c; });
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function lee(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function guarda(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function dosD(n) { return n < 10 ? "0" + n : "" + n; }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }

  var P = lee("ra-cuentos", {}), AJ = lee("ra-cuentos-aj", { trad: false, lento: false });
  var FINAL = { bueno: ["🌟", "Gran final"], regular: ["🙂", "Buen final"], sorpresa: ["🎲", "Final sorpresa"] };
  var inicio = $("#cu-inicio"), lector = $("#cu-lector"), globo = $("#cu-globo");
  var cuento = null, camino = [];

  // ---------- Lista ----------
  function pintaLista() {
    $$(".cu-tarjeta").forEach(function (a) {
      var c = porSlug[a.dataset.slug], p = P[c.slug] || {}, n = (p.f || []).length, s = $(".cu-avance", a);
      s.textContent = n ? (n === c.finales ? "✓ Encontraste los " + c.finales + " finales" : n + " de " + c.finales + " finales encontrados") : c.finales + " finales por descubrir";
      a.classList.toggle("cu-completo", n === c.finales);
    });
  }
  $$(".cu-chip").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".cu-chip").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      $$(".cu-bloque").forEach(function (s) { s.hidden = !!b.dataset.nivel && s.dataset.nivel !== b.dataset.nivel; });
    });
  });

  // ---------- Voz ----------
  var s = window.speechSynthesis, sonando = null;
  function voz() {
    if (!s) return null;
    var vs = s.getVoices();
    return vs.filter(function (v) { return /^en[-_](US|GB)/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0];
  }
  if (s && s.getVoices().length === 0 && s.addEventListener) s.addEventListener("voiceschanged", function () {});
  function rate() { return AJ.lento ? 0.72 : 0.92; }
  function calla() {
    if (window.RAVoz) RAVoz.para(); else if (s) s.cancel();
    $$(".cu-frase.leyendo").forEach(function (f) { f.classList.remove("leyendo"); });
    var b = $(".cu-escuchar"); if (b) { b.textContent = "🔊 Escuchar"; b.setAttribute("aria-pressed", "false"); }
    sonando = null;
  }
  function di(texto, alTerminar, alEmpezar) {
    if (!s) return RAVoz.lanza();
    var v = voz(), u = new SpeechSynthesisUtterance(texto);
    u.lang = v ? v.lang : "en-US"; if (v) u.voice = v; u.rate = rate();
    if (alEmpezar) u.onstart = alEmpezar;
    if (alTerminar) u.onend = u.onerror = alTerminar;
    RAVoz.lanza(u);
  }
  function palabra(t) {
    calla();
    if (window.RAVoz && RAVoz.di(t, rate(), function () { di(t); })) return;
    di(t);
  }
  // Lee las frases de la escena una por una y marca la que va sonando.
  function leeEscena() {
    if (sonando) { calla(); return; }
    if (!s) return RAVoz.lanza();
    calla();
    var frases = $$(".cu-escena .cu-frase"); if (!frases.length) return;
    var id = sonando = {};
    var b = $(".cu-escuchar"); b.textContent = "⏹ Detener"; b.setAttribute("aria-pressed", "true");
    RAVoz.siFalla(b, function () { if (sonando === id) calla(); }, true);
    frases.forEach(function (f, i) {
      di(f.textContent, function () {
        if (sonando !== id) return;
        f.classList.remove("leyendo");
        if (i === frases.length - 1) calla();
      }, function () {
        if (sonando !== id) return;
        $$(".cu-frase.leyendo").forEach(function (x) { x.classList.remove("leyendo"); });
        f.classList.add("leyendo");
      });
    });
  }
  function leeFrase(f) {
    calla();
    f.classList.add("leyendo");
    di(f.textContent, function () { f.classList.remove("leyendo"); });
  }

  // ---------- Texto con vocabulario marcado ----------
  function marca(texto, vocab) {
    var terminos = vocab.map(function (v) { return v[0]; }).sort(function (a, b) { return b.length - a.length; });
    var re = terminos.length ? new RegExp("\\b(" + terminos.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(?:e?s)?\\b", "gi") : null;
    var mapa = {}; vocab.forEach(function (v) { mapa[v[0].toLowerCase()] = v; });
    var frases = texto.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["”»]?\s*|[^.!?]+$/g) || [texto];
    return frases.map(function (f) {
      var h = esc(f.trim());
      if (re) h = h.replace(re, function (m, base) {
        var v = mapa[base.toLowerCase()];
        return '<button type="button" class="cu-palabra" data-en="' + esc(v[0]) + '" data-es="' + esc(v[1]) + '">' + m + "</button>";
      });
      return '<span class="cu-frase">' + h + "</span>";
    }).join(" ");
  }

  function cierraGlobo() { globo.hidden = true; }
  function abreGlobo(b) {
    globo.innerHTML = '<p><strong lang="en">' + esc(b.dataset.en) + '</strong> <button type="button" class="cu-globo-oir" aria-label="Escuchar ' + esc(b.dataset.en) + '">🔊</button></p><p>' + esc(b.dataset.es) + "</p>";
    globo.hidden = false;
    var r = b.getBoundingClientRect(), ancho = globo.offsetWidth;
    var x = Math.max(8, Math.min(window.innerWidth - ancho - 8, r.left + r.width / 2 - ancho / 2));
    globo.style.left = (x + window.scrollX) + "px";
    globo.style.top = (r.bottom + window.scrollY + 6) + "px";
    $(".cu-globo-oir", globo).addEventListener("click", function () { palabra(b.dataset.en); });
    palabra(b.dataset.en);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".cu-palabra");
    if (b) { e.stopPropagation(); abreGlobo(b); return; }
    if (!globo.hidden && !globo.contains(e.target)) cierraGlobo();
    var f = e.target.closest && e.target.closest(".cu-escena .cu-frase");
    if (f) leeFrase(f);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cierraGlobo(); });

  // ---------- Lector ----------
  function abre(slug) {
    cuento = porSlug[slug];
    if (!cuento) { cierra(); return; }
    camino = [cuento.inicio];
    inicio.hidden = true; lector.hidden = false;
    document.title = cuento.titulo + " · Cuentos en inglés";
    pinta();
    window.scrollTo(0, 0);
  }
  function cierra() {
    calla(); cierraGlobo();
    cuento = null; lector.hidden = true; lector.innerHTML = ""; inicio.hidden = false;
    document.title = document.title.replace(/^.* · Cuentos en inglés/, "Cuentos en inglés");
    pintaLista();
  }

  function pinta() {
    calla(); cierraGlobo();
    var c = cuento, id = camino[camino.length - 1], e = c.escenas[id], esFinal = !!e.f;
    var p = P[c.slug] = P[c.slug] || { f: [] };
    if (esFinal && p.f.indexOf(id) < 0) { p.f.push(id); guarda("ra-cuentos", P); }
    var finales = Object.keys(c.escenas).filter(function (k) { return c.escenas[k].f; });
    var pasos = camino.map(function (x, i) { return '<span class="' + (i === camino.length - 1 ? "act" : "") + '"></span>'; }).join("");

    var h = '<a class="cu-volver" href="#">← Todos los cuentos</a>' +
      '<p class="cu-meta"><span class="cu-nivel">' + esc(c.nivel) + "</span> " + esc(c.curso) + (c.cap ? " · Capítulo " + c.cap + " del libro" : "") + "</p>" +
      '<h1 lang="en">' + esc(c.titulo) + '</h1><p class="cu-sub">' + esc(c.titulo_es) + "</p>" +
      '<div class="cu-herr">' +
      '<button type="button" class="cu-escuchar" aria-pressed="false"' + (s ? "" : " disabled") + ">" + (s ? "🔊 Escuchar" : "🔇 Sin voz en este navegador") + "</button>" +
      '<button type="button" class="cu-lento" aria-pressed="' + !!AJ.lento + '">🐢 Lento</button>' +
      '<button type="button" class="cu-trad" aria-pressed="' + !!AJ.trad + '">🇲🇽 Traducción</button></div>' +
      '<div class="cu-pasos" aria-hidden="true">' + pasos + "</div>" +
      '<section class="cu-escena' + (esFinal ? " cu-es-final cu-f-" + e.f : "") + '" aria-live="polite">';
    if (esFinal) h += '<p class="cu-final-etq">' + FINAL[e.f][0] + " " + FINAL[e.f][1] + '</p><h2 lang="en">' + esc(e.ti) + "</h2>";
    h += '<p class="cu-texto" lang="en">' + marca(e.t, c.vocab) + "</p>" +
      '<p class="cu-es"' + (AJ.trad ? "" : " hidden") + ">" + esc(e.es) + "</p>" +
      '<p class="cu-tip">Toca una frase para oírla o una palabra marcada para ver qué significa.</p>';
    if (!esFinal) {
      h += '<h2 class="cu-pregunta"><span lang="en">What happens next?</span> <small>¿Qué pasa ahora?</small></h2><div class="cu-opciones">' +
        e.o.map(function (o, i) {
          return '<button type="button" class="cu-op" data-ir="' + esc(o[1]) + '"><b>' + "ABCD"[i] + '</b><span><strong lang="en">' + esc(o[0]) + "</strong>" +
            (o[2] ? '<small class="cu-op-es"' + (AJ.trad ? "" : " hidden") + ">" + esc(o[2]) + "</small>" : "") + "</span></button>";
        }).join("") + "</div>";
    }
    if (camino.length > 1) h += '<button type="button" class="cu-atras">↩ Regresar un paso</button>';
    h += "</section>";

    if (esFinal) {
      h += '<section class="cu-caja cu-finales"><h2>Finales encontrados: ' + p.f.length + " de " + finales.length + "</h2><ul>" +
        finales.map(function (k) {
          var f = c.escenas[k], ya = p.f.indexOf(k) >= 0;
          return "<li class=\"" + (ya ? "ya" : "") + "\">" + (ya ? FINAL[f.f][0] + ' <span lang="en">' + esc(f.ti) + "</span>" : "❔ Sin descubrir") + "</li>";
        }).join("") + "</ul>" +
        (p.f.length < finales.length ? "<p>Vuelve a empezar y elige otro camino para encontrar los demás.</p>" : "<p>🎉 ¡Encontraste todos los finales de este cuento!</p>") +
        '<button type="button" class="boton cu-otra">🔁 Empezar de nuevo</button></section>';
      h += '<section class="cu-caja cu-comprension"><h2>¿Entendiste el cuento?</h2><p class="cu-nota">Tres preguntas sobre el principio de la historia. Sin reloj y sin calificación.</p>' +
        c.preguntas.map(function (q, i) {
          return '<div class="cu-q" data-c="' + q.c + '"><p><strong lang="en">' + (i + 1) + ". " + esc(q.p) + '</strong></p><div class="cu-q-ops">' +
            q.o.map(function (o, j) { return '<button type="button" class="cu-q-op" data-i="' + j + '" lang="en">' + "abcd"[j] + ") " + esc(o) + "</button>"; }).join("") +
            '</div><p class="cu-q-expl" hidden>' + esc(q.e) + "</p></div>";
        }).join("") + '<p class="cu-q-total" aria-live="polite"></p></section>';
      h += '<section class="cu-caja cu-vocab"><h2>Vocabulario del cuento</h2><ul>' +
        c.vocab.map(function (v) {
          return '<li><button type="button" class="cu-oir" data-t="' + esc(v[0]) + '" aria-label="Escuchar ' + esc(v[0]) + '">🔊</button><strong lang="en">' + esc(v[0]) + "</strong><span>" + esc(v[1]) + "</span></li>";
        }).join("") + "</ul></section>";
      var otros = C.filter(function (x) { return x.nivel === c.nivel && x.slug !== c.slug; });
      var sig = otros[0] || C[(C.indexOf(c) + 1) % C.length];
      h += '<section class="cu-caja cu-sigue"><h2>Sigue practicando</h2><div class="cu-enlaces">' +
        (c.leccion ? '<a href="estudiar/' + esc(c.leccion) + '.html"><strong>🧠 Estudia el capítulo ' + c.cap + "</strong><small>La clase del libro en partes cortas</small></a>" : "") +
        (c.cap ? '<a href="juegos.html#memorama" data-cap="' + c.cap + '"><strong>🃏 Memorama del capítulo ' + c.cap + "</strong><small>Con el vocabulario del libro</small></a>" +
          '<a href="juegos.html#dictado" data-cap="' + c.cap + '"><strong>🎧 Dictado del capítulo ' + c.cap + "</strong><small>Escucha y escribe</small></a>" : "") +
        (sig ? '<a href="#' + esc(sig.slug) + '"><strong>' + sig.emoji + " Otro cuento: <span lang=\"en\">" + esc(sig.titulo) + "</span></strong><small>Nivel " + esc(sig.nivel) + "</small></a>" : "") +
        "</div></section>";
    }
    lector.innerHTML = h;
    var t = $(".cu-escena", lector);
    if (camino.length > 1 && t) t.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  lector.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : e.target.parentNode;
    var op = t.closest(".cu-op");
    if (op) { camino.push(op.dataset.ir); pinta(); return; }
    if (t.closest(".cu-atras")) { camino.pop(); pinta(); return; }
    if (t.closest(".cu-otra")) { camino = [cuento.inicio]; pinta(); window.scrollTo(0, 0); return; }
    if (t.closest(".cu-escuchar")) { leeEscena(); return; }
    if (t.closest(".cu-volver")) { e.preventDefault(); history.pushState(null, "", location.pathname); cierra(); return; }
    var b = t.closest(".cu-lento");
    if (b) { AJ.lento = !AJ.lento; b.setAttribute("aria-pressed", AJ.lento); guarda("ra-cuentos-aj", AJ); return; }
    b = t.closest(".cu-trad");
    if (b) {
      AJ.trad = !AJ.trad; b.setAttribute("aria-pressed", AJ.trad); guarda("ra-cuentos-aj", AJ);
      $$(".cu-es, .cu-op-es", lector).forEach(function (x) { x.hidden = !AJ.trad; });
      return;
    }
    b = t.closest(".cu-oir");
    if (b) { palabra(b.dataset.t); return; }
    var a = t.closest("a[data-cap]");
    if (a) { try { localStorage.setItem("ra-capitulo", JSON.stringify({ n: +a.dataset.cap, d: hoy() })); } catch (x) {} return; }
    var q = t.closest(".cu-q-op");
    if (q) {
      var caja = q.closest(".cu-q");
      if (caja.dataset.r) return;
      var bien = +q.dataset.i === +caja.dataset.c, ops = $$(".cu-q-op", caja);
      caja.dataset.r = bien ? "1" : "0";
      q.classList.add(bien ? "ok" : "mal");
      if (!bien) ops[+caja.dataset.c].classList.add("ok");
      ops.forEach(function (o) { o.disabled = true; });
      $(".cu-q-expl", caja).hidden = false;
      var todas = $$(".cu-q", lector), hechas = todas.filter(function (x) { return x.dataset.r; });
      if (hechas.length === todas.length) {
        var n = hechas.filter(function (x) { return x.dataset.r === "1"; }).length, p = P[cuento.slug];
        p.q = Math.max(p.q || 0, n); guarda("ra-cuentos", P);
        $(".cu-q-total", lector).textContent = (n === todas.length ? "🎉 " : "") + "Tuviste " + n + " de " + todas.length + " bien." + (n < todas.length ? " Vuelve a leer el principio del cuento y fíjate en los detalles." : " ¡Muy bien!");
      }
    }
  });

  function ruta() {
    var slug = decodeURIComponent(location.hash.slice(1));
    if (slug && porSlug[slug]) abre(slug); else if (cuento) cierra();
  }
  window.addEventListener("hashchange", ruta);
  window.addEventListener("popstate", ruta);
  window.addEventListener("pagehide", calla);
  pintaLista();
  ruta();
})();
