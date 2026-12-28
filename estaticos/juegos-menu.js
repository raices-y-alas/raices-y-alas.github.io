// Menú de Juegos: buscador, filtros y «Jugados hace poco». Los datos de cada juego van en su mosaico
// (data-p qué practica, data-c con quién, data-min minutos aproximados y data-b palabras para buscar; salen de JUEGO_FICHA en build.py).
(function () {
  var menu = document.querySelector(".juegos-menu"), caja = document.getElementById("juegos-filtros"), rec = document.getElementById("juegos-recientes");
  if (!menu || !caja) return;
  var tiles = [].slice.call(menu.querySelectorAll(".juego-tile")), CLAVE = "rap-jugados";
  function norm(t) { return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function el(e, c, t) { var x = document.createElement(e); if (c) x.className = c; if (t != null) x.textContent = t; return x; }
  function tileDe(id) { return tiles.filter(function (t) { return t.getAttribute("href") === "#" + id; })[0]; }
  tiles.forEach(function (t) { t._b = norm(t.dataset.b + " " + t.textContent); });

  // ---------- Filtros ----------
  var st = { q: "", p: "", c: "", corto: false }, chips = [];
  var form = el("form", "buscador"); form.setAttribute("role", "search");
  var q = el("input"); q.type = "search"; q.id = "juegos-q"; q.placeholder = "Busca: verbos, escuchar, cartas…"; q.autocomplete = "off"; q.setAttribute("aria-label", "Buscar un juego");
  form.appendChild(q); caja.appendChild(form);
  form.addEventListener("submit", function (e) { e.preventDefault(); q.blur(); });
  q.addEventListener("input", function () { st.q = q.value; aplica(); });
  function fila(nombre, lista) {
    var f = el("div", "chips"); f.setAttribute("role", "group"); f.setAttribute("aria-label", nombre);
    lista.forEach(function (x) {
      var b = el("button", "chip", x[2]); b.type = "button";
      b.addEventListener("click", function () { if (x[0] === "corto") st.corto = !st.corto; else st[x[0]] = st[x[0]] === x[1] ? "" : x[1]; aplica(); });
      chips.push([b, x[0], x[1]]); f.appendChild(b);
    });
    caja.appendChild(f);
  }
  fila("Qué quieres practicar", [["p", "vocab", "🔤 Vocabulario"], ["p", "gram", "🧩 Gramática y verbos"], ["p", "oir", "🎧 Escuchar"], ["p", "hablar", "🗣️ Hablar"], ["p", "preg", "❓ Preguntas"]]);
  fila("Con quién y cuánto tiempo", [["c", "solo", "🙋 Yo solo"], ["c", "grupo", "👥 Con otros"], ["corto", true, "⏱ 5 min o menos"]]);
  var pie = el("div", "juegos-cuantos"), n = el("p", "nota-reco"), quitar = el("button", "boton-claro", "✕ Quitar filtros");
  n.setAttribute("role", "status"); quitar.type = "button"; pie.appendChild(n); pie.appendChild(quitar); caja.appendChild(pie);
  quitar.addEventListener("click", function () { st = { q: "", p: "", c: "", corto: false }; q.value = ""; aplica(); q.focus(); });

  function aplica() {
    var pal = norm(st.q).split(/\s+/).filter(Boolean), cuantos = 0, hay = !!(pal.length || st.p || st.c || st.corto);
    tiles.forEach(function (t) {
      var d = t.dataset;
      var si = pal.every(function (w) { return t._b.indexOf(w) >= 0; }) && (!st.p || (" " + d.p + " ").indexOf(" " + st.p + " ") >= 0) &&
        (!st.c || d.c === st.c || d.c === "ambos") && (!st.corto || +d.min <= 5);
      t.hidden = !si; if (si) cuantos++;
    });
    chips.forEach(function (x) { var a = x[1] === "corto" ? st.corto : st[x[1]] === x[2]; x[0].classList.toggle("activo", a); x[0].setAttribute("aria-pressed", a ? "true" : "false"); });
    n.textContent = !hay ? tiles.length + " juegos" : cuantos ? cuantos + (cuantos === 1 ? " juego" : " juegos") + " de " + tiles.length : "Ningún juego coincide. Prueba con otra palabra o quita un filtro.";
    quitar.hidden = !hay;
    if (rec) rec.classList.toggle("oculto", hay);
  }

  // ---------- Jugados hace poco ----------
  function lee() { try { var l = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function anota() {
    var id = location.hash.slice(1).split("/")[0];
    if (id && tileDe(id)) { var l = [id].concat(lee().filter(function (x) { return x !== id; })).slice(0, 4); try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch (e) {} }
    else pintaRecientes();
  }
  function pintaRecientes() {
    if (!rec) return;
    var l = lee().filter(tileDe); rec.innerHTML = ""; rec.hidden = !l.length;
    if (!l.length) return;
    rec.appendChild(el("h2", null, "Jugados hace poco"));
    var f = el("div", "juegos-rec");
    l.forEach(function (id) {
      var t = tileDe(id), a = el("a"); a.href = "#" + id;
      var i = el("span", null, t.querySelector(".juego-ico").textContent); i.setAttribute("aria-hidden", "true");
      a.appendChild(i); a.appendChild(document.createTextNode(" " + t.querySelector("strong").textContent)); f.appendChild(a);
    });
    rec.appendChild(f);
  }
  window.addEventListener("hashchange", anota);
  aplica(); anota(); if (location.hash.length > 1) pintaRecientes();
})();
