// Candado del panel del docente: mientras se proyecta, clase.html pide un PIN en este navegador (ra-candado = { s, h, f, w }:
// sal, huella SHA-256 del PIN, fallos seguidos y hasta cuándo esperar). Lo ponen en proyectar.html y lo revisa clase.js.
// Protege de alguien que toca la computadora, no de quien sepa usar las herramientas del navegador: los datos los cuidan
// las reglas de Firebase y la sesión de Google. «Olvidé el PIN» cierra esa sesión.
window.RACandado = (function () {
  var K = "ra-candado", FALLOS = 5, ESPERA = 60000;
  function lee() { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } }
  function guarda(c) { localStorage.setItem(K, JSON.stringify(c)); }
  function huella(sal, pin) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(sal + "|" + pin)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  function espera() { var c = lee(); return c && c.w > Date.now() ? Math.ceil((c.w - Date.now()) / 1000) : 0; }
  return {
    clave: K,
    puesto: function () { return !!lee(); },
    espera: espera,
    pon: function (pin) {
      var s = Array.prototype.join.call(crypto.getRandomValues(new Uint32Array(3)), "");
      return huella(s, pin).then(function (h) { guarda({ s: s, h: h, f: 0, w: 0 }); });
    },
    // Resuelve true si el PIN es correcto (y quita el candado).
    abre: function (pin) {
      var c = lee(); if (!c) return Promise.resolve(true);
      if (espera()) return Promise.resolve(false);
      return huella(c.s, pin).then(function (h) {
        if (h === c.h) { localStorage.removeItem(K); return true; }
        c.f = (c.f || 0) + 1; if (c.f >= FALLOS) { c.f = 0; c.w = Date.now() + ESPERA; }
        guarda(c); return false;
      });
    },
    quita: function () { localStorage.removeItem(K); }
  };
})();
