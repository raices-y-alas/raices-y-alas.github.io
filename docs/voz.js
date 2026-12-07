// Pronunciaciones grabadas por personas (Wikimedia Commons / Lingua Libre) para los juegos de inglés.
// build.py manda window.AUDIOS = { "palabra": "audios-ingles/palabra.mp3", ... }.
// RAVoz.di(texto, rate, respaldo) toca la grabación si existe y devuelve true; si no hay grabación
// devuelve false y el juego usa la voz del navegador. Si la grabación no carga (sin internet), llama a respaldo().
(function () {
  var A = window.AUDIOS || {}, actual = null;
  function clave(t) { return String(t || "").trim().toLowerCase().replace(/[.!?,;:]+$/, "").replace(/\s+/g, " "); }
  function para() {
    if (actual) { try { actual.pause(); } catch (e) {} actual = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  function di(texto, rate, respaldo) {
    var f = A[clave(texto)];
    if (!f) return false;
    para();
    var a = new Audio(f), listo = false;
    // Para "lento" se baja la velocidad sin cambiar el tono.
    a.playbackRate = rate && rate < 0.7 ? 0.7 : 1;
    a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true;
    actual = a;
    function falla() { if (listo || actual !== a) return; listo = true; actual = null; if (respaldo) respaldo(); }
    a.onerror = falla;
    var p = a.play();
    if (p && p.catch) p.catch(falla);
    return true;
  }
  window.RAVoz = { di: di, para: para, tiene: function (t) { return !!A[clave(t)]; }, total: Object.keys(A).length };
})();
