/* Página «Técnicas de estudio» (tecnicas.html). Datos en window.TECNICAS (los pone build.py desde
   contenido/tecnicas.yaml). Lo del alumno se guarda solo en su teléfono: ra-tecnicas
   {r: {índice: 0|1|2}, perfil, probe: {id: "AAAA-MM-DD"}}. */
(function () {
  "use strict";
  var D = window.TECNICAS || { perfiles: [], tecnicas: {}, sesion: [] };
  var CLAVE = "ra-tecnicas";
  function lee() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function guarda(e) { try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch (x) {} }
  var est = lee();
  est.r = est.r || {};
  est.probe = est.probe || {};
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var perfiles = {};
  D.perfiles.forEach(function (p) { perfiles[p.id] = p; });

  /* ---------- Test ---------- */
  var frases = Array.prototype.slice.call(document.querySelectorAll(".tc-frase"));
  var faltan = document.getElementById("tc-faltan");
  var resultado = document.getElementById("tc-resultado");

  function marca(i, v) {
    var f = frases[i];
    f.querySelectorAll(".ov-op").forEach(function (b) {
      var si = String(b.dataset.v) === String(v);
      b.classList.toggle("activo", si);
      b.setAttribute("aria-pressed", si ? "true" : "false");
    });
  }

  function calcula() {
    var suma = {}, max = {};
    frases.forEach(function (f, i) {
      var p = f.dataset.perfil;
      max[p] = (max[p] || 0) + 2;
      if (est.r[i] != null) suma[p] = (suma[p] || 0) + est.r[i];
    });
    return D.perfiles.map(function (p) {
      return { p: p, v: suma[p.id] || 0, pct: max[p.id] ? Math.round(100 * (suma[p.id] || 0) / max[p.id]) : 0 };
    }).sort(function (a, b) { return b.v - a.v; });
  }

  function enlaceTec(id) {
    var t = D.tecnicas[id];
    if (!t) return "";
    return '<a class="tc-mini" href="#t-' + id + '" data-abre="' + id + '"><span aria-hidden="true">' + t.emoji + '</span><span><strong>' + esc(t.nombre) + '</strong><small>' + esc(t.frase) + "</small></span></a>";
  }

  function muestra() {
    var hechas = Object.keys(est.r).length;
    var resta = frases.length - hechas;
    if (resta > 0) {
      faltan.textContent = "Te faltan " + resta + " de " + frases.length + ".";
      faltan.hidden = false;
      resultado.hidden = true;
      marcaTuyas(null);
      return;
    }
    faltan.hidden = true;
    var orden = calcula();
    var top = orden[0], seg = orden[1];
    var empate = seg && seg.v === top.v;
    est.perfil = top.p.id;
    guarda(est);
    var p = top.p;
    var barras = orden.map(function (o) {
      return '<div class="tc-barra"><span class="tc-barra-nom">' + o.p.emoji + " " + esc(o.p.nombre) + '</span><span class="tc-barra-fondo"><span style="width:' + o.pct + '%"></span></span><span class="tc-barra-pct">' + o.pct + "%</span></div>";
    }).join("");
    var reto = perfiles[p.id].reto;
    resultado.innerHTML =
      '<p class="tc-res-etq">Tu forma de estudiar</p>' +
      '<h3><span aria-hidden="true">' + p.emoji + "</span> " + esc(p.nombre) + (empate ? ' <small>y también ' + seg.p.emoji + " " + esc(seg.p.nombre) + "</small>" : "") + "</h3>" +
      '<p class="tc-res-lema">' + esc(p.lema) + "</p><p>" + esc(p.texto) + "</p>" +
      '<h4>Técnicas que van contigo</h4><div class="tc-minis">' + p.tecnicas.map(enlaceTec).join("") + "</div>" +
      (reto ? '<h4>Una para retarte</h4><p class="nota-reco">' + esc(p.reto_texto || "") + '</p><div class="tc-minis">' + enlaceTec(reto) + "</div>" : "") +
      '<details class="tc-res-barras"><summary>Ver todos tus resultados</summary>' + barras + "</details>" +
      '<p class="nota-reco">Tu resultado habla de tus gustos y costumbres, no de un límite. Puedes usar cualquier técnica, y las de «Mucha evidencia» le sirven a todos.</p>' +
      '<button type="button" class="boton-claro" id="tc-otra-vez">Contestar otra vez</button>';
    resultado.hidden = false;
    marcaTuyas(p.tecnicas);
    document.getElementById("tc-otra-vez").addEventListener("click", function () {
      est.r = {}; delete est.perfil; guarda(est);
      frases.forEach(function (f, i) { marca(i, null); });
      muestra();
      frases[0].scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  frases.forEach(function (f, i) {
    if (est.r[i] != null) marca(i, est.r[i]);
    f.querySelectorAll(".ov-op").forEach(function (b) {
      b.addEventListener("click", function () {
        var nueva = est.r[i] == null;
        est.r[i] = Number(b.dataset.v);
        guarda(est);
        marca(i, est.r[i]);
        var antes = Object.keys(est.r).length === frases.length;
        muestra();
        if (antes && nueva) {
          resultado.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (nueva && frases[i + 1]) {
          var sig = frases[i + 1].getBoundingClientRect();
          if (sig.bottom > innerHeight - 20) frases[i + 1].scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });
  });

  /* ---------- Técnicas: «Va contigo», «Ya la probé» y abrir desde un enlace ---------- */
  var tarjetas = Array.prototype.slice.call(document.querySelectorAll(".tc-tecnica"));
  function marcaTuyas(lista) {
    tarjetas.forEach(function (t) {
      var si = !!lista && lista.indexOf(t.dataset.id) >= 0;
      t.classList.toggle("tc-es-tuya", si);
      t.querySelector(".tc-tuya").hidden = !si;
    });
  }
  var contador = document.getElementById("tc-contador");
  function pintaProbadas() {
    var n = 0;
    tarjetas.forEach(function (t) {
      var id = t.dataset.id, si = !!est.probe[id];
      if (si) n++;
      t.querySelector(".tc-probada").hidden = !si;
      var b = t.querySelector(".tc-probe");
      b.setAttribute("aria-pressed", si ? "true" : "false");
      b.textContent = si ? "✓ Ya la probé" : "Ya la probé";
    });
    if (n) {
      contador.hidden = false;
      contador.textContent = "Has probado " + n + " de " + tarjetas.length + " técnicas." + (n === tarjetas.length ? " ¡Las probaste todas! 🎉" : "");
    } else contador.hidden = true;
  }
  tarjetas.forEach(function (t) {
    t.querySelector(".tc-probe").addEventListener("click", function () {
      var id = t.dataset.id;
      if (est.probe[id]) delete est.probe[id];
      else est.probe[id] = new Date().toISOString().slice(0, 10);
      guarda(est);
      pintaProbadas();
    });
  });
  function abreDesdeHash() {
    var m = /^#t-([\w-]+)$/.exec(location.hash);
    if (!m) return;
    var t = document.getElementById("t-" + m[1]);
    if (t) { t.open = true; setTimeout(function () { t.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); }
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-abre]");
    if (!a) return;
    var t = document.getElementById("t-" + a.dataset.abre);
    if (t) t.open = true;
  });
  addEventListener("hashchange", abreDesdeHash);

  /* ---------- Sesión guiada con reloj ---------- */
  var pasos = Array.prototype.slice.call(document.querySelectorAll("#tc-receta li"));
  var reloj = document.getElementById("tc-reloj"), rPaso = document.getElementById("tc-reloj-paso"), rTiempo = document.getElementById("tc-reloj-tiempo");
  var bEmp = document.getElementById("tc-empezar"), bSig = document.getElementById("tc-siguiente"), bPar = document.getElementById("tc-parar");
  var actual = -1, fin = 0, timer = null;
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function vibra() { try { if (navigator.vibrate) navigator.vibrate(200); } catch (e) {} }
  function irA(i) {
    pasos.forEach(function (li, j) { li.classList.toggle("tc-actual", j === i); li.classList.toggle("tc-hecho", j < i); });
    if (i >= pasos.length) { termina(true); return; }
    actual = i;
    fin = Date.now() + Number(pasos[i].dataset.min) * 60000;
    rPaso.textContent = "Paso " + (i + 1) + " de " + pasos.length + ": " + pasos[i].querySelector("span:last-child").textContent;
    tic();
  }
  function tic() {
    var resta = (fin - Date.now()) / 1000;
    rTiempo.textContent = mmss(resta);
    if (resta <= 0) { vibra(); irA(actual + 1); }
  }
  function termina(completa) {
    clearInterval(timer); timer = null; actual = -1;
    bEmp.hidden = false; bSig.hidden = true; bPar.hidden = true;
    pasos.forEach(function (li) { li.classList.remove("tc-actual"); if (!completa) li.classList.remove("tc-hecho"); });
    if (completa) {
      rPaso.textContent = "¡Terminaste tu sesión! 🎉 No olvides repasar lo que anotaste.";
      rTiempo.textContent = "✓";
      bEmp.textContent = "▶ Otra sesión";
    } else reloj.hidden = true;
  }
  if (bEmp) {
    bEmp.addEventListener("click", function () {
      reloj.hidden = false; bEmp.hidden = true; bSig.hidden = false; bPar.hidden = false;
      irA(0);
      timer = setInterval(tic, 500);
      reloj.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    bSig.addEventListener("click", function () { irA(actual + 1); });
    bPar.addEventListener("click", function () { termina(false); });
  }

  muestra();
  pintaProbadas();
  abreDesdeHash();
})();
