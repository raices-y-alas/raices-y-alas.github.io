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

// Botón "Compartir": usa el menú del celular si existe; si no, copia el enlace.
(function () {
  document.querySelectorAll(".compartir").forEach(function (b) {
    b.addEventListener("click", function () {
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
  });
})();
