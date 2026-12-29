/* El porqué de cada error y una pista antes de dar la respuesta (Juegos, Estudiar y Rutas).
   Una pregunta es { p, o: [opciones], r: correcta, e: explicación }.
   RAPorque.de(q, i)  → qué tiene la opción elegida: su significado, de qué verbo sale o en qué letra cambia ("" si no hay nada que agregar).
   RAPorque.pista(q)  → ayuda sin decir la respuesta (la explicación con la respuesta tapada o cómo empieza).
   RAPorque.aprende(capitulos) carga vocabulario y verbos: [{ v: [[inglés, español]], vb: [[base, pasado, participio, español]] }].
   RAPorque.baja(url) hace lo mismo con un JSON (docs/preguntas/sentidos.json, lo escribe build.py). */
(function () {
  "use strict";
  var EN = {}, ES = {}, FORMAS = {};
  function c(t) { return String(t == null ? "" : t).trim().toLowerCase().replace(/[.!?¡¿]+$/g, "").replace(/\s+/g, " "); }
  function aprende(caps) {
    (caps || []).forEach(function (k) {
      (k.v || k.vocab || []).forEach(function (v) { if (!EN[c(v[0])]) EN[c(v[0])] = v[1]; if (!ES[c(v[1])]) ES[c(v[1])] = v[0]; });
      (k.vb || k.verbos || []).forEach(function (v) {
        if (v[3]) { if (!EN[c(v[0])]) EN[c(v[0])] = v[3]; if (!ES[c(v[3])]) ES[c(v[3])] = v[0]; }
        [[1, "el pasado"], [2, "el participio"]].forEach(function (f) {
          String(v[f[0]]).split("/").forEach(function (x) {
            x = c(x); if (!x || x === c(v[0])) return;
            if (!FORMAS[x]) FORMAS[x] = [v[0], f[1]]; else if (FORMAS[x][0] === v[0] && FORMAS[x][1] !== f[1]) FORMAS[x][1] = "el pasado y el participio";
          });
        });
      });
    });
  }
  var bajando = null;
  function baja(url) {
    if (!bajando) bajando = fetch(url).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(aprende).catch(function () { bajando = null; });
    return bajando;
  }

  // En qué cambian dos palabras parecidas: «recieve» y «receive».
  function compara(mal, ok) {
    var a = c(mal), b = c(ok), i = 0, j = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    if (!x && !y) return "";
    if (!x) return "Le falta «" + y + "».";
    if (!y) return "Le sobra «" + x + "».";
    return "Lleva «" + y + "» donde pusiste «" + x + "».";
  }
  var GRAMATICA = /^(can|like|will|may|must|might|have|do|be|use|get|let|a|an|the|in|on|at|to|for)$/;
  function esOrden(p) { return /orden correcto|correct word order/i.test(p); }
  function esOrtografia(p) { return /bien escrita|spelled correctly|letra falta|letter is missing/i.test(p); }
  function esVF(q) { return q.vf || (q.o.length === 2 && /^verdader/i.test(q.o[0])); }

  function de(q, i) {
    if (!q || i == null || i < 0 || i === q.r || esVF(q)) return "";
    var mal = q.o[i], ok = q.o[q.r], k = c(mal);
    if (/letra falta|letter is missing/i.test(q.p)) return "";
    if (esOrtografia(q.p)) return compara(mal, ok);
    if (esOrden(q.p)) {
      var a = String(mal).split(" "), b = String(ok).split(" "), n = 0;
      while (n < a.length && c(a[n]) === c(b[n])) n++;
      return n && n < b.length ? "Hasta «" + b.slice(0, n).join(" ") + "» ibas bien; después va «" + b[n] + "»." : "";
    }
    if (ES[k] && /significa|mean/i.test(q.p)) return "«" + mal + "» se dice «" + ES[k] + "».";
    if (/participio|participle|pasado|past simple|past of/i.test(q.p) && FORMAS[k]) return "«" + mal + "» es " + FORMAS[k][1] + " de «" + FORMAS[k][0] + "».";
    // En una frase para completar, «can» no es «lata»: el significado solo ayuda si también se conoce el de la respuesta.
    var f = FORMAS[c(ok)], hueco = /___/.test(q.p);
    if (f && c(f[0]) === k) return "«" + mal + "» es la forma base; aquí va " + f[1] + ".";
    if (c(q.p).indexOf("«" + k + "»") >= 0 || hueco && (GRAMATICA.test(k) || !EN[c(ok)] && !f)) return "";
    if (EN[k] && k !== c(EN[k])) return "«" + mal + "» significa «" + EN[k] + "».";
    if (FORMAS[k]) return "«" + mal + "» es " + FORMAS[k][1] + " de «" + FORMAS[k][0] + "».";
    return "";
  }

  // La explicación con la respuesta tapada; null si no la menciona o si al taparla ya no ayuda.
  function tapada(q) {
    var ok = String(q.o[q.r]).replace(/[.!?]+$/, ""), e = String(q.e || "");
    if (!ok || !e) return null;
    var re = new RegExp((/^['’]/.test(ok) ? "()" : "(^|[^A-Za-zÀ-ÿ'’])") + ok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-zÀ-ÿ])", "gi");
    if (!re.test(e)) return { t: e, tapo: false };
    return { t: e.replace(re, "$1____"), tapo: true };
  }
  function pista(q) {
    var ok = String(q.o[q.r]);
    if (esVF(q)) return "Busca en la frase la palabra que la haría falsa.";
    if (/letra falta|letter is missing/i.test(q.p)) return /^[aeiou]$/i.test(ok) ? "Falta una vocal. Di la palabra en voz alta." : "Falta una consonante. Di la palabra en voz alta.";
    if (esOrden(q.p)) return "Empieza así: «" + ok.split(" ").slice(0, 2).join(" ") + "…». Busca quién hace la acción y luego el verbo.";
    if (esOrtografia(q.p)) return "Empieza con «" + ok.slice(0, 2) + "» y tiene " + ok.length + " letras.";
    var t = tapada(q), limpio = t ? t.t.replace(/____/g, "").replace(/[^A-Za-zÀ-ÿ]/g, "") : "";
    // Lo que queda de la explicación solo sirve si dice algo que no estaba ya en la pregunta.
    var nuevas = t ? t.t.replace(/____/g, " ").split(/[^A-Za-zÀ-ÿ'’-]+/).filter(function (w) { return w.length > 2 && c(q.p).indexOf(c(w)) < 0; }).length : 0;
    if (t && limpio.length > 7 && nuevas >= 1 && (t.tapo || nuevas >= 2)) return t.t;
    if (ok.trim().split(/\s+/).length > 2) return t && nuevas > 1 ? t.t : "Lee cada opción en voz alta y fíjate en la palabra que cambia.";
    if (ok.length < 3) return "Lee toda la frase y fíjate en la palabra que va antes y en la que va después.";
    return "Empieza con «" + ok.charAt(0) + "»" + (/\s/.test(ok.trim()) ? " y tiene " + ok.trim().split(/\s+/).length + " palabras." : " y tiene " + ok.length + (/^[A-Za-zÀ-ÿ]+$/.test(ok) ? " letras." : " signos."));
  }
  window.RAPorque = { de: de, pista: pista, aprende: aprende, baja: baja };
})();
