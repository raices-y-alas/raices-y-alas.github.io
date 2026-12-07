// Animaciones de Raíces y Alas: aparición al bajar la página, chispas al tocar botones,
// semillas flotando en la portada e inclinación suave de tarjetas (solo con ratón).
// Todo usa transform y opacity para que vaya fluido en celulares sencillos.
// No hace nada si el teléfono pide "reducir movimiento" o si el alumno apagó las animaciones en Juegos → Ajustes.
(function () {
  var h = document.documentElement;
  if (!h.classList.contains("anima")) return;
  var modesto = (navigator.deviceMemory && navigator.deviceMemory <= 1) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  if (modesto) h.classList.add("modesto");

  // 1. Aparecer al bajar la página (solo lo que todavía no se ve; lo de arriba ya está en pantalla)
  var SEL = "main > section, .tarjeta, .noticia, .nat-tarjeta, .libro-tarjeta, .convocatoria, .reco, .ov-uni, .ov-area-foto, .ov-caja, .glo-termino, .juego-tile, .noticia-semana, .mat-item, .foto-cabecera, .trabajo, .titulo-centro";
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entradas) {
      var n = 0;
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target;
        t.style.setProperty("--retraso", Math.min(n++, 5) * 70 + "ms");
        t.classList.add("visto");
        io.unobserve(t);
        setTimeout(function () { t.classList.remove("revela", "visto"); t.style.removeProperty("--retraso"); }, 1100);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    var alto = window.innerHeight || 700, vistos = [];
    document.querySelectorAll(SEL).forEach(function (el) {
      if (el.closest(".revela")) return; // no animar algo dentro de otra cosa que ya aparece
      var r = el.getBoundingClientRect();
      if (r.top > alto * 0.92) { el.classList.add("revela"); vistos.push(el); }
    });
    vistos.forEach(function (el) { io.observe(el); });
  }

  // 2. Semillas y hojas flotando en la portada
  var heroe = document.querySelector(".heroe");
  if (heroe && !modesto) {
    ["🌱", "🍃", "🔬", "✨", "🦋", "🧪"].forEach(function (s, i) {
      var p = document.createElement("span");
      p.className = "flotante"; p.textContent = s; p.setAttribute("aria-hidden", "true");
      p.style.left = (6 + i * 16 + Math.random() * 6) + "%";
      p.style.animationDelay = (i * -2.3) + "s";
      p.style.animationDuration = (11 + Math.random() * 5) + "s";
      heroe.appendChild(p);
    });
  }

  // 3. Chispas de colores al tocar un botón
  var COLORES = ["#2f6fdf", "#7b4bd6", "#f07a1a", "#1f9d63", "#f59f00", "#e64980"];
  var ultima = 0;
  document.addEventListener("pointerdown", function (ev) {
    var b = ev.target.closest && ev.target.closest(".boton, .boton-claro, .chip, .accion, .juego-tile, .ajuste, .reco");
    if (!b || modesto) return;
    var ahora = Date.now(); if (ahora - ultima < 120) return; ultima = ahora;
    var cant = 8;
    for (var i = 0; i < cant; i++) {
      var c = document.createElement("span");
      var ang = (Math.PI * 2 * i) / cant + Math.random() * 0.5, dist = 26 + Math.random() * 22;
      c.className = "chispa";
      c.style.left = ev.clientX + "px"; c.style.top = ev.clientY + "px";
      c.style.background = COLORES[i % COLORES.length];
      c.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      c.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      document.body.appendChild(c);
      setTimeout(c.remove.bind(c), 650);
    }
  }, { passive: true });

  // 4. Inclinación suave de tarjetas al pasar el ratón (no en pantallas táctiles)
  if (window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var activa = null, cuadro = 0;
    document.addEventListener("pointermove", function (ev) {
      var t = ev.target.closest && ev.target.closest(".tarjeta, .noticia, .libro-tarjeta, .juego-tile, .nat-tarjeta");
      if (activa && activa !== t) { activa.style.removeProperty("--rx"); activa.style.removeProperty("--ry"); activa.classList.remove("inclina"); }
      activa = t;
      if (!t || cuadro) return;
      cuadro = requestAnimationFrame(function () {
        cuadro = 0;
        if (!activa) return;
        var r = activa.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        activa.classList.add("inclina");
        activa.style.setProperty("--rx", (-y * 5).toFixed(2) + "deg");
        activa.style.setProperty("--ry", (x * 6).toFixed(2) + "deg");
      });
    }, { passive: true });
  }
})();
