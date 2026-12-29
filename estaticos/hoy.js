/* Qué puede hacer hoy el alumno, según lo que ya hay guardado en su aparato. Lo usan Mi perfil («Qué puedes hacer hoy»)
   y la portada («Sigue donde te quedaste», solo si ya hay avance). No guarda nada.
   RAHoy.pasos(lecciones, juegos) → [{i: ícono, k: tipo, t: título, d: detalle, u: dirección, b: botón}], lo más útil primero.
   lecciones: [slug, título, partes]; juegos (opcional): {id: nombre} para ofrecer el último juego. */
window.RAHoy = (function () {
  function lee(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function clave(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function clase() { var c = lee("ra-clase", null); return c && c.c && Date.now() - (c.t || 0) < 8 * 3600 * 1000 ? c : null; }
  // ¿Ya usó el sitio para estudiar o jugar? Una visita sola no cuenta.
  function hayAvance() {
    var es = lee("ra-estudiar", {}) || {}, p = lee("ra-progreso", {}) || {};
    return !!(clase() || p.total || Object.keys(es.leido || {}).some(function (k) { return (es.leido[k] || []).length; }) ||
      Object.keys((lee("ra-rutas", {}) || {}).c || {}).length || (lee("rap-jugados", []) || []).length);
  }
  function pasos(L, juegos) {
    var ops = [], es = lee("ra-estudiar", {}) || {}, leido = es.leido || {}, c = clase();
    function suma(ico, tipo, titulo, texto, url, boton) { ops.push({ i: ico, k: tipo, t: titulo, d: texto, u: url, b: boton }); }
    function faltan(l) { return l[2] - (leido[l[0]] || []).length; }
    if (c) suma("🏫", "Tu clase", "Estás en la clase " + c.c, "Abre Juegos para ver la actividad que puso tu maestro.", "juegos.html", "Ir a mi clase");
    // Repasar: errores del cuaderno que tocan hoy.
    var cu = lee("ra-cuaderno", {}) || {}, hoy = clave(new Date()), pend = Object.keys(cu).filter(function (k) { return cu[k] && (cu[k].p || "0") <= hoy; }).length;
    var repasa = pend ? ["🧠", "Repasar · 5 min", pend === 1 ? "Tienes 1 error por repasar" : "Tienes " + pend + " errores por repasar", "Son preguntas que fallaste y que hoy conviene volver a ver.", "juegos.html#repasa", "Repasar"] : null;
    // Aprender: la clase empezada más reciente o la siguiente que no ha abierto.
    var emp = L.filter(function (l) { return (leido[l[0]] || []).length && faltan(l) > 0; });
    var act = emp.filter(function (l) { return l[0] === es.ult; })[0] || emp[emp.length - 1];
    var hechas = L.filter(function (l) { return faltan(l) <= 0; }), sig = L[0];
    if (hechas.length) { var u = L.indexOf(hechas[hechas.length - 1]); sig = L.slice(u + 1).concat(L).filter(function (l) { return faltan(l) > 0; })[0]; }
    if (act) suma("📖", "Continuar aprendiendo", act[1], "Llevas " + (act[2] - faltan(act)) + " de " + act[2] + " partes.", "estudiar/" + act[0] + ".html#sigue", "Continuar");
    // Repaso de una ruta de Inglés (estudiar/ruta.html): toca días después de aprobar su cierre.
    var rd = lee("ra-rutas", {}) || {}, ru = rd.c || {}, rx = ru[rd.ult], rt = Object.keys(ru).filter(function (k) { return ru[k] && ru[k].toca && ru[k].toca <= hoy && (ru[k].rep || 0) < 2; });
    if (rt.length) suma("🧭", "Repasar · 5 min", "Te toca el repaso de tu ruta del capítulo " + rt[0], "Son 10 preguntas para ver si todavía lo recuerdas.", "estudiar/ruta.html#cap-" + rt[0], "Repasar");
    else if (rx && (rx.dx || rx.pr || rx.ci) && !(rx.ci && rx.ci.ok)) suma("🧭", "Continuar aprendiendo", "Sigue tu ruta del capítulo " + rd.ult, "Te falta aprobar la prueba de cierre.", "estudiar/ruta.html#cap-" + rd.ult, "Continuar");
    if (repasa) suma.apply(null, repasa);
    var uj = juegos && (lee("rap-jugados", []) || []).filter(function (x) { return juegos[x]; })[0];
    if (uj) suma("🎮", "Tu último juego", juegos[uj], "Vuelve a jugar para mejorar tu resultado.", "juegos.html#" + uj, "Jugar");
    if (!act && sig) suma("📖", "Aprender · 10 min", hechas.length ? "Sigue con: " + sig[1] : "Completa tu primera clase", hechas.length ? "Ya terminaste " + hechas.length + (hechas.length === 1 ? " clase." : " clases.") : sig[1] + ". Va en partes cortas y puedes parar cuando quieras.", "estudiar/" + sig[0] + ".html", hechas.length ? "Abrir la clase" : "Empezar");
    // Aplicar: el reto de la semana la primera vez; después, usar el inglés en una situación.
    var p = lee("ra-progreso", {}) || {};
    if (!p.total) suma("🎮", "Aplicar · 3 min", "Haz tu primer reto", "Son 5 preguntas. Al terminar te sale tu constancia.", "juegos.html#reto", "Jugar");
    else suma("🗣️", "Aplicar · 5 min", "Usa tu inglés en una situación", "Practica un diálogo de la vida real a tu nivel.", "situaciones.html", "Practicar");
    return ops;
  }
  return { pasos: pasos, hayAvance: hayAvance, clase: clase };
})();
