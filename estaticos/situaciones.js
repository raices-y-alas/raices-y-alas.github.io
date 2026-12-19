/* Simulador «Situaciones en inglés» (situaciones.html). window.SITUACIONES trae el índice {lista, temas} (build.py);
   cada diálogo completo se baja al abrirlo desde dialogos/<id>.json (contenido/situaciones.yaml y contenido/situaciones/*.txt).
   La otra persona habla con la voz del navegador; el alumno responde tocando una opción, con el micrófono
   (reconocimiento de voz, en Chrome) o escribiendo. Tres modos:
     facil  = se ven las opciones;
     pista  = no se ven las opciones, sale en español la idea de lo que conviene decir;
     libre  = sin opciones ni pista, y lo que dice la otra persona solo se oye (se puede ver el texto).
   Al fallar dos veces sale la pista y luego la respuesta. Todo se guarda solo en el teléfono, en "ra-situaciones":
   { modo, lento, mic, r: { id: { e: estrellas 1-3, m: modo más difícil logrado, t } } }. */
(function () {
  "use strict";
  var LISTA = (window.SITUACIONES || {}).lista || [], TEMAS = (window.SITUACIONES || {}).temas || [];
  var COMPLETAS = {};
  var CLAVE = "ra-situaciones";
  var MODOS = [
    { id: "facil", nombre: "Con opciones", texto: "Ves 3 respuestas y eliges una (tocando o diciéndola)." },
    { id: "pista", nombre: "Con pista", texto: "Te decimos en español la idea y tú la dices o escribes en inglés." },
    { id: "libre", nombre: "Sin ayuda", texto: "Solo escuchas a la otra persona y respondes sin ver opciones ni pistas." }
  ];
  var ORDEN_MODO = { facil: 1, pista: 2, libre: 3 };
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var lista = document.getElementById("si-lista"), cabeza = document.getElementById("si-cabeza"), sim = document.getElementById("si-sim");
  if (!sim) return;

  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(d) { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) {} }
  function cambia(k, v) { var d = lee(); d[k] = v; guarda(d); }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function boton(cls, txt, fn) { var b = el("button", cls, txt); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function revuelve(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function busca(id) { for (var i = 0; i < LISTA.length; i++) if (LISTA[i].id === id) return LISTA[i]; return null; }
  // El diálogo completo (pasos, vocabulario…) se baja solo al abrirlo.
  function carga(m, cb) {
    if (COMPLETAS[m.id]) return cb(COMPLETAS[m.id]);
    fetch("dialogos/" + encodeURIComponent(m.id) + ".json?v=" + (m.v || "")).then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) { COMPLETAS[m.id] = d; cb(d); }).catch(function () { cb(null); });
  }

  // ---------- Voz ----------
  var S = window.speechSynthesis, voces = { f: null, m: null, x: null };
  var RE_F = /female|samantha|zira|susan|karen|moira|tessa|victoria|allison|ava|serena|fiona|jenny|aria|emma|libby|sonia|google us english/i;
  var RE_M = /\bmale|david|alex|daniel|fred|tom|mark|guy|ryan|george|james|aaron|google uk english male/i;
  function buscaVoces() {
    if (!S) return;
    var vs = S.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
    var us = vs.filter(function (v) { return /en[-_](US|GB)/i.test(v.lang); });
    var base = us.length ? us : vs;
    voces.x = base[0] || null;
    voces.f = base.filter(function (v) { return RE_F.test(v.name) && !/\bmale/i.test(v.name.replace(/female/i, "")); })[0] || null;
    voces.m = base.filter(function (v) { return RE_M.test(v.name) && !/female/i.test(v.name); })[0] || null;
  }
  if (S) { buscaVoces(); if (S.addEventListener) S.addEventListener("voiceschanged", buscaVoces); }
  function habla(texto, voz, alTerminar) {
    if (!S) { if (alTerminar) alTerminar(); return false; }
    var u = new SpeechSynthesisUtterance(texto);
    var v = voz === "f" ? voces.f : voz === "m" ? voces.m : null;
    u.voice = v || voces.x; u.lang = (u.voice && u.voice.lang) || "en-US";
    // Si no hay una voz del género pedido, se cambia el tono para distinguir a la persona.
    u.pitch = v ? 1 : (voz === "m" ? 0.8 : voz === "f" ? 1.2 : 1);
    u.rate = lee().lento ? 0.72 : 0.95;
    if (alTerminar) { u.onend = alTerminar; u.onerror = alTerminar; }
    S.cancel(); S.speak(u);
    return true;
  }
  function calla() { if (S) S.cancel(); if (window.RAVoz && RAVoz.para) try { RAVoz.para(); } catch (e) {} }
  function botonOir(texto, voz) {
    var b = boton("si-oir", "🔊", function () { habla(texto, voz); });
    b.setAttribute("aria-label", "Escuchar: " + texto); b.title = "Escuchar";
    return b;
  }

  // ---------- Comparar lo que dijo o escribió el alumno ----------
  var CONTR = { "i'm": "i am", "you're": "you are", "we're": "we are", "they're": "they are", "it's": "it is", "that's": "that is",
    "what's": "what is", "where's": "where is", "there's": "there is", "here's": "here is", "he's": "he is", "she's": "she is",
    "let's": "let us", "i'd": "i would", "you'd": "you would", "we'd": "we would", "i'll": "i will", "you'll": "you will",
    "we'll": "we will", "it'll": "it will", "i've": "i have", "we've": "we have", "you've": "you have", "don't": "do not",
    "doesn't": "does not", "didn't": "did not", "can't": "can not", "cannot": "can not", "won't": "will not", "isn't": "is not",
    "aren't": "are not", "wasn't": "was not", "couldn't": "could not", "wouldn't": "would not", "haven't": "have not",
    "o'clock": "oclock", "ok": "okay", "yeah": "yes", "yep": "yes", "thanks": "thank you" };
  var UNI = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  var DEC = "  twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  function numero(n) { n = parseInt(n, 10); if (n < 20) return UNI[n]; if (n < 100) return DEC[Math.floor(n / 10)] + (n % 10 ? " " + UNI[n % 10] : ""); return String(n); }
  function norm(s) {
    s = String(s || "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[…]/g, " ");
    s = s.replace(/(\d+):(\d+)/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2");
    s = s.replace(/\$?(\d+)\.(\d+)/g, "$1 $2");
    s = s.replace(/\d+/g, function (n) { return numero(n); });
    s = s.replace(/[^a-z' ]+/g, " ");
    return s.split(/\s+/).map(function (w) { w = w.replace(/^'+|'+$/g, ""); return CONTR[w] || w; }).join(" ")
      .replace(/'/g, "").replace(/\s+/g, " ").trim();
  }
  function parecido(dicho, meta) {
    var a = norm(dicho).split(" ").filter(Boolean), b = norm(meta).split(" ").filter(Boolean);
    if (!a.length || !b.length) return 0;
    var resto = b.slice(), comun = 0;
    a.forEach(function (w) { var i = resto.indexOf(w); if (i >= 0) { comun++; resto.splice(i, 1); } });
    var p = comun / a.length, r = comun / b.length;
    return p + r ? 2 * p * r / (p + r) : 0;
  }
  // Devuelve {op, valor} con la opción que más se parece a lo dicho (y sus formas alternativas).
  function mejorOpcion(textos, ops) {
    var mejor = null;
    textos.forEach(function (t) {
      ops.forEach(function (o) {
        [o.t].concat(o.tambien || []).forEach(function (forma) {
          var v = parecido(t, forma);
          if (!mejor || v > mejor.valor + 0.001 || (Math.abs(v - mejor.valor) <= 0.001 && o.ok > mejor.op.ok)) mejor = { op: o, valor: v, dicho: t };
        });
      });
    });
    return mejor;
  }

  // ---------- Lista ----------
  function estrellas(n) { return "★★★".slice(0, n) + "☆☆☆".slice(0, 3 - n); }
  function pintaLista() {
    var r = lee().r || {};
    Array.prototype.forEach.call(document.querySelectorAll(".si-tarjeta"), function (a) {
      var x = r[a.dataset.id], s = a.querySelector(".si-logro");
      if (!s) return;
      if (x) { s.textContent = estrellas(x.e) + " · " + (MODOS.filter(function (m) { return m.id === x.m; })[0] || MODOS[0]).nombre; s.hidden = false; a.classList.add("hecha"); }
    });
  }
  // Filtros: nivel (botones) y temática (lista); «Una al azar» elige entre las que se ven.
  var filtros = document.querySelectorAll("[data-filtro-nivel]"), selTema = document.getElementById("si-tema");
  var cuenta = document.getElementById("si-cuenta"), azar = document.getElementById("si-azar");
  var fNivel = "todos";
  function visibles() { return Array.prototype.filter.call(document.querySelectorAll(".si-tarjeta"), function (a) { return !a.hidden && !a.parentNode.parentNode.hidden; }); }
  function filtra() {
    var tema = selTema ? selTema.value : "";
    Array.prototype.forEach.call(document.querySelectorAll(".si-nivel-bloque"), function (g) {
      var hay = false;
      Array.prototype.forEach.call(g.querySelectorAll(".si-tarjeta"), function (a) { a.hidden = fNivel !== "todos" && a.dataset.nivel !== fNivel; if (!a.hidden) hay = true; });
      g.hidden = !hay || (tema && g.dataset.tema !== tema);
    });
    if (cuenta) { var n = visibles().length; cuenta.textContent = n + (n === 1 ? " situación" : " situaciones"); }
    cambia("filtro", { n: fNivel, t: tema });
  }
  Array.prototype.forEach.call(filtros, function (b) {
    b.addEventListener("click", function () {
      fNivel = b.dataset.filtroNivel;
      Array.prototype.forEach.call(filtros, function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      filtra();
    });
  });
  if (selTema) selTema.addEventListener("change", filtra);
  if (azar) azar.addEventListener("click", function () { var v = visibles(); if (v.length) location.hash = v[Math.floor(Math.random() * v.length)].dataset.id; });
  (function () {
    var f = lee().filtro || {};
    if (f.n && document.querySelector('[data-filtro-nivel="' + f.n + '"]')) { fNivel = f.n; Array.prototype.forEach.call(filtros, function (o) { o.setAttribute("aria-pressed", o.dataset.filtroNivel === f.n ? "true" : "false"); }); }
    if (selTema && f.t && TEMAS.some(function (x) { return x.id === f.t; })) selTema.value = f.t;
    filtra();
  })();

  // ---------- Navegación ----------
  function muestraLista() {
    calla(); para();
    sim.hidden = true; sim.innerHTML = "";
    if (lista) lista.hidden = false;
    if (cabeza) cabeza.hidden = false;
    pintaLista();
  }
  function ruta() {
    var id = decodeURIComponent(location.hash.replace(/^#/, "")), m = busca(id);
    if (!m) return muestraLista();
    calla(); para();
    if (lista) lista.hidden = true; if (cabeza) cabeza.hidden = true; sim.hidden = false; window.scrollTo(0, 0);
    sim.innerHTML = ""; sim.appendChild(el("p", "si-nota", "Cargando la situación…"));
    carga(m, function (s) {
      if (decodeURIComponent(location.hash.replace(/^#/, "")) !== id) return;
      if (s) return intro(s);
      sim.innerHTML = "";
      sim.appendChild(el("p", "si-nota", "No se pudo cargar esta situación. Revisa tu internet e inténtalo otra vez."));
      var v = el("a", "si-volver", "← Todas las situaciones"); v.href = "#"; sim.appendChild(v);
    });
  }
  window.addEventListener("hashchange", ruta);

  // ---------- Pantalla de inicio de una situación ----------
  function intro(s) {
    calla(); para();
    sim.innerHTML = "";
    var d = lee(), modo = d.modo || "facil";
    var c = el("div", "si-intro");
    var volver = el("a", "si-volver", "← Todas las situaciones"); volver.href = "#"; c.appendChild(volver);
    var top = el("div", "si-intro-top");
    top.appendChild(el("span", "si-emoji-grande", s.emoji));
    var tt = el("div");
    var tema = TEMAS.filter(function (x) { return x.id === s.tema; })[0];
    tt.appendChild(el("span", "si-nivel", "Nivel " + s.nivel + (tema ? " · " + tema.emoji + " " + tema.nombre : "") + " · " + s.lugar));
    tt.appendChild(el("h1", "si-titulo", s.titulo));
    top.appendChild(tt); c.appendChild(top);

    var ficha = el("dl", "si-ficha");
    ficha.appendChild(el("dt", null, "Tu papel")); ficha.appendChild(el("dd", null, s.papel));
    ficha.appendChild(el("dt", null, "Tu meta")); ficha.appendChild(el("dd", null, s.meta));
    ficha.appendChild(el("dt", null, "Hablas con")); ficha.appendChild(el("dd", null, s.persona.emoji + " " + s.persona.nombre));
    c.appendChild(ficha);

    if (s.vocab && s.vocab.length) {
      var v = el("details", "si-vocab"); v.open = true;
      v.appendChild(el("summary", null, "Antes de empezar: palabras que vas a oír"));
      var ul = el("ul");
      s.vocab.forEach(function (p) {
        var li = el("li"); li.appendChild(botonOir(p[0].replace(/…/g, ""), s.persona.voz));
        var t = el("span"); t.appendChild(el("strong", null, p[0])); t.appendChild(document.createTextNode(" = " + p[1])); li.appendChild(t);
        ul.appendChild(li);
      });
      v.appendChild(ul); c.appendChild(v);
    }

    c.appendChild(el("h2", "si-sub", "¿Cómo quieres practicar?"));
    var modos = el("div", "si-modos"); modos.setAttribute("role", "radiogroup"); modos.setAttribute("aria-label", "Modo");
    MODOS.forEach(function (m) {
      var b = boton("si-modo", "", function () {
        modo = m.id; cambia("modo", m.id);
        Array.prototype.forEach.call(modos.children, function (o) { o.setAttribute("aria-checked", o === b ? "true" : "false"); });
      });
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", m.id === modo ? "true" : "false");
      b.appendChild(el("strong", null, m.nombre)); b.appendChild(el("small", null, m.texto));
      modos.appendChild(b);
    });
    c.appendChild(modos);

    var aj = el("div", "si-ajustes");
    function interruptor(clave, texto, defecto) {
      var b = boton("si-switch", texto, function () { var nv = !(lee()[clave] === undefined ? defecto : lee()[clave]); cambia(clave, nv); b.setAttribute("aria-pressed", nv ? "true" : "false"); });
      var val = lee()[clave] === undefined ? defecto : lee()[clave];
      b.setAttribute("aria-pressed", val ? "true" : "false");
      return b;
    }
    if (SR) aj.appendChild(interruptor("mic", "🎤 Responder con mi voz", true));
    aj.appendChild(interruptor("lento", "🐢 Voz más lenta", false));
    c.appendChild(aj);
    if (!SR) c.appendChild(el("p", "si-nota", "Tu navegador no reconoce la voz, así que vas a responder tocando o escribiendo. Para hablar, abre la página en Google Chrome."));
    if (!S) c.appendChild(el("p", "si-nota", "Tu navegador no puede leer en voz alta: vas a ver el texto de lo que dice la otra persona."));

    var ir = boton("boton si-empezar", "Empezar ▶", function () { juega(s, modo); });
    c.appendChild(ir);
    // En clase: la misma situación por turnos, en equipo y con puntaje para el docente (juegos.html#conversa).
    var eq = el("a", "si-equipo", "👥 Practicarla en equipo (por turnos, con puntaje)"); eq.href = "juegos.html#conversa/sit-" + s.id;
    c.appendChild(eq);
    sim.appendChild(c);
  }

  // ---------- Simulación ----------
  var rec = null;
  function para() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } }

  function juega(s, modo) {
    calla(); para();
    sim.innerHTML = "";
    var usaMic = SR && lee().mic !== false;
    var pasos = s.pasos, ids = {};
    pasos.forEach(function (p, i) { if (p.id) ids[p.id] = i; });
    var decisiones = pasos.filter(function (p) { return p.op; }).length;
    var hechas = 0, puntos = 0, registro = [];

    var cont = el("div", "si-juego");
    var barra = el("div", "si-barra si-no-imprime");
    var salir = el("a", "si-volver", "← Salir"); salir.href = "#"; barra.appendChild(salir);
    barra.appendChild(el("strong", "si-barra-titulo", s.emoji + " " + s.titulo));
    var avance = el("div", "si-avance"); avance.setAttribute("role", "progressbar"); avance.setAttribute("aria-valuemin", "0"); avance.setAttribute("aria-valuemax", String(decisiones));
    var relleno = el("span"); avance.appendChild(relleno); barra.appendChild(avance);
    cont.appendChild(barra);
    var meta = el("p", "si-meta si-no-imprime"); meta.appendChild(el("strong", null, "Meta: ")); meta.appendChild(document.createTextNode(s.meta)); cont.appendChild(meta);
    var chat = el("div", "si-chat"); chat.setAttribute("aria-live", "polite"); cont.appendChild(chat);
    var zona = el("div", "si-zona"); cont.appendChild(zona);
    sim.appendChild(cont);

    function actualizaAvance() {
      relleno.style.width = Math.round(100 * hechas / decisiones) + "%";
      avance.setAttribute("aria-valuenow", String(hechas));
      avance.setAttribute("aria-label", "Avance: " + hechas + " de " + decisiones);
    }
    actualizaAvance();
    function baja() { var z = zona.getBoundingClientRect(); if (z.bottom > innerHeight || z.top < 0) zona.scrollIntoView({ block: "end", behavior: document.documentElement.classList.contains("anima") ? "smooth" : "auto" }); }

    function burbujaPersona(p) {
      var b = el("div", "si-msg si-ella");
      b.appendChild(el("span", "si-avatar", s.persona.emoji));
      var cuerpo = el("div", "si-cuerpo");
      cuerpo.appendChild(el("span", "si-quien", s.persona.nombre));
      var texto = el("p", "si-texto", p.di); texto.lang = "en";
      var trad = el("p", "si-trad", p.es); trad.hidden = true;
      var acciones = el("div", "si-acciones");
      acciones.appendChild(botonOir(p.di, s.persona.voz));
      if (modo === "libre" && S) {
        texto.hidden = true;
        var ver = boton("si-chip", "📝 Ver texto", function () { texto.hidden = false; ver.remove(); });
        acciones.appendChild(ver);
      }
      if (p.es) acciones.appendChild(boton("si-chip", "ES", function (e) { trad.hidden = !trad.hidden; if (!trad.hidden) texto.hidden = false; e.currentTarget.setAttribute("aria-pressed", trad.hidden ? "false" : "true"); }));
      cuerpo.appendChild(texto); cuerpo.appendChild(trad); cuerpo.appendChild(acciones);
      b.appendChild(cuerpo);
      chat.appendChild(b);
      return b;
    }
    function burbujaYo(texto, clase) {
      var b = el("div", "si-msg si-yo " + (clase || ""));
      var cuerpo = el("div", "si-cuerpo"); var t = el("p", "si-texto", texto); t.lang = "en"; cuerpo.appendChild(t);
      b.appendChild(cuerpo); chat.appendChild(b);
      return b;
    }

    function paso(i) {
      var p = pasos[i];
      if (!p) return fin();
      burbujaPersona(p);
      zona.innerHTML = "";
      if (!p.op) {
        habla(p.di, s.persona.voz);
        var b = boton("boton si-continuar", "Ver cómo te fue ▶", fin);
        zona.appendChild(b); baja();
        return;
      }
      var intentos = 0, fallo = null, descartadas = [], mostroOps = modo === "facil";
      habla(p.di, s.persona.voz);

      var caja = el("div", "si-responde");
      var fb = el("div", "si-fb"); fb.setAttribute("role", "status");
      zona.appendChild(caja); zona.appendChild(fb);

      function pintaRespuesta() {
        caja.innerHTML = "";
        if (modo === "pista" || intentos >= 2) {
          var pi = el("p", "si-pista"); pi.appendChild(el("strong", null, "💡 Idea: ")); pi.appendChild(document.createTextNode(p.pista)); caja.appendChild(pi);
        }
        if (mostroOps) {
          var ops = el("div", "si-ops");
          revuelve(p.op).forEach(function (o) {
            var b = boton("si-op", o.t, function () { elige(o, o.t, false); });
            b.lang = "en";
            if (descartadas.indexOf(o) >= 0) { b.disabled = true; b.classList.add("descartada"); }
            if (intentos >= 99 && o.ok === 2 && o === p.op.filter(function (x) { return x.ok === 2; })[0]) b.classList.add("sugerida");
            ops.appendChild(b);
          });
          caja.appendChild(ops);
        }
        var fila = el("div", "si-fila");
        if (usaMic) {
          var mic = boton("boton si-mic", mostroOps ? "🎤 Dilo en voz alta" : "🎤 Habla", function () { escucha(mic); });
          fila.appendChild(mic);
        }
        if (!mostroOps) {
          var form = el("form", "si-escribe");
          var inp = el("input"); inp.type = "text"; inp.lang = "en"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "sentences"); inp.spellcheck = false;
          inp.placeholder = usaMic ? "…o escribe tu respuesta en inglés" : "Escribe tu respuesta en inglés";
          inp.setAttribute("aria-label", "Tu respuesta en inglés");
          var env = el("button", "boton-claro", "Enviar"); env.type = "submit";
          form.appendChild(inp); form.appendChild(env);
          form.addEventListener("submit", function (e) { e.preventDefault(); if (inp.value.trim()) libre([inp.value.trim()], inp.value.trim()); });
          caja.appendChild(form);
          fila.appendChild(boton("si-chip", "👀 Ver opciones", function () { mostroOps = true; pintaRespuesta(); }));
        }
        caja.appendChild(fila);
        baja();
      }

      function escucha(btn) {
        calla(); para();
        var r = new SR(); rec = r;
        r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 5;
        btn.disabled = true; btn.textContent = "Escuchando… habla ahora"; btn.classList.add("escuchando");
        var oido = false;
        r.onresult = function (e) {
          oido = true;
          var alts = []; for (var k = 0; k < e.results[0].length; k++) alts.push(e.results[0][k].transcript);
          libre(alts, alts[0]);
        };
        r.onerror = function (e) {
          oido = true;
          aviso(e.error === "not-allowed" || e.error === "service-not-allowed"
            ? "Necesitas dar permiso al micrófono. También puedes " + (mostroOps ? "tocar una opción." : "escribir tu respuesta.")
            : e.error === "network" ? "El reconocimiento de voz necesita internet. Escribe o toca una opción."
            : "No te escuché bien. Acércate al micrófono e inténtalo otra vez.", "");
        };
        r.onend = function () {
          if (rec === r) rec = null;
          if (!oido) aviso("No te escuché. Toca el micrófono y habla después de que diga «Escuchando».", "");
          if (btn.isConnected) { btn.disabled = false; btn.textContent = mostroOps ? "🎤 Dilo en voz alta" : "🎤 Habla"; btn.classList.remove("escuchando"); }
        };
        try { r.start(); } catch (err) { btn.disabled = false; }
      }

      function aviso(texto, clase) { fb.className = "si-fb " + (clase || ""); fb.textContent = texto; baja(); }

      // Respuesta dicha o escrita: se busca la opción más parecida.
      function libre(alts, mostrado) {
        var m = mejorOpcion(alts, p.op), umbral = mostroOps ? 0.5 : 0.6;
        if (!m || m.valor < umbral) {
          aviso("Te entendí: «" + mostrado + "». No es una respuesta que yo reconozca aquí. Prueba de otra forma" + (mostroOps ? " o toca una opción." : " o toca «Ver opciones»."), "si-duda");
          return;
        }
        elige(m.op, mostrado, true);
      }

      function elige(o, dicho, hablado) {
        calla(); para();
        intentos++;
        var b = burbujaYo(dicho, o.ok === 2 ? "bien" : o.ok === 1 ? "masomenos" : "mal");
        var mejor = p.op.filter(function (x) { return x.ok === 2; })[0];
        if (o.ok === 0) {
          descartadas.push(o);
          b.classList.add("tachada");
          if (intentos >= 2 && intentos < 99) {
            mostroOps = true;
            fb.className = "si-fb mal"; fb.innerHTML = "";
            fb.appendChild(el("p", null, "✗ " + o.fb));
            var dila = el("p"); dila.appendChild(document.createTextNode("Puedes decir: ")); var en = el("strong", null, mejor.t); en.lang = "en"; dila.appendChild(en);
            dila.appendChild(document.createTextNode(" ")); dila.appendChild(botonOir(mejor.t, "")); fb.appendChild(dila);
            fb.appendChild(el("p", "si-fb-es", "(" + mejor.es + ") Elígela o dila para seguir."));
            registro.push({ di: p.di, tu: dicho, ok: 0, mejor: mejor.t, nota: o.fb });
            intentos = 99; // ya no suma puntos
            pintaRespuesta();
          } else {
            if (!fallo) fallo = { tu: dicho, nota: o.fb };
            aviso("✗ " + o.fb + (intentos >= 99 ? " Elige la respuesta marcada." : " Inténtalo otra vez."), "mal");
            pintaRespuesta();
          }
          return;
        }
        // ok 1 o 2: avanza
        var vale = intentos === 1 ? (o.ok === 2 ? 1 : 0.6) : intentos === 2 ? (o.ok === 2 ? 0.5 : 0.3) : 0;
        if (vale && !hablado && modo !== "facil") vale *= 0.8; // eligió viendo las opciones en un modo más difícil
        puntos += vale;
        if (intentos < 99) {
          if (o.ok === 2 && fallo) registro.push({ di: p.di, tu: fallo.tu, ok: 0, mejor: o.t, nota: fallo.nota });
          else registro.push({ di: p.di, tu: dicho, ok: o.ok, mejor: o.ok === 2 ? "" : mejor.t, nota: o.ok === 2 ? "" : o.fb });
        }
        hechas++; actualizaAvance();
        caja.innerHTML = "";
        fb.className = "si-fb " + (o.ok === 2 ? "bien" : "masomenos"); fb.innerHTML = "";
        fb.appendChild(el("p", null, (o.ok === 2 ? "✓ " : "≈ Se entiende. ") + o.fb));
        if (o.ok === 1) {
          var mj = el("p"); mj.appendChild(document.createTextNode("Más natural: ")); var en2 = el("strong", null, mejor.t); en2.lang = "en"; mj.appendChild(en2);
          mj.appendChild(document.createTextNode(" ")); mj.appendChild(botonOir(mejor.t, "")); fb.appendChild(mj);
        }
        var sig = o.va && ids[o.va] !== undefined ? ids[o.va] : i + 1;
        var seguir = boton("boton si-continuar", "Seguir ▶", function () { fb.remove(); paso(sig); });
        zona.appendChild(seguir);
        seguir.focus({ preventScroll: true });
        baja();
      }
      pintaRespuesta();
    }

    function fin() {
      calla(); para();
      zona.innerHTML = "";
      var nota = decisiones ? puntos / decisiones : 1;
      var e = nota >= 0.85 ? 3 : nota >= 0.6 ? 2 : 1;
      var d = lee(); d.r = d.r || {};
      var antes = d.r[s.id];
      if (!antes || e > antes.e || (e === antes.e && ORDEN_MODO[modo] > ORDEN_MODO[antes.m])) d.r[s.id] = { e: e, m: modo, t: Date.now() };
      guarda(d);

      var f = el("div", "si-final");
      f.appendChild(el("p", "si-emoji-grande", e === 3 ? "🏆" : e === 2 ? "🎉" : "💪"));
      f.appendChild(el("h2", null, e === 3 ? "¡Excelente! Lo hiciste muy natural." : e === 2 ? "¡Bien hecho! Ya casi suenas como nativo." : "¡Terminaste! Vale la pena repetirla."));
      var st = el("p", "si-estrellas", estrellas(e)); st.setAttribute("aria-label", e + " de 3 estrellas"); f.appendChild(st);
      f.appendChild(el("p", "si-nota", "Modo: " + MODOS.filter(function (m) { return m.id === modo; })[0].nombre + ". " +
        (modo === "facil" ? "Cuando te salga con 3 estrellas, prueba el modo «Con pista»." : modo === "pista" ? "El siguiente reto es «Sin ayuda»." : "Este es el modo más difícil. ¡Muy bien!")));

      var mejorar = registro.filter(function (r) { return r.ok < 2; });
      if (mejorar.length) {
        var dm = el("details", "si-repaso"); dm.open = true;
        dm.appendChild(el("summary", null, "Para la próxima (" + mejorar.length + ")"));
        var ul = el("ul");
        mejorar.forEach(function (r) {
          var li = el("li");
          var a = el("p"); a.appendChild(el("span", "si-dijiste", "Dijiste: ")); var x = el("em", null, r.tu); x.lang = "en"; a.appendChild(x); li.appendChild(a);
          var c = el("p"); c.appendChild(el("span", "si-dijiste", "Mejor: ")); var y = el("strong", null, r.mejor); y.lang = "en"; c.appendChild(y); c.appendChild(document.createTextNode(" ")); c.appendChild(botonOir(r.mejor, "")); li.appendChild(c);
          if (r.nota) li.appendChild(el("p", "si-fb-es", r.nota));
          ul.appendChild(li);
        });
        dm.appendChild(ul); f.appendChild(dm);
      }

      var frases = [];
      s.pasos.forEach(function (p) { (p.op || []).forEach(function (o) { if (o.ok === 2 && frases.indexOf(o) < 0) frases.push(o); }); });
      var df = el("details", "si-frases");
      df.appendChild(el("summary", null, "Frases útiles de esta situación (" + frases.length + ")"));
      var ul2 = el("ul");
      frases.forEach(function (o) {
        var li = el("li"); li.appendChild(botonOir(o.t, ""));
        var t = el("span"); var en = el("strong", null, o.t); en.lang = "en"; t.appendChild(en); t.appendChild(el("small", null, o.es)); li.appendChild(t);
        ul2.appendChild(li);
      });
      df.appendChild(ul2); f.appendChild(df);

      // Guion para practicar en pareja o imprimir.
      var dg = el("details", "si-guion-caja");
      dg.appendChild(el("summary", null, "Guion para practicar en pareja"));
      dg.appendChild(el("p", "si-nota", "Uno hace de " + s.persona.nombre + " y otro de ti. Luego cambien de papel."));
      var guion = el("ol", "si-guion");
      var j = 0, vistos = 0;
      while (j < s.pasos.length && vistos++ < 40) {
        var p = s.pasos[j];
        var l1 = el("li"); l1.appendChild(el("span", "si-rol", s.persona.nombre + ":")); var t1 = el("span", null, " " + p.di); t1.lang = "en"; l1.appendChild(t1); guion.appendChild(l1);
        if (!p.op) break;
        var o = p.op.filter(function (x) { return x.ok === 2; })[0];
        var l2 = el("li", "yo"); l2.appendChild(el("span", "si-rol", "Tú:")); var t2 = el("span", null, " " + o.t); t2.lang = "en"; l2.appendChild(t2); guion.appendChild(l2);
        j = o.va && ids[o.va] !== undefined ? ids[o.va] : j + 1;
      }
      dg.appendChild(guion);
      dg.appendChild(boton("boton-claro si-no-imprime", "🖨️ Imprimir guion", function () {
        dg.open = true; document.documentElement.classList.add("si-imprime");
        setTimeout(function () { window.print(); document.documentElement.classList.remove("si-imprime"); }, 50);
      }));
      f.appendChild(dg);

      var acc = el("div", "si-fila si-no-imprime");
      acc.appendChild(boton("boton", "🔁 Repetir", function () { juega(s, modo); window.scrollTo(0, 0); }));
      var sigModo = modo === "facil" ? "pista" : modo === "pista" ? "libre" : null;
      if (sigModo && e >= 2) acc.appendChild(boton("boton-claro", "Subir a «" + MODOS.filter(function (m) { return m.id === sigModo; })[0].nombre + "»", function () { cambia("modo", sigModo); juega(s, sigModo); window.scrollTo(0, 0); }));
      var idx = -1; LISTA.forEach(function (x, i) { if (x.id === s.id) idx = i; });
      var otra = LISTA[idx + 1];
      if (otra) { var a = el("a", "boton-claro", "Siguiente: " + otra.titulo + " →"); a.href = "#" + otra.id; acc.appendChild(a); }
      var todas = el("a", "boton-claro", "Todas las situaciones"); todas.href = "#"; acc.appendChild(todas);
      f.appendChild(acc);
      zona.appendChild(f);
      f.scrollIntoView({ block: "start" });
    }

    paso(0);
  }

  ruta();
  // Para pruebas.
  window.RASituaciones = { norm: norm, parecido: parecido, mejorOpcion: mejorOpcion };
})();
