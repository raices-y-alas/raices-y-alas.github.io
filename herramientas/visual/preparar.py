"""Pasa los originales (fuera del repositorio) a contenido/visual/*.webp y las fotos elegidas a contenido/fotos/.
Uso: <entorno con numpy y pillow>/bin/python herramientas/visual/preparar.py [carpeta de originales]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
RAIZ = Path(__file__).resolve().parents[2]; ORI = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "Asistente/raices-y-alas-originales"
SAL = RAIZ / "contenido/visual"; SAL.mkdir(exist_ok=True)

def guarda(im, nombre, ancho, calidad=80):
    if im.width > ancho: im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    im.save(SAL / (nombre + ".webp"), quality=calidad, method=6)
    if ancho >= 1000: im.resize((640, round(im.height * 640 / im.width)), Image.LANCZOS).save(SAL / (nombre + "-640.webp"), quality=calidad - 4, method=6)
def papel(im):
    """Deja el papel en blanco puro para que, al multiplicar, la lámina se funda con el fondo de la página."""
    a = np.asarray(im.convert("RGB")).astype(float); c = a.reshape(-1, 3); claro = np.median(c[c.sum(1) > np.percentile(c.sum(1), 55)], 0)
    return Image.fromarray((np.clip(a / (claro - 7), 0, 1) * 255).astype("uint8"))
def corte(im, x0, y0, x1, y1): return im.crop((round(im.width * x0), round(im.height * y0), round(im.width * x1), round(im.height * y1)))
def lamina(n): return papel(Image.open(ORI / "codex" / (n + ".png")))

p = lamina("portada"); guarda(p, "portada", 1672, 82); guarda(corte(p, .235, 0, .87, .8), "portada-cel", 760, 58)
guarda(corte(lamina("estudiar"), .3, 0, 1, 1), "estudiar", 1170)
guarda(corte(lamina("glosario"), .265, 0, 1, 1), "glosario", 1200)
guarda(corte(lamina("tecnicas"), 0, .13, 1, 1), "tecnicas", 1400)
guarda(lamina("logros"), "logros", 1400)
for hoja, ids in (("cuentos-1", ("the-new-student", "lunch-at-the-market", "lost-in-the-city", "a-stormy-day-of-the-dead")), ("cuentos-2", ("the-camping-trip", "the-missing-trophy", "the-comet-hunter", "the-scholarship-interview"))):
    im = lamina(hoja)
    for i, s in enumerate(ids): x, y = i % 2 * .5, i // 2 * .5; guarda(corte(im, x + .005, y + .005, x + .495, y + .495), "cuento-" + s, 560)
e = lamina("especimenes")
for n, c in dict(tuna=(.02, .09, .29, .37), mezquite=(.3, 0, .66, .42), monarca=(.66, .09, 1, .34), murcielago=(0, .43, .3, .9), biznaga=(.33, .47, .62, .99), maguey=(.63, .43, 1, 1)).items(): guarda(corte(e, *c), "esp-" + n, 460)
def suelta(im):
    """Quita el papel y deja transparencia: la planta se puede poner sobre cualquier color."""
    a = np.asarray(im).astype(float) / 255; f = np.clip((1 - a.min(2)) * 1.6 - .06, 0, 1)[..., None]
    return Image.fromarray((np.clip(np.dstack([np.where(f > 0, (a - 1 + f) / np.maximum(f, .01), 1), f]), 0, 1) * 255).astype("uint8"), "RGBA")
guarda(suelta(corte(e, .63, .43, 1, .7)), "planta-maguey", 460); guarda(suelta(corte(e, .37, .47, .585, .71)), "planta-biznaga", 300)
for f in sorted((ORI / "codigo").glob("lab-*.png")): guarda(Image.open(f).convert("RGB"), f.stem, 1600 if f.stem in ("lab-cabecera", "lab-juegos") else 800, 84)
r = Image.open(ORI / "codigo/relieve-zacatecas.png"); b = Image.new("RGB", r.size, "white"); b.paste(r, mask=r.getchannel("A")); a = np.asarray(b).astype(float)   # las curvas de alrededor se desvanecen hacia la orilla
h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; o = np.minimum(np.minimum(x, w - x) / w, np.minimum(y, h - y) / h); f = np.clip(o / .1, 0, 1)[..., None]
dentro = (np.abs(a - a.mean(2, keepdims=True)).max(2) > 14)[..., None]; f = np.where(dentro, 1, f); guarda(Image.fromarray((255 - (255 - a) * f).astype("uint8")), "relieve", 1100, 84)
(SAL / "raices.svg").write_bytes((ORI / "codigo/raices.svg").read_bytes())

# Fotos: recortadas a 8:5 (banner) o 4:3 (naturaleza); el crédito dice de dónde sale cada una
FOTOS = RAIZ / "contenido/fotos"; cred = json.loads((FOTOS / "creditos.json").read_text(encoding="utf-8")); eleg = json.loads((ORI / "fotos/elegidas.json").read_text(encoding="utf-8"))
CENTRO = {"banner-orientacion": .8, "banner-convocatorias": .55, "banner-situaciones": .3}
USO = {"banner-orientacion": "Cabecera de Orientación", "banner-convocatorias": "Cabecera de Convocatorias", "banner-situaciones": "Cabecera de Situaciones en inglés"}
AUTOR = {"nat-biznaga": "Cody Hinchliff"}
for n, x in eleg.items():
    im = Image.open(ORI / "fotos" / (n + ".jpg")).convert("RGB"); prop = 8 / 5 if n.startswith("banner") else 4 / 3
    if im.width / im.height < prop: h = round(im.width / prop); y = round((im.height - h) * CENTRO.get(n, .5)); im = im.crop((0, y, im.width, y + h))
    im.thumbnail((1600, 1600)); im.save(FOTOS / (n + ".jpg"), quality=86, optimize=True, progressive=True)
    cred[n] = {"archivo": n + ".jpg", "titulo": x["titulo"], "autor": AUTOR.get(n, x["autor"]), "licencia": "Dominio público" if x["licencia"] == "Public domain" else x["licencia"], "licencia_url": x["licencia_url"].replace("http://", "https://"), "fuente": x["fuente"], "uso": USO.get(n, "Naturaleza de México (portada)")}
(FOTOS / "creditos.json").write_text(json.dumps(cred, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(list(SAL.iterdir())), "archivos,", sum(f.stat().st_size for f in SAL.iterdir()) // 1024, "KB")
