// Muro de pronunciación (#muro): el alumno escucha una frase modelo, graba su voz y la compara.
// Cada frase es un ladrillo del muro y se pinta según su mejor calificación.
// Frases: las oraciones de cada capítulo del libro de inglés (D.libro) y los "sonidos difíciles" de
// contenido/muro.yaml (D.muro). La calificación sale del reconocimiento de voz del navegador
// (palabra por palabra); la grabación (MediaRecorder) deja oír la voz propia junto al modelo.
// Si el navegador no reconoce voz, el alumno se califica solo después de comparar.
// Sin micrófono (RAVoz.sinMic): lee la frase, la oculta y la escribe; eso se guarda aparte y no cuenta como pronunciación.
// Lo que logra se guarda solo en el teléfono (ra-muro {v: {clave: mejor % hablando}, e: {clave: mejor % escribiendo}}).
// juegos.js llama a RAJuegosMuro con sus herramientas, igual que a RAJuegosArcade.
window.RAJuegosMuro = function (H) {
  var D = H.D, el = H.el, panel = H.panel, lee = H.lee, guarda = H.guarda;
  var LIBRO = D.libro || [], SONIDOS = D.muro || [];
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var MR = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var vista = { fuente: "libro" };
  var sesion = null, audioYo = null, urlYo = null;

  function dosD(n) { return ("0" + n).slice(-2); }
  function hoyClave() { var d = new Date(); return d.getFullYear() + "-" + dosD(d.getMonth() + 1) + "-" + dosD(d.getDate()); }
  function capHoy() { var c = lee("capitulo", null); return c && c.d === hoyClave() ? c.n : null; }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  function datos() { var d = lee("muro", null); if (!d || !d.v) d = { v: {} }; return d; }
  function mejor(k) { return datos().v[k]; }
  function anota(k, pct) { var d = datos(); if (d.v[k] == null || pct > d.v[k]) d.v[k] = pct; guarda("muro", d); }
  function escrita(k) { return (datos().e || {})[k]; }
  function anotaEsc(k, pct) { var d = datos(); d.e = d.e || {}; if (d.e[k] == null || pct > d.e[k]) d.e[k] = pct; guarda("muro", d); }
  function lista2(k) { return estrellas(mejor(k)) >= 2 || estrellas(escrita(k)) >= 2; } // practicada, hablando o escribiendo
  function estrellas(p) { return p == null ? 0 : p >= 90 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0; }
  function textoEstrellas(p) { var e = estrellas(p); return "★★★".slice(0, e) + "☆☆☆".slice(0, 3 - e); }

  // ---------- Conjuntos de frases ----------
  function conjuntoLibro(n) {
    var c = null; LIBRO.forEach(function (x) { if (x.n === n) c = x; });
    if (!c) return null;
    return { id: "cap-" + n, titulo: "Capítulo " + n + " · " + c.titulo, sub: c.curso + " · " + c.nivel + (c.tema ? " · " + c.tema : ""),
      frases: (c.oraciones || []).map(function (o, i) { return { en: o[0], nota: o[1], k: "L" + n + ":" + i }; }), cap: n };
  }
  function conjuntoSonido(id) {
    var s = null; SONIDOS.forEach(function (x) { if (x.id === id) s = x; });
    if (!s) return null;
    return { id: s.id, titulo: s.emoji + " " + s.titulo, sub: "Sonidos difíciles · " + s.nivel, ayuda: s.ayuda, ojo: s.ojo,
      frases: (s.frases || []).map(function (f, i) { return { en: f[0], es: f[1], k: "S" + s.id + ":" + i }; }) };
  }
  function conjunto(id) { var m = /^cap-(\d+)$/.exec(id || ""); return m ? conjuntoLibro(+m[1]) : conjuntoSonido(id); }
  function avance(cj) {
    var hechas = 0, suma = 0, con = 0, esc = 0;
    cj.frases.forEach(function (f) { var p = mejor(f.k); var w = escrita(f.k); if (p != null || w != null) { con++; suma += Math.max(p || 0, p == null || estrellas(p) < 2 ? w || 0 : 0); } if (lista2(f.k)) { hechas++; if (estrellas(p) < 2) esc++; } });
    return { hechas: hechas, total: cj.frases.length, con: con, esc: esc, prom: con ? Math.round(suma / con) : 0 };
  }

  // ---------- Voz modelo ----------
  var vozIng = null;
  function buscaVoz() { if (!window.speechSynthesis) return; var vs = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); }); vozIng = vs.filter(function (v) { return /en[-_]US/i.test(v.lang); })[0] || vs[0] || null; }
  if (window.speechSynthesis) { buscaVoz(); if (speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", buscaVoz); }
  function clave(t) { return String(t || "").trim().toLowerCase().replace(/[.!?,;:]+$/, "").replace(/\s+/g, " "); }
  function callaTodo() {
    if (window.RAVoz) RAVoz.para();
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (audioYo) { try { audioYo.pause(); } catch (e) {} }
  }
  // Toca el modelo (grabación de una persona si existe, si no la voz del navegador) y avisa al terminar.
  function modelo(texto, lento, alTerminar) {
    callaTodo();
    var hecho = false, fin = function () { if (!hecho) { hecho = true; if (alTerminar) alTerminar(); } };
    var f = (window.AUDIOS || {})[clave(texto)];
    function tts() {
      if (!window.speechSynthesis) { RAVoz.lanza(); return fin(); }
      var u = new SpeechSynthesisUtterance(texto); u.lang = "en-US"; if (vozIng) u.voice = vozIng;
      u.rate = lento ? 0.6 : 0.9; u.onend = fin; u.onerror = fin; RAVoz.lanza(u);
    }
    if (f) {
      var a = new Audio(f); a.playbackRate = lento ? 0.7 : 1; a.preservesPitch = true; a.webkitPreservesPitch = true;
      a.onended = fin; a.onerror = tts; var p = a.play(); if (p && p.catch) p.catch(tts);
    } else tts();
  }
  function tuVoz(alTerminar) {
    if (!urlYo) { if (alTerminar) alTerminar(); return; }
    callaTodo();
    audioYo = new Audio(urlYo); audioYo.onended = function () { if (alTerminar) alTerminar(); };
    var p = audioYo.play(); if (p && p.catch) p.catch(function () {});
  }

  // ---------- Comparación palabra por palabra ----------
  var NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  var DEC = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  function numPalabras(n) { n = +n; if (n < 20) return NUM[n]; if (n < 100) return DEC[Math.floor(n / 10)] + (n % 10 ? " " + NUM[n % 10] : ""); return String(n); }
  var IGUAL = { too: "to", two: "to", four: "for", their: "there", theyre: "there", its: "it is", ok: "okay", mr: "mister", mrs: "missus", hi: "hi", cents: "cents" };
  function palabras(t) {
    t = String(t || "").toLowerCase().replace(/[’`´]/g, "'");
    t = t.replace(/\bwon't\b/g, "will not").replace(/\bcan't\b/g, "can not").replace(/\bcannot\b/g, "can not").replace(/n't\b/g, " not")
      .replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/'ve\b/g, " have").replace(/'ll\b/g, " will").replace(/'d\b/g, " would")
      .replace(/\b(it|he|she|that|there|what|who|where|how|here)'s\b/g, "$1 is").replace(/'s\b/g, "s");
    t = t.replace(/\b\d{1,2}\b/g, numPalabras).replace(/-/g, " ").replace(/[^a-z' ]/g, " ").replace(/'/g, "");
    return t.split(/\s+/).filter(Boolean);
  }
  function canon(w) { return IGUAL[w] || w; }
  // Alinea las palabras de la frase con lo que se oyó (subsecuencia común más larga) y marca cuáles se dijeron.
  function compara(meta, oido) {
    var a = meta.map(canon), b = oido.map(canon), n = a.length, m = b.length, L = [];
    for (var i = 0; i <= n; i++) { L.push([]); for (var j = 0; j <= m; j++) L[i].push(0); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var ok = meta.map(function () { return false; }); i = 0; j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { ok[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    var bien = ok.filter(Boolean).length, extra = Math.max(0, m - bien);
    // Las palabras de más (lo que no venía en la frase) restan un poco.
    var pct = n ? Math.round(Math.max(0, bien - extra * 0.25) / n * 100) : 0;
    return { ok: ok, pct: Math.max(0, Math.min(100, pct)) };
  }
  function califica(frase, alternativas) {
    var meta = palabras(frase), mej = null;
    alternativas.forEach(function (t) { var r = compara(meta, palabras(t)); r.oido = t; if (!mej || r.pct > mej.pct) mej = r; });
    return { meta: meta, r: mej };
  }

  // ---------- Grabar y reconocer ----------
  // soloReco: en algunos Android el micrófono no se deja usar para grabar y reconocer a la vez;
  // entonces se reconoce primero y la grabación para oírse se hace con un botón aparte.
  function escucha(op) {
    var res = { alts: [], blob: null, error: null }, rec = null, mr = null, trozos = [], pend = 0, acabo = false, tope = null;
    function fin() { if (--pend > 0 || acabo) return; acabo = true; clearTimeout(tope); op.alFinal(res); }
    function para() { if (rec) { try { rec.stop(); } catch (e) {} } if (mr && mr.state === "recording") mr.stop(); }
    function reconoce() {
      if (!SR || !op.reco) return;
      pend++;
      rec = new SR(); rec.lang = "en-US"; rec.maxAlternatives = 5; rec.interimResults = false; rec.continuous = false;
      rec.onresult = function (e) { for (var i = 0; i < e.results.length; i++) for (var k = 0; k < e.results[i].length; k++) res.alts.push(e.results[i][k].transcript); };
      rec.onerror = function (e) { res.error = e.error; };
      rec.onend = function () { if (mr && mr.state === "recording") setTimeout(function () { if (mr.state === "recording") mr.stop(); }, 250); fin(); };
      try { rec.start(); } catch (e) { res.error = "start"; fin(); }
    }
    pend++;
    if (MR && op.graba) {
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) {
        try { mr = new MediaRecorder(s); } catch (e) { s.getTracks().forEach(function (t) { t.stop(); }); reconoce(); fin(); return; }
        mr.ondataavailable = function (e) { if (e.data && e.data.size) trozos.push(e.data); };
        mr.onstop = function () { s.getTracks().forEach(function (t) { t.stop(); }); if (trozos.length) res.blob = new Blob(trozos, { type: mr.mimeType || "audio/webm" }); fin(); };
        mr.start(); reconoce();
        tope = setTimeout(para, op.max || 12000);
      }).catch(function (e) { res.error = e && e.name === "NotAllowedError" ? "not-allowed" : "audio-capture"; if (res.error !== "not-allowed") reconoce(); fin(); });
    } else { reconoce(); fin(); tope = setTimeout(para, op.max || 12000); }
    return { para: para };
  }

  // ---------- Pantallas ----------
  function muro(arg) {
    callaTodo();
    if (arg && conjunto(arg)) return pared(conjunto(arg));
    H.cabecera("Muro de pronunciación", "Escucha la frase modelo, grábate y compara. Cada frase es un ladrillo: píntalo de verde.");
    var c = el("div", "mpron"); panel.appendChild(c);
    if (!SR) c.appendChild(el("p", "aviso", "Tu navegador no califica la pronunciación. Igual puedes grabarte y compararte con el modelo, o practicar escribiendo. Para la calificación automática, ábrelo en Google Chrome."));
    else c.appendChild(RAVoz.notaMic());
    var tabs = el("div", "chips");
    [["libro", "📖 Libro de inglés"], ["sonidos", "👅 Sonidos difíciles"]].forEach(function (t) {
      tabs.appendChild(boton(t[1], "chip" + (vista.fuente === t[0] ? " activo" : ""), function () { vista.fuente = t[0]; muro(); }));
    });
    c.appendChild(tabs);
    var total = 0, verdes = 0;
    var todos = LIBRO.map(function (x) { return conjuntoLibro(x.n); }).concat(SONIDOS.map(function (s) { return conjuntoSonido(s.id); }));
    todos.forEach(function (cj) { var a = avance(cj); total += a.total; verdes += a.hechas; });
    c.appendChild(el("p", "muro-resumen", "🧱 Llevas " + verdes + " de " + total + " ladrillos con ★★ o más."));
    if (vista.fuente === "libro") {
      var hoy = capHoy();
      if (hoy && conjuntoLibro(hoy)) { var a0 = el("a", "muro-hoy", "📖 Capítulo de hoy: " + conjuntoLibro(hoy).titulo + " →"); a0.href = "#muro/cap-" + hoy; c.appendChild(a0); }
      var grupos = [], porCurso = {};
      LIBRO.forEach(function (x) { var g = x.curso + " · " + x.nivel; if (!porCurso[g]) { porCurso[g] = []; grupos.push(g); } porCurso[g].push(x); });
      grupos.forEach(function (g) {
        c.appendChild(el("p", "papa-etiqueta", g));
        var lista = el("div", "muro-lista"); c.appendChild(lista);
        porCurso[g].forEach(function (x) { lista.appendChild(tarjeta(conjuntoLibro(x.n), "Cap. " + x.n, x.titulo)); });
      });
    } else {
      c.appendChild(el("p", "nota-reco", "Los sonidos que más trabajo cuestan cuando hablas español. Cada grupo trae cómo se hace el sonido y 8 frases."));
      var lista = el("div", "muro-lista"); c.appendChild(lista);
      SONIDOS.forEach(function (s) { lista.appendChild(tarjeta(conjuntoSonido(s.id), s.emoji, s.titulo + " · " + s.nivel)); });
    }
  }
  function tarjeta(cj, ico, nombre) {
    var a = el("a", "muro-tarjeta"); a.href = "#muro/" + cj.id;
    var av = avance(cj);
    a.appendChild(el("span", "muro-t-ico", ico));
    var t = el("span", "muro-t-txt"); t.appendChild(el("strong", null, nombre));
    var barra = el("span", "muro-mini");
    cj.frases.forEach(function (f) { barra.appendChild(el("i", claseDe(f.k))); });
    t.appendChild(barra); a.appendChild(t);
    a.appendChild(el("span", "muro-t-num", av.hechas + "/" + av.total));
    return a;
  }

  function claseDe(k) { var p = mejor(k), w = escrita(k); return w != null && estrellas(w) > estrellas(p) ? "ew" : p == null ? "ex" : "e" + estrellas(p); }
  // El muro de un conjunto: un ladrillo por frase.
  function pared(cj) {
    callaTodo();
    H.cabecera(cj.titulo, cj.sub);
    var v = panel.querySelector(".volver"); if (v) { v.textContent = "← Muro de pronunciación"; v.className = "volver-muro"; v.href = "#muro"; }
    var c = el("div", "mpron"); panel.appendChild(c);
    if (cj.ayuda) { var ay = el("div", "muro-ayuda"); ay.appendChild(el("strong", null, "Cómo se hace: ")); ay.appendChild(document.createTextNode(cj.ayuda)); c.appendChild(ay); }
    var pared = el("div", "muro-pared"); c.appendChild(pared);
    var fila = null;
    cj.frases.forEach(function (f, i) {
      if (i % 2 === 0) { fila = el("div", "muro-fila"); pared.appendChild(fila); }
      var p = mejor(f.k), w = escrita(f.k), cl0 = claseDe(f.k), b = el("button", "muro-ladrillo " + cl0);
      b.type = "button";
      b.appendChild(el("span", "muro-l-txt", f.en));
      b.appendChild(el("span", "muro-l-pie", cl0 === "ew" ? "✍️ Escrita " + w + " %" : p == null ? "Sin intentar" : textoEstrellas(p) + " " + p + " %"));
      b.onclick = function () { practica(cj, i); };
      fila.appendChild(b);
    });
    var av = avance(cj);
    c.appendChild(el("p", "muro-resumen", av.hechas === av.total ? "🎉 ¡Muro completo! Todas las frases con ★★ o más." : "Ladrillos listos: " + av.hechas + " de " + av.total + ". Toca uno para practicarlo."));
    var fil = el("div", "fila-botones"); c.appendChild(fil);
    var pend = 0; for (var i = 0; i < cj.frases.length; i++) if (!lista2(cj.frases[i].k)) { pend = i; break; }
    fil.appendChild(boton(av.con ? "▶ Seguir practicando" : "▶ Empezar", "boton", function () { practica(cj, pend); }));
    if (av.con) fil.appendChild(boton("📋 Terminar y ver constancia", "boton-claro", function () { termina(cj); }));
    var cl = el("div", "muro-claves");
    [["x", "Sin intentar"], ["0", "Menos de 50 %"], ["1", "★ 50 %"], ["2", "★★ 70 %"], ["3", "★★★ 90 %"], ["w", "✍️ Escrita"]].forEach(function (k) { var s = el("span"); s.appendChild(el("i", "e" + k[0])); s.appendChild(document.createTextNode(k[1])); cl.appendChild(s); });
    c.appendChild(cl);
  }

  // Marca en la frase las letras del sonido que se practica (ojo: "th", "ed$" = al final, "^h" = al inicio).
  function frasePintada(texto, ojo) {
    var p = el("p", "frase muro-frase");
    if (!ojo) { p.textContent = texto; return p; }
    var partes = ojo.split("|").map(function (o) {
      var ini = o.charAt(0) === "^", fin = o.slice(-1) === "$"; o = o.replace(/^\^|\$$/g, "");
      return (ini ? "\\b" : "") + o + (fin ? "\\b" : "");
    });
    var re = new RegExp("(" + partes.join("|") + ")", "gi"), ult = 0, m;
    while ((m = re.exec(texto))) {
      if (m.index > ult) p.appendChild(document.createTextNode(texto.slice(ult, m.index)));
      p.appendChild(el("mark", "muro-ojo", m[0])); ult = m.index + m[0].length;
      if (!m[0].length) re.lastIndex++;
    }
    if (ult < texto.length) p.appendChild(document.createTextNode(texto.slice(ult)));
    return p;
  }

  function practica(cj, i, aviso) {
    callaTodo();
    if (urlYo) { URL.revokeObjectURL(urlYo); urlYo = null; }
    var f = cj.frases[i];
    H.cabecera(cj.titulo, null);
    var v = panel.querySelector(".volver"); if (v) { v.textContent = "← Al muro"; v.className = "volver-muro"; v.href = "#muro/" + cj.id; v.onclick = function (e) { e.preventDefault(); if (location.hash === "#muro/" + cj.id) pared(cj); else location.hash = "muro/" + cj.id; }; }
    var c = el("div", "mpron muro-practica"); panel.appendChild(c);
    c.appendChild(el("p", "quiz-avance", "Frase " + (i + 1) + " de " + cj.frases.length + (mejor(f.k) != null ? " · Tu mejor: " + textoEstrellas(mejor(f.k)) + " " + mejor(f.k) + " %" : "")));
    c.appendChild(frasePintada(f.en, cj.ojo));
    if (f.es) { var tr = el("details", "muro-trad"); tr.appendChild(el("summary", null, "Ver en español")); tr.appendChild(el("p", null, f.es)); c.appendChild(tr); }
    if (f.nota) c.appendChild(el("p", "nota-reco muro-nota", f.nota));
    if (cj.ayuda) { var ay = el("details", "muro-trad"); ay.appendChild(el("summary", null, "¿Cómo se hace el sonido?")); ay.appendChild(el("p", null, cj.ayuda)); c.appendChild(ay); }

    var paso1 = el("div", "muro-paso"); c.appendChild(paso1);
    paso1.appendChild(el("p", "papa-etiqueta", "1. Escucha el modelo"));
    var f1 = el("div", "fila-botones"); paso1.appendChild(f1);
    f1.appendChild(boton("🔊 Escuchar", "boton-claro", function () { modelo(f.en, false); }));
    f1.appendChild(boton("🐢 Lento", "boton-claro", function () { modelo(f.en, true); }));

    var paso2 = el("div", "muro-paso"); c.appendChild(paso2);
    var escribo = RAVoz.prefiereEscribir() || (!SR && !MR);
    paso2.appendChild(el("p", "papa-etiqueta", escribo ? "2. Dila en voz alta y escríbela" : "2. Grábate diciéndola"));
    var soloReco = lee("muro-solo-reco", false);
    var mic = boton("🎤", "muro-mic", null); mic.setAttribute("aria-label", "Grabar");
    var estado = el("p", "muro-estado", SR ? "Toca el micrófono y di la frase completa." : MR ? "Toca para grabar y otra vez para parar." : "Tu navegador no deja usar el micrófono. Escucha el modelo y repítelo en voz alta.");
    if (!escribo) { paso2.appendChild(mic); paso2.appendChild(estado); }
    else {
      if (aviso) paso2.appendChild(el("p", "aviso", aviso));
      var original = c.querySelector(".muro-frase"), fe = el("form", "escribe"), inp = el("input"); original.hidden = true;
      inp.type = "text"; inp.lang = "en"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocorrect", "off"); inp.setAttribute("autocapitalize", "none"); inp.placeholder = "Escribe la frase"; inp.setAttribute("aria-label", "Escribe la frase en inglés");
      var rv = el("button", "boton", "Revisar"); rv.type = "submit"; fe.appendChild(inp); fe.appendChild(rv);
      paso2.appendChild(RAVoz.tapa(f.en, fe, "Léela en voz alta, ocúltala y escríbela de memoria.")); paso2.appendChild(fe);
      fe.onsubmit = function (e) { e.preventDefault(); if (inp.value.trim()) { res.innerHTML = ""; resultado(califica(f.en, [inp.value]), true); } };
    }
    var extra = el("div", "fila-botones"); paso2.appendChild(extra);
    if (SR || MR) extra.appendChild(boton(escribo ? "🎤 Usar el micrófono" : "✍️ Hacerlo sin micrófono", "boton-claro chico voz-cambia", function () { if (activa) activa.para(); RAVoz.escribe(!escribo); practica(cj, i); }));
    var res = el("div", "muro-res"); c.appendChild(res);
    var nav = el("div", "fila-botones muro-nav"); c.appendChild(nav);
    if (i > 0) nav.appendChild(boton("← Anterior", "boton-claro", function () { practica(cj, i - 1); }));
    nav.appendChild(boton(i < cj.frases.length - 1 ? "Siguiente →" : "Ver el muro", "boton", function () { if (i < cj.frases.length - 1) practica(cj, i + 1); else pared(cj); }));

    function grabando(si) { mic.classList.toggle("activo", si); mic.textContent = si ? "⏹" : "🎤"; mic.setAttribute("aria-label", si ? "Parar" : "Grabar"); }
    function guardaVoz(blob) { if (!blob) return; if (urlYo) URL.revokeObjectURL(urlYo); urlYo = URL.createObjectURL(blob); }
    // Grabar solo la voz (sin calificar): cuando el teléfono no deja hacer las dos cosas o no hay reconocimiento.
    function botonSoloGrabar() {
      if (escribo || !MR || !SR || !soloReco || extra.querySelector(".muro-solo")) return;
      var b = boton("⏺ Grabarme para oírme", "boton-claro muro-solo", null), s = null;
      b.onclick = function () {
        if (s) { s.para(); return; }
        callaTodo(); b.textContent = "⏹ Parar"; estado.textContent = "Grabando… di la frase y toca Parar.";
        s = escucha({ graba: true, reco: false, max: 10000, alFinal: function (r) { s = null; b.textContent = "⏺ Grabarme para oírme"; guardaVoz(r.blob); estado.textContent = r.blob ? "Listo. Compara tu voz con el modelo." : "No se pudo grabar."; muestraComparar(); } });
      };
      extra.appendChild(b);
    }
    botonSoloGrabar();
    var fComp = null;
    function muestraComparar() {
      if (!urlYo) return;
      if (fComp) fComp.remove();
      fComp = el("div", "fila-botones muro-comp");
      fComp.appendChild(boton("▶ Mi voz", "boton-claro", function () { tuVoz(); }));
      fComp.appendChild(boton("🔊 Modelo", "boton-claro", function () { modelo(f.en, false); }));
      fComp.appendChild(boton("🔁 Los dos seguidos", "boton-claro", function () { modelo(f.en, false, function () { setTimeout(function () { tuVoz(); }, 350); }); }));
      res.insertBefore(fComp, res.firstChild);
    }
    var activa = null;
    mic.onclick = function () {
      if (activa) { activa.para(); return; }
      callaTodo(); res.innerHTML = ""; fComp = null;
      grabando(true);
      estado.textContent = SR ? "Te escucho… di la frase." : "Grabando… toca ⏹ al terminar.";
      var conGrabar = MR && !(SR && soloReco);
      sesion = activa = escucha({ graba: conGrabar, reco: !!SR, alFinal: function (r) {
        sesion = activa = null; grabando(false);
        if (!mic.isConnected) return;
        if (!r.alts.length && RAVoz.negado(r.error)) return practica(cj, i, RAVoz.errorMic(r.error));
        guardaVoz(r.blob);
        if (SR && !r.alts.length) {
          if (conGrabar && (r.error === "audio-capture" || r.error === "aborted" || r.error === "start")) {
            // Este teléfono no deja grabar y reconocer a la vez: de aquí en adelante, por separado.
            soloReco = true; guarda("muro-solo-reco", true); botonSoloGrabar();
            estado.textContent = "Tu celular no deja grabar y calificar a la vez. Toca 🎤 otra vez para calificarte; con «Grabarme» te oyes.";
          } else estado.textContent = RAVoz.errorMic(r.error);
          muestraComparar();
          return;
        }
        if (!SR) { autoCalifica(); return; }
        estado.textContent = "Toca 🎤 para intentarlo otra vez.";
        resultado(califica(f.en, r.alts));
      } });
    };
    // Sin reconocimiento de voz: el alumno se compara y se califica.
    function autoCalifica() {
      estado.textContent = urlYo ? "Escucha tu voz y el modelo. ¿Cómo te salió?" : "No se pudo grabar. Revisa el permiso del micrófono.";
      muestraComparar();
      if (!urlYo) return;
      var fila = el("div", "fila-botones"); res.appendChild(fila);
      [["😀 Igual", 90], ["🙂 Casi", 70], ["😕 Diferente", 40]].forEach(function (o) {
        fila.appendChild(boton(o[0], "boton-claro", function () { anota(f.k, o[1]); fila.remove(); res.appendChild(el("p", "quiz-explica " + (o[1] >= 70 ? "ok" : "mal"), o[1] >= 70 ? "¡Bien! Sigue con la siguiente frase." : "Escucha el modelo en lento y repite por partes.")); }));
      });
    }
    function resultado(cal, escrita) {
      var r = cal.r; (escrita ? anotaEsc : anota)(f.k, r.pct);
      muestraComparar();
      var pal = el("div", "muro-palabras");
      cal.meta.forEach(function (w, j) {
        var b = boton(w, "muro-pal " + (r.ok[j] ? "ok" : "falta"), function () { modelo(w, true); });
        b.title = r.ok[j] ? "Bien" : "Toca para oírla";
        pal.appendChild(b);
      });
      res.appendChild(el("p", "muro-pct", textoEstrellas(r.pct) + "  " + r.pct + " %"));
      res.appendChild(pal);
      var faltan = cal.meta.filter(function (w, j) { return !r.ok[j]; });
      var msg = escrita ? (r.pct >= 90 ? "¡Muy bien! Escribiste toda la frase. Dila otra vez en voz alta." : "Te faltaron palabras. Vuelve a leerla y escríbela otra vez.") : r.pct >= 90 ? "¡Excelente! Se entendió toda la frase." : r.pct >= 70 ? "¡Muy bien! Casi perfecta." : r.pct >= 50 ? "Vas bien. Repite despacio las palabras en rojo." : "Escucha el modelo en lento y repite por partes.";
      if (faltan.length && r.pct < 100) msg += " Toca una palabra en rojo para oírla sola.";
      res.appendChild(el("p", "quiz-explica " + (r.pct >= 70 ? "ok" : "mal"), msg));
      res.appendChild(el("p", "muro-oido", (escrita ? "Escribiste: “" : "Te entendí: “") + r.oido + "”"));
      if (!escrita && r.pct >= 90 && H.logro) H.logro("muro");
    }
  }

  function termina(cj) {
    var av = avance(cj);
    pared(cj);
    var c = panel.querySelector(".mpron");
    var caja = el("div", "fin-juego"); c.appendChild(caja);
    caja.appendChild(el("p", "papa-etiqueta", "Resultado"));
    caja.appendChild(el("p", null, av.hechas + " de " + av.total + " frases con ★★ o más" + (av.esc ? ", " + av.esc + " de ellas escritas sin micrófono" : "") + ". Promedio de lo intentado: " + av.prom + " %."));
    if (H.constancia) H.constancia(caja, "Muro de pronunciación (" + cj.titulo.replace(/^\S+ (?=[A-Z])/, "") + ")", "Inglés", av.hechas + " de " + av.total + " frases con ★★ o más (promedio " + av.prom + " %" + (av.esc ? ", " + av.esc + " escritas" : "") + ")", av.hechas);
    caja.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  window.addEventListener("hashchange", function () { callaTodo(); if (sesion) { sesion.para(); sesion = null; } });
  H.juegos.muro = muro;
  // Para pruebas: la comparación se puede revisar sin micrófono.
  window.RAMuro = { califica: califica, palabras: palabras };
};
