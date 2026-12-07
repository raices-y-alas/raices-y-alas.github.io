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
        .then(function (user) { return { uid: user.uid, F: B.F, db: B.db }; });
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
    // Torneo por equipos: el alumno se anota en clases/<C>/alumnos/<id> y el docente le pone equipo (e).
    unirme: function (c, n) { var id = sessionStorage.getItem("ra-id-local") || ("L" + Math.random().toString(36).slice(2, 8)); sessionStorage.setItem("ra-id-local", id); var v = lLee(c); if (!v) return Promise.reject(new Error("no existe")); v.alumnos = v.alumnos || {}; v.alumnos[id] = Object.assign({}, v.alumnos[id], { n: n, t: Date.now() }); lGuarda(c, v); return Promise.resolve(id); },
    eligeEquipo: function (c, e) { var id = sessionStorage.getItem("ra-id-local"), v = lLee(c); if (!v || !id || !v.alumnos || !v.alumnos[id]) return Promise.reject(new Error("no")); v.alumnos[id].e = e; lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    equipos: function (c, cambios) { var v = lLee(c); Object.keys(cambios).forEach(function (k) { var p = k.split("/"); if (p[0] === "alumnos") { v.alumnos[p[1]] = v.alumnos[p[1]] || {}; if (cambios[k] == null) delete v.alumnos[p[1]].e; else v.alumnos[p[1]].e = cambios[k]; } else v[p[0]] = cambios[k]; }); lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    escucharEquipo: function (c, cb) { var id = sessionStorage.getItem("ra-id-local"); var f = function (e) { if (e.data === c) { var v = lLee(c) || {}; cb(v.equipos || null, id && v.alumnos && v.alumnos[id] ? v.alumnos[id].e : null); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { f({ data: c }); }); return function () { if (canal) canal.removeEventListener("message", f); }; },
    todas: function () { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf("ra-clase-local-") === 0) o[k.slice(15)] = lLee(k.slice(15)); } return Promise.resolve(o); },
    actividad: function (c, a) { var v = lLee(c); if (!v) return Promise.reject(new Error("no existe")); v.actividad = a; lGuarda(c, v); setTimeout(function () { canal && canal.dispatchEvent(new MessageEvent("message", { data: c })); }); return Promise.resolve(); },
    escucharActividad: function (c, cb) { var f = function (e) { if (e.data === c) { var v = lLee(c); cb(v && v.actividad || null); } }; if (canal) canal.addEventListener("message", f); setTimeout(function () { var v = lLee(c); cb(v && v.actividad || null); }); return function () { if (canal) canal.removeEventListener("message", f); }; }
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
    abrir: function (c, si) { return conectar().then(function (N) { return N.F.set(N.F.ref(N.db, "clases/" + c + "/abierta"), si); }); },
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

  return { conectar: conectar, codigo: codigo, clase: clase, local: local, salas: salas, docente: docente };
})();
