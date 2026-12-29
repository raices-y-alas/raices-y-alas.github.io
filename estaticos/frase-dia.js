// Phrasal verb y modismo del día (juegos.html#frase). Datos en contenido/frases.yaml (JUEGOS.frases).
// Cada día (hora del centro de México) sale el siguiente phrasal verb y el siguiente modismo de la lista.
// Mini reto de 6 preguntas: significado, completar, escuchar, modismo, completar el modismo y un repaso de días anteriores.
// Cupón "frase" (puntos.js): 6 de 6 en difícil; +1 con racha de 7 días.
window.RAFraseDia = function (H) {
  var D = H.D, el = H.el, panel = H.panel, lee = H.lee, guarda = H.guarda, mezcla = H.mezcla;
  var F = D.frases || {}, PV = F.phrasal || [], MO = F.modismos || [];
  if (!PV.length || !MO.length) return;
  var PARTICULAS = ["up", "down", "out", "off", "on", "in", "away", "back", "over", "for", "after", "along", "with", "into", "across", "about", "by", "forward"];
  var NIVEL_TXT = { facil: "3 opciones", medio: "4 opciones", dificil: "escribes las palabras" };
  var st = { nivel: "medio" };
  function dia(desfase) { return Math.floor((Date.now() - 216e5) / 864e5) + (desfase || 0); }
  function clave(d) { return new Date(d * 864e5).toISOString().slice(0, 10); }
  // El 19 de diciembre de 2026 (día 20806) empieza la lista; así va de A1 a C1 y vuelve a empezar.
  var INICIO = 20806;
  function pv(d) { d -= INICIO; return PV[((d % PV.length) + PV.length) % PV.length]; }
  function mo(d) { d -= INICIO; return MO[((d % MO.length) + MO.length) % MO.length]; }
  function limpio(t) { return String(t).replace(/\[|\]/g, ""); }
  function hueco(t) { return String(t).replace(/\[[^\]]*\]/, "____"); }
  function clave2(t) { var m = /\[([^\]]*)\]/.exec(t); return m ? m[1] : ""; }
  function norm(t) { return String(t || "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim(); }
  function di(t, lento) {
    if (H.dice) return H.dice(limpio(t), lento ? 0.65 : 0.9);
    if (!window.speechSynthesis) { RAVoz.lanza(); return false; }
    var u = new SpeechSynthesisUtterance(limpio(t)); u.lang = "en-US"; u.rate = lento ? 0.65 : 0.9; speechSynthesis.cancel(); RAVoz.lanza(u); return true;
  }
  function boton(txt, cls, fn) { var b = el("button", cls || "boton", txt); b.type = "button"; b.onclick = fn; return b; }
  function bocina(texto, etiqueta) { var b = boton("🔊", "fd-oir", function () { di(texto); }); b.setAttribute("aria-label", etiqueta || "Escuchar"); return b; }
  // Ejemplo con la palabra clave resaltada.
  function ejemplo(t) {
    var p = el("p", "fd-ej"), partes = String(t).split(/\[|\]/);
    partes.forEach(function (x, i) { p.appendChild(i === 1 ? el("mark", null, x) : document.createTextNode(x)); });
    return p;
  }
  function otros(lista, actual, campo, n) {
    var vistos = {}; vistos[actual[campo]] = 1;
    return mezcla(lista).filter(function (x) { if (vistos[x[campo]]) return false; vistos[x[campo]] = 1; return true; }).slice(0, n).map(function (x) { return x[campo]; });
  }
  function hechos() { return lee("frase", { d: {} }); }
  function racha(h) { var n = 0, d = dia(); if (h.d[clave(d)] == null) d--; while (h.d[clave(d)] != null) { n++; d--; } return n; }

  // ---------- Tarjetas ----------
  function tarjetaPV(x, cont) {
    var c = el("article", "fd-tarjeta fd-pv"); cont.appendChild(c);
    var cab = el("p", "fd-tipo", "Phrasal verb · " + x.n); c.appendChild(cab);
    var t = el("div", "fd-fila"); t.appendChild(el("h3", "fd-frase", x.v)); t.appendChild(bocina(x.v, "Escuchar el phrasal verb")); c.appendChild(t);
    c.appendChild(el("p", "fd-sig", x.es));
    var e = el("div", "fd-fila"); e.appendChild(ejemplo(x.ej)); e.appendChild(bocina(x.ej, "Escuchar el ejemplo")); c.appendChild(e);
    c.appendChild(el("p", "fd-tr", x.tr));
    return c;
  }
  function tarjetaMO(x, cont) {
    var c = el("article", "fd-tarjeta fd-mo"); cont.appendChild(c);
    c.appendChild(el("p", "fd-tipo", "Modismo (idiom)"));
    var t = el("div", "fd-fila"); t.appendChild(el("h3", "fd-frase", x.m)); t.appendChild(bocina(x.m, "Escuchar el modismo")); c.appendChild(t);
    c.appendChild(el("p", "fd-sig", "Significa: " + x.es));
    if (x.eq) c.appendChild(el("p", "fd-eq", "En México diríamos: «" + x.eq.replace(/\.$/, "") + "»"));
    var e = el("div", "fd-fila"); e.appendChild(ejemplo(x.ej)); e.appendChild(bocina(x.ej, "Escuchar el ejemplo")); c.appendChild(e);
    c.appendChild(el("p", "fd-tr", x.tr));
    return c;
  }

  // ---------- Página ----------
  function frase() {
    var d = dia(), hoyPV = pv(d), hoyMO = mo(d), h = hechos(), hoy = h.d[clave(d)];
    H.cabecera("Phrasal verb y modismo del día", "Cada día hay uno nuevo de cada uno. Escúchalos, léelos en voz alta y haz el mini reto.");
    var fecha = new Date(d * 864e5).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    panel.appendChild(el("p", "fd-fecha", fecha.charAt(0).toUpperCase() + fecha.slice(1)));
    var dos = el("div", "fd-dos"); panel.appendChild(dos);
    tarjetaPV(hoyPV, dos); tarjetaMO(hoyMO, dos);

    var reto = el("section", "fd-reto"); panel.appendChild(reto);
    reto.appendChild(el("h3", null, "🎯 Mini reto"));
    reto.appendChild(el("p", "nota-reco", "6 preguntas: los de hoy y uno de días anteriores. Con 6 de 6 en difícil ganas un cupón si tienes cuenta."));
    var r = racha(h);
    if (hoy != null) reto.appendChild(el("p", "racha", "✓ Hoy ya lo hiciste: " + hoy + " de 6 · 🔥 " + r + (r === 1 ? " día" : " días seguidos")));
    else if (r) reto.appendChild(el("p", "racha", "🔥 Racha: " + r + (r === 1 ? " día" : " días seguidos") + "."));
    reto.appendChild(H.chipsNivel ? H.chipsNivel(st.nivel, function (nv) { st.nivel = nv; frase(); }, NIVEL_TXT) : el("span"));
    reto.appendChild(boton(hoy != null ? "Hacerlo otra vez" : "Empezar el reto", "boton", function () { jugar(d); }));

    // Días anteriores: para repasar.
    var ant = el("details", "fd-caja"); panel.appendChild(ant);
    ant.appendChild(el("summary", null, "📅 Los de días anteriores"));
    var ul = el("ul", "fd-lista"); ant.appendChild(ul);
    for (var i = 1; i <= 7; i++) {
      var a = pv(d - i), b = mo(d - i);
      var li = el("li"); li.appendChild(el("span", "fd-cuando", i === 1 ? "Ayer" : "Hace " + i + " días"));
      li.appendChild(fila(a.v, a.es)); li.appendChild(fila(b.m, b.es)); ul.appendChild(li);
    }
    // Lista completa, agrupada por nivel.
    var todo = el("details", "fd-caja"); panel.appendChild(todo);
    todo.appendChild(el("summary", null, "📚 Todos los phrasal verbs (" + PV.length + ") y modismos (" + MO.length + ")"));
    var niveles = {};
    PV.forEach(function (x) { (niveles[x.n] = niveles[x.n] || []).push(x); });
    Object.keys(niveles).sort().forEach(function (n) {
      todo.appendChild(el("p", "papa-etiqueta", "Phrasal verbs · " + n));
      var l = el("ul", "fd-lista"); niveles[n].forEach(function (x) { var li = el("li"); li.appendChild(fila(x.v, x.es, x.ej)); l.appendChild(li); }); todo.appendChild(l);
    });
    todo.appendChild(el("p", "papa-etiqueta", "Modismos"));
    var lm = el("ul", "fd-lista"); MO.forEach(function (x) { var li = el("li"); li.appendChild(fila(x.m, x.es + (x.eq ? " («" + x.eq.replace(/\.$/, "") + "»)" : ""), x.ej)); lm.appendChild(li); }); todo.appendChild(lm);
  }
  function fila(en, es, ej) {
    var f = el("div", "fd-item");
    var t = el("div"); t.appendChild(el("strong", null, en)); t.appendChild(document.createTextNode(" · " + es));
    if (ej) t.appendChild(el("small", null, limpio(ej)));
    f.appendChild(t); f.appendChild(bocina(ej || en)); return f;
  }

  // ---------- Mini reto ----------
  function preguntas(d) {
    var x = pv(d), y = mo(d), nOp = st.nivel === "facil" ? 2 : 3, dif = st.nivel === "dificil";
    var part = clave2(x.ej), pal = clave2(y.ej);
    var atras = 1 + Math.floor(Math.random() * 14), rep = Math.random() < 0.5 ? { en: pv(d - atras).v, ok: pv(d - atras).es, lista: PV, campo: "es", obj: pv(d - atras) } : { en: mo(d - atras).m, ok: mo(d - atras).es, lista: MO, campo: "es", obj: mo(d - atras) };
    return [
      { p: "¿Qué significa «" + x.v + "»?", ok: x.es, ops: otros(PV, x, "es", nOp), e: limpio(x.ej) + " = " + x.tr, oir: x.v },
      { p: "Completa la oración:", frase: hueco(x.ej), pista: x.tr, ok: part, ops: mezcla(PARTICULAS.filter(function (w) { return w !== part; })).slice(0, nOp), escribe: dif, e: limpio(x.ej) },
      { p: "Escucha y elige la oración que oíste:", audio: x.ej, ok: limpio(x.ej), ops: otros(PV, x, "ej", nOp).map(limpio), e: x.tr },
      { p: "¿Qué significa «" + y.m + "»?", ok: y.es, ops: otros(MO, y, "es", nOp), e: (y.eq ? "En México diríamos: «" + y.eq.replace(/\.$/, "") + "». " : "") + limpio(y.ej), oir: y.m },
      { p: "Completa el modismo:", frase: hueco(y.ej), pista: y.tr, ok: pal, ops: mezcla(y.d).slice(0, nOp), escribe: dif, e: limpio(y.ej) },
      { p: "Repaso de " + (atras === 1 ? "ayer" : "hace " + atras + " días") + ": ¿qué significa «" + rep.en + "»?", ok: rep.ok, ops: otros(rep.lista, rep.obj, rep.campo, nOp), e: limpio(rep.obj.ej) + " = " + rep.obj.tr, oir: rep.en }
    ];
  }
  function jugar(d) {
    var Q = preguntas(d), n = 0, bien = 0, errores = [];
    H.cabecera("Mini reto del día", (st.nivel === "dificil" ? "Difícil: escribe las palabras que faltan." : "Toca la respuesta correcta.") + " 6 preguntas.");
    var caja = el("div", "quiz fd-quiz"); panel.appendChild(caja);
    function pregunta() {
      var q = Q[n];
      caja.innerHTML = "";
      caja.appendChild(el("p", "quiz-avance", "Pregunta " + (n + 1) + " de " + Q.length));
      var cab = el("div", "fd-fila"); cab.appendChild(el("p", "quiz-pregunta", q.p)); if (q.oir) cab.appendChild(bocina(q.oir)); caja.appendChild(cab);
      if (q.audio) {
        var oir = el("div", "fd-escucha");
        oir.appendChild(boton("🔊 Escuchar", "boton", function () { di(q.audio); }));
        oir.appendChild(boton("🐢 Más lento", "boton-claro", function () { di(q.audio, true); }));
        caja.appendChild(oir);
        // Sin audio se elige por el significado.
        var leida = false, bl = boton("📖 No puedo oírla", "boton-claro", function () {
          if (leida) return; leida = true; oir.hidden = true;
          cab.querySelector(".quiz-pregunta").textContent = "Elige la oración que significa: «" + q.e + "»";
        });
        oir.appendChild(bl);
        RAVoz.siFalla(oir, bl.onclick);
        if (!leida) setTimeout(function () { if (oir.isConnected && !leida) di(q.audio); }, 300);
      }
      if (q.frase) { caja.appendChild(el("p", "fd-hueco", q.frase)); caja.appendChild(el("p", "fd-tr", q.pista)); }
      var fb = el("p", "quiz-explica");
      function responde(ok, nodo, ops) {
        if (ok) { bien++; fb.textContent = "¡Correcto! " + q.e; fb.className = "quiz-explica ok"; }
        else { fb.textContent = "La respuesta es «" + q.ok + "». " + q.e; fb.className = "quiz-explica mal"; errores.push({ q: (q.frase || q.p), a: q.ok, e: q.e, m: "Inglés" }); }
        caja.appendChild(fb);
        var sig = boton(n + 1 < Q.length ? "Siguiente →" : "Ver resultado", "boton", function () { n++; n < Q.length ? pregunta() : final(); });
        caja.appendChild(sig); sig.focus({ preventScroll: true }); sig.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      if (q.escribe) {
        var f = el("form", "escribe"), i = el("input"); i.autocomplete = "off"; i.autocapitalize = "off"; i.spellcheck = false; i.placeholder = "Escribe la palabra que falta";
        var b = el("button", "boton", "Revisar"); b.type = "submit"; f.appendChild(i); f.appendChild(b); caja.appendChild(f);
        f.onsubmit = function (e) {
          e.preventDefault(); if (!i.value.trim() || i.disabled) return;
          var ok = norm(i.value) === norm(q.ok); i.disabled = b.disabled = true;
          i.classList.add(ok ? "correcta" : "incorrecta"); responde(ok);
        };
        setTimeout(function () { i.focus({ preventScroll: true }); }, 50);
      } else {
        var ops = el("div", "quiz-opciones"); caja.appendChild(ops);
        var todas = mezcla([q.ok].concat(q.ops));
        todas.forEach(function (o) {
          var bt = el("button", "opcion", o); bt.type = "button";
          bt.onclick = function () {
            ops.querySelectorAll("button").forEach(function (x) { x.disabled = true; if (x.textContent === q.ok) x.classList.add("correcta"); });
            if (o !== q.ok) bt.classList.add("incorrecta");
            responde(o === q.ok);
          };
          ops.appendChild(bt);
        });
      }
    }
    function final() {
      caja.innerHTML = "";
      var h = hechos(), k = clave(d);
      h.d[k] = Math.max(bien, h.d[k] || 0);
      // Solo se guardan los últimos 60 días.
      Object.keys(h.d).sort().slice(0, -60).forEach(function (x) { delete h.d[x]; });
      guarda("frase", h);
      var r = racha(h);
      caja.appendChild(el("p", "quiz-puntos", bien + " / " + Q.length));
      caja.appendChild(el("p", null, bien === Q.length ? "¡Perfecto! Ya los dominas." : bien >= 4 ? "Muy bien. Repasa las que fallaste." : "Buen intento. Vuelve a escucharlos y repítelo."));
      caja.appendChild(el("p", "racha", "🔥 Racha: " + r + (r === 1 ? " día" : " días seguidos")));
      if (bien === Q.length && H.fiesta) H.fiesta();
      if (errores.length) {
        caja.appendChild(el("p", "papa-etiqueta", "Para repasar"));
        var ul = el("ul", "clas-errores"); errores.forEach(function (x) { ul.appendChild(el("li", null, x.q + " → " + x.a)); }); caja.appendChild(ul);
        if (H.cuaderno) H.cuaderno(errores);
      }
      if (H.constancia) H.constancia(caja, "Phrasal verb del día (" + st.nivel + ")", "Inglés", pv(d).v + " / " + mo(d).m + ": " + bien + " de " + Q.length, bien, { cupon: { id: "frase", gano: bien === Q.length, dif: st.nivel === "dificil", bono: r >= 7 } });
      caja.appendChild(boton("Volver a las frases de hoy", "boton-claro", frase));
    }
    pregunta();
  }

  // En el menú de Juegos, el mosaico dice cuáles tocan hoy.
  H.juegos.frase = frase;
  if (H.fijaNivel) H.fijaNivel.frase = function (nv) { st.nivel = nv; };
};
