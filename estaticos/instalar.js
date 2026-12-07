// App instalable de Raíces y Alas: botón «Instalar» (Android y computadora), guía para iPhone
// y aviso cuando hay una versión nueva del sitio. Lo carga cada página.
(function () {
  "use strict";
  var LLAVE = "ra-instalar";           // fecha en que el alumno cerró el aviso
  var ESPERA = 14 * 864e5;             // no volver a mostrar el aviso en 14 días
  var h = document.documentElement;
  var aviso = null, diferido = null;

  function enApp() {
    return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  }
  function esIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function cerradoHace() {
    try { return Date.now() - (+localStorage.getItem(LLAVE) || 0); } catch (e) { return Infinity; }
  }
  function marcaCerrado() { try { localStorage.setItem(LLAVE, String(Date.now())); } catch (e) {} }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  if (enApp()) h.classList.add("en-app");

  // ---------- Guía paso a paso (iPhone, Android sin botón, computadora) ----------
  function guia() {
    var capa = el("div", "app-capa"), caja = el("div", "app-guia");
    capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true");
    caja.appendChild(el("h2", null, "📲 Instala Raíces y Alas"));
    caja.appendChild(el("p", null, "Queda un ícono en tu celular, se abre en pantalla completa y lo que ya visitaste funciona sin internet. Es gratis y casi no ocupa espacio."));
    var pasos;
    if (esIOS()) {
      pasos = ["Abre el sitio en Safari.", "Toca el botón Compartir (el cuadro con la flecha hacia arriba ⬆️).", "Baja y toca «Agregar a inicio».", "Toca «Agregar». Listo: busca el ícono en tu pantalla."];
      caja.appendChild(el("h3", null, "En iPhone o iPad"));
    } else if (/android/i.test(navigator.userAgent)) {
      pasos = ["Abre el sitio en Chrome.", "Toca el menú ⋮ (arriba a la derecha).", "Toca «Instalar app» o «Agregar a pantalla de inicio».", "Confirma. El ícono aparece con tus demás apps."];
      caja.appendChild(el("h3", null, "En Android"));
    } else {
      pasos = ["Abre el sitio en Chrome o Edge.", "Haz clic en el ícono de instalar de la barra de direcciones (una pantalla con flecha).", "Confirma con «Instalar»."];
      caja.appendChild(el("h3", null, "En computadora"));
    }
    var ol = el("ol"); pasos.forEach(function (p) { ol.appendChild(el("li", null, p)); }); caja.appendChild(ol);
    caja.appendChild(el("p", "app-nota", "Cuando publicamos algo nuevo, la app se actualiza sola. Los juegos en sala (en vivo) sí necesitan internet."));
    var ok = el("button", "boton", "Entendido"); ok.type = "button";
    function fuera() { capa.remove(); document.removeEventListener("keydown", tecla); }
    function tecla(e) { if (e.key === "Escape") fuera(); }
    ok.onclick = fuera; capa.onclick = function (e) { if (e.target === capa) fuera(); };
    document.addEventListener("keydown", tecla);
    caja.appendChild(ok); capa.appendChild(caja); document.body.appendChild(capa); ok.focus();
  }

  function instalar() {
    if (diferido) {
      var d = diferido; diferido = null;
      d.prompt();
      (d.userChoice || Promise.resolve({})).then(function (r) { if (r && r.outcome === "accepted") quitaAviso(); else marcaCerrado(); });
    } else guia();
  }

  // ---------- Aviso flotante ----------
  function quitaAviso() { if (aviso) { aviso.remove(); aviso = null; } }
  function puedeAviso() {
    if (enApp() || aviso || cerradoHace() < ESPERA) return false;
    if (location.hash && location.hash.length > 1) return false;   // dentro de un juego no estorba
    if (/clase\.html$/.test(location.pathname)) return false;
    return true;
  }
  function muestraAviso() {
    if (!puedeAviso()) return;
    aviso = el("div", "app-aviso"); aviso.setAttribute("role", "region"); aviso.setAttribute("aria-label", "Instalar la app");
    var ico = el("img"); ico.src = (document.querySelector('link[rel="manifest"]') || {}).href ? new URL("iconos/icono-192.png", document.querySelector('link[rel="manifest"]').href).href : "iconos/icono-192.png"; ico.alt = ""; ico.width = 40; ico.height = 40;
    var txt = el("div", "app-aviso-txt");
    txt.appendChild(el("strong", null, "Raíces y Alas en tu celular"));
    txt.appendChild(el("span", null, diferido ? "Instálala gratis y úsala sin internet." : "Agrégala a tu pantalla de inicio."));
    var b = el("button", "boton chico", diferido ? "Instalar" : "Cómo"); b.type = "button"; b.onclick = instalar;
    var x = el("button", "app-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Cerrar"); x.onclick = function () { marcaCerrado(); quitaAviso(); };
    aviso.appendChild(ico); aviso.appendChild(txt); aviso.appendChild(b); aviso.appendChild(x);
    document.body.appendChild(aviso);
  }

  // Android y computadora (Chrome, Edge, Samsung Internet): el navegador avisa que se puede instalar.
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); diferido = e;
    document.querySelectorAll(".app-instalar").forEach(function (n) { n.hidden = false; });
    quitaAviso(); setTimeout(muestraAviso, 2500);
  });
  window.addEventListener("appinstalled", function () { diferido = null; quitaAviso(); marcaCerrado(); h.classList.add("instalada"); });

  // ---------- Enlace fijo al pie: «📲 Instalar la app» ----------
  function enlacePie() {
    var pie = document.querySelector(".pie"); if (!pie || enApp()) return;
    var p = el("p"), b = el("button", "app-instalar", "📲 Instalar la app"); b.type = "button"; b.onclick = instalar;
    p.appendChild(b); pie.insertBefore(p, pie.firstChild);
  }

  // ---------- Actualización automática ----------
  // El service worker nuevo se activa solo. Si la página estaba abierta, se ofrece recargar
  // (no se recarga sola para no cortar un juego a la mitad).
  function avisoNueva() {
    if (document.querySelector(".app-nueva")) return;
    var n = el("div", "app-nueva"), b = el("button", "boton chico", "Actualizar"); b.type = "button";
    n.appendChild(el("span", null, "✨ Hay contenido nuevo")); b.onclick = function () { location.reload(); }; n.appendChild(b);
    var x = el("button", "app-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Cerrar"); x.onclick = function () { n.remove(); }; n.appendChild(x);
    document.body.appendChild(n);
  }
  if ("serviceWorker" in navigator) {
    var habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (habia) avisoNueva(); habia = true; });
    // La app instalada puede quedarse abierta días: al volver a ella se busca una versión nueva.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {});
    });
  }

  function inicia() {
    enlacePie();
    // iPhone no tiene botón de instalar: se muestra el aviso con la guía a partir de la segunda visita.
    if (esIOS() && !enApp()) {
      var v = 0; try { v = (+localStorage.getItem("ra-visitas") || 0) + 1; localStorage.setItem("ra-visitas", String(v)); } catch (e) {}
      if (v >= 2) setTimeout(muestraAviso, 2500);
    }
  }
  window.RAInstalar = { instalar: instalar, guia: guia };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicia); else inicia();
})();
