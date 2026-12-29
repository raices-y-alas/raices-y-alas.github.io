/* Laboratorio virtual (laboratorio.html). Datos en window.LAB (los manda build.py desde contenido/laboratorio.yaml).
   Cada experimento vive en su ancla (#mezclas, #gases, #titulacion, #flama, #densidad, #calor) y se arma la primera
   vez que se abre. Solo corre la animación del experimento abierto.
   Se guarda solo en el teléfono, en "ra-lab": { hallazgos: [ids de la Mesa de mezclas], mis: { "exp-i": índice elegido }, ver: { "exp-i": true }, g: { exp: pregunta, observaciones y conclusión } }.
   Cada simulador tiene mide(): devuelve en texto lo que marca en ese momento, o "" si aún no hay nada que anotar. */
(function () {
  "use strict";
  var L = window.LAB || {};
  var CLAVE = "ra-lab";
  var html = document.documentElement;

  // ---------- Utilidades ----------
  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function el(tag, cls, texto) { var n = document.createElement(tag); if (cls) n.className = cls; if (texto != null) n.textContent = texto; return n; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function css(v, def) { var r = getComputedStyle(html).getPropertyValue(v).trim(); return r || def; }
  function fija(n, d) { return Number(n).toFixed(d).replace(".", "."); }
  function limita(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function quieto() { return !html.classList.contains("anima"); }
  function ajustes() { try { return JSON.parse(localStorage.getItem("ra-ajustes") || "{}") || {}; } catch (e) { return {}; } }

  var audio = null;
  function suena(tipo) {
    if (ajustes().sonido === false) return;
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      audio = audio || new C();
      var c = audio, t = c.currentTime;
      if (tipo === "boom") {
        var b = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
        var s = c.createBufferSource(), g0 = c.createGain(); s.buffer = b; g0.gain.value = 0.35; s.connect(g0); g0.connect(c.destination); s.start(); return;
      }
      var notas = { bien: [523, 659, 784], mal: [300, 220], nuevo: [660, 880, 1046], gota: [900], burbuja: [420, 620] }[tipo] || [600];
      notas.forEach(function (f, k) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = tipo === "mal" ? "square" : "sine"; o.frequency.value = f; g.gain.value = 0.0001;
        o.connect(g); g.connect(c.destination);
        var t0 = t + k * 0.09; o.start(t0);
        g.gain.exponentialRampToValueAtTime(tipo === "gota" ? 0.05 : 0.07, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16); o.stop(t0 + 0.18);
      });
    } catch (e) {}
  }

  // Ajusta un canvas a su ancho en pantalla (nítido en pantallas de alta densidad).
  function lienzo(cv, alto) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth || 300;
    if (cv._w !== w || cv._h !== alto || cv._d !== dpr) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(alto * dpr); cv.style.height = alto + "px";
      cv._w = w; cv._h = alto; cv._d = dpr;
    }
    var ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: alto };
  }

  // Gráfica sencilla de líneas o puntos. series: [{pts: [[x, y]], color, puntos}]; o: {xl, yl, xmin, xmax, ymin, ymax, lineasY: [{y, texto}], lineasX: [{x, texto}]}
  function grafica(cv, alto, series, o) {
    var L2 = lienzo(cv, alto), c = L2.ctx, w = L2.w, h = L2.h;
    var tinta = css("--tinta", "#222"), suave = css("--suave", "#777"), linea = css("--linea", "#ddd");
    c.clearRect(0, 0, w, h);
    var mi = 44, md = 12, ma = 12, mb = 34;
    var todos = []; series.forEach(function (s) { todos = todos.concat(s.pts); });
    var xmin = o.xmin != null ? o.xmin : Math.min.apply(null, todos.map(function (p) { return p[0]; }).concat([0]));
    var xmax = o.xmax != null ? o.xmax : Math.max.apply(null, todos.map(function (p) { return p[0]; }).concat([1]));
    var ymin = o.ymin != null ? o.ymin : Math.min.apply(null, todos.map(function (p) { return p[1]; }).concat([0]));
    var ymax = o.ymax != null ? o.ymax : Math.max.apply(null, todos.map(function (p) { return p[1]; }).concat([1])) * 1.1;
    if (xmax <= xmin) xmax = xmin + 1; if (ymax <= ymin) ymax = ymin + 1;
    var X = function (x) { return mi + (x - xmin) / (xmax - xmin) * (w - mi - md); };
    var Y = function (y) { return h - mb - (y - ymin) / (ymax - ymin) * (h - mb - ma); };
    c.font = "11px system-ui, sans-serif"; c.lineWidth = 1;
    function paso(r) { var p = Math.pow(10, Math.floor(Math.log10(r / 5))), m = r / 5 / p; return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : 5); }
    var px = paso(xmax - xmin), py = paso(ymax - ymin);
    c.strokeStyle = linea; c.fillStyle = suave; c.textAlign = "center";
    for (var x = Math.ceil(xmin / px) * px; x <= xmax + 1e-9; x += px) {
      c.beginPath(); c.moveTo(X(x), ma); c.lineTo(X(x), h - mb); c.stroke();
      c.fillText(+x.toFixed(6), X(x), h - mb + 14);
    }
    c.textAlign = "right";
    for (var y = Math.ceil(ymin / py) * py; y <= ymax + 1e-9; y += py) {
      c.beginPath(); c.moveTo(mi, Y(y)); c.lineTo(w - md, Y(y)); c.stroke();
      c.fillText(+y.toFixed(6), mi - 5, Y(y) + 4);
    }
    c.fillStyle = tinta; c.textAlign = "center"; c.font = "bold 11px system-ui, sans-serif";
    c.fillText(o.xl || "", mi + (w - mi - md) / 2, h - 4);
    c.save(); c.translate(11, ma + (h - mb - ma) / 2); c.rotate(-Math.PI / 2); c.fillText(o.yl || "", 0, 0); c.restore();
    c.setLineDash([5, 4]); c.font = "11px system-ui, sans-serif";
    (o.lineasY || []).forEach(function (l) {
      if (l.y < ymin || l.y > ymax) return;
      c.strokeStyle = l.color || suave; c.beginPath(); c.moveTo(mi, Y(l.y)); c.lineTo(w - md, Y(l.y)); c.stroke();
      c.fillStyle = l.color || suave; c.textAlign = "left"; c.fillText(l.texto, mi + 4, Y(l.y) - 4);
    });
    (o.lineasX || []).forEach(function (l) {
      if (l.x < xmin || l.x > xmax) return;
      c.strokeStyle = l.color || suave; c.beginPath(); c.moveTo(X(l.x), ma); c.lineTo(X(l.x), h - mb); c.stroke();
      c.fillStyle = l.color || suave; c.textAlign = "left"; c.fillText(l.texto, X(l.x) + 4, ma + 10);
    });
    c.setLineDash([]);
    series.forEach(function (s) {
      c.strokeStyle = c.fillStyle = s.color || css("--acento", "#36c");
      c.lineWidth = 2.5;
      if (!s.puntos) {
        c.beginPath();
        s.pts.forEach(function (p, i) { if (i) c.lineTo(X(p[0]), Y(p[1])); else c.moveTo(X(p[0]), Y(p[1])); });
        c.stroke();
      } else {
        s.pts.forEach(function (p) { c.beginPath(); c.arc(X(p[0]), Y(p[1]), 4.5, 0, Math.PI * 2); c.fill(); });
      }
    });
  }

  // Interpola colores "#rrggbb" según una tabla [[valor, color]].
  function hex(c) { c = c.replace("#", ""); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
  function rgb(a) { return "#" + a.map(function (v) { v = Math.round(limita(v, 0, 255)).toString(16); return v.length < 2 ? "0" + v : v; }).join(""); }
  function mezcla(a, b, t) { var A = hex(a), B = hex(b); return rgb([0, 1, 2].map(function (i) { return A[i] + (B[i] - A[i]) * t; })); }
  function escala(tabla, v) {
    if (v <= tabla[0][0]) return tabla[0][1];
    for (var i = 1; i < tabla.length; i++) if (v <= tabla[i][0]) return mezcla(tabla[i - 1][1], tabla[i][1], (v - tabla[i - 1][0]) / (tabla[i][0] - tabla[i - 1][0]));
    return tabla[tabla.length - 1][1];
  }
  function promedio(colores) {
    if (!colores.length) return "#d6ecff";
    var s = [0, 0, 0]; colores.forEach(function (c) { var a = hex(c); s[0] += a[0]; s[1] += a[1]; s[2] += a[2]; });
    return rgb(s.map(function (v) { return v / colores.length; }));
  }

  // Colores de los indicadores según el pH.
  var IND = {
    col: { nombre: "Jugo de col morada", tabla: [[1, "#d7263d"], [3, "#e0508f"], [5, "#a15fb9"], [7, "#7553b8"], [8, "#4f5fc4"], [9, "#3c7fc8"], [10, "#2a9b8f"], [11, "#36a852"], [12, "#7fbf2a"], [13.5, "#e0cf1a"]] },
    fenol: { nombre: "Fenolftaleína", tabla: [[8.1, null], [8.2, "#fbe3ee"], [9.5, "#f06aa8"], [10.5, "#d0157f"]] },
    tornasol: { nombre: "Tornasol", tabla: [[4.5, "#d6304a"], [6.5, "#8a5bc6"], [8.3, "#2d5bd1"]] },
    universal: { nombre: "Indicador universal", tabla: [[1, "#e03131"], [3, "#f76707"], [5, "#fab005"], [7, "#40c057"], [9, "#1c7ed6"], [11, "#5f3dc4"], [13, "#862e9c"]] }
  };
  function colorIndicador(ind, ph, base) {
    var t = IND[ind].tabla;
    if (ind === "fenol" && ph < 8.2) return base;
    return escala(t.filter(function (r) { return r[1]; }), ph);
  }

  // pH de una mezcla: cada sustancia aporta H+ (ácido) u OH- (base); se resuelve H - Kw/H = neto.
  function phDe(valores) {
    if (!valores.length) return null;
    var neto = 0; valores.forEach(function (p) { neto += Math.pow(10, -p) - Math.pow(10, p - 14); });
    neto /= valores.length;
    var H = (neto + Math.sqrt(neto * neto + 4e-14)) / 2;
    return -Math.log10(H);
  }
  function zonaPh(ph) { return ph < 6.5 ? "ácido" : ph > 7.5 ? "básico" : "neutro"; }

  // ---------- Pregunta, observaciones y conclusión (guia: en laboratorio.yaml) ----------
  // Se guarda en ra-lab.g[exp] = { h: hipótesis, o: [[hora, texto]], c: conclusión, v: 1 si ya comparó, i: [ideas que marcó], k: respuesta del caso }.
  var MAX_OBS = 8;
  function deGuia(exp) { return (lee().g || {})[exp] || {}; }
  function cambiaGuia(exp, fn) { var s = lee(); s.g = s.g || {}; var x = s.g[exp] = s.g[exp] || {}; fn(x); guarda(s); return x; }
  function opciones(caja, lista, alElegir) {
    lista.forEach(function (o, j) { var b = el("button", "lab-op", o); b.type = "button"; b.addEventListener("click", function () { alElegir(j); }); caja.appendChild(b); });
  }
  function anota(exp) {
    var txt = EXP[exp].mide(), m = $("#lab-" + exp + " .lab-obs-msg");
    if (!txt) { m.textContent = "Todavía no hay nada que anotar. Primero haz algo en el simulador."; return; }
    var o = deGuia(exp).o || [];
    if (o.length && o[o.length - 1][1] === txt) { m.textContent = "Eso ya lo anotaste. Cambia algo y vuelve a medir."; return; }
    if (o.length >= MAX_OBS) { m.textContent = "Ya tienes " + MAX_OBS + " observaciones. Borra una para anotar otra."; return; }
    cambiaGuia(exp, function (x) { x.o = o.concat([[Date.now(), txt]]); });
    suena("gota"); m.textContent = "Anotado: " + txt; pintaObs(exp);
  }
  function pintaObs(exp) {
    var ol = $("#lab-" + exp + " .lab-obs"), o = deGuia(exp).o || [];
    ol.innerHTML = ""; ol.hidden = !o.length;
    o.forEach(function (x, i) {
      var li = el("li"), b = el("button", "lab-quita", "Borrar"); b.type = "button"; b.setAttribute("aria-label", "Borrar la observación " + (i + 1));
      li.appendChild(el("span", null, x[1])); li.appendChild(b);
      b.addEventListener("click", function () {
        cambiaGuia(exp, function (g) { g.o.splice(i, 1); }); pintaObs(exp);
        $("#lab-" + exp + " .lab-obs-msg").textContent = "Observación borrada."; $("#lab-" + exp + " [data-obs]").focus();
      });
      ol.appendChild(li);
    });
  }
  function reporte(exp) {
    var G = L.guia[exp], x = deGuia(exp), nom = ""; try { nom = JSON.parse(localStorage.getItem("ra-cartas-nombre") || '""') || ""; } catch (e) {}
    var r = [["Pregunta", [G.pregunta]], ["Lo que pensaba", [x.h == null ? "No elegí una respuesta." : G.hipotesis[x.h]]],
      ["Lo que cambié y lo que observé", ["Cambié: " + G.cambias, "Observé: " + G.observas, "Dejé igual: " + G.igual]],
      ["Mis observaciones", (x.o || []).length ? x.o.map(function (o, i) { return (i + 1) + ". " + o[1]; }) : ["Sin observaciones."]], ["Mi conclusión", [x.c || "Sin escribir."]]];
    if (x.k != null) r.push(["Otro caso", [G.caso.p, "Mi respuesta: " + G.caso.opciones[x.k] + (x.k === G.caso.correcta ? " (correcta)" : " (la correcta es: " + G.caso.opciones[G.caso.correcta] + ")")]]);
    r.push(["Límites de la simulación", G.limites]);
    return { t: $("#lab-" + exp + " > h2").textContent.trim(), n: typeof nom === "string" ? nom : "", f: new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }), r: r };
  }
  function guiaArriba(exp, caja) {
    var G = (L.guia || {})[exp]; if (!G) { caja.hidden = true; return; }
    caja.innerHTML = '<h3 aria-level="2" class="lab-paso"><span>1</span> La pregunta</h3><p class="lab-pregunta">' + esc(G.pregunta) + '</p>' +
      '<p class="lab-sub" id="lab-h-' + exp + '">¿Qué piensas antes de empezar? <small>No se califica.</small></p><div class="lab-mis-op" role="group" aria-labelledby="lab-h-' + exp + '"></div>' +
      '<h3 aria-level="2" class="lab-paso"><span>2</span> El experimento</h3>' +
      '<dl class="lab-vars"><div><dt>Tú cambias</dt><dd>' + esc(G.cambias) + '</dd></div><div><dt>Observas</dt><dd>' + esc(G.observas) + '</dd></div><div><dt>Se queda igual</dt><dd>' + esc(G.igual) + '</dd></div></dl>' +
      '<ol class="lab-pasos">' + G.pasos.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + '</ol>';
    var op = $(".lab-mis-op", caja);
    function pinta() { var h = deGuia(exp).h; $$("button", op).forEach(function (b, j) { b.setAttribute("aria-pressed", j === h ? "true" : "false"); }); }
    opciones(op, G.hipotesis, function (j) { cambiaGuia(exp, function (x) { x.h = j; }); pinta(); recuerda(exp); });
    pinta();
  }
  function recuerda(exp) { var h = deGuia(exp).h, p = $("#lab-" + exp + " .lab-recuerda"); if (p) p.textContent = h == null ? "" : "Al principio pensabas: «" + L.guia[exp].hipotesis[h] + "». ¿Lo que viste está de acuerdo?"; }
  function guiaCierre(exp, caja) {
    var G = (L.guia || {})[exp]; if (!G) { caja.hidden = true; return; }
    var id = "lab-c-" + exp;
    caja.innerHTML = '<h3 aria-level="2" class="lab-paso"><span>3</span> Lo que observé</h3><p class="lab-nota">Anota lo que marca el simulador en cada prueba. Con dos o más puedes comparar.</p>' +
      '<button type="button" class="lab-btn chico" data-obs>📝 Anotar lo que veo ahora</button><p class="lab-nota lab-obs-msg" role="status"></p><ol class="lab-obs"></ol>' +
      '<h3 aria-level="2" class="lab-paso"><span>4</span> Mi conclusión</h3><p class="lab-recuerda"></p><label for="' + id + '" class="lab-pregunta">' + esc(G.pregunta) + '</label>' +
      '<p class="lab-nota">Contesta con tus palabras y usa lo que observaste. Si no sabes cómo empezar, toca una frase.</p><div class="lab-frases"></div>' +
      '<textarea id="' + id + '" rows="5" maxlength="1200"></textarea><p class="lab-nota lab-con-msg" role="status"></p>' +
      '<div class="lab-acciones"><button type="button" class="lab-btn" data-compara>Comparar con la explicación</button></div>' +
      '<div class="lab-compara" hidden><p class="lab-sub">Una explicación</p><p>' + esc(G.modelo) + '</p><fieldset><legend>¿Tu conclusión dice esto? Marca lo que sí escribiste.</legend></fieldset><p class="lab-nota lab-ideas-msg" role="status"></p>' +
      '<p class="lab-sub">Úsalo en otro caso</p><p class="lab-mis-p">' + esc(G.caso.p) + '</p><div class="lab-mis-op lab-caso"></div><p class="lab-mis-estado" role="status"></p><p class="lab-mis-explica" hidden>' + esc(G.caso.explica) + '</p>' +
      '<div class="lab-acciones"><button type="button" class="lab-btn chico" data-copia>Copiar mi reporte</button><button type="button" class="lab-btn claro chico" data-imprime>Imprimir</button></div><p class="lab-nota lab-rep-msg" role="status"></p></div>' +
      '<div class="lab-limites"><h3 aria-level="2">Lo que esta simulación no muestra</h3><ul>' + G.limites.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + '</ul></div>';
    var ta = $("textarea", caja), comp = $(".lab-compara", caja), msg = $(".lab-con-msg", caja), fs = $("fieldset", caja), caso = $(".lab-caso", caja);
    function ideas() {
      var x = deGuia(exp), k = (x.i || []).length;
      $(".lab-ideas-msg", caja).textContent = k === G.ideas.length ? "Tu conclusión tiene las ideas principales." : "Lo que te falte, agrégalo arriba con tus palabras. Puedes corregir tu conclusión las veces que quieras.";
    }
    function pintaCaso() {
      var k = deGuia(exp).k, ya = k != null;
      $$("button", caso).forEach(function (b, j) { b.disabled = ya; b.setAttribute("aria-pressed", j === k ? "true" : "false"); b.classList.toggle("bien", ya && j === G.caso.correcta); b.classList.toggle("mal", ya && j === k && j !== G.caso.correcta); });
      $(".lab-mis-estado", caja).textContent = !ya ? "" : k === G.caso.correcta ? "✅ Así es." : "❌ Esta vez no. La respuesta es: " + G.caso.opciones[G.caso.correcta] + ".";
      $(".lab-mis-explica", caja).hidden = !ya;
    }
    G.frases.forEach(function (f) {
      var b = el("button", "lab-frase", f); b.type = "button";
      b.addEventListener("click", function () { var v = ta.value; ta.value = (v && !/\s$/.test(v) ? v + " " : v) + f.replace(/…$/, " "); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.dispatchEvent(new Event("input")); });
      $(".lab-frases", caja).appendChild(b);
    });
    G.ideas.forEach(function (t, j) {
      var l = el("label", "lab-idea"), c = el("input"); c.type = "checkbox"; c.checked = (deGuia(exp).i || []).indexOf(j) >= 0;
      l.appendChild(c); l.appendChild(el("span", null, t)); fs.appendChild(l);
      c.addEventListener("change", function () { cambiaGuia(exp, function (x) { x.i = (x.i || []).filter(function (n) { return n !== j; }); if (c.checked) x.i.push(j); }); ideas(); });
    });
    opciones(caso, G.caso.opciones, function (j) { cambiaGuia(exp, function (x) { x.k = j; }); pintaCaso(); suena(j === G.caso.correcta ? "bien" : "mal"); });
    ta.value = deGuia(exp).c || "";
    var tg = null;
    function guardaTexto() { clearTimeout(tg); if ((deGuia(exp).c || "") !== ta.value.trim()) cambiaGuia(exp, function (x) { x.c = ta.value.trim(); }); }
    ta.addEventListener("input", function () { clearTimeout(tg); tg = setTimeout(guardaTexto, 600); });
    ta.addEventListener("blur", guardaTexto); window.addEventListener("pagehide", guardaTexto);
    $("[data-obs]", caja).addEventListener("click", function () { if (exp === "gases") $("#lab-gases [data-anota]").click(); else anota(exp); });
    $("[data-compara]", caja).addEventListener("click", function () {
      guardaTexto();
      var pal = ta.value.trim().split(/\s+/).filter(Boolean).length;
      if (pal < 8) { msg.textContent = "Primero escribe tu conclusión, aunque sea en una o dos oraciones. Después la comparas."; ta.focus(); return; }
      if (!(deGuia(exp).o || []).length) { msg.textContent = "Te falta anotar al menos una observación en el paso 3."; $("[data-obs]", caja).focus(); return; }
      msg.textContent = ""; cambiaGuia(exp, function (x) { x.v = 1; }); comp.hidden = false; ideas(); comp.tabIndex = -1; comp.focus({ preventScroll: true }); comp.scrollIntoView({ block: "start", behavior: quieto() ? "auto" : "smooth" });
    });
    function texto() { var R = reporte(exp); return R.t + "\n" + (R.n ? R.n + " · " : "") + R.f + "\n\n" + R.r.map(function (s) { return s[0].toUpperCase() + "\n" + s[1].join("\n"); }).join("\n\n") + "\n\nLaboratorio virtual de Raíces y Alas"; }
    $("[data-copia]", caja).addEventListener("click", function () {
      guardaTexto(); var m = $(".lab-rep-msg", caja), t = texto();
      function aMano() {
        var a = el("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove();
        m.textContent = ok ? "Copiado. Ya puedes pegarlo en un mensaje o documento." : "Tu navegador no dejó copiar. Usa Imprimir.";
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { m.textContent = "Copiado. Ya puedes pegarlo en un mensaje o documento."; }, aMano); else aMano();
    });
    $("[data-imprime]", caja).addEventListener("click", function () {
      guardaTexto(); var R = reporte(exp), w = window.open("", "_blank");
      if (!w) { $(".lab-rep-msg", caja).textContent = "Tu navegador no dejó abrir la hoja. Usa Copiar mi reporte."; return; }
      w.document.write("<!DOCTYPE html><html lang='es'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>" + esc(R.t) + "</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#111;max-width:42rem;margin:12mm auto;padding:0 5mm}h1{font-size:22px;margin:0}h2{font-size:15px;margin:14px 0 2px}p{margin:0 0 3px;overflow-wrap:anywhere}small{color:#444}</style><h1>" + esc(R.t) + "</h1><p>" + esc((R.n ? R.n + " · " : "") + R.f) + "</p>" +
        R.r.map(function (s) { return "<h2>" + esc(s[0]) + "</h2>" + s[1].map(function (p) { return "<p>" + esc(p) + "</p>"; }).join(""); }).join("") + "<p><small>Laboratorio virtual de Raíces y Alas</small></p><script>setTimeout(function(){print()},300)<\/script></html>");
      w.document.close();
    });
    comp.hidden = !deGuia(exp).v; if (!comp.hidden) ideas();
    pintaCaso(); pintaObs(exp); recuerda(exp);
  }

  // ---------- Predice y comprueba ----------
  function misiones(exp, caja) {
    var lista = (L.misiones || {})[exp] || [];
    if (!lista.length) { caja.hidden = true; return; }
    caja.innerHTML = '<h3 aria-level="2" class="lab-mis-titulo">🔮 Más retos: predice y comprueba</h3><p class="lab-nota">Primero elige lo que crees que va a pasar. Luego pruébalo en el simulador y revisa si le atinaste.</p>';
    lista.forEach(function (m, i) {
      var k = exp + "-" + i, d = el("div", "lab-mision");
      d.innerHTML = '<p class="lab-mis-p"><b>' + (i + 1) + '.</b> ' + esc(m.p) + '</p><div class="lab-mis-op"></div><p class="lab-mis-estado" aria-live="polite"></p><button type="button" class="lab-btn chico lab-mis-ver" hidden>Ya lo probé: ver la respuesta</button><div class="lab-mis-explica" hidden></div>';
      var op = $(".lab-mis-op", d), estado = $(".lab-mis-estado", d), ver = $(".lab-mis-ver", d), exp2 = $(".lab-mis-explica", d);
      function pinta() {
        var s = lee(), elegida = (s.mis || {})[k], visto = (s.ver || {})[k];
        $$("button", op).forEach(function (b, j) {
          b.setAttribute("aria-pressed", j === elegida ? "true" : "false");
          b.classList.toggle("bien", !!visto && j === m.correcta);
          b.classList.toggle("mal", !!visto && j === elegida && j !== m.correcta);
          b.disabled = !!visto;
        });
        if (elegida == null) { estado.textContent = ""; ver.hidden = true; }
        else if (!visto) { estado.textContent = "Tu predicción: " + m.opciones[elegida] + ". Ahora compruébalo en el simulador."; ver.hidden = false; }
        else {
          ver.hidden = true;
          estado.textContent = elegida === m.correcta ? "✅ ¡Le atinaste!" : "❌ Esta vez no. La respuesta es: " + m.opciones[m.correcta] + ".";
        }
        exp2.hidden = !visto; exp2.textContent = m.explica;
      }
      m.opciones.forEach(function (o, j) {
        var b = el("button", "lab-op", o); b.type = "button";
        b.addEventListener("click", function () { var s = lee(); s.mis = s.mis || {}; s.mis[k] = j; guarda(s); pinta(); });
        op.appendChild(b);
      });
      ver.addEventListener("click", function () {
        var s = lee(); s.ver = s.ver || {}; s.ver[k] = true; guarda(s); pinta();
        suena(s.mis[k] === m.correcta ? "bien" : "mal");
      });
      pinta();
      caja.appendChild(d);
    });
    var r = el("button", "lab-btn claro chico", "Volver a predecir"); r.type = "button";
    r.addEventListener("click", function () {
      var s = lee(); lista.forEach(function (m, i) { if (s.mis) delete s.mis[exp + "-" + i]; if (s.ver) delete s.ver[exp + "-" + i]; });
      guarda(s); misiones(exp, caja);
    });
    caja.appendChild(r);
  }

  // =====================================================================
  //  1. MESA DE MEZCLAS
  // =====================================================================
  var Mezclas = (function () {
    var S = {}, R = L.reacciones || [], raiz, vaso, estado, avisos;
    (L.sustancias || []).forEach(function (s) { S[s.id] = s; });
    var MAX = 6;
    var IND_IDS = ["col", "fenol", "tornasol", "universal"];
    var totalHallazgos = R.length + IND_IDS.length * 2;

    function nuevo() { return { ids: [], hechas: [], temp: 22, color: null, consumidos: [], extras: [], vistas: [], precip: [], capas: false, emulsion: false, cobre: false }; }
    estado = nuevo();

    function tiene(id) {
      if (id === "agua") return estado.ids.some(function (x) { return S[x].acuoso; });
      return estado.ids.indexOf(id) >= 0;
    }
    function involucra(r, nuevoId) {
      return r.con.some(function (c) { return c === nuevoId || (c === "agua" && S[nuevoId].acuoso); });
    }
    function liquidos() { return estado.ids.filter(function (x) { return S[x].estado === "l"; }); }
    function hayAgua() { return estado.ids.some(function (x) { return S[x].acuoso; }); }
    function phActual() {
      if (!hayAgua()) return null;
      var v = estado.ids.filter(function (x) { return S[x].ph != null && estado.consumidos.indexOf(x) < 0; }).map(function (x) { return S[x].ph; });
      return phDe(v.concat(estado.extras));
    }
    function indicador() {
      for (var i = estado.ids.length - 1; i >= 0; i--) if (S[estado.ids[i]].indicador) return S[estado.ids[i]].indicador;
      return null;
    }

    function hallazgo(id) {
      var s = lee(); s.hallazgos = s.hallazgos || [];
      if (s.hallazgos.indexOf(id) >= 0) return false;
      s.hallazgos.push(id); guarda(s); return true;
    }

    function arma(cont) {
      raiz = cont;
      cont.innerHTML =
        '<div class="mz">' +
        '<div class="mz-mesa">' +
        '  <div class="mz-escena"><div class="mz-vaso" aria-hidden="true"><div class="mz-liquido"><div class="mz-burbujas"></div></div><div class="mz-aceite"></div><div class="mz-fondo"></div><div class="mz-espuma"></div><span class="mz-marcas"></span></div>' +
        '  <div class="mz-humo" aria-hidden="true"></div><div class="mz-nube" aria-hidden="true"></div><div class="mz-fuego" aria-hidden="true">💥</div></div>' +
        '  <div class="mz-medidores"><p class="mz-temp">🌡️ <b>22 °C</b></p><div class="mz-ph"><span class="mz-ph-barra"><i></i></span><b>pH —</b></div></div>' +
        '  <p class="mz-aviso" hidden></p>' +
        '  <p class="mz-lista" aria-live="polite">El vaso está vacío. Toca una sustancia para agregarla.</p>' +
        '  <div class="mz-botones"><button type="button" class="lab-btn claro" data-vacia>🚰 Vaciar el vaso</button><button type="button" class="lab-btn claro" data-pista>💡 Pista</button></div>' +
        '</div>' +
        '<div class="mz-estante"><div class="chips mz-tabs" role="group" aria-label="Estante"><button type="button" class="chip activo" data-g="cocina">🍳 Cocina</button><button type="button" class="chip" data-g="lab">⚗️ Laboratorio</button><button type="button" class="chip" data-g="indicador">🎨 Indicadores</button></div><div class="mz-frascos"></div></div>' +
        '</div>' +
        '<div class="mz-resultado" aria-live="polite" hidden></div>' +
        '<details class="mz-cuaderno"><summary>📓 Cuaderno de descubrimientos: <b class="mz-cuenta"></b></summary><ul class="mz-hallados"></ul></details>';
      vaso = $(".mz-vaso", cont); avisos = $(".mz-resultado", cont);
      var frascos = $(".mz-frascos", cont);
      function estante(g) {
        frascos.innerHTML = "";
        (L.sustancias || []).filter(function (s) { return s.grupo === g; }).forEach(function (s) {
          var b = el("button", "mz-frasco"); b.type = "button"; b.dataset.id = s.id;
          b.innerHTML = '<span class="mz-frasco-ico" style="--c:' + esc(s.color) + '">' + s.emoji + '</span><strong>' + esc(s.nombre) + '</strong><small>' + esc(s.formula) + '</small>';
          b.title = s.info;
          b.addEventListener("click", function () { agrega(s.id); });
          frascos.appendChild(b);
        });
        marcaFrascos();
      }
      $$(".mz-tabs .chip", cont).forEach(function (b) {
        b.addEventListener("click", function () {
          $$(".mz-tabs .chip", cont).forEach(function (x) { x.classList.toggle("activo", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          estante(b.dataset.g);
        });
      });
      $("[data-vacia]", cont).addEventListener("click", function () { estado = nuevo(); limpiaEfectos(true); pinta(); avisos.hidden = true; marcaFrascos(); $(".mz-aviso", cont).hidden = true; });
      $("[data-pista]", cont).addEventListener("click", pista);
      estante("cocina");
      cuaderno();
      pinta();
    }

    function marcaFrascos() {
      $$(".mz-frasco", raiz).forEach(function (b) { b.classList.toggle("en-vaso", estado.ids.indexOf(b.dataset.id) >= 0); });
    }

    function aviso(htmlTexto, clase) {
      avisos.className = "mz-resultado " + (clase || "");
      avisos.innerHTML = htmlTexto; avisos.hidden = false;
    }

    function agrega(id) {
      var s = S[id];
      if (estado.ids.indexOf(id) >= 0) { aviso("<p>" + s.emoji + " <b>" + esc(s.nombre) + "</b> ya está en el vaso. Prueba con otra sustancia.</p>", "mz-info"); return; }
      if (estado.ids.length >= MAX) { aviso("<p>🫗 El vaso ya está lleno. Vacíalo para empezar otro experimento.</p>", "mz-info"); return; }
      estado.ids.push(id);
      suena("gota");
      cae(s);
      // Reacciones nuevas que involucran lo que acabas de agregar (gana la que tiene más sustancias).
      var posibles = R.filter(function (r) { return estado.hechas.indexOf(r.id) < 0 && involucra(r, id) && r.con.every(tiene); })
        .sort(function (a, b) { return b.con.length - a.con.length; });
      // Si se cumple una de 3, la de 2 que contiene ya no hace falta.
      var r = posibles[0];
      var mensajes = [];
      if (r) {
        estado.hechas.push(r.id);
        R.forEach(function (o) { if (o !== r && o.con.every(function (c) { return r.con.indexOf(c) >= 0; })) estado.hechas.push(o.id); });
        aplica(r);
        var nuevoH = hallazgo(r.id);
        mensajes.push(tarjeta(r, nuevoH));
        suena(r.efectos && r.efectos.explosion ? "boom" : nuevoH ? "nuevo" : "burbuja");
      }
      // También se disuelven solos los sólidos solubles al caer en un líquido con agua (sin tarjeta).
      pinta();
      // Indicadores
      var ind = indicador(), ph = phActual();
      if (ind && ph != null) {
        var zona = ph < 5 ? "acido" : ph > 9 ? "base" : null;
        if (zona) {
          var nuevoI = hallazgo("ind-" + ind + "-" + zona);
          if (nuevoI || (S[id].indicador && !r)) {
            mensajes.push('<div class="mz-tarjeta"><p class="mz-etq">' + (nuevoI ? "✨ Nuevo descubrimiento" : "Indicador") + '</p><h3 aria-level="2">' + esc(IND[ind].nombre) + ' en ' + (zona === "acido" ? "un ácido" : "una base") + '</h3>' +
              '<p>El pH es de ' + fija(ph, 1) + ', así que el líquido es ' + zonaPh(ph) + '. ' + esc(S[estado.ids.filter(function (x) { return S[x].indicador === ind; })[0]].info) + '</p></div>');
            if (nuevoI && !r) suena("nuevo");
          }
        }
      }
      if (!mensajes.length) {
        mensajes.push('<div class="mz-tarjeta mz-nada"><p class="mz-etq">Agregaste</p><h3 aria-level="2">' + s.emoji + " " + esc(s.nombre) + ' <small>' + esc(s.formula) + '</small></h3><p>' + esc(s.info) + ' ' +
          (estado.ids.length === 1 ? "Ahora agrega otra cosa y mira qué pasa." : "Por ahora no pasa nada que se vea. Prueba con otra sustancia.") + '</p></div>');
      }
      aviso(mensajes.join(""), r && r.efectos && r.efectos.humo ? "mz-peligro" : "");
      var av = $(".mz-aviso", raiz);
      av.hidden = !r;
      if (r) av.innerHTML = (r.efectos && r.efectos.humo ? "" : "✨ ") + "<b>" + esc(r.titulo) + "</b><span> Abajo está la explicación.</span>";
      cuaderno();
      marcaFrascos();
    }

    function tarjeta(r, nuevoH) {
      var f = r.efectos || {};
      return '<div class="mz-tarjeta' + (f.humo ? " peligro" : "") + '">' +
        '<p class="mz-etq">' + (nuevoH ? "✨ Nuevo descubrimiento" : "Ya lo habías descubierto") + ' · cambio ' + esc(r.tipo) + '</p>' +
        '<h3 aria-level="2">' + esc(r.titulo) + '</h3>' +
        '<p class="mz-ecuacion" tabindex="0" role="group" aria-label="Ecuación">' + esc(r.ecuacion) + '</p>' +
        '<p><b>Lo que ves:</b> ' + esc(r.ves) + '</p>' +
        '<p><b>¿Por qué pasa?</b> ' + esc(r.explica) + '</p>' +
        (r.cuidado ? '<p class="mz-cuidado">⚠️ <b>En la vida real:</b> ' + esc(r.cuidado) + '</p>' : '') +
        '</div>';
    }

    function aplica(r) {
      var f = r.efectos || {};
      estado.vistas.push(r.ves);
      if (f.temp) estado.temp += f.temp;
      if (f.color) estado.color = f.color;
      if (f.ph != null) { estado.consumidos = estado.consumidos.concat(r.con); estado.extras.push(f.ph); }
      if (f.precipitado) estado.precip.push(f.precipitado);
      if (f.capas) estado.capas = true;
      if (r.id === "aceite-jabon") estado.emulsion = true;
      if (f.cobre) estado.cobre = true;
      if (f.burbujas) burbujas(f.burbujas === "lentas" ? 10 : 26, f.burbujas === "lentas" ? 2.6 : 1.4);
      if (f.espuma) espuma(f.espuma);
      if (f.humo) humo(f.humo);
      if (f.nube) nube();
      if (f.explosion || f.fuego) explota();
    }

    // ---- Efectos visuales ----
    function cae(s) {
      var g = el("span", "mz-gota" + (s.estado === "s" ? " solido" : ""));
      g.style.setProperty("--c", s.color);
      $(".mz-escena", raiz).appendChild(g);
      setTimeout(function () { g.remove(); }, 700);
    }
    function burbujas(n, dur) {
      var caja = $(".mz-burbujas", raiz);
      for (var i = 0; i < n; i++) {
        var b = el("i");
        b.style.left = (8 + Math.random() * 84) + "%";
        b.style.setProperty("--t", (dur * (0.7 + Math.random() * 0.6)).toFixed(2) + "s");
        b.style.animationDelay = (Math.random() * 3).toFixed(2) + "s";
        b.style.width = b.style.height = (4 + Math.random() * 7).toFixed(0) + "px";
        caja.appendChild(b);
      }
      clearTimeout(caja._t);
      caja._t = setTimeout(function () { caja.innerHTML = ""; }, 7000);
    }
    function espuma(n) {
      var e = $(".mz-espuma", raiz);
      e.className = "mz-espuma n" + n;
      clearTimeout(e._t);
      e._t = setTimeout(function () { e.className = "mz-espuma baja n" + Math.min(n, 1); }, n === 3 ? 6000 : 4500);
    }
    function humo(color) {
      var h = $(".mz-humo", raiz);
      h.style.setProperty("--c", color); h.classList.remove("activo"); void h.offsetWidth; h.classList.add("activo");
    }
    function nube() {
      var h = $(".mz-nube", raiz);
      h.classList.remove("activo"); void h.offsetWidth; h.classList.add("activo");
    }
    function explota() {
      var f = $(".mz-fuego", raiz), esc2 = $(".mz-escena", raiz);
      f.classList.remove("activo"); void f.offsetWidth; f.classList.add("activo");
      if (!quieto()) { esc2.classList.remove("tiembla"); void esc2.offsetWidth; esc2.classList.add("tiembla"); }
    }
    function limpiaEfectos(todo) {
      $(".mz-burbujas", raiz).innerHTML = "";
      $(".mz-espuma", raiz).className = "mz-espuma";
      if (todo) ["mz-humo", "mz-nube", "mz-fuego"].forEach(function (c) { $("." + c, raiz).classList.remove("activo"); });
    }

    function pinta() {
      var liq = liquidos(), acuosos = liq.filter(function (x) { return S[x].acuoso; });
      var conAceite = estado.ids.indexOf("aceite") >= 0, aceiteAparte = conAceite && !estado.emulsion && acuosos.length > 0;
      var nivel = liq.length * 15;
      vaso.style.setProperty("--nivel", nivel + "%");
      var base = estado.color || promedio((aceiteAparte ? acuosos : liq).filter(function (x) { return !S[x].indicador; }).map(function (x) { return S[x].color; }));
      var ph = phActual(), ind = indicador();
      var color = base;
      if (ind && ph != null) color = colorIndicador(ind, ph, base);
      if (!acuosos.length && conAceite) color = S.aceite.color;
      var liqEl = $(".mz-liquido", raiz), ac = $(".mz-aceite", raiz), fondo = $(".mz-fondo", raiz);
      var hAceite = aceiteAparte ? 15 : 0;
      liqEl.style.height = (nivel - hAceite) + "%";
      liqEl.style.setProperty("--c", color);
      ac.style.height = hAceite + "%"; ac.style.bottom = (nivel - hAceite) + "%";
      // Lo que queda al fondo: sólidos que no se disuelven, precipitados y el cobre del clavo.
      var granos = [];
      estado.ids.forEach(function (x) {
        var s = S[x];
        if (s.estado === "s" && (s.insoluble || !hayAgua()) && estado.consumidos.indexOf(x) < 0 && !(x === "sodio" && estado.hechas.indexOf("sodio-agua") >= 0) && !(x === "hielo-seco" && estado.hechas.indexOf("hielo-seco-agua") >= 0))
          granos.push('<span class="mz-grano" style="--c:' + esc(s.color) + '">' + (x === "clavo" && estado.cobre ? '<b class="cobrizo">🔩</b>' : (["clavo", "huevo", "levadura", "zinc", "magnesio", "sodio", "hielo-seco"].indexOf(x) >= 0 ? s.emoji : "")) + '</span>');
      });
      estado.precip.forEach(function (c) { granos.push('<span class="mz-precip" style="--c:' + esc(c) + '"></span>'); });
      fondo.innerHTML = granos.join("");
      $(".mz-temp b", raiz).textContent = Math.round(estado.temp) + " °C";
      $(".mz-temp", raiz).className = "mz-temp" + (estado.temp > 40 ? " caliente" : estado.temp < 12 ? " frio" : "");
      var phEl = $(".mz-ph", raiz);
      $("b", phEl).textContent = ph == null ? "pH —" : "pH " + fija(ph, 1) + " · " + zonaPh(ph);
      $("i", phEl).style.left = ph == null ? "50%" : (limita(ph, 0, 14) / 14 * 100) + "%";
      $("i", phEl).hidden = ph == null;
      $(".mz-lista", raiz).innerHTML = estado.ids.length
        ? "En el vaso: " + estado.ids.map(function (x) { return '<span class="mz-chip">' + S[x].emoji + " " + esc(S[x].nombre) + "</span>"; }).join(" ")
        : "El vaso está vacío. Toca una sustancia para agregarla.";
    }

    function cuaderno() {
      var h = lee().hallazgos || [];
      $(".mz-cuenta", raiz).textContent = h.length + " de " + totalHallazgos;
      var items = [];
      R.forEach(function (r) {
        if (h.indexOf(r.id) >= 0) items.push('<li><b>' + esc(r.titulo) + '</b><span>' + r.con.map(function (c) { return S[c] ? S[c].emoji + " " + S[c].nombre : c; }).join(" + ") + '</span></li>');
      });
      IND_IDS.forEach(function (i) {
        ["acido", "base"].forEach(function (z) {
          if (h.indexOf("ind-" + i + "-" + z) >= 0) items.push('<li><b>' + IND[i].nombre + ' en ' + (z === "acido" ? "ácido" : "base") + '</b><span>Indicador</span></li>');
        });
      });
      $(".mz-hallados", raiz).innerHTML = items.join("") || '<li class="mz-vacio">Todavía no hay descubrimientos. ¡Empieza a mezclar!</li>';
    }

    function pista() {
      var h = lee().hallazgos || [];
      var faltan = R.filter(function (r) { return h.indexOf(r.id) < 0; });
      if (!faltan.length) {
        var fi = IND_IDS.filter(function (i) { return h.indexOf("ind-" + i + "-acido") < 0 || h.indexOf("ind-" + i + "-base") < 0; });
        aviso(fi.length ? "<p>💡 Pon " + IND[fi[0]].nombre.toLowerCase() + " en algo ácido y, en otro vaso, en algo básico.</p>" : "<p>🏆 ¡Ya descubriste todo el laboratorio! Eres toda una científica o todo un científico.</p>", "mz-info");
        return;
      }
      var r = faltan[Math.floor(Math.random() * faltan.length)], c = S[r.con[0] === "agua" ? r.con[1] : r.con[0]];
      aviso("<p>💡 Hay algo interesante con " + c.emoji + " <b>" + esc(c.nombre) + "</b>. Prueba mezclarlo con " + (r.con.length > 2 ? "otras dos cosas" : "otra cosa") + ".</p>", "mz-info");
    }

    function mide() {
      if (!estado.ids.length) return "";
      return estado.ids.map(function (x) { return S[x].nombre; }).join(" + ") + ": " + (estado.vistas.length ? estado.vistas.join(" ") : "no vi ningún cambio.") + " Temperatura: " + Math.round(estado.temp) + " °C.";
    }
    return { arma: arma, entra: function () {}, sale: function () {}, mide: mide };
  })();

  // =====================================================================
  //  2. GASES BAJO PRESIÓN
  // =====================================================================
  var Gases = (function () {
    var R_ = 0.08206, VMAX = 25, VMIN = 2, AGUANTA = 40;
    var raiz, cv, gcv, st, parts = [], anim = 0, ult = 0, roto = false, datos = [];
    function nuevoEstado() { return { gas: (L.gases || [{}])[1] || L.gases[0], modo: "cerrado", T: 300, n: 1, V: 10, Pext: 1 }; }
    st = nuevoEstado();

    function calcula() {
      var r = { T: st.T, n: st.n };
      if (st.modo === "cerrado") { r.V = st.V; r.P = st.n * R_ * st.T / st.V; r.tope = false; }
      else {
        r.V = st.n * R_ * st.T / st.Pext; r.P = st.Pext; r.tope = false;
        if (r.V > VMAX) { r.V = VMAX; r.P = st.n * R_ * st.T / VMAX; r.tope = true; }
        if (r.V < VMIN) { r.V = VMIN; r.P = st.n * R_ * st.T / VMIN; r.tope = "abajo"; }
      }
      return r;
    }

    function control(nombre, id, min, max, paso, valor, fmt) {
      return '<label class="lab-control"><span>' + nombre + ' <output id="' + id + '-o"></output></span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + paso + '" value="' + valor + '"></label>';
    }

    function arma(cont) {
      raiz = cont;
      var chipsGas = (L.gases || []).map(function (g) { return '<button type="button" class="chip" data-gas="' + g.id + '">' + esc(g.nombre) + ' <small>' + esc(g.formula) + '</small></button>'; }).join("");
      cont.innerHTML =
        '<div class="lab-dos">' +
        '<div class="lab-sim"><canvas class="gs-canvas" role="img" aria-label="Recipiente con partículas de gas"></canvas>' +
        '<div class="gs-roto" hidden><p>💥 <b>¡El recipiente reventó!</b> Aguantaba ' + AGUANTA + ' atmósferas y la presión pasó de ese límite.</p><button type="button" class="lab-btn">Armar otro recipiente</button></div>' +
        '<div class="lab-lecturas"><span>Presión<b id="gs-P"></b></span><span>Volumen<b id="gs-V"></b></span><span>Temperatura<b id="gs-T"></b></span><span>Gas<b id="gs-n"></b></span></div>' +
        '<p class="lab-nota gs-msg" aria-live="polite"></p></div>' +
        '<div class="lab-panel">' +
        '<p class="lab-sub">Recipiente</p><div class="chips gs-modo"><button type="button" class="chip" data-modo="cerrado">🔒 Cerrado (tú eliges el volumen)</button><button type="button" class="chip" data-modo="embolo">⚖️ Émbolo con pesas</button></div>' +
        '<p class="lab-sub">Gas</p><div class="chips gs-gas">' + chipsGas + '</div>' +
        control("🔥 Temperatura", "gs-t", 100, 1000, 10, st.T) +
        control("🫧 Cantidad de gas", "gs-cn", 0.2, 3, 0.1, st.n) +
        '<div class="gs-solo-cerrado">' + control("↕️ Volumen", "gs-v", VMIN, VMAX, 0.5, st.V) + '</div>' +
        '<div class="gs-solo-embolo" hidden>' + control("🏋️ Pesas sobre el émbolo", "gs-p", 1, 8, 1, st.Pext) + '</div>' +
        '<div class="lab-acciones"><button type="button" class="lab-btn" data-anota>📝 Anotar medición</button><button type="button" class="lab-btn claro" data-borra>Borrar tabla</button></div>' +
        '</div></div>' +
        '<div class="lab-tabla-caja"><div class="lab-graf-ejes">Gráfica: <select id="gs-y" aria-label="Eje vertical"><option value="P">Presión</option><option value="V">Volumen</option></select> contra <select id="gs-x" aria-label="Eje horizontal"><option value="V">Volumen</option><option value="T">Temperatura</option><option value="n">Cantidad de gas</option><option value="iV">1 ÷ Volumen</option></select></div>' +
        '<canvas class="gs-graf" role="img" aria-label="Gráfica de tus mediciones"></canvas>' +
        '<div class="lab-tabla-scroll" tabindex="0" role="group" aria-label="Tabla de mediciones"><table class="lab-tabla"><thead><tr><th>#</th><th>P (atm)</th><th>V (L)</th><th>T (K)</th><th>n (mol)</th><th>Gas</th></tr></thead><tbody></tbody></table></div>' +
        '<p class="lab-nota">Anota varias mediciones cambiando una sola cosa a la vez. Así descubres las leyes de los gases: Boyle (P y V), Charles (V y T) y Gay-Lussac (P y T).</p></div>';
      cv = $(".gs-canvas", cont); gcv = $(".gs-graf", cont);
      $$(".gs-modo .chip", cont).forEach(function (b) { b.addEventListener("click", function () { st.modo = b.dataset.modo; ui(); }); });
      $$(".gs-gas .chip", cont).forEach(function (b) { b.addEventListener("click", function () { st.gas = L.gases.filter(function (g) { return g.id === b.dataset.gas; })[0]; reparte(); ui(); }); });
      $("#gs-t", cont).addEventListener("input", function () { st.T = +this.value; ui(); });
      $("#gs-cn", cont).addEventListener("input", function () { st.n = +this.value; reparte(); ui(); });
      $("#gs-v", cont).addEventListener("input", function () { st.V = +this.value; ui(); });
      $("#gs-p", cont).addEventListener("input", function () { st.Pext = +this.value; ui(); });
      $("[data-anota]", cont).addEventListener("click", function () {
        if (roto) return;
        var r = calcula(); datos.push({ P: r.P, V: r.V, T: r.T, n: r.n, gas: st.gas.formula });
        suena("gota"); tabla(); anota("gases");
      });
      $("[data-borra]", cont).addEventListener("click", function () { datos = []; tabla(); });
      $("#gs-x", cont).addEventListener("change", tabla); $("#gs-y", cont).addEventListener("change", tabla);
      $(".gs-roto button", cont).addEventListener("click", function () {
        roto = false; var g = st.gas, m = st.modo; st = nuevoEstado(); st.gas = g; st.modo = m;
        $("#gs-t", cont).value = st.T; $("#gs-cn", cont).value = st.n; $("#gs-v", cont).value = st.V; $("#gs-p", cont).value = st.Pext;
        $(".gs-roto", cont).hidden = true; reparte(); ui();
      });
      reparte(); ui(); tabla();
    }

    function reparte() {
      var N = Math.round(st.n * 22); parts = [];
      for (var i = 0; i < N; i++) {
        var a = Math.random() * Math.PI * 2;
        parts.push({ x: Math.random(), y: Math.random(), a: a, f: 0.6 + Math.random() * 0.8 });
      }
    }

    function ui() {
      $$(".gs-modo .chip", raiz).forEach(function (b) { b.classList.toggle("activo", b.dataset.modo === st.modo); });
      $$(".gs-gas .chip", raiz).forEach(function (b) { b.classList.toggle("activo", b.dataset.gas === st.gas.id); });
      $(".gs-solo-cerrado", raiz).hidden = st.modo !== "cerrado";
      $(".gs-solo-embolo", raiz).hidden = st.modo === "cerrado";
      $("#gs-t-o", raiz).textContent = st.T + " K (" + (st.T - 273) + " °C)";
      $("#gs-cn-o", raiz).textContent = fija(st.n, 1) + " mol";
      $("#gs-v-o", raiz).textContent = fija(st.V, 1) + " L";
      $("#gs-p-o", raiz).textContent = st.Pext + (st.Pext === 1 ? " pesa = 1 atm" : " pesas = " + st.Pext + " atm");
      var r = calcula();
      $("#gs-P", raiz).textContent = fija(r.P, 2) + " atm";
      $("#gs-V", raiz).textContent = fija(r.V, 1) + " L";
      $("#gs-T", raiz).textContent = r.T + " K";
      $("#gs-n", raiz).textContent = fija(r.n, 1) + " mol " + st.gas.formula;
      var msg = "";
      if (r.tope === true) msg = "El émbolo llegó al tope de arriba: el gas ya no puede crecer más, así que su presión sube.";
      else if (r.tope === "abajo") msg = "El émbolo tocó el fondo: el gas ya no se puede aplastar más con el recipiente.";
      else if (r.P > AGUANTA * 0.75) msg = "⚠️ ¡Cuidado! La presión se acerca al límite del recipiente (" + AGUANTA + " atm).";
      else if (st.T < 273) msg = "❄️ Estás enfriando el gas por debajo de 0 °C.";
      $(".gs-msg", raiz).textContent = msg;
      if (!roto && r.P > AGUANTA) revienta();
    }

    function revienta() {
      roto = true; suena("boom");
      $(".gs-roto", raiz).hidden = false;
      var esc2 = $(".lab-sim", raiz);
      if (!quieto()) { esc2.classList.remove("tiembla"); void esc2.offsetWidth; esc2.classList.add("tiembla"); }
    }

    function dibuja(dt) {
      var A = lienzo(cv, 300), c = A.ctx, w = A.w, h = A.h, r = calcula();
      var tinta = css("--tinta", "#222"), linea = css("--linea", "#ccc"), fondo = css("--tarjeta", "#fff");
      c.clearRect(0, 0, w, h);
      var anchoCaja = Math.min(w * 0.58, 280, w - 130), x0 = 12, base = h - 56, altoMax = base - 30;
      var altoGas = altoMax * r.V / VMAX, techo = base - altoGas;
      // Recipiente (paredes)
      c.strokeStyle = tinta; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x0, base - altoMax - 6); c.lineTo(x0, base); c.lineTo(x0 + anchoCaja, base); c.lineTo(x0 + anchoCaja, base - altoMax - 6); c.stroke();
      // Gas (tinte)
      c.fillStyle = st.gas.color + "22"; c.fillRect(x0 + 2, techo, anchoCaja - 4, altoGas - 2);
      // Émbolo
      c.fillStyle = css("--suave", "#888"); c.fillRect(x0 + 2, techo - 12, anchoCaja - 4, 12);
      c.fillRect(x0 + anchoCaja / 2 - 4, techo - 40, 8, 28);
      if (st.modo === "embolo") {
        var pesas = st.Pext, pw = Math.min(46, (anchoCaja - 20) / 4);
        for (var i = 0; i < pesas; i++) {
          var fila = Math.floor(i / 4), col = i % 4;
          var px = x0 + 10 + col * (pw + 2), py = techo - 40 - 16 - fila * 17;
          c.fillStyle = "#4a4f5a"; c.fillRect(px, py, pw, 15);
          c.fillStyle = "#fff"; c.font = "bold 9px system-ui"; c.textAlign = "center"; c.fillText("1 atm", px + pw / 2, py + 11);
        }
        if (pesas) { c.fillStyle = css("--suave", "#888"); c.fillRect(x0 + 6, techo - 42, anchoCaja - 12, 3); }
      } else {
        c.fillStyle = tinta; c.font = "bold 11px system-ui"; c.textAlign = "center"; c.fillText("🔒 fijo", x0 + anchoCaja / 2, techo - 46);
      }
      // Partículas: rapidez proporcional a la raíz de T/M.
      var v = 120 * Math.sqrt((st.T / 300) / (st.gas.masa / 28));
      var dentro = { x1: x0 + 6, x2: x0 + anchoCaja - 6, y1: techo + 4, y2: base - 6 };
      c.fillStyle = st.gas.color;
      parts.forEach(function (p) {
        var px = dentro.x1 + p.x * (dentro.x2 - dentro.x1), py = dentro.y1 + p.y * (dentro.y2 - dentro.y1);
        if (!roto) {
          px += Math.cos(p.a) * v * p.f * dt; py += Math.sin(p.a) * v * p.f * dt;
          if (px < dentro.x1) { px = 2 * dentro.x1 - px; p.a = Math.PI - p.a; }
          if (px > dentro.x2) { px = 2 * dentro.x2 - px; p.a = Math.PI - p.a; }
          if (py < dentro.y1) { py = 2 * dentro.y1 - py; p.a = -p.a; }
          if (py > dentro.y2) { py = 2 * dentro.y2 - py; p.a = -p.a; }
          p.x = limita((px - dentro.x1) / (dentro.x2 - dentro.x1), 0, 1); p.y = limita((py - dentro.y1) / (dentro.y2 - dentro.y1), 0, 1);
        }
        c.beginPath(); c.arc(px, py, st.gas.masa > 30 ? 5 : st.gas.masa < 10 ? 3 : 4, 0, Math.PI * 2); c.fill();
      });
      // Mechero o hielo
      var fx = x0 + anchoCaja / 2, fy = base + 8;
      if (st.T > 300) {
        var tam = 10 + (st.T - 300) / 700 * 34, t = performance.now() / 120;
        for (var k = -1; k <= 1; k++) {
          var hh = tam * (1 + 0.15 * Math.sin(t + k * 2)) * (k ? 0.7 : 1);
          var g = c.createLinearGradient(0, fy + 40, 0, fy + 40 - hh);
          g.addColorStop(0, "#3b5bdb"); g.addColorStop(0.4, "#ff922b"); g.addColorStop(1, "rgba(255,212,59,0)");
          c.fillStyle = g; c.beginPath();
          c.ellipse(fx + k * 22, fy + 40 - hh / 2, 8, hh / 2, 0, 0, Math.PI * 2); c.fill();
        }
      } else if (st.T < 273) {
        c.font = "26px system-ui"; c.textAlign = "center"; c.fillText("❄️", fx, fy + 34);
      }
      c.fillStyle = linea; c.fillRect(x0 + anchoCaja / 2 - 40, fy + 40, 80, 6);
      // Manómetro
      var gr = Math.min(56, (w - x0 - anchoCaja - 24) / 2), gx = x0 + anchoCaja + (w - x0 - anchoCaja) / 2, gy = 90;
      if (gr > 30) {
        c.lineWidth = 2; c.strokeStyle = tinta; c.fillStyle = fondo;
        c.beginPath(); c.arc(gx, gy, gr, 0, Math.PI * 2); c.fill(); c.stroke();
        var a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
        c.lineWidth = 6; c.strokeStyle = "#e03131"; c.beginPath(); c.arc(gx, gy, gr - 8, a0 + (a1 - a0) * 0.75, a1); c.stroke();
        c.lineWidth = 1.5; c.strokeStyle = tinta; c.fillStyle = tinta; c.font = "9px system-ui"; c.textAlign = "center";
        for (var m = 0; m <= AGUANTA; m += 10) {
          var am = a0 + (a1 - a0) * m / AGUANTA;
          c.beginPath(); c.moveTo(gx + Math.cos(am) * (gr - 4), gy + Math.sin(am) * (gr - 4)); c.lineTo(gx + Math.cos(am) * (gr - 12), gy + Math.sin(am) * (gr - 12)); c.stroke();
          c.fillText(m, gx + Math.cos(am) * (gr - 21), gy + Math.sin(am) * (gr - 21) + 3);
        }
        var an = a0 + (a1 - a0) * limita(r.P / AGUANTA, 0, 1.04);
        c.strokeStyle = "#e03131"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + Math.cos(an) * (gr - 10), gy + Math.sin(an) * (gr - 10)); c.stroke();
        c.fillStyle = tinta; c.beginPath(); c.arc(gx, gy, 4, 0, Math.PI * 2); c.fill();
        c.font = "bold 12px system-ui"; c.fillText(fija(r.P, 1) + " atm", gx, gy + gr + 18);
        c.font = "10px system-ui"; c.fillText("manómetro", gx, gy + gr + 32);
        // Tubo al recipiente
        c.strokeStyle = tinta; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + anchoCaja, base - 16); c.lineTo(gx, base - 16); c.lineTo(gx, gy + gr); c.stroke();
      }
      if (roto) {
        c.strokeStyle = "#e03131"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 20, base - 20); c.lineTo(x0 + 50, base - 60); c.lineTo(x0 + 40, base - 90); c.lineTo(x0 + 70, base - 130); c.stroke();
        c.beginPath(); c.moveTo(x0 + anchoCaja - 10, base - 40); c.lineTo(x0 + anchoCaja - 40, base - 70); c.lineTo(x0 + anchoCaja - 30, base - 110); c.stroke();
      }
    }

    function tabla() {
      var tb = $(".lab-tabla tbody", raiz);
      tb.innerHTML = datos.length ? datos.map(function (d, i) { return "<tr><td>" + (i + 1) + "</td><td>" + fija(d.P, 2) + "</td><td>" + fija(d.V, 1) + "</td><td>" + d.T + "</td><td>" + fija(d.n, 1) + "</td><td>" + esc(d.gas) + "</td></tr>"; }).join("")
        : '<tr><td colspan="6" class="lab-vacio">Todavía no anotas nada. Mueve un control y toca «Anotar medición».</td></tr>';
      var xs = $("#gs-x", raiz).value, ys = $("#gs-y", raiz).value;
      var nom = { P: "Presión (atm)", V: "Volumen (L)", T: "Temperatura (K)", n: "Cantidad (mol)", iV: "1 ÷ Volumen (1/L)" };
      var pts = datos.map(function (d) { return [xs === "iV" ? 1 / d.V : d[xs], d[ys]]; });
      grafica(gcv, 220, [{ pts: pts, puntos: true, color: css("--azul", css("--acento", "#36c")) }], { xl: nom[xs], yl: nom[ys], xmin: 0, ymin: 0 });
    }

    function bucle(t) {
      var dt = ult ? Math.min((t - ult) / 1000, 0.05) : 0; ult = t;
      dibuja(dt);
      anim = requestAnimationFrame(bucle);
    }
    return {
      arma: arma,
      mide: function () { var r = calcula(); return roto ? "" : st.gas.nombre + (st.modo === "cerrado" ? ", recipiente cerrado" : ", émbolo con pesas") + ": " + r.T + " K, " + fija(r.V, 1) + " L y " + fija(r.n, 1) + " mol. Presión: " + fija(r.P, 2) + " atm."; },
      entra: function () { ult = 0; cancelAnimationFrame(anim); anim = requestAnimationFrame(bucle); tabla(); },
      sale: function () { cancelAnimationFrame(anim); }
    };
  })();

  // =====================================================================
  //  3. ÁCIDOS, BASES Y pH (titulación)
  // =====================================================================
  var Titulacion = (function () {
    var KW = 1e-14, VA = 25, CB = 0.1;
    var ACIDOS = {
      hcl: { nombre: "Ácido clorhídrico 0.10 M", corto: "HCl", Ca: 0.1, Ka: null },
      vinagre: { nombre: "Vinagre diluido 0.10 M", corto: "Ácido acético", Ca: 0.1, Ka: 1.8e-5 },
      misterio: { nombre: "Ácido misterioso", corto: "¿?", Ca: 0.1, Ka: null }
    };
    var raiz, cv, gcv, st, anim = 0;
    function nuevo(acido) {
      var a = ACIDOS[acido || "hcl"];
      if (acido === "misterio") a.Ca = Math.round((0.06 + Math.random() * 0.1) * 100) / 100;
      return { acido: acido || "hcl", ind: "fenol", Vb: 0, pts: [[0, ph(acido || "hcl", 0)]], fin: null, gotas: [] };
    }
    function ph(acido, Vb) {
      var a = ACIDOS[acido], Vt = VA + Vb, Ca = a.Ca * VA / Vt, Cb = CB * Vb / Vt;
      if (!a.Ka) { var n = Ca - Cb; return -Math.log10((n + Math.sqrt(n * n + 4 * KW)) / 2); }
      // Ácido débil: H + Na = OH + A-, con A- = Ca·Ka/(Ka + H). Se resuelve por bisección en log(H).
      var lo = -14, hi = 0;
      for (var i = 0; i < 80; i++) {
        var m = (lo + hi) / 2, H = Math.pow(10, m);
        var f = H + Cb - KW / H - Ca * a.Ka / (a.Ka + H);
        if (f > 0) hi = m; else lo = m;
      }
      return -(lo + hi) / 2;
    }
    function colorMatraz(p) {
      if (st.ind === "ninguno") return "#eef6ff";
      return colorIndicador(st.ind, p, "#f4f8fb");
    }

    function arma(cont) {
      raiz = cont; st = nuevo("hcl");
      cont.innerHTML =
        '<div class="lab-dos">' +
        '<div class="lab-sim"><canvas class="ti-canvas" role="img" aria-label="Bureta con base sobre un matraz con ácido"></canvas>' +
        '<div class="lab-lecturas"><span>pH<b id="ti-ph"></b></span><span>Base agregada<b id="ti-vb"></b></span><span>El líquido es<b id="ti-zona"></b></span></div>' +
        '<p class="lab-nota ti-msg" aria-live="polite"></p></div>' +
        '<div class="lab-panel">' +
        '<p class="lab-sub">En el matraz (25 mL)</p><div class="chips ti-acido"><button type="button" class="chip" data-a="hcl">HCl (ácido fuerte)</button><button type="button" class="chip" data-a="vinagre">Vinagre (ácido débil)</button><button type="button" class="chip" data-a="misterio">❓ Ácido misterioso</button></div>' +
        '<p class="lab-sub">Indicador</p><div class="chips ti-ind"><button type="button" class="chip" data-i="fenol">💗 Fenolftaleína</button><button type="button" class="chip" data-i="col">🥬 Col morada</button><button type="button" class="chip" data-i="universal">🎨 Universal</button><button type="button" class="chip" data-i="tornasol">🧻 Tornasol</button><button type="button" class="chip" data-i="ninguno">Ninguno</button></div>' +
        '<p class="lab-sub">Agregar hidróxido de sodio (NaOH 0.10 M)</p>' +
        '<div class="ti-gotas"><button type="button" class="lab-btn" data-v="0.05">💧 1 gota</button><button type="button" class="lab-btn" data-v="0.5">+0.5 mL</button><button type="button" class="lab-btn" data-v="1">+1 mL</button><button type="button" class="lab-btn" data-v="5">+5 mL</button></div>' +
        '<div class="lab-acciones"><button type="button" class="lab-btn claro" data-reinicia>🔄 Empezar de nuevo</button></div>' +
        '<div class="ti-misterio" hidden><p class="lab-nota">Encuentra cuánta base necesitas para neutralizar el ácido y calcula su concentración: <b>C<sub>ácido</sub> = 0.10 × V<sub>base</sub> ÷ 25</b>.</p>' +
        '<label class="lab-control"><span>Mi resultado (mol/L)</span><input type="number" step="0.001" min="0" inputmode="decimal" id="ti-resp" placeholder="0.08"></label><button type="button" class="lab-btn" data-revisa>Revisar</button><p class="ti-res" aria-live="polite"></p></div>' +
        '</div></div>' +
        '<div class="lab-tabla-caja"><p class="lab-sub">Curva de titulación</p><canvas class="ti-graf" role="img" aria-label="Gráfica del pH contra la base agregada"></canvas>' +
        '<p class="lab-nota">Cada punto es una medición del pHmetro. Fíjate en el salto: ahí está el punto de equivalencia, cuando ya agregaste justo la base que se necesitaba.</p></div>';
      cv = $(".ti-canvas", cont); gcv = $(".ti-graf", cont);
      $$(".ti-acido .chip", cont).forEach(function (b) { b.addEventListener("click", function () { var i = st.ind; st = nuevo(b.dataset.a); st.ind = i; $(".ti-res", cont).textContent = ""; $("#ti-resp", cont).value = ""; ui(); }); });
      $$(".ti-ind .chip", cont).forEach(function (b) { b.addEventListener("click", function () { st.ind = b.dataset.i; st.fin = null; ui(); }); });
      $$(".ti-gotas button", cont).forEach(function (b) { b.addEventListener("click", function () { agrega(+b.dataset.v); }); });
      $("[data-reinicia]", cont).addEventListener("click", function () { var i = st.ind, a = st.acido; st = nuevo(a); st.ind = i; ui(); });
      $("[data-revisa]", cont).addEventListener("click", function () {
        var v = parseFloat(($("#ti-resp", cont).value || "").replace(",", ".")), real = ACIDOS.misterio.Ca, out = $(".ti-res", cont);
        if (!(v > 0)) { out.textContent = "Escribe un número, por ejemplo 0.08."; return; }
        if (Math.abs(v - real) / real <= 0.05) { out.textContent = "✅ ¡Correcto! La concentración era " + fija(real, 2) + " mol/L."; suena("bien"); }
        else { out.textContent = "❌ No es. Revisa cuántos mL de base necesitaste justo en el cambio de color y vuelve a calcular."; suena("mal"); }
      });
      ui();
    }

    function agrega(v) {
      if (st.Vb >= 50) { $(".ti-msg", raiz).textContent = "La bureta ya se vació (50 mL). Empieza de nuevo."; return; }
      var antes = ph(st.acido, st.Vb);
      st.Vb = Math.min(50, Math.round((st.Vb + v) * 100) / 100);
      var p = ph(st.acido, st.Vb);
      st.pts.push([st.Vb, p]);
      st.gotas.push({ y: 0, t: performance.now() });
      suena("gota");
      // ¿Cambió el color del indicador?
      if (!st.fin && st.ind !== "ninguno") {
        var umbral = { fenol: 8.2, col: 8.5, universal: 8, tornasol: 7.5 }[st.ind];
        if (antes < umbral && p >= umbral) {
          st.fin = st.Vb;
          suena("nuevo");
        }
      }
      ui();
    }

    function ui() {
      $$(".ti-acido .chip", raiz).forEach(function (b) { b.classList.toggle("activo", b.dataset.a === st.acido); });
      $$(".ti-ind .chip", raiz).forEach(function (b) { b.classList.toggle("activo", b.dataset.i === st.ind); });
      $(".ti-misterio", raiz).hidden = st.acido !== "misterio";
      var p = ph(st.acido, st.Vb);
      $("#ti-ph", raiz).textContent = fija(p, 2);
      $("#ti-vb", raiz).textContent = fija(st.Vb, 2) + " mL";
      $("#ti-zona", raiz).textContent = zonaPh(p);
      var msg = "";
      if (st.fin != null) msg = "🎯 ¡Punto final! El indicador cambió de color con " + fija(st.fin, 2) + " mL de base." + (st.acido === "misterio" ? " Usa ese dato para calcular." : " Con este ácido, el punto de equivalencia está en 25 mL. ¿Qué tan cerca quedaste?");
      else if (st.Vb === 0) msg = "Agrega la base poco a poco. Cerca del cambio de color, usa gotas.";
      $(".ti-msg", raiz).textContent = msg;
      var eq = ACIDOS[st.acido].Ca * VA / CB;
      grafica(gcv, 240, [{ pts: st.pts, color: css("--azul", css("--acento", "#36c")) }, { pts: st.pts, puntos: true, color: css("--azul", css("--acento", "#36c")) }],
        { xl: "Base agregada (mL)", yl: "pH", xmin: 0, xmax: Math.max(30, Math.ceil(st.Vb / 10) * 10), ymin: 0, ymax: 14,
          lineasY: [{ y: 7, texto: "neutro" }], lineasX: st.fin != null && st.acido !== "misterio" ? [{ x: eq, texto: "equivalencia", color: "#e8590c" }] : [] });
      if (!anim) anim = requestAnimationFrame(dibuja);
    }

    function dibuja() {
      anim = 0;
      var A = lienzo(cv, 300), c = A.ctx, w = A.w, h = A.h;
      var tinta = css("--tinta", "#222");
      c.clearRect(0, 0, w, h);
      var cx = Math.min(w / 2, 150);
      // Bureta
      var bx = cx - 9, by = 10, bh = 150;
      c.strokeStyle = tinta; c.lineWidth = 2; c.strokeRect(bx, by, 18, bh);
      var queda = (50 - st.Vb) / 50;
      c.fillStyle = "#cfe3ff"; c.fillRect(bx + 2, by + 2 + (bh - 4) * (1 - queda), 14, (bh - 4) * queda);
      c.fillStyle = tinta; c.font = "9px system-ui"; c.textAlign = "left";
      for (var m = 0; m <= 50; m += 10) { var yy = by + 2 + (bh - 4) * m / 50; c.fillRect(bx + 18, yy, 5, 1); c.fillText(m, bx + 25, yy + 3); }
      c.fillRect(bx + 6, by + bh, 6, 16);
      c.fillStyle = "#666"; c.fillRect(bx - 6, by + bh + 6, 30, 5);
      // Gotas cayendo
      var ahora = performance.now();
      st.gotas = st.gotas.filter(function (g) { return ahora - g.t < 500; });
      c.fillStyle = "#9ec5ff";
      st.gotas.forEach(function (g) { var y = by + bh + 18 + (ahora - g.t) / 500 * 70; c.beginPath(); c.arc(cx, y, 3, 0, Math.PI * 2); c.fill(); });
      // Matraz Erlenmeyer
      var my = 200, mb = 290, cuello = 14, ancho = 64;
      c.beginPath();
      c.moveTo(cx - cuello, my); c.lineTo(cx - cuello, my + 22); c.lineTo(cx - ancho, mb); c.lineTo(cx + ancho, mb); c.lineTo(cx + cuello, my + 22); c.lineTo(cx + cuello, my);
      c.save(); c.clip();
      var p = ph(st.acido, st.Vb), nivel = 40 + st.Vb * 0.6;
      c.fillStyle = colorMatraz(p); c.fillRect(cx - ancho, mb - nivel, ancho * 2, nivel);
      c.restore();
      c.strokeStyle = tinta; c.lineWidth = 2.5; c.stroke();
      // pHmetro
      if (w > 260) {
        var px = Math.min(w - 80, cx + 90);
        c.fillStyle = css("--tarjeta", "#fff"); c.strokeStyle = tinta; c.lineWidth = 2;
        c.beginPath(); c.rect(px, 190, 70, 44); c.fill(); c.stroke();
        c.fillStyle = "#1b4332"; c.fillRect(px + 6, 196, 58, 22);
        c.fillStyle = "#b2f2bb"; c.font = "bold 14px ui-monospace, monospace"; c.textAlign = "center"; c.fillText(fija(p, 2), px + 35, 212);
        c.fillStyle = tinta; c.font = "9px system-ui"; c.fillText("pHmetro", px + 35, 230);
        c.beginPath(); c.moveTo(px, 212); c.quadraticCurveTo(cx + 40, 170, cx + 6, mb - 20); c.stroke();
      }
      if (st.gotas.length) anim = requestAnimationFrame(dibuja);
    }
    function mide() {
      var p = ph(st.acido, st.Vb);
      return { hcl: "HCl", vinagre: "Vinagre", misterio: "Ácido misterioso" }[st.acido] + " con " + fija(st.Vb, 2) + " mL de base: pH " + fija(p, 2) + ", líquido " + zonaPh(p) + "." + (st.fin != null ? " El indicador cambió de color con " + fija(st.fin, 2) + " mL." : "");
    }
    return { arma: arma, entra: function () { ui(); }, sale: function () {}, mide: mide };
  })();

  // =====================================================================
  //  4. COLORES EN LA FLAMA
  // =====================================================================
  var Flama = (function () {
    var M = L.flama || [], raiz, cv, scv, actual = null, misterio = null, racha = 0, anim = 0, chispas = [];
    function nm2rgb(nm) {
      var r = 0, g = 0, b = 0;
      if (nm < 440) { r = -(nm - 440) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
      else if (nm < 510) { g = 1; b = -(nm - 510) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
      else if (nm < 645) { r = 1; g = -(nm - 645) / 65; } else { r = 1; }
      var f = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1;
      return "rgb(" + [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); }).join(",") + ")";
    }
    function arma(cont) {
      raiz = cont;
      cont.innerHTML =
        '<div class="lab-dos">' +
        '<div class="lab-sim"><canvas class="fl-canvas" role="img" aria-label="Mechero encendido"></canvas>' +
        '<p class="lab-sub">Espectroscopio <small>(la luz separada en colores)</small></p><canvas class="fl-espectro" role="img" aria-label="Líneas de color del espectro"></canvas>' +
        '<div class="fl-ficha" aria-live="polite"></div></div>' +
        '<div class="lab-panel"><div class="chips fl-modo"><button type="button" class="chip activo" data-m="libre">🔬 Explorar</button><button type="button" class="chip" data-m="misterio">❓ Muestra misteriosa</button></div>' +
        '<p class="lab-sub fl-instr">Toca una sal para acercarla a la flama</p><div class="fl-sales"></div>' +
        '<div class="lab-acciones"><button type="button" class="lab-btn claro" data-limpia>🧽 Limpiar el alambre</button></div>' +
        '<div class="fl-adivina" hidden><p class="lab-sub">¿Qué metal tiene la muestra?</p><div class="fl-opciones"></div><p class="fl-res" aria-live="polite"></p><button type="button" class="lab-btn" data-otra hidden>Otra muestra</button></div>' +
        '</div></div>';
      cv = $(".fl-canvas", cont); scv = $(".fl-espectro", cont);
      var sales = $(".fl-sales", cont);
      M.forEach(function (m) {
        var b = el("button", "fl-sal"); b.type = "button"; b.dataset.id = m.id;
        b.innerHTML = '<span class="fl-vidrio" style="--c:' + m.color + '"></span><strong>' + esc(m.sal) + '</strong><small>' + esc(m.metal) + '</small>';
        b.addEventListener("click", function () { if (misterio) return; pon(m); });
        sales.appendChild(b);
      });
      var ops = $(".fl-opciones", cont);
      M.forEach(function (m) {
        var b = el("button", "lab-op", m.metal); b.type = "button"; b.dataset.id = m.id;
        b.addEventListener("click", function () { responde(m, b); });
        ops.appendChild(b);
      });
      $$(".fl-modo .chip", cont).forEach(function (b) {
        b.addEventListener("click", function () {
          $$(".fl-modo .chip", cont).forEach(function (x) { x.classList.toggle("activo", x === b); });
          if (b.dataset.m === "misterio") nuevaMuestra(); else { misterio = null; pon(null); modoUI(); }
        });
      });
      $("[data-limpia]", cont).addEventListener("click", function () { if (!misterio) pon(null); });
      $("[data-otra]", cont).addEventListener("click", nuevaMuestra);
      pon(null);
    }
    function modoUI() {
      $(".fl-adivina", raiz).hidden = !misterio;
      $(".fl-sales", raiz).classList.toggle("bloqueado", !!misterio);
      $(".fl-instr", raiz).textContent = misterio ? "Compara la flama y el espectro con lo que ya conoces" : "Toca una sal para acercarla a la flama";
    }
    function nuevaMuestra() {
      misterio = M[Math.floor(Math.random() * M.length)];
      actual = misterio; chispas = [];
      $(".fl-res", raiz).textContent = racha ? "Racha: " + racha + " seguidas" : "";
      $("[data-otra]", raiz).hidden = true;
      $$(".fl-opciones button", raiz).forEach(function (b) { b.disabled = false; b.classList.remove("bien", "mal"); });
      $(".fl-ficha", raiz).innerHTML = '<p class="lab-nota">Una sal sin etiqueta. Observa el color de la flama y sus líneas en el espectroscopio. ¿De qué metal es?</p>';
      modoUI(); espectro(); suena("burbuja");
    }
    function responde(m, b) {
      if (!misterio) return;
      $$(".fl-opciones button", raiz).forEach(function (x) { x.disabled = true; if (x.dataset.id === misterio.id) x.classList.add("bien"); });
      if (m.id === misterio.id) { racha++; suena("bien"); $(".fl-res", raiz).textContent = "✅ ¡Sí! Es " + misterio.metal.toLowerCase() + ". Racha: " + racha + "."; }
      else { racha = 0; b.classList.add("mal"); suena("mal"); $(".fl-res", raiz).textContent = "❌ Era " + misterio.metal.toLowerCase() + ", que arde " + misterio.nombre_color + "."; }
      ficha(misterio);
      $("[data-otra]", raiz).hidden = false;
    }
    function ficha(m) {
      $(".fl-ficha", raiz).innerHTML = m ? '<h3 aria-level="2">' + esc(m.metal) + ' <small>' + esc(m.sal) + '</small></h3><p>Flama <b>' + esc(m.nombre_color) + '</b>. Líneas principales: ' + m.lineas.join(", ") + ' nm.</p><p>' + esc(m.uso) + '</p>'
        : '<p class="lab-nota">Sin sal, la flama del mechero es azul: el gas se quema completo. Ahora acerca una sal.</p>';
    }
    function pon(m) {
      actual = m; chispas = [];
      $$(".fl-sal", raiz).forEach(function (b) { b.classList.toggle("activo", !!m && b.dataset.id === m.id); });
      ficha(m); espectro();
      if (m) suena("burbuja");
    }
    function espectro() {
      var A = lienzo(scv, 64), c = A.ctx, w = A.w, h = A.h;
      c.fillStyle = "#08080c"; c.fillRect(0, 0, w, h);
      var X = function (nm) { return 8 + (nm - 380) / 400 * (w - 16); };
      for (var nm = 380; nm <= 780; nm += 2) { c.fillStyle = nm2rgb(nm); c.globalAlpha = 0.13; c.fillRect(X(nm), 6, X(nm + 2) - X(nm) + 0.5, h - 26); }
      c.globalAlpha = 1;
      if (actual) actual.lineas.forEach(function (l) {
        c.fillStyle = nm2rgb(l); c.shadowColor = nm2rgb(l); c.shadowBlur = 8;
        c.fillRect(X(l) - 1.5, 6, 3, h - 26); c.shadowBlur = 0;
      });
      c.fillStyle = "#bbb"; c.font = "9px system-ui"; c.textAlign = "center";
      [400, 500, 600, 700].forEach(function (n) { c.fillText(n + " nm", X(n), h - 6); });
    }
    function dibuja(t) {
      var A = lienzo(cv, 260), c = A.ctx, w = A.w, h = A.h, cx = w / 2, base = h - 40;
      c.clearRect(0, 0, w, h);
      // Mechero
      c.fillStyle = "#6c757d"; c.fillRect(cx - 12, base - 6, 24, 40); c.fillRect(cx - 36, base + 30, 72, 8);
      c.fillStyle = "#495057"; c.fillRect(cx - 14, base - 10, 28, 6);
      var f = t / 90;
      var alto = 120 + 8 * Math.sin(f) + 5 * Math.sin(f * 2.3);
      // Cono interior azul
      var g1 = c.createLinearGradient(0, base - 10, 0, base - 10 - alto * 0.45);
      g1.addColorStop(0, "rgba(60,90,255,.95)"); g1.addColorStop(1, "rgba(120,160,255,.2)");
      // Flama exterior (color del metal)
      var col = actual ? actual.color : "#4c6ef5", col2 = actual ? actual.color2 : "#91a7ff";
      var g2 = c.createRadialGradient(cx, base - alto * 0.35, 4, cx, base - alto * 0.45, alto * 0.6);
      g2.addColorStop(0, col2); g2.addColorStop(0.55, col); g2.addColorStop(1, "rgba(0,0,0,0)");
      c.globalCompositeOperation = "lighter";
      c.fillStyle = g2; c.globalAlpha = actual ? 0.95 : 0.55;
      c.beginPath(); c.moveTo(cx - 22, base - 8);
      c.bezierCurveTo(cx - 34, base - alto * 0.5, cx - 6 + 6 * Math.sin(f * 1.7), base - alto * 0.8, cx + 3 * Math.sin(f * 2), base - alto);
      c.bezierCurveTo(cx + 6 + 6 * Math.sin(f * 1.3), base - alto * 0.8, cx + 34, base - alto * 0.5, cx + 22, base - 8);
      c.fill();
      c.globalAlpha = 1; c.fillStyle = g1;
      c.beginPath(); c.moveTo(cx - 10, base - 9); c.quadraticCurveTo(cx, base - alto * 0.55, cx + 10, base - 9); c.fill();
      // Chispas
      if (actual && !quieto()) {
        if (chispas.length < 30 && Math.random() < 0.5) chispas.push({ x: cx + (Math.random() - 0.5) * 30, y: base - 30, vx: (Math.random() - 0.5) * 1.2, vy: -1.5 - Math.random() * 2, v: 1 });
        chispas.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.v -= 0.02; c.globalAlpha = Math.max(p.v, 0); c.fillStyle = col2; c.fillRect(p.x, p.y, 2, 2); });
        chispas = chispas.filter(function (p) { return p.v > 0; }); c.globalAlpha = 1;
      }
      c.globalCompositeOperation = "source-over";
      // Alambre con la sal
      if (actual) {
        c.strokeStyle = css("--suave", "#888"); c.lineWidth = 2;
        c.beginPath(); c.moveTo(w - 10, base - 140); c.lineTo(cx + 6, base - 46); c.stroke();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(cx + 6, base - 46, 3, 0, Math.PI * 2); c.fill();
      }
      anim = requestAnimationFrame(dibuja);
    }
    function mide() {
      if (!actual) return "Sin sal: flama azul y sin líneas de colores.";
      return (misterio && $("[data-otra]", raiz).hidden ? "Muestra misteriosa" : actual.metal + " (" + actual.sal + ")") + ": flama " + actual.nombre_color + ". Líneas: " + actual.lineas.join(", ") + " nm.";
    }
    return { mide: mide, arma: arma, entra: function () { cancelAnimationFrame(anim); anim = requestAnimationFrame(dibuja); espectro(); }, sale: function () { cancelAnimationFrame(anim); } };
  })();

  // =====================================================================
  //  5. TORRE DE DENSIDAD
  // =====================================================================
  var Densidad = (function () {
    var D = L.densidad || { liquidos: [], objetos: [] }, raiz, capas = [], objetos = [], ficha = null;
    var ALTO_CAPA = 15; // % de la probeta por líquido
    function arma(cont) {
      raiz = cont;
      cont.innerHTML =
        '<div class="lab-dos">' +
        '<div class="lab-sim de-sim"><div class="de-escala" aria-hidden="true"></div><div class="de-probeta" role="img" aria-label="Probeta con los líquidos y objetos que agregues"><div class="de-capas"></div><div class="de-objs"></div></div><p class="de-vacia lab-nota">La probeta está vacía. Vierte líquidos.</p></div>' +
        '<div class="lab-panel"><p class="lab-sub">1. Vierte líquidos (en el orden que quieras)</p><div class="de-liquidos"></div>' +
        '<p class="lab-sub">2. Suelta objetos</p><div class="de-objetos"></div>' +
        '<div class="lab-acciones"><button type="button" class="lab-btn claro" data-vacia>🚰 Vaciar la probeta</button></div>' +
        '<div class="de-ficha" aria-live="polite"></div><p class="de-aviso lab-nota" aria-live="polite"></p></div>' +
        '</div>';
      var bl = $(".de-liquidos", cont), bo = $(".de-objetos", cont);
      D.liquidos.forEach(function (l) {
        var b = el("button", "de-liq"); b.type = "button"; b.dataset.id = l.id;
        b.innerHTML = '<span style="--c:' + l.color + '"></span>' + esc(l.nombre);
        b.addEventListener("click", function () { vierte(l); });
        bl.appendChild(b);
      });
      D.objetos.forEach(function (o) {
        var b = el("button", "de-obj"); b.type = "button"; b.dataset.id = o.id;
        b.innerHTML = '<span aria-hidden="true">' + o.emoji + '</span>' + esc(o.nombre);
        b.addEventListener("click", function () { suelta(o); });
        bo.appendChild(b);
      });
      $("[data-vacia]", cont).addEventListener("click", function () { capas = []; objetos = []; $(".de-capas", cont).innerHTML = ""; $(".de-objs", cont).innerHTML = ""; pinta(); });
      pinta();
    }
    function vierte(l) {
      if (capas.some(function (c) { return c.id === l.id; })) { $(".de-aviso", raiz).textContent = "Ya hay " + l.nombre.toLowerCase() + " en la probeta."; return; }
      var nodo = el("div", "de-capa"); nodo.style.setProperty("--c", l.color); nodo.style.height = ALTO_CAPA + "%";
      nodo.innerHTML = "<span>" + esc(l.nombre) + " · " + fija(l.d, 2) + " g/mL</span>";
      nodo.style.bottom = (capas.length * ALTO_CAPA) + "%"; // entra arriba…
      $(".de-capas", raiz).appendChild(nodo);
      capas.push({ id: l.id, d: l.d, nombre: l.nombre, nodo: nodo });
      suena("gota");
      var msg = "";
      var orden = capas.slice().sort(function (a, b) { return b.d - a.d; });
      if (orden[orden.length - 1].id !== l.id) msg = "El " + l.nombre.toLowerCase() + " es más denso que lo que ya estaba arriba, así que baja y se acomoda en su lugar.";
      if (capas.some(function (c) { return c.id === "alcohol"; }) && capas.some(function (c) { return c.id === "agua"; })) msg += (msg ? " " : "") + "Ojo: en la vida real el alcohol y el agua se terminan mezclando. Para la torre se vierte muy despacio por la orilla.";
      $(".de-aviso", raiz).textContent = msg;
      setTimeout(function () { pinta(); }, quieto() ? 0 : 450); // …y luego baja a su lugar
      pinta(true);
    }
    function suelta(o) {
      var i = objetos.indexOf(o);
      if (i >= 0) objetos.splice(i, 1); else objetos.push(o);
      mide(o); pinta(); suena("gota");
    }
    function mide(o) {
      ficha = o;
      var V = o.m / o.d, f = $(".de-ficha", raiz);
      f.innerHTML = '<p class="lab-sub">' + o.emoji + ' ' + esc(o.nombre) + '</p><p>En la balanza: <b>' + fija(o.m, 1) + ' g</b>. En la probeta desplaza <b>' + fija(V, 2) + ' mL</b> de agua.</p>' +
        '<label class="lab-control"><span>¿Cuál es su densidad? (g/mL)</span><input type="number" step="0.01" min="0" inputmode="decimal" class="de-resp" placeholder="masa ÷ volumen"></label>' +
        '<button type="button" class="lab-btn chico" data-rev>Revisar</button> <span class="de-res" aria-live="polite"></span>';
      $("[data-rev]", f).addEventListener("click", function () {
        var v = parseFloat(($(".de-resp", f).value || "").replace(",", ".")), res = $(".de-res", f);
        if (!(v > 0)) { res.textContent = "Divide la masa entre el volumen."; return; }
        if (Math.abs(v - o.d) / o.d <= 0.04) { res.textContent = "✅ Sí: " + fija(o.d, 2) + " g/mL. " + explica(o); suena("bien"); }
        else { res.textContent = "❌ Revisa la división: " + fija(o.m, 1) + " ÷ " + fija(V, 2) + "."; suena("mal"); }
      });
    }
    function explica(o) {
      if (o.d < 1) return "Es menos densa que el agua, así que en agua flota.";
      return "Es más densa que el agua, así que en agua se hunde.";
    }
    function pinta(soloEntrada) {
      var orden = capas.slice().sort(function (a, b) { return b.d - a.d; });
      if (!soloEntrada) orden.forEach(function (c, i) { c.nodo.style.bottom = (i * ALTO_CAPA) + "%"; c.nodo.style.zIndex = 1; });
      $(".de-vacia", raiz).hidden = capas.length > 0;
      // Objetos: se quedan arriba de la capa más alta que todavía es más densa que ellos.
      var cont = $(".de-objs", raiz); cont.innerHTML = "";
      var porNivel = {};
      objetos.forEach(function (o) {
        var k = 0;
        orden.forEach(function (c, i) { if (c.d > o.d) k = i + 1; });
        var flota = k === orden.length && orden.length > 0;
        porNivel[k] = (porNivel[k] || 0) + 1;
        var n = el("span", "de-o", o.emoji);
        n.title = o.nombre;
        var y = k * ALTO_CAPA;
        n.style.bottom = "calc(" + y + "% + " + (k === 0 ? 2 : -10) + "px)";
        n.style.left = (14 + ((porNivel[k] - 1) * 24) % 70) + "%";
        if (flota && o.d < 0.5) n.style.bottom = "calc(" + y + "% - 4px)";
        cont.appendChild(n);
      });
      $$(".de-obj", raiz).forEach(function (b) { b.classList.toggle("activo", objetos.some(function (o) { return o.id === b.dataset.id; })); });
      $$(".de-liq", raiz).forEach(function (b) { b.classList.toggle("activo", capas.some(function (c) { return c.id === b.dataset.id; })); });
    }
    function mide() {
      if (!capas.length) return "";
      var orden = capas.slice().sort(function (a, b) { return b.d - a.d; });
      return "De abajo hacia arriba: " + orden.map(function (c) { return c.nombre.toLowerCase(); }).join(", ") + "." + objetos.map(function (o) {
        var k = 0; orden.forEach(function (c, i) { if (c.d > o.d) k = i + 1; });
        return " " + o.nombre + " (" + fija(o.m, 1) + " g): " + (k === 0 ? "se hundió hasta el fondo" : k === orden.length ? "flota arriba de todo" : "se quedó entre " + orden[k - 1].nombre.toLowerCase() + " y " + orden[k].nombre.toLowerCase()) + ".";
      }).join("");
    }
    return { arma: arma, entra: function () {}, sale: function () {}, mide: mide };
  })();

  // =====================================================================
  //  6. CALOR Y CAMBIOS DE ESTADO
  // =====================================================================
  var Calor = (function () {
    var LUGARES = [
      { id: "mar", nombre: "🏖️ Nivel del mar", P: 1 },
      { id: "zac", nombre: "⛰️ Zacatecas (2,400 m)", P: 0.75 },
      { id: "everest", nombre: "🏔️ Monte Everest", P: 0.33 },
      { id: "olla", nombre: "🍲 Olla exprés", P: 2 }
    ];
    var CH = 2.09, LF = 334, CA = 4.18, LV = 2257, T0 = -20;
    var raiz, cv, gcv, st, anim = 0, ult = 0, burb = [];
    function hierve(P) { return 1730.63 / (8.07131 - Math.log10(P * 760)) - 233.426; }
    function nuevo(lugar) { return { lugar: lugar || LUGARES[1], m: 100, W: 500, Q: 0, t: 0, corre: false, vel: 10, pts: [[0, T0]] }; }
    // Del calor recibido sale la temperatura y cuánto hay de cada estado.
    function estado() {
      var m = st.m, Tb = hierve(st.lugar.P), Q = st.Q;
      var q1 = m * CH * (0 - T0), q2 = m * LF, q3 = m * CA * Tb, q4 = m * LV;
      if (Q < q1) return { T: T0 + Q / (m * CH), hielo: 1, agua: 0, vapor: 0, fase: "El hielo se calienta", Tb: Tb };
      Q -= q1;
      if (Q < q2) { var f = Q / q2; return { T: 0, hielo: 1 - f, agua: f, vapor: 0, fase: "Se derrite: hielo y agua a 0 °C", Tb: Tb }; }
      Q -= q2;
      if (Q < q3) return { T: Q / (m * CA), hielo: 0, agua: 1, vapor: 0, fase: "El agua se calienta", Tb: Tb };
      Q -= q3;
      if (Q < q4) { var g = Q / q4; return { T: Tb, hielo: 0, agua: 1 - g, vapor: g, fase: "Hierve a " + fija(Tb, 1) + " °C: el agua se vuelve vapor", Tb: Tb }; }
      return { T: Tb, hielo: 0, agua: 0, vapor: 1, fase: "Ya se evaporó toda el agua", Tb: Tb, fin: true };
    }
    function arma(cont) {
      raiz = cont; st = nuevo();
      cont.innerHTML =
        '<div class="lab-dos">' +
        '<div class="lab-sim"><canvas class="ca-canvas" role="img" aria-label="Olla con hielo en una parrilla"></canvas>' +
        '<div class="lab-lecturas"><span>Temperatura<b id="ca-T"></b></span><span>Tiempo<b id="ca-t"></b></span><span>Hierve a<b id="ca-tb"></b></span></div>' +
        '<p class="ca-fase" aria-live="polite"></p></div>' +
        '<div class="lab-panel"><p class="lab-sub">¿Dónde está la olla?</p><div class="chips ca-lugar">' +
        LUGARES.map(function (l) { return '<button type="button" class="chip" data-l="' + l.id + '">' + l.nombre + ' <small>' + fija(l.P, 2) + ' atm</small></button>'; }).join("") + '</div>' +
        '<label class="lab-control"><span>🔥 Potencia de la parrilla <output id="ca-w-o"></output></span><input type="range" id="ca-w" min="100" max="1500" step="50" value="500"></label>' +
        '<label class="lab-control"><span>🧊 Hielo en la olla <output id="ca-m-o"></output></span><input type="range" id="ca-m" min="50" max="500" step="10" value="100"></label>' +
        '<div class="chips ca-vel"><button type="button" class="chip" data-v="10">×10</button><button type="button" class="chip" data-v="30">×30</button><button type="button" class="chip" data-v="90">×90</button></div>' +
        '<div class="lab-acciones"><button type="button" class="lab-btn" data-corre>▶ Calentar</button><button type="button" class="lab-btn claro" data-reinicia>🔄 Empezar de nuevo</button></div>' +
        '<p class="lab-nota">El hielo empieza a −20 °C. La rapidez solo acelera el reloj; la física es la misma.</p></div></div>' +
        '<div class="lab-tabla-caja"><p class="lab-sub">Curva de calentamiento</p><canvas class="ca-graf" role="img" aria-label="Temperatura contra tiempo"></canvas>' +
        '<p class="lab-nota">Los escalones planos son los cambios de estado: toda la energía se va en romper el hielo o en convertir el agua en vapor, no en subir la temperatura.</p></div>';
      cv = $(".ca-canvas", cont); gcv = $(".ca-graf", cont);
      $$(".ca-lugar .chip", cont).forEach(function (b) { b.addEventListener("click", function () { var w = st.W, m = st.m, v = st.vel; st = nuevo(LUGARES.filter(function (l) { return l.id === b.dataset.l; })[0]); st.W = w; st.m = m; st.vel = v; ui(); }); });
      $$(".ca-vel .chip", cont).forEach(function (b) { b.addEventListener("click", function () { st.vel = +b.dataset.v; ui(); }); });
      $("#ca-w", cont).addEventListener("input", function () { st.W = +this.value; ui(); });
      $("#ca-m", cont).addEventListener("input", function () { if (st.Q > 0) { this.value = st.m; $(".ca-fase", raiz).textContent = "Para cambiar la cantidad de hielo, empieza de nuevo."; return; } st.m = +this.value; ui(); });
      $("[data-corre]", cont).addEventListener("click", function () { if (estado().fin) return; st.corre = !st.corre; ui(); });
      $("[data-reinicia]", cont).addEventListener("click", function () { var l = st.lugar, w = st.W, v = st.vel; st = nuevo(l); st.W = w; st.vel = v; $("#ca-m", cont).value = st.m; ui(); });
      ui();
    }
    function ui() {
      $$(".ca-lugar .chip", raiz).forEach(function (b) { b.classList.toggle("activo", b.dataset.l === st.lugar.id); });
      $$(".ca-vel .chip", raiz).forEach(function (b) { b.classList.toggle("activo", +b.dataset.v === st.vel); });
      $("#ca-w-o", raiz).textContent = st.W + " W";
      $("#ca-m-o", raiz).textContent = st.m + " g";
      var e = estado();
      $("#ca-T", raiz).textContent = fija(e.T, 1) + " °C";
      $("#ca-t", raiz).textContent = Math.floor(st.t / 60) + " min " + Math.floor(st.t % 60) + " s";
      $("#ca-tb", raiz).textContent = fija(e.Tb, 1) + " °C";
      $(".ca-fase", raiz).textContent = e.fase;
      $("[data-corre]", raiz).textContent = e.fin ? "✔ Terminó" : st.corre ? "⏸ Pausa" : (st.Q ? "▶ Seguir" : "▶ Calentar");
      graf();
    }
    function graf() {
      var Tb = hierve(st.lugar.P);
      grafica(gcv, 220, [{ pts: st.pts.map(function (p) { return [p[0] / 60, p[1]]; }), color: "#e8590c" }],
        { xl: "Tiempo (min)", yl: "Temperatura (°C)", xmin: 0, xmax: Math.max(5, Math.ceil(st.t / 60 / 5) * 5), ymin: -25, ymax: 130,
          lineasY: [{ y: 0, texto: "0 °C: se derrite", color: "#1c7ed6" }, { y: Tb, texto: fija(Tb, 1) + " °C: hierve", color: "#e03131" }] });
    }
    function dibuja(dt) {
      var A = lienzo(cv, 260), c = A.ctx, w = A.w, h = A.h, e = estado(), cx = Math.min(w / 2, 170);
      var tinta = css("--tinta", "#222");
      c.clearRect(0, 0, w, h);
      var ox = cx - 80, oy = 70, ow = 160, oh = 120;
      // Vapor
      if (e.T >= e.Tb - 0.01 && e.agua > 0 && !quieto()) {
        c.fillStyle = css("--suave", "#aaa");
        for (var s = 0; s < 6; s++) {
          var tt = (performance.now() / 1000 + s * 0.4) % 2.4;
          c.globalAlpha = Math.max(0, 0.35 - tt * 0.14);
          c.beginPath(); c.arc(ox + 30 + s * 20 + Math.sin(tt * 3 + s) * 6, oy - tt * 30, 8 + tt * 6, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }
      // Agua
      var nivel = (e.agua + e.hielo * 0.9) * (oh - 30);
      c.fillStyle = "rgba(77,171,247,.55)";
      c.fillRect(ox + 3, oy + oh - nivel - 3, ow - 6, e.agua * (oh - 30));
      // Hielo (cubos que se achican)
      if (e.hielo > 0) {
        var n = Math.max(1, Math.round(st.m / 25)), lado = 26 * Math.sqrt(e.hielo);
        c.fillStyle = "rgba(220,240,255,.95)"; c.strokeStyle = "#74c0fc"; c.lineWidth = 1.5;
        for (var i = 0; i < Math.min(n, 12); i++) {
          var col = i % 5, fila = Math.floor(i / 5);
          var x = ox + 10 + col * 29, y = oy + oh - 6 - lado - fila * (lado + 2) - (e.agua > 0.3 ? 8 : 0);
          c.fillRect(x, y, lado, lado); c.strokeRect(x, y, lado, lado);
        }
      }
      // Burbujas al hervir
      if (e.T >= e.Tb - 0.01 && e.agua > 0 && st.corre) {
        if (burb.length < 40) burb.push({ x: ox + 10 + Math.random() * (ow - 20), y: oy + oh - 8, r: 2 + Math.random() * 4 });
      }
      c.strokeStyle = "#fff"; c.lineWidth = 1.5;
      var sup = oy + oh - 3 - e.agua * (oh - 30);
      burb.forEach(function (b) { b.y -= (40 + b.r * 10) * dt * 2; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke(); });
      burb = burb.filter(function (b) { return b.y > sup && e.agua > 0; });
      // Olla
      c.strokeStyle = tinta; c.lineWidth = 3;
      c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox, oy + oh); c.lineTo(ox + ow, oy + oh); c.lineTo(ox + ow, oy); c.stroke();
      c.beginPath(); c.moveTo(ox - 16, oy + 14); c.lineTo(ox, oy + 14); c.moveTo(ox + ow, oy + 14); c.lineTo(ox + ow + 16, oy + 14); c.stroke();
      if (st.lugar.id === "olla") { c.fillStyle = css("--suave", "#888"); c.fillRect(ox - 6, oy - 10, ow + 12, 10); c.fillRect(cx - 4, oy - 22, 8, 12); }
      // Parrilla
      var fy = oy + oh + 6;
      c.fillStyle = "#495057"; c.fillRect(ox - 10, fy + 22, ow + 20, 8);
      if (st.corre && !e.fin) {
        var tam = 8 + st.W / 1500 * 18, t = performance.now() / 110;
        for (var k = 0; k < 7; k++) {
          var fx = ox + 12 + k * (ow - 24) / 6, hh = tam * (1 + 0.2 * Math.sin(t + k));
          var g = c.createLinearGradient(0, fy + 22, 0, fy + 22 - hh);
          g.addColorStop(0, "#3b5bdb"); g.addColorStop(1, "rgba(255,146,43,.2)");
          c.fillStyle = g; c.beginPath(); c.ellipse(fx, fy + 22 - hh / 2, 5, hh / 2, 0, 0, Math.PI * 2); c.fill();
        }
      }
      // Termómetro
      var tx = Math.min(w - 40, ox + ow + 46), ty = 30, th = 170;
      c.strokeStyle = tinta; c.lineWidth = 2; c.strokeRect(tx - 6, ty, 12, th);
      c.beginPath(); c.arc(tx, ty + th + 10, 11, 0, Math.PI * 2); c.fillStyle = "#e03131"; c.fill(); c.stroke();
      var frac = limita((e.T + 25) / 155, 0, 1);
      c.fillStyle = "#e03131"; c.fillRect(tx - 3, ty + th * (1 - frac), 6, th * frac + 2);
      c.fillStyle = tinta; c.font = "9px system-ui"; c.textAlign = "left";
      [-20, 0, 50, 100, 120].forEach(function (v) { var y = ty + th * (1 - (v + 25) / 155); c.fillRect(tx + 6, y, 4, 1); c.fillText(v + "°", tx + 12, y + 3); });
    }
    function bucle(t) {
      var dt = ult ? Math.min((t - ult) / 1000, 0.05) : 0; ult = t;
      if (st.corre) {
        var e = estado();
        if (e.fin) { st.corre = false; ui(); suena("nuevo"); }
        else {
          st.Q += st.W * dt * st.vel; st.t += dt * st.vel;
          var e2 = estado(), ultimo = st.pts[st.pts.length - 1];
          if (st.t - ultimo[0] > 2 || Math.abs(e2.T - ultimo[1]) > 0.8) st.pts.push([st.t, e2.T]);
          if (!bucle._k || t - bucle._k > 200) { bucle._k = t; ui(); }
        }
      }
      dibuja(dt);
      anim = requestAnimationFrame(bucle);
    }
    function mide() {
      var e = estado(); if (!st.Q) return "";
      return st.lugar.nombre.replace(/^\S+ /, "") + ", " + st.m + " g y " + st.W + " W, a los " + Math.floor(st.t / 60) + " min " + Math.floor(st.t % 60) + " s: " + fija(e.T, 1) + " °C. " + e.fase + ".";
    }
    return { mide: mide, arma: arma, entra: function () { ult = 0; cancelAnimationFrame(anim); anim = requestAnimationFrame(bucle); graf(); }, sale: function () { cancelAnimationFrame(anim); if (st) st.corre = false; } };
  })();

  // =====================================================================
  //  Navegación entre experimentos (#id)
  // =====================================================================
  var EXP = { mezclas: Mezclas, gases: Gases, titulacion: Titulacion, flama: Flama, densidad: Densidad, calor: Calor };
  var armados = {}, abierto = null;
  function ruta() {
    var id = location.hash.replace("#", "");
    if (!EXP[id]) id = null;
    if (abierto && abierto !== id) EXP[abierto].sale();
    $("#lab-menu").hidden = !!id;
    var cab = $(".lab-cabeza"); if (cab) cab.hidden = !!id;
    $$(".lab-exp").forEach(function (s) { s.hidden = s.dataset.exp !== id; });
    if (id) {
      var sec = $("#lab-" + id);
      if (!armados[id]) {
        armados[id] = true;
        guiaArriba(id, $(".lab-guia", sec));
        EXP[id].arma($(".lab-zona", sec));
        guiaCierre(id, $(".lab-cierre", sec));
        misiones(id, $(".lab-misiones", sec));
      }
      EXP[id].entra();
      window.scrollTo(0, 0);
    }
    abierto = id;
    pintaMenu();
  }
  function pintaMenu() {
    var h = (lee().hallazgos || []).length, c = $("#lab-cuenta");
    var g = lee().g || {};
    $$(".lab-tarjeta").forEach(function (a) {
      var x = g[a.getAttribute("href").slice(1)] || {}, s = $(".lab-estado", a), t = x.v && x.k != null ? "✓ Con conclusión" : (x.o || []).length || x.c ? "En curso" : "";
      if (!s && t) { s = el("small", "lab-estado"); a.appendChild(s); } if (s) s.textContent = t;
    });
    if (c) c.textContent = h ? "Llevas " + h + " descubrimientos en la Mesa de mezclas." : "";
  }
  document.addEventListener("visibilitychange", function () {
    if (!abierto) return;
    if (document.hidden) EXP[abierto].sale(); else EXP[abierto].entra();
  });
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (abierto) EXP[abierto].entra(); }, 200); });
  window.addEventListener("hashchange", ruta);
  ruta();
})();
