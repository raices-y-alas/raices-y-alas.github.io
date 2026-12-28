// Conexión a Firebase compartida por el juego de cartas, el registro de clase y el panel del docente.
// window.RA_FIREBASE trae la configuración (la pone build.py). Carga firebase.js solo cuando hace falta.
window.RANube = (function () {
  var local = /[?&]local=1/.test(location.search);
  var base = null, promesa = null;
  // Carga el SDK y espera a saber si ya hay alguien con sesión (el docente, por ejemplo).
  function cargar() {
    if (base) return base;
    base = new Promise(function (ok, mal) {
      if (!window.RA_FIREBASE) return mal(new Error("sin configuración"));
      var listo = function () {
        var F = window.RAFirebase, app = F.initializeApp(window.RA_FIREBASE);
        // App Check: Firebase solo acepta peticiones que vienen de este sitio (reCAPTCHA v3, invisible).
        if (window.RA_APPCHECK) { try { F.initializeAppCheck(app, { provider: new F.ReCaptchaV3Provider(window.RA_APPCHECK), isTokenAutoRefreshEnabled: true }); } catch (e) {} }
        var auth = F.getAuth(app);
        auth.authStateReady().then(function () { ok({ F: F, auth: auth, db: F.getDatabase(app) }); }).catch(mal);
      };
      if (window.RAFirebase) return listo();
      var sc = document.createElement("script");
      sc.src = (window.RA_BASE || "") + "firebase.js"; sc.onload = listo; sc.onerror = function () { mal(new Error("sin conexión")); };
      document.head.appendChild(sc);
    });
    base.catch(function () { base = null; });
    return base;
  }
  // Conexión para jugar: usa la sesión que ya exista o entra como anónimo.
  function conectar() {
    if (promesa) return promesa;
    promesa = cargar().then(function (B) {
      var u = B.auth.currentUser;
      return (u ? Promise.resolve(u) : B.F.signInAnonymously(B.auth).then(function (c) { return c.user; }))
        .then(function (user) {
          // Desfase entre el reloj del teléfono y el del servidor (los puntos usan la hora del servidor).
          try { B.F.onValue(B.F.ref(B.db, ".info/serverTimeOffset"), function (x) { desfase = x.val() || 0; }); } catch (e) {}
          return { uid: user.uid, F: B.F, db: B.db };
        });
    });
    promesa.catch(function () { promesa = null; });
    return promesa;
  }
  // Sesión del docente (correo y contraseña en Firebase Authentication).
  var docente = {
    actual: function () {
      if (local) return Promise.resolve(sessionStorage.getItem("ra-docente-local") ? { correo: "prueba@local" } : null);
      return cargar().then(function (B) { var u = B.auth.currentUser; return u && !u.isAnonymous ? { correo: u.email, uid: u.uid } : null; });
    },
    google: function () {
      if (local) { sessionStorage.setItem("ra-docente-local", "1"); return Promise.resolve({ correo: "prueba@gmail.com" }); }
      return cargar().then(function (B) { return B.F.signInWithPopup(B.auth, new B.F.GoogleAuthProvider()); }).then(function (c) { promesa = null; return { correo: c.user.email, uid: c.user.uid }; });
    },
    salir: function () {
      if (local) { sessionStorage.removeItem("ra-docente-local"); return Promise.resolve(); }
      return cargar().then(function (B) { promesa = null; return B.F.signOut(B.auth); });
    }
  };
  // Código de comprobación de una constancia: 4 caracteres que dependen de nombre, juego, resultado y hora.
  function codigo(nombre, juego, resultado, t) {
    var d = new Date(t), min = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate() + " " + d.getHours() + ":" + d.getMinutes();
    var s = ["RyA", limpia(nombre), juego, resultado, min].join("|"), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = "";
    for (var k = 0; k < 4; k++) { out += A[h % 32]; h = Math.floor(h / 32); }
    return out;
  }
  function limpia(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim(); }
  // Registro de clase: clases/<CÓDIGO> = { docente, titulo, creado, abierta, resultados: {...} }.
  // Con ?local=1 todo se guarda en este navegador (para probar sin Firebase).
  var canal = local && window.BroadcastChannel ? new BroadcastChannel("ra-clases") : null;
  function lLee(c) { try { return JSON.parse(localStorage.getItem("ra-clase-local-" + c)); } catch (e) { return null; } }
  function lGuarda(c, v) { localStorage.setItem("ra-clase-local-" + c, JSON.stringify(v)); if (canal) canal.postMessage(c); }
  var clase = local ? {
    abierta: function (c) { var v = lLee(c); return Promise.resolve(!!(v && v.abierta)); },
    enviar: function (c, d) { var v = lLee(c); if (!v || !v.abierta) return Promise.reject(new Error("cerrada")); v.resultados = v.resultados || {}; v.resultados["r" + Date.now() + Math.random().toString(36).slice(2, 5)] = d; lGuarda(c, v); return Promise.resolve(); },
    crear: function (c, titulo) { if (lLee(c)) return Promise.reject(new Error("ocupada")); lGuarda(c, { docente: "local", titulo: titulo, creado: Date.now(), abierta: true }); return Promise.resolve(); },
    escuchar: function (c, cb) { var f = function (e) { if (e.data === c) cb(lLee(c)); }; if (canal) canal.addEventListener("message", f); setTimeout(function () { cb(lLee(c)); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    borrar: function (c) { localStorage.removeItem("ra-clase-local-" + c); if (canal) canal.postMessage(c); return Promise.resolve(); },
    abrir: function (c, si) { var v = lLee(c); v.abierta = si; lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    escucharAbierta: function (c, cb) { var f = function (e) { if (e.data === c) { var v = lLee(c); cb(!!(v && v.abierta)); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { f({ data: c }); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    // Torneo por equipos: el alumno se anota en clases/<C>/alumnos/<id> y el docente le pone equipo (e).
    unirme: function (c, n) { var id = sessionStorage.getItem("ra-id-local") || ("L" + Math.random().toString(36).slice(2, 8)); sessionStorage.setItem("ra-id-local", id); var v = lLee(c); if (!v) return Promise.reject(new Error("no existe")); v.alumnos = v.alumnos || {}; v.alumnos[id] = Object.assign({}, v.alumnos[id], { n: n, t: Date.now() }); lGuarda(c, v); return Promise.resolve(id); },
    eligeEquipo: function (c, e) { var id = sessionStorage.getItem("ra-id-local"), v = lLee(c); if (!v || !id || !v.alumnos || !v.alumnos[id]) return Promise.reject(new Error("no")); v.alumnos[id].e = e; lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    equipos: function (c, cambios) { var v = lLee(c); Object.keys(cambios).forEach(function (k) { var p = k.split("/"); if (p[0] === "alumnos") { v.alumnos[p[1]] = v.alumnos[p[1]] || {}; if (cambios[k] == null) delete v.alumnos[p[1]].e; else v.alumnos[p[1]].e = cambios[k]; } else v[p[0]] = cambios[k]; }); lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    escucharEquipo: function (c, cb) { var id = sessionStorage.getItem("ra-id-local"); var f = function (e) { if (e.data === c) { var v = lLee(c) || {}; cb(v.equipos || null, id && v.alumnos && v.alumnos[id] ? v.alumnos[id].e : null); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { f({ data: c }); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    todas: function () { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf("ra-clase-local-") === 0) o[k.slice(15)] = lLee(k.slice(15)); } return Promise.resolve(o); },
    progreso: function (c, d) { var id = sessionStorage.getItem("ra-id-local"), v = lLee(c); if (!v || !v.abierta || !id || !v.alumnos || !v.alumnos[id]) return Promise.reject(new Error("no")); v.alumnos[id].cv = d; lGuarda(c, v); return Promise.resolve(); },
    actividad: function (c, a) { var v = lLee(c); if (!v) return Promise.reject(new Error("no existe")); v.actividad = a; lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    escucharActividad: function (c, cb) { var f = function (e) { if (e.data === c) { var v = lLee(c); cb(v && v.actividad || null); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { var v = lLee(c); cb(v && v.actividad || null); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    // Del alumno a su propio nodo (mano, comprensión, visto…) y lo que el docente le manda (llama, ir, pide).
    yo: function (c, n, d) { var id = sessionStorage.getItem("ra-id-local") || ("L" + Math.random().toString(36).slice(2, 8)); sessionStorage.setItem("ra-id-local", id); var v = lLee(c); if (!v || !v.abierta) return Promise.reject(new Error("no")); v.alumnos = v.alumnos || {}; var a = Object.assign({}, v.alumnos[id], { n: n }); Object.keys(d).forEach(function (k) { if (d[k] == null) delete a[k]; else a[k] = d[k]; }); v.alumnos[id] = a; lGuarda(c, v); return Promise.resolve(); },
    escucharYo: function (c, cb) { var f = function (e) { if (e.data === c) { var id = sessionStorage.getItem("ra-id-local"), v = lLee(c) || {}; cb(id && v.alumnos ? v.alumnos[id] || null : null); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { f({ data: c }); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    cambia: function (c, cambios) { var v = lLee(c); if (!v) return Promise.reject(new Error("no existe")); Object.keys(cambios).forEach(function (k) { var p = k.split("/"), o = v; for (var i = 0; i < p.length - 1; i++) { if (!o[p[i]] || typeof o[p[i]] !== "object") o[p[i]] = {}; o = o[p[i]]; } if (cambios[k] == null) delete o[p[p.length - 1]]; else o[p[p.length - 1]] = cambios[k]; }); lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    acabe: function (c, n, d) { var id = sessionStorage.getItem("ra-id-local") || ("L" + Math.random().toString(36).slice(2, 8)); sessionStorage.setItem("ra-id-local", id); var v = lLee(c); if (!v || !v.abierta) return Promise.reject(new Error("no")); v.alumnos = v.alumnos || {}; v.alumnos[id] = Object.assign({}, v.alumnos[id], { n: n, fin: d }); lGuarda(c, v); return Promise.resolve(); },
    vista: function (c, n, d) { var id = sessionStorage.getItem("ra-id-local") || ("L" + Math.random().toString(36).slice(2, 8)); sessionStorage.setItem("ra-id-local", id); var v = lLee(c); if (!v || !v.abierta) return Promise.reject(new Error("no")); v.alumnos = v.alumnos || {}; v.alumnos[id] = Object.assign({}, v.alumnos[id], { n: n, v: d }); lGuarda(c, v); return Promise.resolve(); }
  } : {
    abierta: function (c) { return conectar().then(function (N) { return N.F.get(N.F.ref(N.db, "clases/" + c + "/abierta")).then(function (x) { return x.val() === true; }); }); },
    enviar: function (c, d) { return conectar().then(function (N) { return N.F.push(N.F.ref(N.db, "clases/" + c + "/resultados"), d); }); },
    crear: function (c, titulo) {
      return conectar().then(function (N) {
        var r = N.F.ref(N.db, "clases/" + c);
        return N.F.set(r, { docente: N.uid, titulo: titulo, creado: Date.now(), abierta: true });
      });
    },
    escuchar: function (c, cb) {
      var quitar = null, vivo = true;
      conectar().then(function (N) { if (vivo) quitar = N.F.onValue(N.F.ref(N.db, "clases/" + c), function (x) { cb(x.val()); }, function () { cb(null); }); });
      return function () { vivo = false; if (quitar) quitar(); };
    },
    borrar: function (c) { return conectar().then(function (N) { return N.F.remove(N.F.ref(N.db, "clases/" + c)); }); },
    // reab = hora en que se volvió a abrir: las reglas solo aceptan alumnos durante 12 h desde que se creó o se reabrió la clase.
    abrir: function (c, si) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c), si ? { abierta: true, reab: Date.now() } : { abierta: false }); }); },
    // Avisa al alumno cuando el docente cierra o borra la clase (para dejar de mandar presencia).
    escucharAbierta: function (c, cb) {
      var quitar = null, vivo = true;
      conectar().then(function (N) { if (vivo) quitar = N.F.onValue(N.F.ref(N.db, "clases/" + c + "/abierta"), function (x) { cb(x.val() === true); }, function () {}); }).catch(function () {});
      return function () { vivo = false; if (quitar) quitar(); };
    },
    unirme: function (c, n) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid), { n: n, t: Date.now() }).then(function () { return N.uid; }); }); },
    eligeEquipo: function (c, e) { return conectar().then(function (N) { return N.F.set(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid + "/e"), e); }); },
    equipos: function (c, cambios) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c), cambios); }); },
    escucharEquipo: function (c, cb) {
      var q1 = null, q2 = null, vivo = true, cfg = null, mio = null;
      conectar().then(function (N) {
        if (!vivo) return;
        q1 = N.F.onValue(N.F.ref(N.db, "clases/" + c + "/equipos"), function (x) { cfg = x.val(); cb(cfg, mio); }, function () {});
        q2 = N.F.onValue(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid + "/e"), function (x) { mio = x.val(); cb(cfg, mio); }, function () {});
      }).catch(function () {});
      return function () { vivo = false; if (q1) q1(); if (q2) q2(); };
    },
    // Conversa en equipo: avance en vivo en clases/<C>/alumnos/<uid>/cv = { sa, ti, eq, i, tot, p, f, t } (lo permiten las reglas de alumnos/$a).
    progreso: function (c, d) { return conectar().then(function (N) { return N.F.set(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid + "/cv"), d); }); },
    // Presencia en clase (presencia.js): clases/<C>/alumnos/<uid>/v = { p, u, a, t, e, h, x, xs, xc, f, cp, pe, rj, s }. Lo permiten las reglas de alumnos/$a.
    yo: function (c, n, d) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid), Object.assign({ n: n }, d)); }); },
    escucharYo: function (c, cb) {
      var quitar = null, vivo = true;
      conectar().then(function (N) { if (vivo) quitar = N.F.onValue(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid), function (x) { cb(x.val()); }, function () {}); }).catch(function () {});
      return function () { vivo = false; if (quitar) quitar(); };
    },
    // Docente: varios cambios a la vez dentro de la clase (rutas relativas a clases/<C>, null borra).
    cambia: function (c, cambios) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c), cambios); }); },
    // «Ya acabé»: clases/<C>/alumnos/<uid>/fin = { t, a: actividad.t, j }.
    acabe: function (c, n, d) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid), { n: n, fin: d }); }); },
    vista: function (c, n, d) { return conectar().then(function (N) { return N.F.update(N.F.ref(N.db, "clases/" + c + "/alumnos/" + N.uid), { n: n, v: d }); }); },
    // Todas las sesiones del docente (para las estadísticas por alumno).
    todas: function () { return conectar().then(function (N) { return N.F.get(N.F.ref(N.db, "clases")).then(function (x) { return x.val() || {}; }); }); },
    // Modo profe: clases/<CÓDIGO>/actividad = { juego, materia, t }. Lo escribe el docente y lo leen los alumnos de la clase.
    actividad: function (c, a) { return conectar().then(function (N) { return N.F.set(N.F.ref(N.db, "clases/" + c + "/actividad"), a); }); },
    escucharActividad: function (c, cb) {
      var quitar = null, vivo = true;
      conectar().then(function (N) { if (vivo) quitar = N.F.onValue(N.F.ref(N.db, "clases/" + c + "/actividad"), function (x) { cb(x.val()); }, function () { cb(null); }); }).catch(function () {});
      return function () { vivo = false; if (quitar) quitar(); };
    }
  };

  // Cuentas de alumno (opcionales, clave + PIN), cupones y racha diaria. Ver estaticos/puntos.js.
  // puntos/parcial = { n, desde } · puntos/claves/<CLAVE> = { n, g, p (ya eligió PIN) } · puntos/pins/<CLAVE> = huella del PIN
  // puntos/sesiones/<CLAVE>/<uid> = huella (cada celular donde entró) · puntos/dias/<CLAVE>/<AAAA-MM-DD> = { j, t }
  // puntos/cupones/<CLAVE>/<CÓDIGO> = { id, j, p, t, par, c (canjeado) } · puntos/constancias/<CLAVE>/<id> = { j, m, r, k, t, cap }
  var desfase = 0;
  function ahora() { return Date.now() + desfase; }
  function huella(clave, pin) {
    var txt = "RyA|" + clave + "|" + pin;
    if (window.crypto && crypto.subtle && window.TextEncoder) return crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); });
    return Promise.reject(new Error("Este navegador no puede guardar el PIN de forma segura."));
  }
  function lpLee() { try { return JSON.parse(localStorage.getItem("ra-puntos-local")) || {}; } catch (e) { return {}; } }
  function lpRuta(o, ruta, crea) { var p = ruta.split("/"); for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) { if (!crea) return [null, null]; o[p[i]] = {}; } o = o[p[i]]; } return [o, p[p.length - 1]]; }
  function lpGet(ruta) { if (!ruta) return Promise.resolve(lpLee()); var r = lpRuta(lpLee(), ruta, false); return Promise.resolve(r[0] ? (r[0][r[1]] == null ? null : JSON.parse(JSON.stringify(r[0][r[1]]))) : null); }
  function lpUpd(cambios) { var t = lpLee(); Object.keys(cambios).forEach(function (k) { var r = lpRuta(t, k, true); if (cambios[k] == null) delete r[0][r[1]]; else r[0][r[1]] = cambios[k]; }); localStorage.setItem("ra-puntos-local", JSON.stringify(t)); return Promise.resolve(); }
  function lpUid() { var id = sessionStorage.getItem("ra-id-puntos-local") || ("L" + Math.random().toString(36).slice(2, 10)); sessionStorage.setItem("ra-id-puntos-local", id); return id; }
  // Acceso a la base: en local (?local=1) todo vive en este navegador; si no, en Firebase.
  var BD = local ? {
    uid: function () { return Promise.resolve(lpUid()); },
    get: lpGet,
    upd: function (c) {
      // Imita las reglas que importan para probar: el PIN debe coincidir y no se pisa un cupón.
      return Promise.all(Object.keys(c).map(function (k) { var m = k.match(/^sesiones\/([^/]+)\/[^/]+$/); return m && c[k] ? lpGet("pins/" + m[1]).then(function (h) { if ((c["pins/" + m[1]] || h) !== c[k]) throw new Error("PERMISSION_DENIED"); }) : null; })).then(function () { return lpUpd(c); });
    },
    push: function (ruta, v) { var o = {}; o[ruta + "/r" + Date.now() + Math.random().toString(36).slice(2, 5)] = v; return lpUpd(o); }
  } : {
    uid: function () { return conectar().then(function (N) { return N.uid; }); },
    get: function (ruta) { return conectar().then(function (N) { return N.F.get(N.F.ref(N.db, "puntos" + (ruta ? "/" + ruta : ""))).then(function (x) { return x.val(); }); }); },
    upd: function (c) { return conectar().then(function (N) { var o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; }); return N.F.update(N.F.ref(N.db, "puntos"), o); }); },
    push: function (ruta, v) { return conectar().then(function (N) { return N.F.push(N.F.ref(N.db, "puntos/" + ruta), v); }); }
  };
  function uno(ruta, v) { var o = {}; o[ruta] = v; return BD.upd(o); }
  // Imágenes de entregas aparte (puntos-img/<CLAVE>/<id>) para que el panel no descargue todas al abrir.
  var IMG = local ? {
    get: function (r) { var t = {}; try { t = JSON.parse(localStorage.getItem("ra-puntos-img-local")) || {}; } catch (e) {} return Promise.resolve(t[r] || null); },
    put: function (r, v) { var t = {}; try { t = JSON.parse(localStorage.getItem("ra-puntos-img-local")) || {}; } catch (e) {} Object.keys(t).forEach(function (k) { if (v == null && (k === r || k.indexOf(r + "/") === 0)) delete t[k]; }); if (v != null) t[r] = v; localStorage.setItem("ra-puntos-img-local", JSON.stringify(t)); return Promise.resolve(); }
  } : {
    get: function (r) { return conectar().then(function (N) { return N.F.get(N.F.ref(N.db, "puntos-img/" + r)).then(function (x) { return x.val(); }); }); },
    put: function (r, v) { return conectar().then(function (N) { return N.F.set(N.F.ref(N.db, "puntos-img/" + r), v); }); }
  };
  // { h: huella, i: inicio de la hora, n: intentos en esa hora, t }. No se puede leer, así que primero prueba a empezar
  // una hora nueva y, si no, a sumar uno. Con las reglas anteriores no existe la ruta: se sigue sin contar.
  function anotaIntento(c, h) {
    if (local) return Promise.resolve(true);
    return conectar().then(function (N) {
      var r = N.F.ref(N.db, "puntos/intentos/" + c), T = { ".sv": "timestamp" }, mas = { ".sv": { increment: 1 } };
      return N.F.set(r, { h: h, i: T, n: 1, t: T }).then(function () { return true; }, function () {
        return N.F.update(r, { h: h, n: mas, t: T }).then(function () { return true; }, function () { return false; });
      });
    });
  }
  var puntos = {
    ahora: ahora,
    parcial: function () { return BD.get("parcial"); },
    ponParcial: function (v) { return uno("parcial", v); },
    // Alumno
    // El nombre de una clave solo lo lee quien ya entró con su PIN. Antes de entrar solo se sabe si existe (p: true | false).
    cuenta: function (c) {
      return BD.get("claves/" + c).catch(function (er) {
        if (!/permission/i.test(String(er && (er.code || er.message)))) throw er;
        return BD.get("claves/" + c + "/p").then(function (p) { return p == null ? null : { p: p === true, oculta: true }; });
      });
    },
    entrar: function (c, pin, primera) {
      return Promise.all([huella(c, pin), BD.uid()]).then(function (r) {
        var o = {}; o["sesiones/" + c + "/" + r[1]] = r[0];
        if (primera) { o["pins/" + c] = r[0]; o["claves/" + c + "/p"] = true; }
        // Cada intento se anota antes (puntos/intentos/<CLAVE>): máximo 10 por hora, para que nadie adivine un PIN probando.
        return anotaIntento(c, r[0]).then(function (pudo) {
          return BD.upd(o).catch(function (er) { er = er instanceof Error ? er : new Error(String(er)); er.sinIntentos = !pudo; throw er; });
        });
      });
    },
    salir: function (c) { return BD.uid().then(function (u) { return uno("sesiones/" + c + "/" + u, null); }); },
    sigoDentro: function (c) { return BD.uid().then(function (u) { return BD.get("sesiones/" + c + "/" + u); }).then(function (v) { return !!v; }); },
    dia: function (c, k, j) { return uno("dias/" + c + "/" + k, { j: j, t: ahora() }); },
    misDias: function (c) { return BD.get("dias/" + c); },
    cupon: function (c, k, d) { d.t = ahora(); return BD.get("cupones/" + c + "/" + k).then(function (ya) { if (ya) throw new Error("repetido"); return uno("cupones/" + c + "/" + k, d); }).then(function () { return d; }); },
    misCupones: function (c) { return BD.get("cupones/" + c); },
    misConstancias: function (c) { return BD.get("constancias/" + c); },
    // Perfil (avatar, color y título) y compras de la tienda cosmética: puntos/perfil/<C>, puntos/tienda/<C>/<artículo> = { c, t }
    miPerfil: function (c) { return BD.get("perfil/" + c); },
    ponPerfil: function (c, v) { return uno("perfil/" + c, v); },
    miTienda: function (c) { return BD.get("tienda/" + c); },
    compra: function (c, id, costo) { return uno("tienda/" + c + "/" + id, { c: costo, t: ahora() }); },
    // Misiones semanales: puntos/misiones/<id> = { g (grupo o ""), tipo, v, n, p, txt, desde, hasta }
    misiones: function () { return BD.get("misiones"); },
    ponMision: function (id, v) { return uno("misiones/" + id, v); },
    // Cuaderno de errores: puntos/errores/<CLAVE>/<id> = { q, a, e, m, n, t }
    misErrores: function (c) { return BD.get("errores/" + c); },
    anotaErrores: function (c, cambios) { var o = {}; Object.keys(cambios).forEach(function (k) { o["errores/" + c + "/" + k] = cambios[k]; }); return BD.upd(o); },
    constancia: function (c, d) { return BD.push("constancias/" + c, d); },
    // Entregas de trabajos: puntos/entregas/<CLAVE>/<id> = { ti, tp, d, l, im, t } y lo que pone el docente: e (estado), no (nota)
    misEntregas: function (c) { return BD.get("entregas/" + c); },
    entrega: function (c, id, d) {
      var im = d.im; delete d.im; d.t = ahora(); if (im) d.im = true;
      return (im ? IMG.put(c + "/" + id, im) : Promise.resolve()).then(function () { return uno("entregas/" + c + "/" + id, d); });
    },
    imagenEntrega: function (c, id) { return IMG.get(c + "/" + id); },
    revisaEntrega: function (c, id, e, no) { var o = {}; o["entregas/" + c + "/" + id + "/e"] = e || null; o["entregas/" + c + "/" + id + "/no"] = no || null; return BD.upd(o); },
    quitaEntrega: function (c, id) { return uno("entregas/" + c + "/" + id, null).then(function () { return IMG.put(c + "/" + id, null); }); },
    // Docente
    todo: function () { return BD.get(""); },
    alta: function (lista) { var o = {}; lista.forEach(function (a) { o["claves/" + a.c] = { n: a.n, g: a.g, ci: a.ci || "", p: false }; }); return BD.upd(o); },
    // Cambios del docente en las claves (grupo, ciclo, baja, historial). cambios = { "claves/ANA27/g": "Inglés IV A", ... }
    cambia: function (cambios) { return BD.upd(cambios); },
    restablece: function (c) { var o = {}; o["intentos/" + c] = null; o["pins/" + c] = null; o["sesiones/" + c] = null; o["claves/" + c + "/p"] = false; return BD.upd(o); },
    borra: function (c) { var o = {}; ["claves", "pins", "sesiones", "intentos", "dias", "cupones", "constancias", "errores", "perfil", "tienda", "entregas"].forEach(function (k) { o[k + "/" + c] = null; }); return BD.upd(o).then(function () { return IMG.put(c, null).catch(function () {}); }); },
    canjea: function (c, k, si) { return uno("cupones/" + c + "/" + k + "/c", si ? ahora() : null); }
  };
  // Salas de juego multijugador (salas/<CÓDIGO>): cartas y papa caliente.
  function backendLocal() {
    var id = sessionStorage.getItem("ra-cartas-id") || ("l" + Math.random().toString(36).slice(2, 9));
    sessionStorage.setItem("ra-cartas-id", id);
    var canal = new BroadcastChannel("ra-cartas");
    return {
      uid: id,
      sala: function (c) {
        var k = "ra-sala-" + c;
        var leer = function () { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; };
        return {
          leer: function () { return Promise.resolve(leer()); },
          crear: function (s) { localStorage.setItem(k, JSON.stringify(s)); canal.postMessage(c); return Promise.resolve(); },
          escuchar: function (cb) {
            var f = function (e) { if (e.data === c) cb(leer()); };
            canal.addEventListener("message", f); setTimeout(function () { cb(leer()); });
            return function () { canal.removeEventListener("message", f); };
          },
          transaccion: function (fn) {
            var r = fn(leer());
            if (r !== undefined && r !== null) { localStorage.setItem(k, JSON.stringify(r)); canal.postMessage(c); setTimeout(function () { canal.dispatchEvent(new MessageEvent("message", { data: c })); }); }
            return Promise.resolve(r !== undefined && r !== null);
          }
        };
      }
    };
  }
  var conexion = null;
  function salas() {
    if (conexion) return conexion;
    if (local) return (conexion = Promise.resolve(backendLocal()));
    conexion = conectar().then(function (N) {
      var F = N.F, db = N.db;
      return {
        uid: N.uid,
        sala: function (cod) {
          var r = F.ref(db, "salas/" + cod);
          return {
            leer: function () { return F.get(r).then(function (x) { return x.val(); }); },
            crear: function (s) { return F.set(r, s); },
            escuchar: function (cb) { return F.onValue(r, function (x) { cb(x.val()); }); },
            transaccion: function (fn) { return F.runTransaction(r, function (s) { if (s === null) return null; return fn(s); }).then(function (x) { return x.committed; }); }
          };
        }
      };
    });
    conexion.catch(function () { conexion = null; });
    return conexion;
  }

  // Trabajos que el docente sube desde el panel (clase.html#trabajos) y que salen en trabajos.html y trabajo.html?id=.
  // publicados/<id> = { ti, au: [..], tp, ni, ma, ge, f, re, pc: [..], tx, l, im, oc, en, t } (lectura pública, escribe solo el docente)
  // publicados-img/<id> = { m: miniatura JPEG, g: imagen completa JPEG } (aparte para no bajar imágenes al leer la lista)
  var publicados = local ? (function () {
    function lee(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
    function pon(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
    return {
      lista: function () { return Promise.resolve(lee("ra-publicados-local")); },
      uno: function (id) { return Promise.resolve(lee("ra-publicados-local")[id] || null); },
      imagen: function (id, cual) { var v = lee("ra-publicados-img-local")[id]; return Promise.resolve(v && v[cual] || null); },
      guarda: function (id, d, img) {
        var t = lee("ra-publicados-local"); t[id] = d; pon("ra-publicados-local", t);
        if (img !== undefined) { var i = lee("ra-publicados-img-local"); if (img) i[id] = img; else delete i[id]; pon("ra-publicados-img-local", i); }
        return Promise.resolve();
      },
      oculta: function (id, si) { var t = lee("ra-publicados-local"); if (t[id]) { if (si) t[id].oc = true; else delete t[id].oc; } pon("ra-publicados-local", t); return Promise.resolve(); },
      borra: function (id) { var t = lee("ra-publicados-local"), i = lee("ra-publicados-img-local"); delete t[id]; delete i[id]; pon("ra-publicados-local", t); pon("ra-publicados-img-local", i); return Promise.resolve(); }
    };
  })() : {
    lista: function () { return cargar().then(function (B) { return B.F.get(B.F.ref(B.db, "publicados")).then(function (x) { return x.val() || {}; }); }); },
    uno: function (id) { return cargar().then(function (B) { return B.F.get(B.F.ref(B.db, "publicados/" + id)).then(function (x) { return x.val(); }); }); },
    imagen: function (id, cual) { return cargar().then(function (B) { return B.F.get(B.F.ref(B.db, "publicados-img/" + id + "/" + cual)).then(function (x) { return x.val(); }); }); },
    guarda: function (id, d, img) {
      return cargar().then(function (B) {
        var o = {}; o["publicados/" + id] = d;
        if (img !== undefined) o["publicados-img/" + id] = img || null;
        return B.F.update(B.F.ref(B.db), o);
      });
    },
    oculta: function (id, si) { return cargar().then(function (B) { return B.F.set(B.F.ref(B.db, "publicados/" + id + "/oc"), si ? true : null); }); },
    borra: function (id) { return cargar().then(function (B) { var o = {}; o["publicados/" + id] = null; o["publicados-img/" + id] = null; return B.F.update(B.F.ref(B.db), o); }); }
  };

  // Salas viejas (salas/<CÓDIGO>): solo el docente puede ver la lista y borrarlas (panel → Datos y privacidad).
  var limpiaSalas = local ? {
    lista: function () { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^ra-sala-[A-Z]{4}$/.test(k)) { try { o[k.slice(8)] = JSON.parse(localStorage.getItem(k)); } catch (e) {} } } return Promise.resolve(o); },
    borra: function (l) { l.forEach(function (c) { localStorage.removeItem("ra-sala-" + c); }); return Promise.resolve(); }
  } : {
    lista: function () { return conectar().then(function (N) { return N.F.get(N.F.ref(N.db, "salas")).then(function (x) { return x.val() || {}; }); }); },
    borra: function (l) { return conectar().then(function (N) { var o = {}; l.forEach(function (c) { o[c] = null; }); return N.F.update(N.F.ref(N.db, "salas"), o); }); }
  };

  return { limpiaSalas: limpiaSalas, conectar: conectar, ahora: function () { return ahora(); }, codigo: codigo, clase: clase, local: local, salas: salas, docente: docente, puntos: puntos, publicados: publicados };
})();
