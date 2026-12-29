// Pronunciaciones grabadas por personas (Wikimedia Commons / Lingua Libre) para los juegos de inglés.
// build.py manda window.AUDIOS = { "palabra": "audios-ingles/palabra.mp3", ... }.
// RAVoz.di(texto, rate, respaldo) toca la grabación si existe y devuelve true; si no hay grabación
// devuelve false y el juego usa la voz del navegador. Si la grabación no carga (sin internet), llama a respaldo().
// También decide qué hacer cuando no hay audio o micrófono, para que ningún ejercicio se quede atorado:
// - RAVoz.lanza(u): speechSynthesis.speak(u) vigilado. Si el aparato no habla, avisa y corre lo registrado con siFalla.
// - RAVoz.siFalla(nodo, fn): corre fn si no hay audio (ahora o cuando falle), mientras nodo siga en la página
//   (con soloFallo = true, solo cuando falle al sonar).
// - RAVoz.sinMic(): true si toca escribir en vez de hablar. escribe(true|false) lo cambia para esta visita y
//   negado(error) lo cambia si el navegador negó el micrófono. Los ajustes sinmic y sinaudio del panel Aa valen siempre.
// - RAVoz.tapa(texto, zona): muestra el texto para leerlo y lo oculta al escribir (dictado sin audio, pronunciar sin micrófono).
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
  // ---------- Sin audio ----------
  var S = window.speechSynthesis, SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var roto = !S, hablo = false, espera = [];
  function ajuste(k) { try { return !!(JSON.parse(localStorage.getItem("ra-ajustes") || "{}") || {})[k]; } catch (e) { return false; } }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function boton(txt, cls, fn) { var b = el("button", cls, txt); b.type = "button"; b.onclick = fn; return b; }
  function sinAudio() { return roto || ajuste("sinaudio"); }
  function falla() {
    roto = true;
    var lista = espera; espera = [];
    lista.forEach(function (x) { if (x[0].isConnected) x[1](); });
    if (document.querySelector(".aviso-voz")) return;
    var a = el("div", "aviso-voz"); a.setAttribute("role", "status");
    a.appendChild(el("p", null, "🔇 No se pudo oír la voz en inglés. Puede faltar esa voz en tu aparato o internet. Mientras, practica leyendo: el texto está en la pantalla o en el botón 📖."));
    a.appendChild(boton("Entendido", "boton-claro chico", function () { a.remove(); }));
    document.body.appendChild(a);
  }
  function siFalla(nodo, fn, soloFallo) { if (!soloFallo && sinAudio()) fn(); else espera.push([nodo, fn]); }
  function lanza(u) {
    if (!S) return falla();
    var vs = S.getVoices(), en = /^en/i.test(u.lang);
    u.addEventListener("start", function () { hablo = true; if (en && !faltaVoz) roto = false; });
    u.addEventListener("error", function (e) { if (!/^(canceled|interrupted|not-allowed)$/.test(e.error)) falla(); });
    var faltaVoz = en && vs.length > 0 && !vs.some(function (v) { return /^en/i.test(v.lang); });
    S.speak(u);
    if (faltaVoz) falla();
    // Hay aparatos sin voz que no avisan del error: si nunca ha sonado nada, a los 5 s se da por perdido.
    else if (!hablo) setTimeout(function () { if (!hablo && document.visibilityState === "visible") falla(); }, 5000);
  }
  // ---------- Sin micrófono ----------
  function eleccion() { try { return sessionStorage.getItem("ra-sin-mic"); } catch (e) { return null; } }
  function prefiereEscribir() { var e = eleccion(); return e ? e === "1" : ajuste("sinmic"); }
  function sinMic() { return !SR || prefiereEscribir(); }
  function escribe(si) { try { sessionStorage.setItem("ra-sin-mic", si ? "1" : "0"); } catch (e) {} }
  function esPermiso(e) { return e === "not-allowed" || e === "service-not-allowed"; }
  function negado(e) { if (!esPermiso(e)) return false; escribe(true); return true; }
  function errorMic(e) {
    return esPermiso(e) ? "El navegador no tiene permiso de usar el micrófono. Puedes darlo en el candado de la barra de direcciones o seguir sin él."
      : e === "network" ? "Para reconocer tu voz hace falta internet. Puedes seguir sin micrófono."
      : e === "audio-capture" ? "No se encontró un micrófono. Puedes seguir sin él."
      : "No te escuché. Acércate al micrófono y vuelve a intentar.";
  }
  // Botón para pasar de hablar a escribir y al revés. Al cambiar corre alCambiar().
  function botonMic(alCambiar, texto) {
    if (!SR) return document.createTextNode("");
    var sin = sinMic();
    return boton(sin ? "🎤 Usar el micrófono" : texto || "✍️ Hacerlo sin micrófono", "boton-claro chico voz-cambia", function () { escribe(!sin); alCambiar(); });
  }
  function notaMic() {
    return el("p", "nota-reco", SR ? "El micrófono necesita tu permiso y casi siempre internet. Si no puedes o no quieres usarlo, hazlo escribiendo." : "Este navegador no reconoce la voz, así que lo harás escribiendo. Para hablar, abre la página en Google Chrome.");
  }
  function tapa(texto, zona, nota) {
    var c = el("div", "voz-tapa"), t = el("p", "voz-texto", texto), n = nota ? el("p", "nota-reco", nota) : null; t.lang = "en";
    var b = boton("", "boton-claro", function () { ver(t.hidden, true); });
    function ver(si, foco) {
      t.hidden = !si; zona.hidden = si; if (n) n.hidden = !si;
      b.textContent = si ? "🙈 Ya la leí: ocultar y escribir" : "👀 Verla otra vez";
      if (foco && !si) { var i = zona.querySelector("input, textarea"); if (i) i.focus(); }
    }
    if (n) c.appendChild(n); c.appendChild(t); c.appendChild(b); ver(true);
    return c;
  }
  window.RAVoz = { sinAudio: sinAudio, siFalla: siFalla, lanza: lanza, sinMic: sinMic, prefiereEscribir: prefiereEscribir, escribe: escribe, negado: negado, errorMic: errorMic, botonMic: botonMic, notaMic: notaMic, tapa: tapa,
    di: di, para: para, tiene: function (t) { return !!A[clave(t)]; }, total: Object.keys(A).length };
})();
