// Revisa que Inglés se pueda practicar sin micrófono y sin audio. Uso: node herramientas/revisar/voz.js
// Finge cuatro aparatos: micrófono negado, sin voz ni reconocimiento, voz que no suena, y todo bien.
// En cada uno abre los ejercicios de hablar y escuchar y comprueba que haya cómo terminarlos.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const DOCS = path.resolve(__dirname, "../../docs"), FOTOS = process.env.FOTOS || "";
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp" };
const SIT = fs.readdirSync(path.join(DOCS, "dialogos")).filter(f => f !== "indice.json").sort()[0].replace(".json", "");
const fallas = []; let hechas = 0;

// Se corre en la página antes que nada. mic: ok | negado | no; voz: ok | muda | error | no
function finge(o) {
  window.__dicho = []; window.__oido = "hello";
  window.webkitSpeechRecognition = undefined; delete window.webkitSpeechRecognition;
  class SR { start() { setTimeout(() => {
    if (o.mic === "negado") { this.onerror && this.onerror({ error: "not-allowed" }); }
    else this.onresult && this.onresult({ results: [Object.assign([{ transcript: window.__oido }], {})] });
    this.onend && this.onend(); }, 30); } stop() {} abort() {} }
  Object.defineProperty(window, "SpeechRecognition", { value: o.mic === "no" ? undefined : SR, configurable: true });
  if (o.mic !== "ok") Object.defineProperty(navigator, "mediaDevices", { value: o.mic === "no" ? undefined : { getUserMedia: () => Promise.reject(Object.assign(new Error(), { name: "NotAllowedError" })) }, configurable: true });
  else Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
  const S = { getVoices: () => o.voz === "ok" ? [{ lang: "en-US", name: "x" }] : [], addEventListener() {}, cancel() {}, speak(u) { window.__dicho.push(u.text);
    if (o.voz === "ok") { setTimeout(() => u.dispatchEvent(new Event("start")), 5); setTimeout(() => u.dispatchEvent(new Event("end")), 20); }
    if (o.voz === "error") setTimeout(() => u.dispatchEvent(Object.assign(new Event("error"), { error: "synthesis-failed" })), 20); } };
  Object.defineProperty(window, "speechSynthesis", { value: o.voz === "no" ? undefined : S, configurable: true });
  if (o.voz !== "no") window.SpeechSynthesisUtterance = class extends EventTarget { constructor(t) { super(); this.text = t; ["start", "end", "error"].forEach(k => this.addEventListener(k, e => this["on" + k] && this["on" + k](e))); } };
}

(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(DOCS, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html";
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  const U = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();

  async function aparato(nombre, o, ajustes) {
    const sinMic = o.mic !== "ok" || (ajustes || {}).sinmic, sinVoz = o.voz !== "ok" || (ajustes || {}).sinaudio;
    const c = await b.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: "block" });
    await c.route(u => !u.href.startsWith(U), r => r.abort());
    // Sin voz tampoco suenan las grabaciones; si no, el resultado depende de qué palabra toque en el sorteo.
    if (o.voz !== "ok") await c.route("**/audios-ingles/**", r => r.abort());
    await c.addInitScript(finge, o);
    await c.addInitScript(a => { localStorage.setItem("ra-cartas-nombre", JSON.stringify("Prueba")); if (!localStorage.getItem("ra-ajustes")) localStorage.setItem("ra-ajustes", JSON.stringify(a)); }, { anim: false, sonido: false, ...ajustes });
    // Cada ejercicio en su propia pestaña con sesión nueva (la elección «sin micrófono» vive en la sesión).
    async function prueba(que, ruta, fn) {
      const p = await c.newPage(); p.setDefaultTimeout(9000);
      p.on("pageerror", e => fallas.push(`${nombre} · ${que}: error de JavaScript: ${e.message}`));
      try {
        await p.goto(U + ruta); await fn(p);
        const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (sobra > 1) throw new Error(`se sale ${sobra} px de lado`);
        hechas++;
      } catch (e) { fallas.push(`${nombre} · ${que}: ${e.message.split("\n").slice(0, 3).join(" ")}`); }
      if (FOTOS) await p.screenshot({ path: path.join(FOTOS, `${nombre}-${que}.png`.replace(/ /g, "_")), fullPage: true });
      await p.close();
    }
    const q = t => p => p.locator("#juego button", { hasText: t });
    const espera = (l, t) => l.first().waitFor({ state: "visible" }).catch(() => { throw new Error("no aparece: " + t); });
    // Escribe de memoria lo que muestra RAVoz.tapa y revisa.
    async function memoria(p, campo) {
      await espera(p.locator(".voz-texto"), "el texto para leer");
      const t = await p.locator(".voz-texto").first().textContent();
      await p.locator(".voz-tapa button").first().click();
      if (await p.locator(".voz-texto").first().isVisible()) throw new Error("el texto no se oculta");
      await p.locator(campo).fill(t); await p.locator("#juego form button[type=submit]").first().click();
    }
    await Promise.all([
      prueba("pronuncia", "juegos.html#pronuncia", async p => {
        if (!sinMic) { await espera(p.locator(".frase"), "la frase"); const f = await p.locator(".frase").textContent(); await p.evaluate(f => { window.__oido = f; }, f); await q("🎤 Hablar")(p).click(); return espera(p.locator(".quiz-explica.ok"), "la calificación"); }
        if (o.mic === "negado" && !(ajustes || {}).sinmic) await q("🎤 Hablar")(p).click();
        await memoria(p, "#juego form input"); await espera(p.locator(".quiz-explica.ok"), "la respuesta correcta");
      }),
      prueba("muro", "juegos.html#muro/cap-1", async p => {
        await p.locator(".muro-ladrillo").first().click();
        if (!sinMic) { const f = await p.locator(".muro-frase").textContent(); await p.evaluate(f => { window.__oido = f; }, f); await p.locator(".muro-mic").click(); await espera(p.locator(".muro-pct"), "la calificación"); if (!(await p.evaluate(() => Object.keys(JSON.parse(localStorage["ra-muro"]).v).length))) throw new Error("no guardó la pronunciación"); return; }
        if (o.mic === "negado" && !(ajustes || {}).sinmic) await p.locator(".muro-mic").click();
        await memoria(p, "#juego form input"); await espera(p.locator(".muro-pct"), "la calificación");
        const d = await p.evaluate(() => JSON.parse(localStorage["ra-muro"])); if (Object.keys(d.v).length || !Object.keys(d.e).length) throw new Error("lo escrito se guardó como pronunciación");
        await p.locator(".volver-muro").click(); await espera(p.locator(".muro-ladrillo.ew"), "el ladrillo escrito");
        await q("Terminar")(p).click(); await espera(p.locator(".constancia", { hasText: "escritas" }), "la constancia que lo dice");
      }),
      prueba("habla", "juegos.html#habla", async p => {
        await espera(p.locator(".habla-img"), "la imagen");
        for (let i = 0; i < 8; i++) {
          if (!sinMic) await p.locator(".habla-mic").click();
          else { if (i === 0 && o.mic === "negado" && !(ajustes || {}).sinmic) await p.locator(".habla-mic").click(); await p.locator("#juego form input").fill("zzz"); await p.locator("#juego form button").click(); }
          await espera(p.locator(".habla-estado", { hasText: "quedan 2" }), "el intento contado");
          await q("Saltar")(p).click(); await q(i < 7 ? "Siguiente" : "Ver resultado")(p).click();
        }
        await espera(p.locator(".constancia", { hasText: sinMic ? "8 de 8 escritas" : "estrellas" }), "la constancia");
      }),
      prueba("dictado texto", "juegos.html#dictado", async p => {
        if (sinVoz) { await memoria(p, "#juego textarea"); await espera(p.locator(".quiz-puntos", { hasText: "100 %" }), "100 %"); return espera(p.locator(".constancia", { hasText: "leído sin audio" }), "la constancia que lo dice"); }
        await p.waitForFunction(() => window.__dicho.length); if (await p.locator(".voz-tapa").count()) throw new Error("mostró el texto sin pedirlo");
        await p.locator("#juego textarea").fill(await p.evaluate(() => window.__dicho[0])); await p.locator("#juego form button").click(); await espera(p.locator(".quiz-puntos", { hasText: "100 %" }), "100 %");
      }),
      prueba("dictado palabras", "juegos.html#dictado", async p => {
        await q("Palabras y verbos")(p).click();
        for (let i = 0; i < 10; i++) { if (sinVoz) await espera(p.locator("#juego .quiz-explica", { hasText: "Empieza con" }), "la pista"); await p.locator("#juego form input").fill("x"); await p.locator("#juego form button").click(); await q(i < 9 ? "Siguiente" : "Ver resultado")(p).click(); }
        await espera(p.locator(".constancia", { hasText: sinVoz ? "10 sin audio" : "0 de 10" }), "la constancia");
      }),
      prueba("frase del día", "juegos.html#frase", async p => {
        await q("Empezar el reto")(p).click();
        for (let i = 0; i < 6; i++) {
          if (i === 2 && sinVoz) await espera(p.locator(".quiz-pregunta", { hasText: "que significa" }), "la pregunta por significado");
          await p.locator("#juego .opcion").first().click(); await q(i < 5 ? "Siguiente" : "Ver resultado")(p).click();
        }
        await espera(p.locator(".constancia"), "la constancia");
      }),
      prueba("examen", "juegos.html#repaso", async p => {
        await q("Examen de nivel")(p).click(); await p.locator("#juego .chip", { hasText: "A2" }).click();
        let leidas = 0, dichas = 0;
        for (let i = 0; i < 20; i++) {
          const av = p.locator(".quiz-avance"); await espera(p.locator(".quiz-avance", { hasText: `Pregunta ${i + 1} de 20` }), "la pregunta " + (i + 1));
          if (/Listening|Lectura/.test(await av.textContent())) { if (sinVoz) { if (!(await p.locator(".voz-texto").count())) await q("🔊 Escuchar")(p).click(); await espera(p.locator(".voz-texto"), "el texto"); leidas++; } await p.locator("#juego .opcion").first().click(); }
          else {
            if (/Pronun/.test(await av.textContent())) {
              if (!sinMic) { dichas++; await p.evaluate(() => { window.__oido = document.querySelector(".quiz-pregunta").textContent; }); }
              await q("🎤 Toca y habla")(p).click(); if (sinMic) await espera(p.locator(".aviso", { hasText: "Cambiamos la frase" }), "el cambio a escribir");
            }
            if (/Writing/.test(await av.textContent())) { await p.locator("#juego form input").fill("x"); await p.locator("#juego form button").click(); }
          }
          await q(i < 19 ? "Siguiente" : "Ver resultado")(p).click();
        }
        if (!sinMic && dichas !== 4) throw new Error("con micrófono debían salir 4 frases, salieron " + dichas);
        await espera(p.locator(".constancia"), "la constancia"); const t = await p.locator("#juego").textContent();
        if (sinMic && !/sin pronunciación/.test(t)) throw new Error("la constancia no dice sin pronunciación");
        if (sinVoz && !t.includes(leidas + " de escuchar, leídas")) throw new Error("la constancia no dice cuántas leyó");
      }),
      prueba("situaciones", "situaciones.html#" + SIT, async p => {
        await p.locator("button", { hasText: "Sin ayuda" }).click(); await p.locator(".si-empezar").click();
        if (sinVoz) await espera(p.locator(".si-ella .si-texto"), "el texto de la otra persona");
        if (sinMic && o.mic === "negado" && !(ajustes || {}).sinmic) { await p.locator(".si-mic").click(); await espera(p.locator(".si-fb", { hasText: "Escribe tu respuesta" }), "el aviso"); }
        if (sinMic === !!(await p.locator(".si-mic").count())) throw new Error("el botón del micrófono no corresponde");
        await espera(p.locator(".si-escribe input"), "el campo para escribir");
      }),
      prueba("conversa", "juegos.html#conversa/sit-" + SIT, async p => {
        await espera(p.locator(".conv-eq-nombres input"), "los nombres");
        for (let i = 0; i < 2; i++) await p.locator(".conv-eq-nombres input").nth(i).fill("Alumno " + (i + 1));
        await p.locator("#juego button", { hasText: /Empezar/ }).first().click();
        if (sinMic) { if (o.mic === "negado" && !(ajustes || {}).sinmic) await p.locator(".conv-eq-mic").click(); await espera(p.locator("#juego button", { hasText: "Muy bien" }).or(p.locator("button.conv-eq-opcion")), "la calificación del equipo"); }
        else await espera(p.locator(".conv-eq-mic"), "el micrófono");
      }),
      prueba("cuento", "cuentos.html", async p => {
        await p.locator("a[href*='#']").filter({ hasText: /A1/ }).first().click().catch(() => {});
        if (o.voz === "no") return espera(p.locator(".cu-pagina, .cu-escena"), "el texto del cuento");
        await p.locator(".cu-escuchar").click();
        if (o.voz !== "ok") { await espera(p.locator(".aviso-voz"), "el aviso de que no se oye"); if (/Detener/.test(await p.locator(".cu-escuchar").textContent())) throw new Error("el botón se quedó en Detener"); }
      }),
    ]);
    await c.close();
  }
  await Promise.all([aparato("todo bien", { mic: "ok", voz: "ok" }), aparato("micrófono negado", { mic: "negado", voz: "ok" })]);
  await Promise.all([aparato("sin voz ni reconocimiento", { mic: "no", voz: "no" }), aparato("voz que falla", { mic: "ok", voz: "error" })]);
  await Promise.all([aparato("voz muda", { mic: "negado", voz: "muda" }), aparato("ajustes de Aa", { mic: "ok", voz: "ok" }, { sinmic: true, sinaudio: true })]);
  await b.close(); srv.close();
  if (fallas.length) { console.log("Fallas:\n- " + fallas.join("\n- ")); process.exit(1); }
  console.log(`Todo bien: ${hechas} ejercicios en 6 aparatos fingidos.`);
})();
