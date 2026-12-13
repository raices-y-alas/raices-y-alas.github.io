// Trabajos que el docente sube desde su panel (clase.html#trabajos).
// En trabajos.html los mezcla con los del sitio (por fecha) y en trabajo.html?id=… muestra uno completo.
// Los datos están en Firebase: publicados/<id> y publicados-img/<id>/{m,g}. Ver nube.js.
(function () {
  var N = window.RANube;
  if (!N || (!window.RA_FIREBASE && !N.local)) return;
  var URL_SITIO = window.RA_URL || location.origin;
  var TIPOS = { escrito: "Escrito", cartel: "Cartel", proyecto: "Proyecto" };
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function esc(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function arr(v) { return Array.isArray(v) ? v.filter(Boolean) : v && typeof v === "object" ? Object.keys(v).map(function (k) { return v[k]; }) : v ? [String(v)] : []; }
  function limpia(x) { x.au = arr(x.au); x.pc = arr(x.pc); return x; }
  function tipo(x) { return TIPOS[x.tp] ? x.tp : "escrito"; }
  function fechaTexto(f) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ""); return m ? Number(m[3]) + " de " + MESES[Number(m[2]) - 1] + " de " + m[1] : esc(f); }
  function iniciales(n) { return String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join("").toUpperCase() || "?"; }
  function enlace(id) { return "trabajo.html?id=" + encodeURIComponent(id); }
  function enlaceSeguro(l) { return /^https:\/\/\S+$/.test(l || "") ? l : ""; }
  // Texto sencillo: párrafos separados por una línea en blanco, "## " para subtítulos, "- " para listas y **negritas**.
  function texto(t) {
    var neg = function (s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); };
    return String(t || "").replace(/\r/g, "").split(/\n\s*\n/).map(function (b) {
      b = b.trim(); if (!b) return "";
      if (/^#{1,3}\s/.test(b)) return "<h2>" + neg(b.replace(/^#{1,3}\s+/, "")) + "</h2>";
      var ls = b.split("\n");
      if (ls.every(function (l) { return /^\s*[-•*]\s+/.test(l); })) return "<ul>" + ls.map(function (l) { return "<li>" + neg(l.replace(/^\s*[-•*]\s+/, "")) + "</li>"; }).join("") + "</ul>";
      if (ls.every(function (l) { return /^\s*\d+[.)]\s+/.test(l); })) return "<ol>" + ls.map(function (l) { return "<li>" + neg(l.replace(/^\s*\d+[.)]\s+/, "")) + "</li>"; }).join("") + "</ol>";
      return "<p>" + ls.map(neg).join("<br>") + "</p>";
    }).join("\n");
  }
  function etiquetas(x) {
    return '<span class="etq tipo-' + tipo(x) + '">' + TIPOS[tipo(x)] + '</span><span class="etq">' + esc(x.ni) + '</span><span class="etq">' + esc(x.ma) + '</span><span class="etq">Gen. ' + esc(x.ge) + "</span>";
  }

  // ---------- Muro (trabajos.html) ----------
  function tarjeta(id, x) {
    var tp = tipo(x), a = document.createElement("article"), url = enlace(id), doc = enlaceSeguro(x.l);
    a.className = "tarjeta post borde-" + tp + " post-nube";
    a.dataset.tipo = tp; a.dataset.nivel = x.ni || ""; a.dataset.materia = x.ma || ""; a.dataset.generacion = String(x.ge || ""); a.dataset.fecha = x.f || "";
    a.innerHTML = '<header class="post-cabeza"><span class="avatar fondo-' + tp + '" aria-hidden="true">' + esc(iniciales((x.au || [])[0])) + '</span>' +
      '<div class="post-quien"><p class="post-autores">' + esc((x.au || []).join(", ")) + '</p><p class="post-meta">' + esc(x.ni) + " · " + esc(x.ma) + " · " + fechaTexto(x.f) + "</p></div>" +
      '<span class="etq tipo-' + tp + '">' + TIPOS[tp] + "</span></header>" +
      '<h3><a href="' + url + '">' + esc(x.ti) + "</a></h3>" +
      '<p class="resumen">' + esc(x.re) + "</p>" +
      (x.im ? '<a href="' + url + '" tabindex="-1" aria-hidden="true" class="post-nube-img"></a>' : "") +
      '<footer class="post-acciones"><a class="accion" href="' + url + '">Leer completo</a>' +
      (doc ? '<a class="accion" href="' + esc(doc) + '" target="_blank" rel="noopener">📄 Documento</a>' : "") +
      '<button class="accion compartir" type="button" data-url="' + esc(URL_SITIO + "/" + url) + '" data-titulo="' + esc(x.ti) + '">Compartir</button></footer>';
    if (x.im) miniatura(a.querySelector(".post-nube-img"), id, x.ti);
    return a;
  }
  // Las miniaturas se bajan solo cuando la tarjeta está por verse.
  var obs = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { obs.unobserve(e.target); e.target._carga(); } });
  }, { rootMargin: "400px" }) : null;
  function miniatura(caja, id, alt) {
    caja._carga = function () {
      N.publicados.imagen(id, "m").then(function (d) {
        if (!d || !/^data:image\/jpeg;base64,/.test(d)) { caja.remove(); return; }
        var im = document.createElement("img"); im.className = "post-imagen"; im.alt = ""; im.src = d; im.decoding = "async"; caja.appendChild(im);
      }).catch(function () { caja.remove(); });
    };
    if (obs) obs.observe(caja); else caja._carga();
  }
  function muro(rejilla) {
    N.publicados.lista().then(function (todos) {
      var ids = Object.keys(todos || {}).filter(function (id) { var x = todos[id]; return x && typeof x === "object" && !x.oc && x.ti; });
      if (!ids.length) return;
      ids.sort(function (a, b) { return String(todos[b].f || "").localeCompare(String(todos[a].f || "")) || (todos[b].t || 0) - (todos[a].t || 0); });
      ids.forEach(function (id) {
        var x = limpia(todos[id]), nodo = tarjeta(id, x), f = String(x.f || "");
        // Se acomoda antes del primer trabajo del sitio que sea más viejo.
        var antes = Array.prototype.find.call(rejilla.querySelectorAll(".tarjeta:not(.post-nube)"), function (t) { return String(t.dataset.fecha || "") < f; });
        rejilla.insertBefore(nodo, antes || null);
      });
      if (window.RAFiltros) window.RAFiltros.actualiza();
    }).catch(function () {});
  }

  // ---------- Un trabajo completo (trabajo.html?id=…) ----------
  function completo(caja) {
    var id = (new URLSearchParams(location.search).get("id") || "").replace(/[^A-Za-z0-9_-]/g, "");
    var falla = function (msg) { caja.innerHTML = '<article class="trabajo"><h1>' + msg + '</h1><p><a class="boton" href="trabajos.html">Ver todos los trabajos</a></p></article>'; };
    if (!id) return falla("No encontré ese trabajo");
    N.publicados.uno(id).then(function (x) {
      if (!x || x.oc) return falla("Este trabajo ya no está publicado");
      limpia(x);
      var tp = tipo(x), url = URL_SITIO + "/" + enlace(id), doc = enlaceSeguro(x.l), anio = String(x.f || "").slice(0, 4) || esc(x.ge);
      document.title = x.ti + " · Raíces y Alas";
      var md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute("content", String(x.re || "").slice(0, 158));
      caja.innerHTML = '<article class="trabajo borde-' + tp + '">' +
        '<div class="etiquetas">' + etiquetas(x) + "</div>" +
        "<h1>" + esc(x.ti) + "</h1>" +
        '<p class="por">Por ' + esc((x.au || []).join(", ")) + "</p>" +
        (x.f ? '<p class="post-meta">Publicado el ' + fechaTexto(x.f) + "</p>" : "") +
        '<p class="resumen-grande">' + esc(x.re) + "</p>" +
        (x.pc && x.pc.length ? '<p class="clave"><strong>Palabras clave:</strong> ' + x.pc.map(esc).join(", ") + "</p>" : "") +
        (doc ? '<a class="boton-pdf" href="' + esc(doc) + '" target="_blank" rel="noopener">📄 Ver documento completo</a>' : "") +
        (x.im ? '<div class="trabajo-nube-img"></div>' : "") +
        '<div class="texto">' + texto(x.tx) + "</div>" +
        '<aside class="cita"><strong>Cómo citar este trabajo</strong><p>' + esc((x.au || []).join(", ")) + " (" + anio + "). <em>" + esc(x.ti) + "</em>. Raíces y Alas. " + esc(url) + "</p></aside>" +
        '<p class="post-acciones"><a class="accion" href="trabajos.html">← Todos los trabajos</a><button class="accion compartir" type="button" data-url="' + esc(url) + '" data-titulo="' + esc(x.ti) + '">Compartir</button></p>' +
        "</article>";
      var zi = caja.querySelector(".trabajo-nube-img");
      if (zi) {
        zi.innerHTML = '<p class="nota">Cargando imagen…</p>';
        N.publicados.imagen(id, "g").then(function (d) {
          if (!d || !/^data:image\/jpeg;base64,/.test(d)) { zi.remove(); return; }
          var im = document.createElement("img"); im.src = d; im.alt = tp === "cartel" ? "Cartel: " + x.ti : ""; im.className = tp === "cartel" ? "" : "imagen-principal";
          zi.innerHTML = "";
          if (tp === "cartel") {
            var a = document.createElement("a"); a.className = "cartel"; a.href = "#"; a.appendChild(im);
            a.onclick = function (e) { e.preventDefault(); var w = window.open(); if (w) { w.document.write('<title>' + esc(x.ti) + '</title><body style="margin:0;background:#222"><img src="' + d + '" style="max-width:100%;display:block;margin:auto">'); } };
            zi.appendChild(a); zi.insertAdjacentHTML("beforeend", '<p class="nota">Toca la imagen para verla completa.</p>');
          } else zi.appendChild(im);
        }).catch(function () { zi.remove(); });
      }
    }).catch(function () { falla("No se pudo cargar el trabajo. Revisa tu internet."); });
  }

  var rejilla = document.getElementById("rejilla"), caja = document.getElementById("trabajo-nube");
  var arranca = function () { if (rejilla) muro(rejilla); if (caja) completo(caja); };
  // En el muro no estorba la carga de la página; en la página del trabajo se necesita ya.
  if (caja || document.readyState === "complete") arranca(); else addEventListener("load", arranca);
})();
