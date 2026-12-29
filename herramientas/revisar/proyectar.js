// Revisa que al proyectar (proyectar.html) no salgan datos del docente ni se abra el panel. Uso: node herramientas/revisar/proyectar.js
// Llena el navegador con datos de prueba reconocibles y recorre el sitio dentro del marco. Con la variable CAPTURAS=<carpeta> guarda imágenes.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const DOCS = path.resolve(__dirname, "../../docs"), CAP = process.env.CAPTURAS;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png" };
const SECRETO = "ZACARIAS";
const fallas = [], bien = (si, t) => { if (!si) fallas.push(t); };
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(DOCS, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html";
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { r.writeHead(404); return r.end("no"); }
    r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const U = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" });
  c.setDefaultTimeout(8000);
  await c.route(u => !u.href.startsWith(U), r => r.abort());
  await c.addInitScript(s => {
    if (window.top !== window || localStorage.getItem("ra-sembrado")) return;
    const p = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    p("ra-sembrado", 1); p("ra-docente", 1); p("ra-cartas-nombre", s); p("ra-cuenta", { c: "ZAC27", n: s, g: "Grupo " + s });
    p("ra-mis-clases", [{ c: "ZZZZZ", t: "Clase " + s, f: Date.now() }]); p("ra-ajustes", { anim: false, sinpremios: false });
    p("ra-estudiar", { ult: "ingles-cap-01-introduction", leido: { "ingles-cap-01-introduction": [0] } }); p("rap-jugados", ["gallina"]);
  }, SECRETO);
  const p = await c.newPage(); p.on("pageerror", e => fallas.push("error de JavaScript: " + e.message));
  const foto = async (x, n) => { if (CAP) await x.screenshot({ path: path.join(CAP, n + ".png") }); };
  const marco = () => p.frames().find(f => f !== p.mainFrame());
  const espera = async (fn, t) => { for (let i = 0; i < 50; i++) { try { if (await fn()) return true; } catch (e) {} await p.waitForTimeout(100); } fallas.push(t); return false; };

  // Otra pestaña con el panel abierto (sala local de prueba) antes de proyectar.
  const panel = await c.newPage(); panel.on("pageerror", e => fallas.push("panel: " + e.message));
  await panel.goto(U + "clase.html?local=1"); await panel.click(".boton-google"); await panel.waitForSelector(".panel-menu");
  bien((await panel.textContent("#panel-clase")).includes(SECRETO), "la prueba no sirve: el panel no muestra el dato de prueba");
  await foto(panel, "panel");

  await p.goto(U + "proyectar.html"); await foto(p, "inicio");
  await p.click("button.panel-tarjeta >> nth=0");
  bien(await p.isVisible(".proy-candado [role=alert]") && !(await p.locator(".proy").count()), "proyecta sin PIN y sin avisar");
  const antes = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await p.fill(".proy-pin input", "4821"); await p.click("button.panel-tarjeta >> nth=0");
  await espera(() => marco() && marco().evaluate(() => window.RA_DENTRO && document.readyState === "complete"), "el marco no cargó protegido");
  await p.waitForTimeout(500); await foto(p, "proyectando");
  await espera(() => panel.isVisible(".proy-candado"), "la otra pestaña del panel no se cerró");
  bien(!(await panel.textContent("#panel-clase")).includes(SECRETO), "el panel cerrado sigue mostrando datos"); await foto(panel, "candado");

  for (const r of ["index.html", "juegos.html", "juegos.html#progreso", "juegos.html#avance", "juegos.html#cartas", "juegos.html#gallina", "estudiar.html", "estudiar/ingles-cap-01-introduction.html", "logros.html", "trabajos.html", "laboratorio.html#mezclas", "situaciones.html"]) {
    await marco().goto(U + r).catch(e => fallas.push(r + ": " + e.message)); await p.waitForTimeout(350);
    const t = await marco().evaluate(() => ({ d: window.RA_DENTRO, x: document.documentElement.outerHTML + [...document.querySelectorAll("input")].map(i => i.value).join(), v: [...document.querySelectorAll("a[href*='clase.html'],a[href$='perfil.html'],#menu-docente")].filter(a => a.offsetParent).length }));
    bien(t.d, r + ": sin protección"); bien(!t.x.includes(SECRETO), r + ": sale el nombre guardado"); bien(!t.v, r + ": se ve un enlace al panel o al perfil");
  }
  await marco().evaluate(() => localStorage.setItem("ra-cartas-nombre", '"DELGRUPO"'));
  for (const r of ["clase.html", "perfil.html", "proyectar.html", "juegos.html#puntos", "juegos.html#entregar"]) {
    await marco().goto(U + "index.html"); await marco().evaluate(u => { location.href = u; }, U + r);
    await espera(() => p.isVisible(".proy-tapa"), r + ": no se bloqueó"); if (r === "clase.html") await foto(p, "bloqueado");
    await p.click(".proy-tapa button"); await espera(() => marco().evaluate(() => /index\.html$/.test(location.href) && document.readyState === "complete"), r + ": no regresó");
    bien(!(await p.isVisible(".proy-tapa")), r + ": la tapa se quedó puesta");
  }
  // Dentro de Juegos (cambia solo el #).
  await marco().goto(U + "juegos.html"); await marco().evaluate(() => { location.hash = "puntos"; });
  await espera(() => p.isVisible(".proy-tapa"), "#puntos por hash: no se bloqueó"); await p.click(".proy-tapa button");
  await espera(() => marco().evaluate(() => location.hash !== "#puntos"), "#puntos por hash: no regresó");
  // Enlaces: ctrl+clic no abre pestañas; los de otros sitios avisan.
  await marco().goto(U + "index.html"); const n = c.pages().length;
  await marco().evaluate(() => { const a = document.createElement("a"); a.href = "glosario.html"; document.body.appendChild(a); a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true })); });
  await espera(() => /glosario/.test(marco().url()), "ctrl+clic no se quedó en el marco"); bien(c.pages().length === n, "se abrió otra pestaña");
  await marco().waitForLoadState(); await marco().evaluate(() => { const a = document.createElement("a"); a.href = "https://example.org/x"; a.target = "_blank"; document.body.appendChild(a); a.click(); });
  await espera(() => p.isVisible(".proy-tapa"), "el enlace externo no avisó"); await p.click(".proy-tapa button");
  // Barra: regresar, tamaño, pausa.
  await p.click("[title=Regresar]"); await espera(() => /index\.html/.test(marco().url()), "Regresar no funciona");
  const w0 = await marco().evaluate(() => innerWidth); await p.click("[title='Más grande']"); await p.click("[title='Más grande']"); await p.waitForTimeout(200);
  bien(await marco().evaluate(() => innerWidth) < w0 * 0.7, "Más grande no agranda"); await foto(p, "grande");
  await p.click("text=⏸ Pausar"); bien(await p.isVisible(".proy-tapa.negra"), "Pausar no tapa"); await p.click("text=▶ Seguir");
  bien(!(await marco().evaluate(() => [...document.querySelectorAll("a[href*='perfil.html'], .logro-aviso")].some(a => a.offsetParent || getComputedStyle(a).position === "fixed" && a.getClientRects().length))), "se ve «Sigue donde te quedaste», el perfil o un aviso de logro");
  // Un error del sitio se tapa.
  await marco().goto(U + "no-existe.html").catch(() => {}); await espera(() => p.isVisible(".proy-tapa"), "página que falta: no se tapó"); await p.click(".proy-tapa button");
  // Terminar: nada de lo proyectado se queda y lo del docente sigue igual.
  await p.click(".proy-sal"); await p.click(".proy-sal"); await p.waitForSelector(".proy", { state: "detached" });
  bien(!(await p.evaluate(() => JSON.stringify(sessionStorage))).includes("DELGRUPO"), "queda algo de la proyección");
  const quita = s => JSON.stringify(JSON.parse(s).filter(x => !/^ra-candado$|^rap-proyecta-letra$/.test(x[0])));
  const luego = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  if (quita(antes) !== quita(luego)) { const A = new Map(JSON.parse(antes)); fallas.push("cambiaron los datos del docente: " + JSON.parse(luego).filter(([k, v]) => A.get(k) !== v).map(x => x[0])); }
  // Candado: PIN malo, recarga, muchos intentos y PIN bueno.
  const pin = async v => { await panel.fill(".proy-pin input", v); await panel.click(".proy-candado button[type=submit]"); await panel.waitForTimeout(150); };
  await pin("0000"); bien(await panel.isVisible(".proy-candado"), "abre con otro PIN");
  await panel.reload(); await panel.waitForTimeout(300); bien(await panel.isVisible(".proy-candado"), "al recargar se abre");
  for (const h of ["#puntos", "#monitor/ZZZZZ", "#ZZZZZ"]) { await panel.evaluate(x => { location.hash = x; }, h); await panel.waitForTimeout(100); bien(await panel.isVisible(".proy-candado"), h + " se abre con candado"); }
  await panel.evaluate(() => { location.hash = ""; }); await panel.waitForTimeout(100);
  for (let i = 0; i < 4; i++) await pin("1111");
  await pin("4821"); bien(await panel.isVisible(".proy-candado"), "no espera después de 5 fallos");
  await panel.evaluate(() => { const k = JSON.parse(localStorage["ra-candado"]); k.w = 0; localStorage["ra-candado"] = JSON.stringify(k); });
  await pin("4821"); await espera(() => panel.isVisible(".panel-menu"), "el PIN bueno no abre");
  // Celular
  const m = await b.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: "block" }), q = await m.newPage(); await m.route(u => !u.href.startsWith(U), r => r.abort());
  await q.goto(U + "proyectar.html"); bien(!(await q.locator(".proy-pin").count()), "pide PIN a quien no es docente");
  await q.click("button.panel-tarjeta >> nth=3"); await q.waitForTimeout(1200); await foto(q, "celular");
  bien(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "celular: se sale de lado");
  await b.close(); srv.close();
  fallas.forEach(f => console.log("FALLA ", f)); console.log(fallas.length ? fallas.length + " fallas: no publicar" : "Todo bien"); process.exit(fallas.length ? 1 : 0);
})().catch(e => { fallas.forEach(f => console.log("FALLA ", f)); console.error(e); process.exit(1); });
