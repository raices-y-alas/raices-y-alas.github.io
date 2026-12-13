// Filtros del muro de Trabajos. Lee las tarjetas cada vez, así también filtra las que llegan
// después desde el panel del docente (publicados.js llama a RAFiltros.actualiza()).
window.RAFiltros = (function () {
  var selects = document.querySelectorAll("[data-filtro]");
  var conteo = document.getElementById("conteo");
  var NOMBRES = { escrito: "Escrito", cartel: "Cartel", proyecto: "Proyecto" };

  function tarjetas() { return document.querySelectorAll("#rejilla .tarjeta"); }

  function aplicar() {
    var activos = {};
    selects.forEach(function (s) { if (s.value) activos[s.dataset.filtro] = s.value; });
    var visibles = 0;
    tarjetas().forEach(function (t) {
      var ok = Object.keys(activos).every(function (k) { return t.dataset[k] === activos[k]; });
      t.hidden = !ok;
      if (ok) visibles++;
    });
    if (conteo) conteo.textContent = visibles + (visibles === 1 ? " trabajo" : " trabajos");
  }

  // Agrega a cada filtro los valores nuevos que traen las tarjetas (p. ej. una materia que solo tiene un trabajo subido desde el panel).
  function actualiza() {
    selects.forEach(function (s) {
      var k = s.dataset.filtro, hay = {};
      Array.prototype.forEach.call(s.options, function (o) { hay[o.value] = true; });
      var nuevos = [];
      tarjetas().forEach(function (t) { var v = t.dataset[k]; if (v && !hay[v]) { hay[v] = true; nuevos.push(v); } });
      if (!nuevos.length) return;
      var todos = Array.prototype.slice.call(s.options, 1).map(function (o) { return o.value; }).concat(nuevos);
      if (k === "tipo") todos.sort(function (a, b) { return Object.keys(NOMBRES).indexOf(a) - Object.keys(NOMBRES).indexOf(b); });
      else if (k === "generacion") todos.sort();
      else todos.sort(function (a, b) { return a.localeCompare(b, "es"); });
      var actual = s.value;
      while (s.options.length > 1) s.remove(1);
      todos.forEach(function (v) { var o = document.createElement("option"); o.value = v; o.textContent = NOMBRES[v] || v; s.appendChild(o); });
      s.value = actual;
    });
    aplicar();
  }

  selects.forEach(function (s) { s.addEventListener("change", aplicar); });
  aplicar();
  return { aplicar: aplicar, actualiza: actualiza };
})();

// Botón "Compartir": usa el menú del celular si existe; si no, copia el enlace.
// Va por delegación para que sirva también en las tarjetas que se agregan después.
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest(".compartir");
  if (!b) return;
  var url = b.dataset.url, titulo = b.dataset.titulo;
  if (navigator.share) {
    navigator.share({ title: titulo, url: url }).catch(function () {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(function () {
      var aviso = document.createElement("div");
      aviso.className = "aviso-copiado";
      aviso.textContent = "Enlace copiado";
      document.body.appendChild(aviso);
      setTimeout(function () { aviso.remove(); }, 1800);
    });
  }
});
