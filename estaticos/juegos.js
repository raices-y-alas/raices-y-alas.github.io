(function () {
  var D = window.JUEGOS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var mezcla = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var norm = function (t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, "").replace(/\s+/g, " ").trim(); };
  var guarda = function (k, v) { try { localStorage.setItem("ra-" + k, JSON.stringify(v)); } catch (e) {} };
  var lee = function (k, d) { try { var v = localStorage.getItem("ra-" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var semana = Math.floor((Date.now() / 86400000 + 3) / 7);
  var panel = $("#juego");

  function cabecera(titulo, sub) {
    panel.innerHTML = "";
    var v = el("a", "volver", "← Juegos"); v.href = "#"; panel.appendChild(v);
    panel.appendChild(el("h2", null, titulo));
    if (sub) panel.appendChild(el("p", "nota-reco", sub));
  }

  // ---------- Reto de la semana (cuestionario) ----------
  function reto(indice, practica) {
    var r = D.retos[indice];
    cabecera((practica ? "Práctica: " : "Reto de la semana: ") + r.titulo, r.materia + " · " + r.preguntas.length + " preguntas");
    var caja = el("div", "quiz"); panel.appendChild(caja);
    var n = 0, bien = 0;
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
          else { b.classList.add("incorrecta"); fb.textContent = "Casi. " + q.explica; }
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
      var otra = el("button", "boton", "Practicar con otro tema");
      otra.onclick = function () { var k; do { k = Math.floor(Math.random() * D.retos.length); } while (k === indice && D.retos.length > 1); reto(k, true); };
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

  // ---------- Memorama ----------
  function memorama(k) {
    k = k || 0;
    var s = D.memorama[k];
    cabecera("Memorama", "Voltea dos cartas y encuentra las parejas. Ejercita tu memoria.");
    var chips = el("div", "chips");
    D.memorama.forEach(function (m, i) {
      var c = el("button", "chip" + (i === k ? " activo" : ""), m.titulo);
      c.onclick = function () { memorama(i); };
      chips.appendChild(c);
    });
    panel.appendChild(chips);
    var info = el("p", "memo-info", "Movimientos: 0"); panel.appendChild(info);
    var tablero = el("div", "memo"); panel.appendChild(tablero);
    var cartas = [];
    s.pares.forEach(function (p, i) { cartas.push({ t: p[0], id: i }, { t: p[1], id: i }); });
    var abiertas = [], movs = 0, hechos = 0, bloqueo = false;
    mezcla(cartas).forEach(function (c) {
      var b = el("button", "carta"); b.setAttribute("aria-label", "Carta");
      var cara = el("span", "cara", c.t); b.appendChild(cara);
      b.onclick = function () {
        if (bloqueo || b.classList.contains("abierta")) return;
        b.classList.add("abierta"); abiertas.push({ b: b, c: c });
        if (abiertas.length === 2) {
          movs++; info.textContent = "Movimientos: " + movs;
          var a = abiertas[0], z = abiertas[1];
          if (a.c.id === z.c.id) {
            a.b.classList.add("hecha"); z.b.classList.add("hecha"); abiertas = []; hechos++;
            if (hechos === s.pares.length) {
              var mejor = lee("memo-" + k, null);
              if (mejor == null || movs < mejor) guarda("memo-" + k, movs);
              info.textContent = "¡Lo lograste en " + movs + " movimientos! Tu mejor marca: " + lee("memo-" + k, movs) + ".";
            }
          } else {
            bloqueo = true;
            setTimeout(function () { a.b.classList.remove("abierta"); z.b.classList.remove("abierta"); abiertas = []; bloqueo = false; }, 900);
          }
        }
      };
      tablero.appendChild(b);
    });
  }

  // ---------- Ordena la oración ----------
  function ordena() {
    cabecera("Ordena la oración", "Toca las palabras en orden para armar la oración en inglés.");
    var lista = mezcla(D.ordena).slice(0, 8), n = 0, bien = 0;
    var caja = el("div", "quiz"); panel.appendChild(caja);
    function ronda() {
      caja.innerHTML = "";
      if (n >= lista.length) { caja.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length)); var o = el("button", "boton", "Jugar otra vez"); o.onclick = ordena; caja.appendChild(o); return; }
      caja.appendChild(el("p", "quiz-avance", "Oración " + (n + 1) + " de " + lista.length));
      var meta = lista[n], palabras = meta.split(" ");
      var linea = el("div", "linea"), banco = el("div", "banco");
      caja.appendChild(linea); caja.appendChild(banco);
      var fb = el("p", "quiz-explica");
      mezcla(palabras.map(function (w, i) { return { w: w, i: i }; })).forEach(function (o) {
        var b = el("button", "ficha", o.w);
        b.onclick = function () { (b.parentNode === banco ? linea : banco).appendChild(b); };
        banco.appendChild(b);
      });
      var ok = el("button", "boton", "Comprobar"); caja.appendChild(ok); caja.appendChild(fb);
      ok.onclick = function () {
        var armada = Array.prototype.map.call(linea.children, function (b) { return b.textContent; }).join(" ");
        if (norm(armada) === norm(meta)) {
          bien++; fb.textContent = "¡Correcto!"; fb.className = "quiz-explica ok";
          ok.textContent = "Siguiente →"; ok.onclick = function () { n++; ronda(); };
        } else if (linea.children.length < palabras.length) {
          fb.textContent = "Te faltan palabras."; fb.className = "quiz-explica";
        } else {
          fb.textContent = "No es el orden. La respuesta es: " + meta + "."; fb.className = "quiz-explica mal";
          ok.textContent = "Siguiente →"; ok.onclick = function () { n++; ronda(); };
        }
      };
    }
    ronda();
  }

  // ---------- Escribe en inglés ----------
  function escribe() {
    cabecera("Escribe en inglés", "Mira la imagen y escribe la palabra en inglés. Cuida la ortografía.");
    var lista = mezcla(D.escribe).slice(0, 10), n = 0, bien = 0;
    var caja = el("div", "quiz"); panel.appendChild(caja);
    function ronda() {
      caja.innerHTML = "";
      if (n >= lista.length) { caja.appendChild(el("p", "quiz-puntos", bien + " / " + lista.length)); var o = el("button", "boton", "Jugar otra vez"); o.onclick = escribe; caja.appendChild(o); return; }
      var w = lista[n], intento = 0;
      caja.appendChild(el("p", "quiz-avance", "Palabra " + (n + 1) + " de " + lista.length));
      caja.appendChild(el("p", "emoji-grande", w[0]));
      caja.appendChild(el("p", "quiz-pregunta centro", w[1]));
      var pista = el("p", "pista", w[2].replace(/./g, "_ ").trim()); caja.appendChild(pista);
      var f = el("form", "escribe");
      var inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false; inp.placeholder = "Escribe aquí";
      var b = el("button", "boton", "Revisar"); b.type = "submit";
      f.appendChild(inp); f.appendChild(b); caja.appendChild(f);
      var fb = el("p", "quiz-explica"); caja.appendChild(fb);
      f.onsubmit = function (e) {
        e.preventDefault();
        if (b.textContent.indexOf("Siguiente") === 0) { n++; return ronda(); }
        if (norm(inp.value) === norm(w[2])) { bien += intento === 0 ? 1 : 0.5; fb.textContent = "¡Bien escrito!"; fb.className = "quiz-explica ok"; b.textContent = "Siguiente →"; }
        else if (intento === 0) { intento++; pista.textContent = w[2][0] + " " + w[2].slice(1).replace(/./g, "_ ").trim(); fb.textContent = "Casi. Te doy la primera letra."; fb.className = "quiz-explica"; }
        else { fb.textContent = "Se escribe: " + w[2]; fb.className = "quiz-explica mal"; b.textContent = "Siguiente →"; }
      };
      inp.focus();
    }
    ronda();
  }

  // ---------- Pronuncia ----------
  function pronuncia() {
    cabecera("Pronuncia", "Escucha la frase, toca el micrófono y dila en voz alta en inglés.");
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var lista = mezcla(D.pronuncia), n = 0;
    var caja = el("div", "quiz"); panel.appendChild(caja);
    if (!SR) caja.parentNode.insertBefore(el("p", "aviso", "Tu navegador no deja usar el micrófono para este juego. Ábrelo en Google Chrome. Mientras, puedes escuchar las frases y repetirlas."), caja);
    function ronda() {
      caja.innerHTML = "";
      var frase = lista[n % lista.length];
      caja.appendChild(el("p", "quiz-avance", "Frase " + (n + 1)));
      caja.appendChild(el("p", "frase", frase));
      var fila = el("div", "fila-botones"); caja.appendChild(fila);
      var oir = el("button", "boton-claro", "🔊 Escuchar");
      oir.onclick = function () { if (!window.speechSynthesis) return; var u = new SpeechSynthesisUtterance(frase); u.lang = "en-US"; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); };
      fila.appendChild(oir);
      var fb = el("p", "quiz-explica");
      if (SR) {
        var mic = el("button", "boton mic", "🎤 Hablar");
        mic.onclick = function () {
          var rec = new SR(); rec.lang = "en-US"; rec.maxAlternatives = 3; rec.interimResults = false;
          mic.textContent = "Escuchando…"; mic.disabled = true;
          rec.onresult = function (e) {
            var meta = norm(frase).split(" "), mejor = 0, oido = "";
            for (var i = 0; i < e.results[0].length; i++) {
              var dicho = norm(e.results[0][i].transcript).split(" ");
              var ac = meta.filter(function (w) { return dicho.indexOf(w) >= 0; }).length / meta.length;
              if (ac > mejor || !oido) { mejor = ac; oido = e.results[0][i].transcript; }
            }
            var pct = Math.round(mejor * 100);
            fb.textContent = "Te entendí: “" + oido + "”. " + (pct >= 90 ? "¡Excelente pronunciación! (" + pct + " %)" : pct >= 60 ? "Bien, casi (" + pct + " %). Inténtalo otra vez." : "Sigue practicando (" + pct + " %). Escucha la frase y repite despacio.");
            fb.className = "quiz-explica " + (pct >= 90 ? "ok" : pct >= 60 ? "" : "mal");
          };
          rec.onerror = function (e) { fb.textContent = e.error === "not-allowed" ? "Necesitas dar permiso al micrófono." : "No te escuché bien. Intenta de nuevo."; fb.className = "quiz-explica"; };
          rec.onend = function () { mic.textContent = "🎤 Hablar"; mic.disabled = false; };
          rec.start();
        };
        fila.appendChild(mic);
      }
      caja.appendChild(fb);
      var sig = el("button", "boton-claro", "Otra frase →"); sig.onclick = function () { n++; ronda(); }; caja.appendChild(sig);
    }
    ronda();
  }

  var juegos = { reto: function () { reto(((semana % D.retos.length) + D.retos.length) % D.retos.length); }, memorama: function () { memorama(0); }, ordena: ordena, escribe: escribe, pronuncia: pronuncia };
  function ruta() {
    var h = location.hash.slice(1);
    var menu = $("#menu-juegos");
    if (juegos[h]) { menu.hidden = true; panel.hidden = false; juegos[h](); window.scrollTo(0, 0); }
    else { menu.hidden = false; panel.hidden = true; panel.innerHTML = ""; }
  }
  window.addEventListener("hashchange", ruta);
  document.addEventListener("click", function (e) { if (e.target.classList && e.target.classList.contains("volver")) { e.preventDefault(); location.hash = ""; } });
  var r = D.retos[((semana % D.retos.length) + D.retos.length) % D.retos.length];
  var t = $("#reto-titulo"); if (t) t.textContent = r.titulo + " · " + r.materia;
  var hechos = lee("retos", {}); var est = $("#reto-estado");
  if (est && hechos[semana] != null) est.textContent = "✓ Ya lo hiciste: " + hechos[semana] + "/" + r.preguntas.length;
  ruta();
})();
