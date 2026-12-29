// Va en todas las páginas, pero solo se carga cuando se ven dentro de proyectar.html (lo pide el script del <head>).
// Lo que hace que proyectar sea seguro: aquí localStorage pasa a ser sessionStorage, que proyectar.html vacía al empezar y al
// terminar. Así la página se ve como la de un visitante nuevo: sin nombre, cuenta, avance ni sesión de clase del docente, y lo
// que se juegue en el proyector no se guarda. Tiene que correr antes que cualquier otro script de la página.
(function () {
  var P = parent.RA_PROYECTA;
  Object.defineProperty(window, "localStorage", { configurable: true, value: window.sessionStorage });
  // Los cambios que hagan otras pestañas en el localStorage de verdad no entran aquí.
  window.addEventListener("storage", function (e) { if (e.storageArea !== window.sessionStorage) e.stopImmediatePropagation(); }, true);
  window.RA_DENTRO = true;
  document.documentElement.classList.add("proyecta");

  // Lo que no se muestra: el panel, el perfil y las cuentas de alumno (ahí se escriben claves y PIN).
  function privada(u) {
    var p = u.pathname.replace(/^.*\//, "");
    return p === "clase.html" || p === "perfil.html" || p === "proyectar.html" || (p === "juegos.html" && /^#(puntos|entregar|perfil)(\/|$)/.test(u.hash));
  }
  var st = document.createElement("style");
  st.textContent = ".menu-perfil,#menu-docente,.logro-aviso,.ed-sigue,a[href$='perfil.html'],.clase-flota,.creditos-juegos,.saltar,#juegos-puntos,.menu-ir[href$='clase.html'],.menu-ir[href$='proyectar.html'],a[href*='#puntos'],a[href*='#entregar'],a[href*='#perfil']{display:none!important}";
  document.head.appendChild(st);

  if (privada(location)) { window.stop(); document.documentElement.style.display = "none"; P.bloquea(); return; }
  P.paso(location.href);
  window.addEventListener("hashchange", function (e) {
    if (privada(location)) { e.stopImmediatePropagation(); P.bloquea(); } else P.paso(location.href);
  }, true);

  // Nada se abre en otra pestaña: ahí ya no habría protección. Los enlaces a otros sitios avisan antes.
  function clic(e) {
    var a = e.target.closest && e.target.closest("a[href], area[href]"); if (!a || e.defaultPrevented) return;
    var u; try { u = new URL(a.href); } catch (er) { return; }
    if (u.origin !== location.origin) {
      if (u.protocol === "javascript:" || u.protocol === "blob:" || u.protocol === "data:") return;
      e.preventDefault(); e.stopPropagation(); P.sale(u.href); return;
    }
    if (privada(u)) { e.preventDefault(); e.stopPropagation(); P.bloquea(); return; }
    if (e.type === "auxclick" || e.ctrlKey || e.metaKey || e.shiftKey || (a.target && a.target !== "_self")) { e.preventDefault(); e.stopPropagation(); location.href = u.href; }
  }
  document.addEventListener("click", clic, true);
  document.addEventListener("auxclick", clic, true);
  document.addEventListener("contextmenu", function (e) { if (e.target.closest && e.target.closest("a[href]")) e.preventDefault(); }, true);
  var abre0 = window.open;
  window.open = function (u) {
    if (!u) return abre0.apply(window, arguments); // hojas para imprimir
    var x = new URL(u, location.href);
    if (x.origin !== location.origin) P.sale(x.href); else if (privada(x)) P.bloquea(); else location.href = x.href;
    return null;
  };
})();
