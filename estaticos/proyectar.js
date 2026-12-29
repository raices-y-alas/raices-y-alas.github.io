// Proyectar la página (proyectar.html): muestra el sitio dentro de un marco, con una barra abajo para el docente (regresar, tamaño,
// pausar la pantalla, pantalla completa y salir). La protección está en proyecta-dentro.js; aquí se prepara y se vigila el marco.
(function () {
  var raiz = document.getElementById("proyectar"), Q = window.RACandado;
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var real = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var LETRAS = [1, 1.25, 1.5, 1.75, 2, 2.5], K_LETRA = "rap-proyecta-letra";
  function boton(cls, txt, fn, titulo) { var b = el("button", cls, txt); b.type = "button"; if (titulo) { b.title = titulo; b.setAttribute("aria-label", titulo); } b.onclick = fn; return b; }

  // Memoria de la proyección (sessionStorage de esta pestaña). Solo pasan los ajustes de Aa y la materia o el capítulo de hoy.
  function limpia() {
    Object.keys(sessionStorage).forEach(function (k) { if (/^rap?-/.test(k)) sessionStorage.removeItem(k); });
  }
  function prepara() {
    limpia();
    var a = {}; try { a = JSON.parse(real("ra-ajustes") || "{}") || {}; } catch (e) {}
    a.sinpremios = true; // sin avisos de logros encima de lo que se proyecta
    sessionStorage.setItem("ra-ajustes", JSON.stringify(a));
    ["ra-tema-hoy", "ra-capitulo"].forEach(function (k) { var v = real(k); if (v) sessionStorage.setItem(k, v); });
  }

  // ---------- Antes de proyectar ----------
  function inicio() {
    raiz.innerHTML = "";
    var docente = !!real("ra-docente"), pin = null, msg = el("p", "quiz-explica mal"); msg.hidden = true; msg.setAttribute("role", "alert");
    if (docente || Q.puesto()) {
      var c = el("div", "papa-config proy-candado"); raiz.appendChild(c);
      c.appendChild(el("p", "papa-etiqueta", "🔒 Tu panel en esta computadora"));
      if (Q.puesto()) {
        c.appendChild(el("p", "nota-reco", "Ya está cerrado con PIN. Se abre con ese PIN en el Panel del docente."));
        var ir = el("a", "boton-claro chico", "Abrir el panel"); ir.href = "clase.html"; c.appendChild(ir);
      } else {
        c.appendChild(el("p", "nota-reco", "Entraste con tu cuenta en este navegador. Pon un PIN de 4 números para que nadie abra tu panel mientras proyectas, ni en otra pestaña."));
        var l = el("label", "proy-pin", "PIN "); pin = el("input"); pin.type = "password"; pin.inputMode = "numeric"; pin.maxLength = 4; pin.autocomplete = "off"; l.appendChild(pin); c.appendChild(l);
        var l2 = el("label", "proy-sin"), sin = el("input"); sin.type = "checkbox"; l2.appendChild(sin); l2.appendChild(document.createTextNode(" Proyectar sin cerrar mi panel")); c.appendChild(l2);
        sin.onchange = function () { pin.disabled = sin.checked; msg.hidden = true; };
        c.appendChild(msg);
      }
    }
    raiz.appendChild(el("h2", "panel-seccion", "¿Qué vas a proyectar?"));
    var g = el("div", "panel-menu"); raiz.appendChild(g);
    (window.RA_PROY_SECCIONES || []).forEach(function (s) {
      var b = boton("panel-tarjeta", null, function () {
        if (pin && !pin.disabled) {
          if (!/^\d{4}$/.test(pin.value)) { msg.textContent = "Escribe un PIN de 4 números o marca «Proyectar sin cerrar mi panel»."; msg.hidden = false; pin.focus(); return; }
          var v = pin.value; proyecta(s[0]);
          Q.pon(v).catch(function () { termina("No se pudo poner el PIN. No se proyectó nada."); });
        } else proyecta(s[0]);
      });
      b.appendChild(el("span", "panel-ico", s[1]));
      var t = el("span"); t.appendChild(el("strong", null, s[2])); t.appendChild(el("small", null, s[3])); b.appendChild(t); g.appendChild(b);
    });
    var d = el("div", "papa-config proy-notas"); raiz.appendChild(d);
    d.appendChild(el("p", "papa-etiqueta", "Qué cuida y qué no"));
    var ul = el("ul"); d.appendChild(ul);
    ["No salen tu nombre, tu cuenta, tu avance ni tus clases. Lo que se juegue o escriba aquí se borra al terminar.",
      "El panel, Mi perfil y las cuentas de alumno no se abren desde lo proyectado.",
      "Los avisos de WhatsApp o del correo y tus otras ventanas no dependen del sitio: activa «No molestar» y, si compartes pantalla, comparte solo esta ventana.",
      "En una computadora que no es tuya no hace falta entrar con tu cuenta: abre esta página y proyecta.",
      "La trivia para proyectar y el marcador de la clase se abren desde tu panel."
    ].forEach(function (t) { ul.appendChild(el("li", null, t)); });
  }

  // ---------- Proyectando ----------
  var caja = null, marco, tapa, camino = [], atras, letra = 0, vigilia = null;
  function tapar(ico, tit, txt, botones, cls) {
    tapa.innerHTML = ""; tapa.className = "proy-tapa " + (cls || ""); tapa.hidden = false; marco.inert = true;
    if (ico) tapa.appendChild(el("p", "proy-ico", ico));
    if (tit) tapa.appendChild(el("p", "proy-tit", tit));
    if (txt) tapa.appendChild(el("p", null, txt));
    var f = el("div", "fila-botones"); botones.forEach(function (b) { f.appendChild(b); }); tapa.appendChild(f); botones[0].focus();
  }
  function destapa() { tapa.hidden = true; marco.inert = false; marco.focus(); }
  function regresa() {
    destapa(); if (camino.length > 1) camino.pop();
    marco.contentWindow.location.replace(camino[camino.length - 1]); pintaAtras();
  }
  function pintaAtras() { atras.disabled = camino.length < 2; }
  // Lo que avisa proyecta-dentro.js desde el marco.
  window.RA_PROYECTA = {
    paso: function (u) { if (!caja) return; if (camino[camino.length - 1] !== u) camino.push(u); pintaAtras(); },
    bloquea: function () {
      // La página privada no entró al camino: el botón vuelve a la última que sí se podía ver.
      tapar("🔒", "Esto no se proyecta", "Aquí hay claves o datos de alumnos.", [boton("boton", "Regresar", function () { destapa(); marco.contentWindow.location.replace(camino[camino.length - 1] || inicioUrl); })]);
    },
    sale: function (u) {
      var h = ""; try { h = new URL(u).hostname; } catch (e) {}
      tapar("↗", "Este enlace sale del sitio", (h || u) + ". Se abre en otra pestaña, sin esta protección.", [boton("boton", "Quedarme aquí", destapa), boton("boton-claro", "Abrir en otra pestaña", function () { destapa(); window.open(u, "_blank", "noopener"); })]);
    }
  };
  var inicioUrl = "index.html";
  function mide() {
    // El marco se hace más chico y se agranda con transform: igual que el zoom del navegador.
    var z = LETRAS[letra]; marco.style.width = 100 / z + "%"; marco.style.height = 100 / z + "%"; marco.style.transform = "scale(" + z + ")";
  }
  function completa() {
    if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  function despierta() { if (caja && navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").then(function (w) { if (caja) vigilia = w; else w.release(); }).catch(function () {}); }
  function proyecta(u) {
    prepara(); inicioUrl = new URL(u, location.href).href; camino = [];
    letra = Math.max(0, LETRAS.indexOf(+real(K_LETRA) || 1));
    caja = el("div", "proy"); caja.setAttribute("role", "region"); caja.setAttribute("aria-label", "Proyección");
    var zona = el("div", "proy-zona"); caja.appendChild(zona);
    marco = el("iframe"); marco.title = "Página proyectada"; marco.allow = "fullscreen; microphone; autoplay; clipboard-write";
    tapa = el("div", "proy-tapa"); tapa.hidden = true; tapa.setAttribute("role", "status");
    zona.appendChild(marco); zona.appendChild(tapa);
    var barra = el("div", "proy-barra"); barra.setAttribute("role", "toolbar"); barra.setAttribute("aria-label", "Controles de la proyección"); caja.appendChild(barra);
    atras = boton("proy-b", "←", regresa, "Regresar"); barra.appendChild(atras);
    barra.appendChild(boton("proy-b", "🏠", function () { destapa(); marco.contentWindow.location.href = inicioUrl; }, "Volver a donde empezaste"));
    var tam = el("span", "proy-tam");
    var cambia = function (d) { letra = Math.min(LETRAS.length - 1, Math.max(0, letra + d)); try { localStorage.setItem(K_LETRA, LETRAS[letra]); } catch (e) {} mide(); tam.textContent = Math.round(LETRAS[letra] * 100) + " %"; };
    barra.appendChild(boton("proy-b", "A−", function () { cambia(-1); }, "Más chico")); barra.appendChild(tam); barra.appendChild(boton("proy-b", "A+", function () { cambia(1); }, "Más grande"));
    barra.appendChild(boton("proy-b", "⏸ Pausar", function () { tapar("", "", "", [boton("boton-claro", "▶ Seguir", destapa)], "negra"); }, "Poner la pantalla en negro"));
    barra.appendChild(boton("proy-b", "⛶", completa, "Pantalla completa"));
    var sal = boton("proy-b proy-sal", "Terminar", function () {
      if (sal.dataset.listo) return termina();
      sal.dataset.listo = 1; sal.textContent = "¿Terminar? Toca otra vez"; setTimeout(function () { delete sal.dataset.listo; sal.textContent = "Terminar"; }, 3500);
    }); barra.appendChild(sal);
    // Si algo se muestra en el marco sin la protección (otro sitio, un error), se tapa. Los PDF del sitio no llevan scripts y sí se ven.
    marco.onload = function () {
      var w = marco.contentWindow, bien = false;
      try {
        bien = w.RA_DENTRO || w.location.href === "about:blank" || (w.location.origin === location.origin && /\.(pdf|jpe?g|png|webp|svg)$/i.test(w.location.pathname));
        if (bien && !w.RA_DENTRO && w.location.href !== "about:blank") window.RA_PROYECTA.paso(w.location.href);
      } catch (e) {}
      if (!bien) tapar("⚠️", "Esta página no se pudo abrir", "Revisa tu internet o vuelve a la anterior.", [boton("boton", "Regresar", function () { destapa(); marco.contentWindow.location.replace(camino[camino.length - 1] || inicioUrl); })]);
    };
    document.body.appendChild(caja); document.body.classList.add("proyectando");
    cambia(0); pintaAtras(); marco.src = inicioUrl;
    if (!document.fullscreenElement) completa();
    despierta();
  }
  function termina(aviso) {
    if (caja) { caja.remove(); caja = null; }
    if (vigilia) { vigilia.release().catch(function () {}); vigilia = null; }
    document.body.classList.remove("proyectando");
    if (document.fullscreenElement) document.exitFullscreen();
    limpia(); inicio();
    var p = el("p", "quiz-explica " + (aviso ? "mal" : "ok"), aviso || "Terminó la proyección. Se borró lo que se hizo en ella."); p.setAttribute("role", "status"); raiz.insertBefore(p, raiz.firstChild);
    window.scrollTo(0, 0);
  }
  document.addEventListener("visibilitychange", despierta);
  limpia(); inicio();
})();
