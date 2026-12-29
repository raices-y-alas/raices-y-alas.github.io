// Revisión en navegador antes de publicar. Uso: node herramientas/revisar/navegador.js
// Levanta docs/ y revisa en Chromium: errores de JavaScript, archivos que faltan, páginas que se salen de lado,
// que el menú y el panel Aa se abran dentro de la pantalla, y que el avance no se pierda ni se duplique al recargar.
// Necesita Playwright (npm i -g playwright && npx playwright install chromium).
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const DOCS = path.resolve(__dirname, "../../docs");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".mp3": "audio/mpeg", ".pdf": "application/pdf" };
const RUTAS = ["index.html", "trabajos.html", "estudiar.html", "estudiar/ingles-cap-01-introduction.html", "estudiar/ruta.html", "estudiar/ruta.html#cap-15", "estudiar/gramatica.html", "estudiar/tarjetas.html", "juegos.html", "juegos.html#reto", "juegos.html#sopa", "juegos.html#gallina", "juegos.html#tablero", "situaciones.html", "cuentos.html", "laboratorio.html#mezclas", "material.html", "glosario.html", "tecnicas.html", "convocatorias.html", "orientacion.html", "noticias.html", "perfil.html", "logros.html", "buscar.html", "acerca.html", "privacidad.html", "cambios.html", "clase.html", "proyectar.html"];
const VISTAS = [["celular 320", 320, {}], ["celular 390 oscuro", 390, { tema: "oscuro" }], ["celular 320 letra muy grande", 320, { letra: "xl" }], ["celular 390 lectura fácil", 390, { facil: "od" }], ["tableta 768", 768, { contraste: true }], ["computadora 1280", 1280, {}]];
const fallas = [];

(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(DOCS, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html";
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const U = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();

  async function vista([nombre, ancho, ajustes]) {
    const c = await b.newContext({ viewport: { width: ancho, height: 780 }, serviceWorkers: "block" }), p = await c.newPage();
    let ruta = "";
    const falla = t => fallas.push(`${nombre} · ${ruta}: ${t}`);
    // Solo el propio sitio: la revisión no debe entrar a Firebase ni a otros servicios.
    await c.route(u => !u.href.startsWith(U), r => r.abort());
    p.on("pageerror", e => falla("error de JavaScript: " + e.message));
    p.on("response", r => { if (r.url().startsWith(U) && r.status() >= 400) falla(`falta ${r.url().slice(U.length)}`); });
    await p.addInitScript(a => { if (location.protocol === "http:" && !localStorage.getItem("ra-ajustes")) localStorage.setItem("ra-ajustes", JSON.stringify(a)); }, { anim: false, ...ajustes });
    for (ruta of RUTAS) {
      await p.goto("about:blank"); await p.goto(U + ruta); await p.waitForTimeout(150);
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (sobra > 1) falla(`se sale ${sobra} px de lado`);
      for (const [boton, panel] of [["#boton-menu", "#menu-panel"], ["#boton-acc", "#panel-acc"]]) {
        if (!(await p.isVisible(boton))) { falla(`no se ve ${boton}`); continue; }
        await p.evaluate(s => document.querySelector(s).click(), boton);
        const bien = await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.height > 60 && r.top >= 0 && r.top < innerHeight * 0.6 && r.left >= -1 && r.right <= innerWidth + 1; }, panel);
        if (!bien) falla(`${panel} se abre fuera de la pantalla`);
        await p.keyboard.press("Escape");
      }
    }
    await c.close();
  }

  // Estudiar una parte, recargar y volver: el avance se conserva y los logros no se duplican.
  async function avance() {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: "block" }), p = await c.newPage();
    await c.route(u => !u.href.startsWith(U), r => r.abort());
    const leido = () => p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem("ra-estudiar") || "{}").leido) || {}));
    const xp = () => p.evaluate(() => Object.keys((JSON.parse(localStorage.getItem("ra-logros") || "{}").ok) || {}).sort().join());
    await p.goto(U + "estudiar/ingles-cap-01-introduction.html");
    await p.locator(".es-parte button", { hasText: "Ya lo leí" }).first().click(); await p.waitForTimeout(1000);
    const a = await leido(), l = await xp(); await p.reload(); await p.waitForTimeout(1000);
    if (a === "{}" || a !== await leido()) fallas.push("avance: la parte leída no se conserva al recargar");
    if (!l || l !== await xp()) fallas.push("avance: los logros cambian al recargar");
    await p.goto(U + "perfil.html"); await p.waitForTimeout(400);
    if (!(await p.locator(".pf-paso.primero", { hasText: "Continuar" }).count())) fallas.push("avance: Mi perfil no ofrece continuar la clase");
    await c.close();
  }

  await Promise.all([...VISTAS.map(vista), avance()]);
  await b.close(); srv.close();
  console.log(`${RUTAS.length} páginas en ${VISTAS.length} tamaños y ajustes`);
  fallas.forEach(f => console.log("FALLA ", f));
  console.log(fallas.length ? `${fallas.length} fallas: no publicar` : "Todo bien");
  process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
