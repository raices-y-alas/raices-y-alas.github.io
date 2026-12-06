(function () {
  var selects = document.querySelectorAll("[data-filtro]");
  var tarjetas = document.querySelectorAll("#rejilla .tarjeta");
  var conteo = document.getElementById("conteo");

  function aplicar() {
    var activos = {};
    selects.forEach(function (s) { if (s.value) activos[s.dataset.filtro] = s.value; });
    var visibles = 0;
    tarjetas.forEach(function (t) {
      var ok = Object.keys(activos).every(function (k) { return t.dataset[k] === activos[k]; });
      t.hidden = !ok;
      if (ok) visibles++;
    });
    conteo.textContent = visibles + (visibles === 1 ? " trabajo" : " trabajos");
  }

  selects.forEach(function (s) { s.addEventListener("change", aplicar); });
  aplicar();
})();
