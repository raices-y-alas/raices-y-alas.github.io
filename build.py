#!/usr/bin/env python3
"""Genera el sitio Raíces y Alas en docs/ a partir de contenido/.

Uso: python3 build.py
Requiere: pip install markdown pyyaml pillow (y, para minificar, npm install en herramientas/minificar)
"""
import math
import random
import html
import json
import re
import hashlib
import shutil
import subprocess
import unicodedata
from pathlib import Path

import markdown
import yaml

try:  # Pillow optimiza las fotos (más ligeras y en WebP). Sin él, se copian tal cual.
    from PIL import Image, ImageOps
except ImportError:
    Image = None

HUELLAS_DATOS = {}  # datos-*.js que escribe construir_juegos() en docs/ (no están en estaticos/)


def version(nombre):
    """Huella corta del archivo estático para que el navegador no use una copia vieja."""
    if nombre in HUELLAS_DATOS:
        return HUELLAS_DATOS[nombre]
    ruta = Path(__file__).parent / "estaticos" / nombre
    return hashlib.md5(ruta.read_bytes()).hexdigest()[:8] if ruta.exists() else "1"

RAIZ = Path(__file__).parent
CONTENIDO = RAIZ / "contenido"
SALIDA = RAIZ / "docs"
ESTATICOS = RAIZ / "estaticos"

SITIO = {
    "nombre": "Raíces y Alas",
    "lema": "de las aulas al mundo",
    "autor": "Luis Enrique Báez Padilla",
    "url": "https://raices-y-alas.github.io",
    # Código de verificación de Google Search Console (solo el valor de content="...").
    "google": "bdS-EKVueeHx8U-zgqc7ZQGAmSm0Ev49H56SNajXyBQ",
    # Firebase para el juego de cartas multijugador (Reacción en cadena). Pegar aquí el firebaseConfig
    # de la consola (apiKey, authDomain, databaseURL, projectId, appId...). No es secreto.
    # Clave del sitio de reCAPTCHA v3 para Firebase App Check (pública). Vacía = sin App Check.
    "appcheck": "6LfPKEEuAAAAAJGj5tDZD2Aadlefw2X51JgwI84t",
    "firebase": {
        "apiKey": "AIzaSyBXmFHxnswJ1-23P6wzNTFrMQnt9q9Ft-Y",
        "authDomain": "raices-y-alas-juegos.firebaseapp.com",
        "databaseURL": "https://raices-y-alas-juegos-default-rtdb.firebaseio.com",
        "projectId": "raices-y-alas-juegos",
        "appId": "1:155239362640:web:2d2d30bb156969be8e2155",
    },
    # Diseño del sitio: "editorial" (letra grande, crema, azul y naranja; estaticos/editorial.css)
    # o "clasico" (el anterior, morado y con degradados). Para volver al anterior, cambiar aquí y correr build.py.
    "diseno": "editorial",
    "descripcion": "Raíces y Alas: escritos, carteles y proyectos de ciencia hechos por alumnos de preparatoria y universidad en México, con material didáctico, juegos y convocatorias.",
}

# Marcador que finalizar_seo() cambia por la ruta real de cada página.
RUTA = "%%RUTA%%"

TIPOS = {
    "escrito": "Escrito",
    "cartel": "Cartel",
    "proyecto": "Proyecto",
}


FOTOS = RAIZ / "contenido" / "fotos"

# Versiones WebP de cada imagen ya optimizada: ruta en docs → [(ruta_webp, ancho), ...]
VARIANTES = {}


def _jpg_ligero(im, destino, original, calidad):
    """Guarda im como JPEG progresivo; si queda más pesado que el original, deja el original."""
    tmp = destino.with_suffix(".tmp.jpg")
    im.save(tmp, "JPEG", quality=calidad, optimize=True, progressive=True)
    if tmp.stat().st_size < original:
        tmp.replace(destino)
    else:
        tmp.unlink()


def _webps(im, destino, anchos, calidad, limite):
    """Genera destino-<ancho>.webp para cada ancho (sin agrandar) y los registra en VARIANTES."""
    lista = []
    for w in sorted({min(a, im.width) for a in anchos}):
        copia = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        ruta = destino.with_name(f"{destino.stem}-{w}.webp")
        copia.save(ruta, "WEBP", quality=calidad, method=6)
        if ruta.stat().st_size >= limite:  # no conviene: más pesado que la imagen normal
            ruta.unlink()
            continue
        lista.append((ruta.relative_to(SALIDA).as_posix(), w))
    if lista:
        VARIANTES[destino.relative_to(SALIDA).as_posix()] = lista


def _abre(f):
    im = ImageOps.exif_transpose(Image.open(f))
    return im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") and f.suffix.lower() == ".png" else "RGB")


def optimizar_imagenes():
    """Achica y comprime las fotos de docs/ (los originales de contenido/ no se tocan) y crea versiones WebP."""
    if Image is None:
        print("Aviso: sin Pillow (pip install pillow) las imágenes no se optimizan.")
        return
    for f in sorted((SALIDA / "fotos").glob("*.jpg")):
        peso = f.stat().st_size
        im = _abre(f)
        if f.name.startswith("banner-"):
            # La cabecera va junto al título en proporción 8:5: se recorta al centro.
            alto = round(im.width * 5 / 8)
            if im.height > alto:
                arriba = (im.height - alto) // 2
                im = im.crop((0, arriba, im.width, arriba + alto))
            anchos, calidad = (640, 1280), 64
        else:
            anchos, calidad = (400, 800), 70
        if im.width > anchos[-1]:
            im = im.resize((anchos[-1], round(im.height * anchos[-1] / im.width)), Image.LANCZOS)
        _jpg_ligero(im, f, peso if im.size == Image.open(f).size else 10**9, 78)
        _webps(im, f, anchos, calidad, f.stat().st_size)
    for carpeta in (SALIDA / "trabajos" / "medios", SALIDA / "recomendados"):
        if not carpeta.exists():
            continue
        for f in sorted(carpeta.iterdir()):
            if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
                im = _abre(f)
                # El original se queda (para verlo completo); las miniaturas van en WebP.
                _webps(im, f, (480, 960), 80, f.stat().st_size)
    fotos_juegos = SALIDA / "juegos-fotos"
    if fotos_juegos.exists():
        for f in sorted(fotos_juegos.glob("*.jpg")):
            peso = f.stat().st_size
            im = _abre(f)
            if im.width > 500:
                im = im.resize((500, round(im.height * 500 / im.width)), Image.LANCZOS)
                peso = 10**9
            _jpg_ligero(im, f, peso, 74)


def minificar():
    """Minifica los JS y el CSS de docs/ con esbuild (herramientas/minificar: npm install una vez).
    Los nombres globales no cambian (son scripts normales, no módulos). Sin esbuild, se dejan tal cual."""
    esb = RAIZ / "herramientas" / "minificar" / "node_modules" / ".bin" / "esbuild"
    if not esb.exists():
        print("Aviso: sin esbuild (cd herramientas/minificar && npm install) el JS y el CSS no se minifican.")
        return
    js = [f.name for f in sorted(SALIDA.glob("*.js")) if f.name not in ("firebase.js", "sw.js")]
    css = [f.name for f in sorted(SALIDA.glob("*.css"))]
    for archivos, objetivo in ((js, "es2017"), (css, "chrome80,safari13,firefox78")):
        if archivos:
            subprocess.run([str(esb), *archivos, "--minify", "--outdir=.", "--allow-overwrite",
                            "--log-level=warning", f"--target={objetivo}", "--charset=utf8"], cwd=SALIDA, check=True)


def img_html(ruta, prefijo, attrs, sizes):
    """<img> de una imagen de docs/; si tiene versiones WebP, la envuelve en <picture>.
    ruta: relativa a docs (fotos/x.jpg); prefijo: lo que va antes en esta página (../ o "")."""
    img = f'<img src="{prefijo}{esc(ruta)}" {attrs}>'
    v = VARIANTES.get(ruta)
    if not v:
        return img
    srcset = ", ".join(f"{prefijo}{esc(r)} {w}w" for r, w in v)
    return f'<picture><source type="image/webp" srcset="{srcset}" sizes="{sizes}">{img}</picture>'


def img_trabajo(t, base, attrs, sizes="(max-width: 700px) 100vw, 600px"):
    ruta = "trabajos/" + str(t["imagen"]).lstrip("./")
    return img_html(ruta, base, attrs, sizes)


def foto(nombre):
    """Datos de una foto libre de contenido/fotos/ (con créditos), o None si falta."""
    try:
        creditos = json.loads((FOTOS / "creditos.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    c = creditos.get(nombre)
    if not c or not (FOTOS / c["archivo"]).exists():
        return None
    return c


def credito_foto(c):
    lic = f'<a href="{esc(c["licencia_url"])}" target="_blank" rel="noopener">{esc(c["licencia"])}</a>' if c.get("licencia_url") else esc(c["licencia"])
    return f'Foto: <a href="{esc(c["fuente"])}" target="_blank" rel="noopener">{esc(c["autor"])}</a>, {lic}, vía Wikimedia Commons'


VISUAL = CONTENIDO / "visual"

# Cabecera de cada página, según su título: (tipo, imagen, texto alternativo).
# lamina = dibujo de Codex sobre el papel del sitio; tres-d = hecha con Blender; codigo = hecha con datos; foto = foto libre; esp = dibujo suelto.
CABECERAS = {
    "Trabajos": ("foto", "banner-trabajos", ""),
    "Material didáctico": ("foto", "banner-material", ""),
    "Noticias": ("foto", "banner-noticias", ""),
    "Convocatorias": ("foto", "banner-convocatorias", "Cúpula del observatorio de San Pedro Mártir, Baja California"),
    "Orientación vocacional": ("foto", "banner-orientacion", "Cerro de la Bufa, Zacatecas, al atardecer"),
    "Situaciones en inglés": ("foto", "banner-situaciones", "Callejón de la ciudad de Zacatecas con sombrillas de colores"),
    "Juegos": ("tres-d", "lab-juegos", ""),
    "Laboratorio": ("tres-d", "lab-cabecera", ""),
    "Estudiar": ("lamina", "estudiar", ""),
    "Glosario científico": ("lamina", "glosario", ""),
    "Técnicas de estudio": ("lamina", "tecnicas", "Seis etapas de un mezquite, de semilla a arbolito; la raíz siempre va adelante"),
    "Mis logros": ("lamina", "logros", "Ciclo de vida de la mariposa monarca, de huevo a adulta"),
    "Cuentos en inglés": ("lamina", "cuento-lost-in-the-city", ""),
    "Acerca de Raíces y Alas": ("codigo", "relieve", "Relieve del estado de Zacatecas: azul lo más bajo, naranja lo más alto"),
    "Mi perfil": ("esp", "esp-maguey", ""), "Buscar": ("esp", "esp-murcielago", ""), "Autores": ("esp", "esp-mezquite", ""),
    "Privacidad: qué se guarda y quién lo ve": ("esp", "esp-biznaga", ""), "Qué ha cambiado": ("esp", "esp-tuna", ""),
    "Créditos de imágenes y audios": ("esp", "esp-monarca", ""), "Guía de gramática": ("esp", "esp-mezquite", ""),
}


def visual_html(nombre, base, attrs, sizes="(max-width: 860px) 100vw, 760px"):
    """<img> de contenido/visual/ con su medida, para que la página no brinque al cargar."""
    f = VISUAL / f"{nombre}.webp"
    if not f.exists():
        raise SystemExit(f"Falta la imagen contenido/visual/{nombre}.webp")
    with Image.open(f) as im:
        w, h = im.size
    chica = VISUAL / f"{nombre}-640.webp"
    srcset = f' srcset="{base}visual/{nombre}-640.webp 640w, {base}visual/{nombre}.webp {w}w" sizes="{sizes}"' if chica.exists() else ""
    return f'<img src="{base}visual/{nombre}.webp"{srcset} width="{w}" height="{h}" {attrs}>'


def con_cabecera(contenido, base):
    """Pone el título de la página y su primera frase junto a la imagen que le toca en CABECERAS."""
    m = re.search(r"<h1[^>]*>(.*?)</h1>", contenido, re.S)
    clave = html_texto(m.group(1)) if m else ""
    if clave not in CABECERAS:
        return contenido
    tipo, nombre, alt = CABECERAS[clave]
    pie = ""
    if tipo == "foto":
        c = foto(nombre)
        if not c:
            return contenido
        img = img_html("fotos/" + c["archivo"], base, f'alt="{esc(alt)}" width="1280" height="800" fetchpriority="high"', "(max-width: 860px) 100vw, 700px")
        pie = f"<figcaption>{credito_foto(c)}</figcaption>"
    else:
        img = visual_html(nombre, base, f'alt="{esc(alt)}" fetchpriority="high"')
        if tipo == "codigo":
            pie = "<figcaption>Relieve hecho con datos reales de altitud (Terrain Tiles; límite: INEGI, vía geoBoundaries)</figcaption>"
    resto = contenido[m.end():]
    frase = re.match(r"\s*<p>.*?</p>", resto, re.S)
    if frase and "nota" not in frase.group(0)[:20]:
        resto = resto[frase.end():]
    else:
        frase = None
    cab = f"""<header class="cab cab-{tipo}"><div class="cab-txt">{m.group(0)}{frase.group(0) if frase else ""}</div><figure>{img}{pie}</figure></header>"""
    antes = contenido[:m.start()]
    articulo = re.search(r"<article[^>]*>(\s*<div[^>]*>)?\s*$", antes)
    if articulo:
        return antes[:articulo.start()] + cab + articulo.group(0) + resto
    antes = re.sub(r'<section class="autor([^"]*)"([^>]*)>\s*$', r'<section class="autor\1 con-cab"\2>', antes)
    return antes + cab + resto


def html_texto(h):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h)).strip()


def tapa_generada(semilla, tipo):
    """Portada propia para un escrito sin imagen: curvas de nivel de un terreno que sale del nombre del trabajo.
    El mismo trabajo da siempre el mismo dibujo y no hay dos iguales."""
    g = random.Random(semilla)
    ondas = [(g.uniform(.05, .2) * g.choice((-1, 1)), g.uniform(.06, .24), g.uniform(0, 6.28), g.uniform(.5, 1)) for _ in range(5)]
    f = lambda x, y: sum(a * math.sin(u * x + v * y + d) for u, v, d, a in ondas)
    nx, ny = 48, 30
    z = [[f(x, y) for x in range(nx + 1)] for y in range(ny + 1)]
    trazos = []
    for k in range(-9, 10):
        nivel, d = k * .32 + .013, []
        for y in range(ny):
            for x in range(nx):
                e = [(x, y, z[y][x]), (x + 1, y, z[y][x + 1]), (x + 1, y + 1, z[y + 1][x + 1]), (x, y + 1, z[y + 1][x])]
                c = []
                for i in range(4):
                    (xa, ya, a), (xb, yb, b) = e[i], e[(i + 1) % 4]
                    if (a < nivel) != (b < nivel):
                        s = (nivel - a) / (b - a)
                        c.append(f"{(xa + (xb - xa) * s) * 10:.0f} {(ya + (yb - ya) * s) * 10:.0f}")
                for i in range(0, len(c) - 1, 2):
                    if c[i] != c[i + 1]:
                        d.append(f"M{c[i]}L{c[i + 1]}")
        if d:
            trazos.append(f'<path stroke-width="{2.6 if k % 4 == 0 else 1.1}" d="{"".join(d)}"/>')
    return (f'<svg class="ed-curvas" viewBox="0 0 {nx * 10} {ny * 10}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" '
            f'fill="none" stroke="currentColor" stroke-linecap="round">{"".join(trazos)}</svg>')


NATURALEZA = [
    ("nat-ajolote", "Ajolote", "Ambystoma mexicanum", "Solo vive libre en los canales de Xochimilco. Puede regenerar patas, cola y hasta partes del corazón."),
    ("nat-monarca", "Mariposa monarca", "Danaus plexippus", "Vuela unos 4 000 km desde Canadá para pasar el invierno en los bosques de oyamel de Michoacán y el Estado de México."),
    ("nat-murcielago", "Murciélago magueyero", "Leptonycteris yerbabuenae", "Come néctar y, de flor en flor, poliniza magueyes y cactus. Sin él habría menos agaves."),
    ("nat-maguey", "Maguey pulquero", "Agave salmiana", "Crece en el altiplano, Zacatecas incluido. De él salen el aguamiel y el pulque."),
    ("nat-correcaminos", "Correcaminos", "Geococcyx californianus", "Prefiere correr que volar. Caza lagartijas, insectos y hasta víboras de cascabel."),
    ("nat-liebre", "Liebre de cola negra", "Lepus californicus", "Sus orejas enormes la ayudan a soltar el calor del cuerpo."),
    ("nat-nopal", "Nopal cardón", "Opuntia streptacantha", "Forma las nopaleras del altiplano. De él sale la tuna cardona."),
    ("nat-biznaga", "Biznaga burra", "Echinocactus platyacanthus", "Crece muy despacio y vive muchos años. En México está protegida: no se saca del campo."),
]


def naturaleza_inicio():
    tarjetas = ""
    for nombre, comun, cientifico, dato in NATURALEZA:
        c = foto(nombre)
        if not c:
            continue
        tarjetas += f"""<figure class="nat-tarjeta">{img_html("fotos/" + c['archivo'], "", f'alt="{esc(comun)} ({esc(cientifico)})" loading="lazy" decoding="async"', "(max-width: 600px) 100vw, 400px")}
  <figcaption><strong>{esc(comun)}</strong> <em>{esc(cientifico)}</em><p>{esc(dato)}</p><small>{credito_foto(c)}</small></figcaption></figure>"""
    if not tarjetas:
        return ""
    return f"""<section class="naturaleza">
  <h2 class="titulo-centro">Naturaleza de México</h2>
  <p class="centro nota-reco">Especies que vale la pena conocer (y cuidar).</p>
  <div class="nat-rejilla">{tarjetas}</div>
</section>"""


def areas_orientacion(areas):
    tarjetas = ""
    for a in areas:
        c = foto("area-" + a["id"])
        img = img_html("fotos/" + c["archivo"], "", 'alt="" loading="lazy" decoding="async"', "(max-width: 600px) 50vw, 260px") if c else f'<span class="ov-area-ico">{a["emoji"]}</span>'
        pie = f'<small>{credito_foto(c)}</small>' if c else ""
        tarjetas += f"""<figure class="ov-area-foto"><button type="button" data-area="{esc(a['id'])}">{img}<span>{a['emoji']} {esc(a['nombre'])}</span></button>{pie}</figure>"""
    return f'<div class="ov-areas" id="ov-areas">{tarjetas}</div>'


def slug(texto):
    t = unicodedata.normalize("NFKD", str(texto)).encode("ascii", "ignore").decode()
    t = re.sub(r"[^a-zA-Z0-9]+", "-", t).strip("-").lower()
    return t or "sin-nombre"


def esc(t):
    return html.escape(str(t), quote=True)


def leer_md(ruta):
    texto = ruta.read_text(encoding="utf-8")
    if texto.startswith("---"):
        _, meta, cuerpo = texto.split("---", 2)
        return yaml.safe_load(meta) or {}, cuerpo.strip()
    return {}, texto.strip()


def md_a_html(texto):
    return markdown.markdown(texto, extensions=["extra", "sane_lists", "smarty"])


def recortar(texto, n=158):
    """Deja la descripción en un largo que Google muestra completo."""
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", str(texto))).strip()
    if len(t) <= n:
        return t
    return t[:n].rsplit(" ", 1)[0].rstrip(",;:.") + "…"


MENU = [
    ("Estudiar", [
        ("estudiar.html", "🧠", "Estudiar", "Aprende a tu manera"),
        ("juegos.html", "🎮", "Juegos", "Repasa jugando desde el celular"),
        ("situaciones.html", "🗣️", "Situaciones en inglés", "Habla como en la vida real"),
        ("cuentos.html", "📖", "Cuentos en inglés", "Historias donde tú eliges"),
        ("laboratorio.html", "🧪", "Laboratorio", "Experimenta sin peligro"),
        ("material.html", "📚", "Material", "Libros, apuntes y guías"),
        ("glosario.html", "🔤", "Glosario", "Palabras de ciencia explicadas"),
        ("tecnicas.html", "💡", "Técnicas de estudio", "Descubre cómo estudias mejor"),
    ]),
    ("Explorar", [
        ("index.html", "🏠", "Inicio", "La portada y lo más nuevo"),
        ("trabajos.html", "📰", "Trabajos", "Escritos, carteles y proyectos"),
        ("convocatorias.html", "📣", "Convocatorias", "Concursos, ferias y becas"),
        ("orientacion.html", "🧭", "Orientación", "Test y carreras para ti"),
        ("noticias.html", "🗞️", "Noticias", "La noticia de la semana"),
        ("acerca.html", "🌱", "Acerca", "Qué es Raíces y Alas"),
    ]),
    ("Mis avances", [
        ("perfil.html", "👤", "Mi perfil", "Qué hacer hoy, avance y tus datos"),
        ("logros.html", "🏆", "Mis logros", "Retos, niveles y recompensas"),
    ]),
    ("Docencia", [
        ("clase.html", "🧑‍🏫", "Panel del docente", "Clase en vivo, trivia y monitor"),
        ("proyectar.html", "📽", "Proyectar la página", "En el salón, sin datos personales"),
    ]),
]
# Lo que ya se ve en la barra de arriba no se repite en el menú de computadora (clase en-barra).
MENU_BARRA = [("trabajos.html", "Trabajos"), ("estudiar.html", "Estudiar"), ("juegos.html", "Juegos"), ("laboratorio.html", "Laboratorio"), ("material.html", "Material")]
MENU_EN_BARRA = {h: " en-barra-lab" if h == "laboratorio.html" else " en-barra" for h, _ in MENU_BARRA}
MENU_GRUPOS = "\n".join(
    f'    <div class="menu-grupo" role="group" aria-label="{g}"><p class="menu-titulo">{g}</p>'
    + "".join(f'<a class="menu-ir{MENU_EN_BARRA.get(h, "")}" href="{{{{base}}}}{h}"><span class="menu-ico" aria-hidden="true">{i}</span><span><strong>{t}</strong><small>{d}</small></span></a>' for h, i, t, d in links)
    + "</div>"
    for g, links in MENU
)


def pie_html(base):
    """Pie del diseño editorial: marca, enlaces y créditos."""
    enlaces = "".join(f'<a href="{base}{h}">{t}</a>' for h, t in (
        ("trabajos.html", "Trabajos"), ("juegos.html", "Juegos"), ("material.html", "Material"),
        ("glosario.html", "Glosario"), ("acerca.html", "Acerca"), ("privacidad.html", "Privacidad"), ("cambios.html", "Cambios")))
    return f"""<footer class="pie ed-pie">
  <a class="ed-pie-marca" href="{base}index.html">{SITIO['nombre']}</a>
  <span class="ed-raya" aria-hidden="true"></span>
  <nav aria-label="Enlaces del pie">{enlaces}</nav>
  <span class="ed-raya" aria-hidden="true"></span>
  <p class="ed-pie-texto">{SITIO['nombre']}: {SITIO['lema']}. Proyecto de {SITIO['autor']}. Cada trabajo pertenece a sus autores. Láminas hechas con ayuda de inteligencia artificial, imágenes hechas con código y fotos libres: <a href="{base}creditos.html">créditos</a>.</p>
</footer>"""


def pagina(titulo, contenido, base, descripcion="", og_tipo="website", datos=None, indexar=True, imagen=""):
    desc = esc(recortar(descripcion or SITIO["descripcion"]))
    titulo_completo = f"{titulo} · {SITIO['nombre']}" if titulo else f"{SITIO['nombre']}: {SITIO['lema']}"
    img = imagen or f"{SITIO['url']}/compartir.png"
    extra = ""
    if not indexar:
        extra += '<meta name="robots" content="noindex, follow">\n'
    if SITIO["google"] and not base:
        extra += f'<meta name="google-site-verification" content="{esc(SITIO["google"])}">\n'
    for d in datos or []:
        extra += '<script type="application/ld+json">' + json.dumps(d, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"
    ed = SITIO.get("diseno") == "editorial"
    css_ed = (f'<link rel="preload" href="{base}fuentes/archivo.woff2" as="font" type="font/woff2" crossorigin>\n'
              f'<link rel="stylesheet" href="{base}editorial.css?v={version("editorial.css")}">\n'
              f'<link rel="stylesheet" href="{base}visual.css?v={version("visual.css")}">\n') if ed else ""
    if ed:
        contenido = con_cabecera(contenido, base)
    if 'class="ed-lamina"' in contenido:
        extra += (f'<link rel="preload" as="image" href="{base}visual/portada-cel.webp" media="(max-width: 859px)" fetchpriority="high">\n')
    pie = pie_html(base) if ed else f"""<footer class="pie">
  <p>{SITIO['nombre']}: {SITIO['lema']}. Proyecto de {SITIO['autor']}.</p>
  <p>Cada trabajo pertenece a sus autores.</p>
</footer>"""
    return f"""<!DOCTYPE html>
<html lang="es"{' class="ed"' if ed else ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(titulo_completo)}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{SITIO['url']}/{RUTA}">
<meta property="og:site_name" content="{SITIO['nombre']}">
<meta property="og:locale" content="es_MX">
<meta property="og:type" content="{og_tipo}">
<meta property="og:title" content="{esc(titulo or titulo_completo)}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITIO['url']}/{RUTA}">
<meta property="og:image" content="{esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="{'#eeebe5' if ed else '#7b4bd6'}">
<link rel="icon" href="{base}favicon.svg" type="image/svg+xml">
<link rel="manifest" href="{base}manifest.webmanifest">
<link rel="apple-touch-icon" href="{base}iconos/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{SITIO['nombre']}">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<script>try{{if(parent!==window&&parent.RA_PROYECTA)document.write('<script src="{base}proyecta-dentro.js?v={version('proyecta-dentro.js')}"><\\/script>')}}catch(e){{}}</script>
<script>try{{var a=JSON.parse(localStorage.getItem("ra-ajustes")||"{{}}"),h=document.documentElement;if(a.tema==="oscuro"||(a.tema==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches))h.classList.add("oscuro");if(a.letra)h.classList.add(a.letra==="xl"?"letra-xl":"letra-grande");if(a.contraste)h.classList.add("contraste");if(a.lectura)h.classList.add("lectura");if(a.facil)h.classList.add("facil");if(a.facil==="od")h.classList.add("facil-od");if(a.enlaces)h.classList.add("enlaces-sub");if(a.anim===false)h.classList.add("sin-anim");else if(!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches))h.classList.add("anima")}}catch(e){{}}</script>
{extra}<link rel="stylesheet" href="{base}estilos.css?v={version('estilos.css')}">
{css_ed}</head>
<body>
<a class="saltar" href="#contenido">Saltar al contenido</a>
<header class="barra">
  <a class="marca" href="{base}index.html"><span class="marca-nombre">{SITIO['nombre']}</span><span class="marca-lema">{SITIO['lema']}</span></a>
  <nav class="menu" aria-label="Menú principal">
    {"".join(f'<a class="menu-top{" menu-top-lab" if h == "laboratorio.html" else ""}" href="{base}{h}">{t}</a>' for h, t in MENU_BARRA)}
    <button type="button" class="menu-boton" id="boton-menu" aria-expanded="false" aria-controls="menu-panel"><span aria-hidden="true">☰</span> <span class="solo-pc">Menú</span><span class="solo-cel">Menú</span></button>
    <a class="menu-icono" href="{base}buscar.html" aria-label="Buscar" title="Buscar">🔍</a>
    <button type="button" class="menu-icono" id="boton-acc" aria-expanded="false" aria-controls="panel-acc" aria-label="Accesibilidad: letra, colores y sonido" title="Accesibilidad">Aa</button>
    <a class="menu-perfil" href="{base}perfil.html" aria-label="Mi perfil" title="Mi perfil"><span class="menu-perfil-av" aria-hidden="true">🌱</span><span class="menu-perfil-txt" aria-hidden="true">Perfil</span></a>
  </nav>
  <div id="menu-panel" class="menu-panel" hidden>
{MENU_GRUPOS.replace("{{base}}", base)}
  </div>
  <div id="panel-acc" class="panel-acc" role="dialog" aria-label="Accesibilidad" hidden></div>
</header>
<nav class="accesos" aria-label="Accesos directos"><a href="{base}estudiar.html">Estudiar</a><a href="{base}juegos.html">Juegos</a><a href="{base}laboratorio.html">Laboratorio</a><a href="{base}perfil.html">Mi perfil</a></nav>
<main id="contenido" tabindex="-1">
{contenido}
</main>
{pie}
<script>window.RAT={LOGROS_JS}</script>
<script src="{base}logros.js?v={version('logros.js')}" defer></script>
<script src="{base}accesibilidad.js?v={version('accesibilidad.js')}" defer></script>
<script src="{base}animaciones.js?v={version('animaciones.js')}" defer></script>
<script src="{base}instalar.js?v={version('instalar.js')}" defer></script>
<script src="{base}presencia.js?v={version('presencia.js')}" data-base="{base}" data-fb="{esc(json.dumps(SITIO.get('firebase') or None))}" data-ac="{esc(SITIO.get('appcheck') or '')}" defer></script>
<script>if("serviceWorker"in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))addEventListener("load",function(){{navigator.serviceWorker.register("{base}sw.js").catch(function(){{}})}});</script>
</body>
</html>
"""


def etiquetas(t):
    return (
        f'<span class="etq tipo-{t["tipo"]}">{TIPOS[t["tipo"]]}</span>'
        f'<span class="etq">{esc(t["nivel"])}</span>'
        f'<span class="etq">{esc(t["materia"])}</span>'
        f'<span class="etq">Gen. {esc(t["generacion"])}</span>'
    )


def autores_html(t, base):
    return ", ".join(
        f'<a href="{base}autores/{slug(a)}.html">{esc(a)}</a>' for a in t["autores"]
    )


def tarjeta(t, base):
    portada = ""
    if t.get("imagen"):
        portada = img_trabajo(t, base, 'class="portada" alt="" loading="lazy" decoding="async"')
    datos = {
        "tipo": t["tipo"],
        "nivel": t["nivel"],
        "materia": t["materia"],
        "generacion": str(t["generacion"]),
    }
    attrs = " ".join(f'data-{k}="{esc(v)}"' for k, v in datos.items())
    return f"""<article class="tarjeta borde-{t['tipo']}" {attrs}>
  {portada}
  <div class="tarjeta-cuerpo">
    <div class="etiquetas">{etiquetas(t)}</div>
    <h3><a href="{base}trabajos/{t['slug']}.html">{esc(t['titulo'])}</a></h3>
    <p class="por">{autores_html(t, base)}</p>
    {'<p class="tiene-pdf">PDF disponible</p>' if t.get("tiene_pdf") else ""}
    <p class="resumen">{esc(t['resumen'])}</p>
  </div>
</article>"""


def cargar_trabajos():
    trabajos = []
    for ruta in sorted((CONTENIDO / "trabajos").glob("*.md")):
        meta, cuerpo = leer_md(ruta)
        faltan = [c for c in ("titulo", "autores", "tipo", "nivel", "materia", "generacion", "resumen") if not meta.get(c)]
        if faltan:
            raise SystemExit(f"{ruta.name}: faltan campos {faltan}")
        if meta["tipo"] not in TIPOS:
            raise SystemExit(f"{ruta.name}: tipo debe ser uno de {list(TIPOS)}")
        if isinstance(meta["autores"], str):
            meta["autores"] = [meta["autores"]]
        meta["slug"] = ruta.stem
        meta["tiene_pdf"] = (CONTENIDO / "trabajos" / "pdf" / f"{ruta.stem}.pdf").exists()
        meta["cuerpo"] = md_a_html(cuerpo)
        meta.setdefault("palabras_clave", [])
        meta.setdefault("fecha", "")
        trabajos.append(meta)
    trabajos.sort(key=lambda t: (str(t.get("fecha", "")), t["titulo"]), reverse=True)
    return trabajos


def opciones(nombre, valores, etiqueta):
    ops = "".join(f'<option value="{esc(v)}">{esc(TIPOS.get(v, v))}</option>' for v in valores)
    return f'<label>{etiqueta}<select data-filtro="{nombre}"><option value="">Todos</option>{ops}</select></label>'


MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

DESTACADOS = {
    "semana": "Trabajo de la semana",
    "mes": "Trabajo del mes",
    "año": "Trabajo del año",
}

TIPOS_RECOMENDADO = {
    "lectura": "Lectura",
    "video": "Video",
    "imagen": "Imagen",
    "sitio": "Sitio",
}


def fecha_texto(valor):
    if hasattr(valor, "month"):
        return f"{valor.day} de {MESES[valor.month - 1]} de {valor.year}"
    return esc(valor)


def iniciales(nombre):
    partes = [p for p in re.split(r"\s+", str(nombre)) if p]
    return "".join(p[0] for p in partes[:2]).upper() or "?"


def publicacion(t, base):
    """Tarjeta tipo red social para la portada."""
    datos = {"tipo": t["tipo"], "nivel": t["nivel"], "materia": t["materia"], "generacion": str(t["generacion"]), "fecha": str(t.get("fecha", ""))}
    attrs = " ".join(f'data-{k}="{esc(v)}"' for k, v in datos.items())
    enlace = f"{base}trabajos/{t['slug']}.html"
    imagen = ""
    if t.get("imagen"):
        imagen = f'<a href="{enlace}" tabindex="-1" aria-hidden="true">' + img_trabajo(t, base, 'class="post-imagen" alt="" loading="lazy" decoding="async"') + '</a>'
    pdf = f'<a class="accion" href="{base}trabajos/pdf/{t["slug"]}.pdf" download>⬇ PDF</a>' if t.get("tiene_pdf") else ""
    url = f"{SITIO['url']}/trabajos/{t['slug']}.html"
    return f"""<article class="tarjeta post borde-{t['tipo']}" {attrs}>
  <header class="post-cabeza">
    <span class="avatar fondo-{t['tipo']}" aria-hidden="true">{esc(iniciales(t['autores'][0]))}</span>
    <div class="post-quien">
      <p class="post-autores">{autores_html(t, base)}</p>
      <p class="post-meta">{esc(t['nivel'])} · {esc(t['materia'])} · {fecha_texto(t.get('fecha', ''))}</p>
    </div>
    <span class="etq tipo-{t['tipo']}">{TIPOS[t['tipo']]}</span>
  </header>
  <h3><a href="{enlace}">{esc(t['titulo'])}</a></h3>
  <p class="resumen">{esc(t['resumen'])}</p>
  {imagen}
  <footer class="post-acciones">
    <a class="accion" href="{enlace}">Leer completo</a>
    {pdf}
    <button class="accion compartir" type="button" data-url="{esc(url)}" data-titulo="{esc(t['titulo'])}">Compartir</button>
  </footer>
</article>"""


def destacados_html(trabajos, base):
    tarjetas = []
    for clave, etiqueta in DESTACADOS.items():
        for t in trabajos:
            marcas = t.get("destacado") or []
            if isinstance(marcas, str):
                marcas = [marcas]
            if clave in [str(m).lower() for m in marcas]:
                if t.get("imagen"):
                    img = img_trabajo(t, base, 'alt="" loading="lazy" decoding="async"')
                else:
                    img = f'<span class="ed-sin-imagen destacado-tapa fondo-{t["tipo"]}">{tapa_generada(t["slug"], t["tipo"])}</span><span class="destacado-resumen">{esc(t["resumen"])}</span>'
                tarjetas.append(f"""<a class="destacado borde-{t['tipo']}" href="{base}trabajos/{t['slug']}.html">
  <span class="insignia">★ {etiqueta}</span>
  {img}
  <span class="destacado-titulo">{esc(t['titulo'])}</span>
  <span class="destacado-por">{esc(', '.join(t['autores']))} · {TIPOS[t['tipo']]}</span>
</a>""")
                break
    if not tarjetas:
        return ""
    return f"""<section class="destacados" aria-label="Trabajos destacados">
  <h2 class="titulo-centro">Destacados</h2>
  <div class="destacados-fila">{''.join(tarjetas)}</div>
</section>"""


ICONOS_RECOMENDADO = {"lectura": "📖", "video": "▶", "imagen": "🔭", "sitio": "🌎"}


def recomendados_html():
    ruta = CONTENIDO / "recomendados.yaml"
    if not ruta.exists():
        return ""
    items = yaml.safe_load(ruta.read_text(encoding="utf-8")) or []
    tarjetas = []
    for i, r in enumerate(items):
        tipo = r.get("tipo", "sitio")
        if r.get("imagen"):
            # Imagen propia en contenido/recomendados/ (opcional)
            portada = img_html("recomendados/" + str(r["imagen"]), "", 'alt="" loading="lazy" decoding="async"', "(max-width: 600px) 100vw, 300px")
        else:
            portada = (
                f'<span class="reco-icono">{ICONOS_RECOMENDADO.get(tipo, "🌎")}</span>'
                f'<span class="reco-marca">{esc(r.get("fuente", ""))}</span>'
            )
        oculto = " hidden" if i >= 4 else ""
        tarjetas.append(f"""<a class="reco" data-i="{i}" href="{esc(r['enlace'])}" target="_blank" rel="noopener"{oculto}>
  <span class="reco-portada reco-fondo-{esc(tipo)}">{portada}<span class="reco-chip">{TIPOS_RECOMENDADO.get(tipo, 'Sitio')}</span></span>
  <span class="reco-cuerpo">
    <span class="reco-titulo">{esc(r['titulo'])}</span>
    <span class="reco-texto">{esc(r.get('descripcion', ''))}</span>
  </span>
</a>""")
    return f"""<aside class="recomendados" aria-label="Contenido recomendado">
  <h2>Recomendado para ti</h2>
  <p class="nota-reco">Lecturas, videos e imágenes elegidos por el docente. Cambian cada semana.</p>
  <div class="reco-lista" id="reco-lista">{''.join(tarjetas)}</div>
</aside>
<script>
(function () {{
  // Cada semana (de lunes a domingo) se muestran 4 recomendados distintos del banco.
  var items = document.querySelectorAll("#reco-lista .reco"), n = items.length, k = Math.min(4, n);
  if (!n) return;
  var semana = Math.floor(((Date.now() - 216e5) / 864e5 + 3) / 7); // la semana cambia el lunes a las 00:00 hora del centro de México (UTC-6)
  var inicio = (semana * k) % n;
  items.forEach(function (el) {{ el.hidden = true; }});
  for (var j = 0; j < k; j++) items[(inicio + j) % n].hidden = false;
}})();
</script>"""


TIPOS_MATERIAL = {
    "apuntes": ("Clase", "📝"),
    "guia": ("Guía de estudio", "🧭"),
    "actividad": ("Actividad", "✏️"),
    "practica": ("Práctica", "🧪"),
    "planeacion": ("Planeación", "🗂️"),
    "formato": ("Formato", "📋"),
    "libro": ("Libro", "📚"),
    "articulo": ("Artículo", "📄"),
}


def cargar_material():
    ruta = CONTENIDO / "material.yaml"
    datos = yaml.safe_load(ruta.read_text(encoding="utf-8")) if ruta.exists() else None
    datos = datos or {}
    return {k: datos.get(k) or [] for k in ("publicaciones", "formatos", "clases")}


def tarjeta_material(m, base):
    tipo = m.get("tipo", "libro")
    nombre, icono = TIPOS_MATERIAL.get(tipo, ("Material", "📝"))
    if m.get("portada"):
        portada = f'<img src="{base}material/{esc(m["portada"])}" alt="Portada de {esc(m["titulo"])}" loading="lazy">'
    else:
        portada = f'<span class="mat-icono">{icono}</span>'
    acciones = ""
    if m.get("archivo"):
        acciones += f'<a class="accion" href="{base}material/{esc(m["archivo"])}" download>⬇ Descargar PDF</a>'
    if m.get("zenodo"):
        acciones += f'<a class="accion" href="{esc(m["zenodo"])}" target="_blank" rel="noopener">Ver en Zenodo (gratis)</a>'
    if m.get("enlace"):
        texto = "Ver en Amazon" if "amazon." in str(m["enlace"]) else "Abrir"
        acciones += f'<a class="accion" href="{esc(m["enlace"])}" target="_blank" rel="noopener">{texto}</a>'
    datos = " · ".join(esc(str(x)) for x in (nombre, m.get("anio")) if x)
    if m.get("doi"):
        datos += f' · DOI <a href="https://doi.org/{esc(m["doi"])}" target="_blank" rel="noopener">{esc(m["doi"])}</a>'
    sub = f'<p class="mat-sub">{esc(m["subtitulo"])}</p>' if m.get("subtitulo") else ""
    return f"""<article class="material libro-tarjeta">
  <div class="libro-portada">{portada}</div>
  <div class="mat-cuerpo">
    <h3>{esc(m['titulo'])}</h3>{sub}
    <p class="mat-datos">{datos}</p>
    <p class="mat-texto">{esc(m.get('descripcion', ''))}</p>
    <div class="post-acciones">{acciones}</div>
  </div>
</article>"""


def fila_material(m, base):
    nombre, icono = TIPOS_MATERIAL.get(m.get("tipo", "apuntes"), ("Material", "📝"))
    desc = f'<span class="mat-desc">{esc(m["descripcion"])}</span>' if m.get("descripcion") else ""
    return f"""<li class="mat-item" data-tipo="{esc(m.get('tipo', 'apuntes'))}">
  <span class="mat-ico" aria-hidden="true">{icono}</span>
  <span class="mat-info"><span class="mat-nombre">{esc(m['titulo'])}</span><span class="mat-tipo">{nombre}</span>{desc}</span>
  <a class="accion" href="{base}material/{esc(m['archivo'])}" download aria-label="Descargar {esc(m['titulo'])}">⬇ PDF</a>
</li>"""


def material_inicio(material, base):
    pubs = material["publicaciones"]
    if not pubs:
        return ""
    tarjetas = "".join(tarjeta_material(m, base) for m in pubs[:3])
    n = len(material["clases"])
    return f"""<section class="material-inicio" aria-label="Material didáctico">
  <div class="titulo-seccion"><h2>Material didáctico</h2><a href="{base}material.html">Ver todo →</a></div>
  <p class="nota-reco">Libros del docente y {n} materiales de clase para descargar, ordenados por ciclo escolar.</p>
  <div class="mat-fila">{tarjetas}</div>
</section>"""


def construir_material(material):
    base = ""
    libros = "".join(tarjeta_material(m, base) for m in material["publicaciones"])
    formatos = "".join(fila_material(dict(m, tipo="formato"), base) for m in material["formatos"])
    ciclos = {}
    for c in material["clases"]:
        ciclos.setdefault(str(c["ciclo"]), {}).setdefault((c["materia"], c.get("nivel", "")), []).append(c)
    bloques = ""
    for i, ciclo in enumerate(sorted(ciclos, reverse=True)):
        materias = ""
        for (materia, nivel), lista in ciclos[ciclo].items():
            lista.sort(key=lambda c: c.get("orden", 0))
            filas = "".join(fila_material(c, base) for c in lista)
            materias += f"""<details class="mat-materia" open>
  <summary><strong>{esc(materia)}</strong> <span class="mat-nivel">{esc(nivel)} · {len(lista)} archivos</span></summary>
  <ol class="mat-lista">{filas}</ol>
</details>"""
        bloques += f"""<details class="mat-ciclo"{' open' if i == 0 else ''}>
  <summary><h3>Ciclo escolar {esc(ciclo)}</h3></summary>
  {materias}
</details>"""
    usados = [k for k in ("apuntes", "guia", "actividad", "practica", "planeacion")
              if any(c.get("tipo") == k for c in material["clases"])]
    chips = '<button class="chip activo" data-chip="">Todo</button>' + "".join(
        f'<button class="chip" data-chip="{k}">{TIPOS_MATERIAL[k][0]}</button>' for k in usados)
    contenido = f"""<section class="autor">
  <h1>Material didáctico</h1>
  <p>Libros, apuntes de clase, guías de estudio y formatos. Todo se puede descargar gratis para estudiar.</p>
  <nav class="mat-indice"><a href="#libros">Libros y artículos</a><a href="#clases">Material de clase</a><a href="#formatos">Formatos</a></nav>
</section>
<section id="libros"><h2>Libros y artículos</h2>
<div class="mat-rejilla">{libros or "<p>Todavía no hay libros publicados.</p>"}</div></section>
<section id="clases"><h2>Material de clase</h2>
<p class="nota-reco">Ordenado por ciclo escolar y materia, en el orden en que se vio en clase.</p>
<div class="chips">{chips}</div>
{bloques or "<p>Todavía no hay material de clase.</p>"}</section>
<section id="formatos"><h2>Formatos</h2>
<p class="nota-reco">Para publicar un trabajo en Raíces y Alas.</p>
<ul class="mat-lista">{formatos}</ul></section>
<script>
document.querySelectorAll("[data-chip]").forEach(function (b) {{
  b.addEventListener("click", function () {{
    document.querySelectorAll("[data-chip]").forEach(function (x) {{ x.classList.toggle("activo", x === b); }});
    document.querySelectorAll("#clases .mat-item").forEach(function (m) {{
      m.hidden = b.dataset.chip && m.dataset.tipo !== b.dataset.chip;
    }});
    if (b.dataset.chip) document.querySelectorAll("#clases details").forEach(function (d) {{ d.open = true; }});
  }});
}});
</script>"""
    (SALIDA / "material.html").write_text(
        pagina("Material didáctico", contenido, base, "Libros, apuntes de clase, guías y formatos del docente de Raíces y Alas."),
        encoding="utf-8",
    )


def tarjeta_noticia(t, base):
    enlace = f"{base}trabajos/{t['slug']}.html"
    if t.get("imagen"):
        portada = img_trabajo(t, base, 'alt="" loading="lazy" decoding="async"')
    else:
        portada = (
            f'<span class="noticia-sin-imagen fondo-{t["tipo"]}"><span class="ns-icono">📄</span>'
            f'<span class="ns-titulo">{esc(t["titulo"])}</span></span>'
        )
    return f"""<article class="noticia">
  <a class="noticia-portada" href="{enlace}" tabindex="-1" aria-hidden="true">{portada}</a>
  <div class="noticia-cuerpo">
    <h3><a href="{enlace}">{esc(t['titulo'])}</a></h3>
    <p class="noticia-fecha">{fecha_texto(t.get('fecha', ''))} · {TIPOS[t['tipo']]}</p>
    <p class="noticia-texto">{esc(t['resumen'])}</p>
    <a class="leer-mas" href="{enlace}">Leer más</a>
  </div>
</article>"""


def cargar_noticias():
    ruta = CONTENIDO / "noticias.yaml"
    if not ruta.exists():
        return []
    items = yaml.safe_load(ruta.read_text(encoding="utf-8")) or []
    items.sort(key=lambda n: str(n.get("fecha", "")), reverse=True)
    return items


def noticia_html(n, grande=True):
    parrafos = "".join(f"<p>{esc(p.strip())}</p>" for p in str(n.get("resumen", "")).split("\n\n") if p.strip())
    importa = f'<p class="importa"><strong>¿Por qué te importa?</strong> {esc(n["por_que_importa"])}</p>' if n.get("por_que_importa") else ""
    return f"""<article class="noticia-semana{' grande' if grande else ''}">
  <p class="noticia-etiqueta">📰 Noticia de la semana · {fecha_texto(n.get('fecha', ''))}</p>
  <h3>{esc(n['titulo'])}</h3>
  {parrafos}
  {importa}
  <p class="noticia-fuente">Fuente: <a href="{esc(n['enlace'])}" target="_blank" rel="noopener">{esc(n.get('fuente', 'Ver nota original'))}</a></p>
</article>"""


def noticia_inicio(noticias):
    if not noticias:
        return ""
    return f"""<section class="seccion-noticia" aria-label="Noticia de la semana">
  {noticia_html(noticias[0])}
  <p class="centro"><a class="leer-mas" href="noticias.html">Noticias anteriores →</a></p>
</section>"""


def construir_noticias(noticias):
    lista = "".join(noticia_html(n, grande=False) for n in noticias) or "<p>Todavía no hay noticias.</p>"
    contenido = f"""<section class="autor"><h1>Noticias</h1>
  <p>Cada semana, una noticia del mundo académico y escolar que vale la pena conocer.</p></section>
<h2 class="solo-lector">Todas las noticias</h2>
<div class="lista-noticias">{lista}</div>"""
    (SALIDA / "noticias.html").write_text(pagina("Noticias", contenido, "", "Noticias de educación, becas y logros de estudiantes en México, explicadas en corto para alumnos de preparatoria y universidad."), encoding="utf-8")



MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


def cargar_yaml(nombre, defecto):
    ruta = CONTENIDO / nombre
    return (yaml.safe_load(ruta.read_text(encoding="utf-8")) if ruta.exists() else None) or defecto


def tarjeta_convocatoria(c):
    cierre = c.get("cierre")
    if cierre:
        fecha = f'<span class="conv-fecha"><span class="conv-dia">{cierre.day}</span><span class="conv-mes">{MESES_CORTOS[cierre.month - 1]} {cierre.year}</span></span>'
        data = f' data-cierre="{cierre.isoformat()}"'
    else:
        fecha = '<span class="conv-fecha sin-fecha"><span class="conv-dia">📌</span><span class="conv-mes">Sin fecha fija</span></span>'
        data = ""
    niveles = "".join(f'<span class="etiqueta">{esc(n)}</span>' for n in c.get("nivel", []))
    cuando = f'<p class="conv-cuando">{esc(c["cuando"])}</p>' if c.get("cuando") else ""
    return f"""<article class="convocatoria"{data}>
  {fecha}
  <div class="conv-cuerpo">
    <p class="conv-tema">{esc(c.get('tema', ''))} <span class="conv-faltan"></span></p>
    <h3>{esc(c['titulo'])}</h3>
    <p class="conv-organiza">{esc(c.get('organiza', ''))}</p>
    {cuando}
    <p>{esc(c.get('descripcion', ''))}</p>
    <div class="conv-pie">{niveles}<a class="accion" href="{esc(c['enlace'])}" target="_blank" rel="noopener">Ver convocatoria</a></div>
  </div>
</article>"""


SCRIPT_CONVOCATORIAS = """<script>
(function () {
  var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  var cerradas = document.getElementById("conv-cerradas");
  document.querySelectorAll(".convocatoria[data-cierre]").forEach(function (c) {
    var f = new Date(c.dataset.cierre + "T23:59:59");
    var dias = Math.ceil((f - hoy) / 86400000);
    var faltan = c.querySelector(".conv-faltan");
    if (f < new Date()) { c.classList.add("cerrada"); faltan.textContent = "· Cerrada"; if (cerradas) { cerradas.appendChild(c); cerradas.parentNode.hidden = false; } else c.hidden = true; }
    else if (dias <= 14) { faltan.textContent = dias <= 1 ? "· ¡Cierra hoy!" : "· Faltan " + dias + " días"; c.classList.add("urgente"); }
  });
  var inicio = document.querySelector(".conv-inicio .conv-lista");
  if (inicio) Array.prototype.slice.call(inicio.children, 3).forEach(function (c) { if (!c.hidden) c.hidden = true; });
})();
</script>"""


def construir_convocatorias(convs):
    con = sorted([c for c in convs if c.get("cierre")], key=lambda c: c["cierre"])
    sin = [c for c in convs if not c.get("cierre")]
    contenido = f"""<section class="autor">
  <h1>Convocatorias</h1>
  <p>Concursos, ferias de ciencia, olimpiadas, becas y apoyos para estudiantes de todo México. Revisa la fecha de cierre y entra a la convocatoria oficial antes de registrarte.</p>
</section>
<h2>Con fecha de cierre</h2>
<div class="conv-lista">{''.join(tarjeta_convocatoria(c) for c in con)}</div>
<h2>Sin fecha fija o por anunciarse</h2>
<div class="conv-lista">{''.join(tarjeta_convocatoria(c) for c in sin)}</div>
<details class="conv-cerradas-caja" hidden><summary>Ya cerraron</summary><div class="conv-lista" id="conv-cerradas"></div></details>
<p class="nota-reco">¿Conoces una convocatoria que falte? Díselo a tu docente.</p>
{SCRIPT_CONVOCATORIAS}"""
    (SALIDA / "convocatorias.html").write_text(
        pagina("Convocatorias", contenido, "", "Calendario de concursos, ferias de ciencia, olimpiadas y becas para estudiantes de México."),
        encoding="utf-8")


def convocatorias_inicio(convs):
    con = sorted([c for c in convs if c.get("cierre")], key=lambda c: c["cierre"])
    if not con:
        return ""
    return f"""<section class="conv-inicio" aria-label="Convocatorias">
  <div class="titulo-seccion"><h2>Próximos cierres de convocatorias</h2><a href="convocatorias.html">Ver calendario →</a></div>
  <div class="conv-lista">{''.join(tarjeta_convocatoria(c) for c in con)}</div>
</section>"""


# Juego del día: rota solo cada día (hora del centro de México) en la portada y en Juegos.
JUEGO_DIA = [
    ("memorama", "🧠", "Memorama", "Voltea cartas con imágenes y encuentra las parejas."),
    ("vof", "⚡", "Verdadero o falso relámpago", "60 segundos para responder todas las que puedas."),
    ("palabra", "🔐", "Palabra secreta", "Descubre la palabra en 6 intentos."),
    ("clasifica", "👆", "Clasifica rápido", "Desliza cada tarjeta a su lado lo más rápido que puedas."),
    ("ahorcado", "🌱", "Ahorcado científico", "Adivina el término antes de que la planta pierda sus hojas."),
    ("ordena", "🧩", "Ordena la oración", "Arma oraciones en inglés tocando las palabras."),
    ("sopa", "🔤", "Sopa de letras", "Encuentra las palabras escondidas de cada materia."),
    ("ecuacion", "⚖️", "Balancea la ecuación", "Ajusta los coeficientes hasta que cuadren los átomos."),
    ("habla", "🗣️", "Habla y gana", "Mira la imagen y dila en inglés con el micrófono."),
    ("repaso", "📚", "Repaso de inglés", "Examen de nivel del A1 al C2 o repaso de verbos, con constancia."),
    ("dictado", "🎧", "Dictado en inglés", "Escucha y escribe lo que oyes."),
    ("escribe", "✍️", "Escribe en inglés", "Mira la imagen y escribe la palabra sin errores."),
    ("ruleta", "🎡", "Ruleta del saber", "Gira la ruleta y junta las semillas de cada categoría."),
    ("gallina", "🐔", "Gallina al otro lado", "Responde bien para que la gallina cruce hasta la granja."),
    ("escuadron", "🚀", "Escuadrón del saber", "Junta naves respondiendo y derriba muros con números."),
    ("defensa", "🌎", "Defensa de la Tierra", "Destruye el meteorito con la respuesta correcta."),
    ("pesca", "🎣", "Pesca de conceptos", "Pesca el pez que trae la respuesta correcta."),
    ("carrera", "🏎️", "Carrera de autos", "Responde bien para avanzar; tres seguidas dan turbo."),
    ("liebre", "🐇", "Corre, liebre", "Carrera libre: responde para que tus poderes duren el doble."),
    ("tablero", "🎲", "Raíces en Juego", "Compra lugares, construye y contesta retos en el tablero."),
    ("muro", "🧱", "Muro de pronunciación", "Escucha la frase, grábate y compara tu voz con el modelo."),
]
SCRIPT_JUEGO_DIA = "<script>(function(){var J=" + json.dumps([list(x) for x in JUEGO_DIA], ensure_ascii=False) + ";var d=Math.floor((Date.now()-216e5)/864e5),j=J[((d%J.length)+J.length)%J.length];var c=document.getElementById('juego-dia');if(c){c.querySelector('.jd-ico').textContent=j[1];c.querySelector('.jd-nombre').textContent=j[2];c.querySelector('.jd-desc').textContent=j[3];c.querySelector('a').href=c.dataset.base+'#'+j[0];c.hidden=false;}var t=document.querySelector('.juego-tile.juego-'+j[0]);if(t){t.classList.add('es-dia');var b=document.createElement('span');b.className='badge-dia';b.textContent='Juego del día';t.appendChild(b);}})();</script>"


def juego_dia_html(base):
    return f"""<div id="juego-dia" class="juego-dia" data-base="{base}" hidden>
  <span class="jd-ico"></span>
  <div><p class="conv-tema">🎮 Juego del día</p><p class="jd-nombre"></p><p class="jd-desc"></p></div>
  <a class="boton" href="{base}">Jugar</a>
</div>"""


def frase_dia_inicio():
    """Caja de la portada con el phrasal verb y el modismo del día (contenido/frases.yaml); rota sola cada día.
    La lista empieza el 19/12/2026 (día 20806, igual que INICIO en frase-dia.js)."""
    f = cargar_yaml("frases.yaml", {})
    pv = [[x["v"], x["es"]] for x in f.get("phrasal", [])]
    mo = [[x["m"], x["es"]] for x in f.get("modismos", [])]
    if not pv or not mo:
        return ""
    datos = json.dumps([pv, mo], ensure_ascii=False, separators=(",", ":"))
    return f"""<a id="frase-dia" class="frase-dia-inicio" href="juegos.html#frase" hidden>
  <span class="fdi-ico" aria-hidden="true">💬</span>
  <span class="fdi-txt"><span class="conv-tema">Inglés · Phrasal verb del día</span><strong class="fdi-pv"></strong><span class="fdi-mo"></span></span>
  <span class="fdi-ir">Mini reto <span aria-hidden="true">→</span></span>
</a>
<script>(function(){{var F={datos},d=Math.floor((Date.now()-216e5)/864e5)-20806,a=F[0][((d%F[0].length)+F[0].length)%F[0].length],b=F[1][((d%F[1].length)+F[1].length)%F[1].length],c=document.getElementById('frase-dia');c.querySelector('.fdi-pv').textContent=a[0]+' = '+a[1];c.querySelector('.fdi-mo').textContent='Modismo: «'+b[0]+'» ('+b[1]+')';c.hidden=false;}})();</script>"""


def juegos_inicio():
    return """<section class="juegos-inicio">
  """ + juego_dia_html("juegos.html") + frase_dia_inicio() + """
  <div class="juegos-texto">
    <p class="conv-tema">🎯 Reto de la semana</p>
    <h2 id="reto-titulo">Pon a prueba lo que sabes</h2>
    <p>Cada lunes hay un reto nuevo de 5 preguntas. También hay memorama con imágenes, palabra secreta, sopa de letras y juegos para escribir y pronunciar en inglés.</p>
    <a class="boton" href="juegos.html#reto">Jugar el reto</a> <a class="boton-claro" href="juegos.html">Ver todos los juegos</a>
  </div>
</section>"""


def emoji_img(e):
    """Ruta del SVG de Twemoji para un emoji, o None si no está en estaticos/juegos-img/."""
    codigo = "-".join(f"{ord(c):x}" for c in str(e) if ord(c) != 0xFE0F)
    if (ESTATICOS / "juegos-img" / f"{codigo}.svg").exists():
        return f"juegos-img/{codigo}.svg"
    print(f"Aviso: falta la imagen de {e} ({codigo}.svg) en estaticos/juegos-img/; se usará el emoji.")
    return None


def creditos_medios(carpeta):
    """Créditos (creditos.json) de los audios o fotos que el docente descarga con los scripts de Wikimedia.

    Solo cuenta los archivos que sí existen en estaticos/<carpeta>/.
    """
    archivo = ESTATICOS / carpeta / "creditos.json"
    if not archivo.exists():
        return {}
    datos = json.loads(archivo.read_text(encoding="utf-8"))
    return {k.strip().lower(): c for k, c in datos.items()
            if c.get("archivo") and (ESTATICOS / carpeta / c["archivo"]).exists()}


AUDIOS = creditos_medios("audios-ingles")
FOTOS_VOCAB = creditos_medios("juegos-fotos")


def audios_ingles():
    """Palabra en inglés → ruta de su pronunciación grabada (para estaticos/voz.js)."""
    return {k: f"audios-ingles/{c['archivo']}" for k, c in sorted(AUDIOS.items())}


def imagen_vocab(v):
    """Imagen de una palabra del vocabulario: el emoji de Twemoji o, si no tiene, la foto descargada."""
    if len(v) > 2 and v[2]:
        return {"img": emoji_img(v[2]), "alt": v[2]}
    foto = FOTOS_VOCAB.get(str(v[0]).strip().lower())
    if foto:
        return {"img": f"juegos-fotos/{foto['archivo']}", "alt": v[0], "foto": 1}
    return None


def libro_ingles():
    """Capítulos del libro de inglés (contenido/libro-ingles.yaml) listos para los juegos.

    El emoji opcional del vocabulario se cambia por su imagen de Twemoji.
    """
    caps = []
    for c in cargar_yaml("libro-ingles.yaml", {}).get("capitulos", []):
        c = dict(c)
        c["vocab"] = [[v[0], v[1]] + ([imagen_vocab(v)] if imagen_vocab(v) else []) for v in c.get("vocab", [])]
        caps.append(c)
    return caps


def preguntas_ingles():
    """Banco de 300 preguntas por capítulo del libro de inglés (contenido/preguntas-ingles/cap-NN.yaml,
    lo genera herramientas/preguntas/genera.py). Se escribe un JSON por capítulo en docs/preguntas/ para que
    juegos.js lo baje solo cuando hace falta (no va dentro de juegos.html). Devuelve {n: "preguntas/cap-NN.json?v=huella"}."""
    carpeta = CONTENIDO / "preguntas-ingles"
    if not carpeta.exists():
        return {}
    dest = SALIDA / "preguntas"
    dest.mkdir(exist_ok=True)
    rutas = {}
    for f in sorted(carpeta.glob("cap-*.yaml")):
        d = yaml.safe_load(f.read_text(encoding="utf-8")) or {}
        texto = json.dumps({"n": d.get("n"), "q": d.get("preguntas", []), "v": d.get("vof", [])}, ensure_ascii=False, separators=(",", ":"))
        nombre = f.stem + ".json"
        (dest / nombre).write_text(texto, encoding="utf-8")
        rutas[str(d.get("n"))] = f"preguntas/{nombre}?v={hashlib.md5(texto.encode()).hexdigest()[:8]}"
    return rutas


def sentidos_ingles():
    """Vocabulario y verbos de los 28 capítulos en docs/preguntas/sentidos.json: estaticos/porque.js los usa para decir
    qué significa la opción que eligió el alumno (en Estudiar y en Rutas; Juegos ya los trae). Devuelve la dirección."""
    libro = cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])
    texto = json.dumps([{"v": [v[:2] for v in c.get("vocab") or []], "vb": [v[:4] for v in c.get("verbos") or []]} for c in libro], ensure_ascii=False, separators=(",", ":"))
    (SALIDA / "preguntas").mkdir(exist_ok=True)
    (SALIDA / "preguntas" / "sentidos.json").write_text(texto, encoding="utf-8")
    return f"preguntas/sentidos.json?v={hashlib.md5(texto.encode()).hexdigest()[:8]}"


def cargar_situaciones():
    """Las 300 situaciones en inglés: las de contenido/situaciones.yaml más las de contenido/situaciones/<temática>.txt
    (formato compacto, herramientas/situaciones/compacto.py). Devuelve (temas, lista) en el orden de las temáticas
    y, dentro de cada una, por nivel. Si algo está mal escrito, detiene la construcción y dice dónde."""
    import sys
    sys.path.insert(0, str(Path(__file__).parent / "herramientas" / "situaciones"))
    import compacto
    datos = cargar_yaml("situaciones.yaml", {})
    temas = datos.get("temas") or []
    lista = [dict(s) for s in datos.get("situaciones") or []]
    for f in sorted((CONTENIDO / "situaciones").glob("*.txt")):
        lista += compacto.leer(f, f.stem)
    errores = compacto.revisar(lista)
    ids_temas = [t["id"] for t in temas]
    errores += [f"{s['id']}: temática desconocida «{s.get('tema')}»" for s in lista if s.get("tema") not in ids_temas]
    if errores:
        raise SystemExit("Errores en las situaciones:\n" + "\n".join(errores))
    for s in lista:
        s.pop("_donde", None)
    orden_n = list(NIVELES_SITUACIONES)
    lista.sort(key=lambda s: (ids_temas.index(s["tema"]), orden_n.index(s["nivel"])))
    return temas, lista


_SITUACIONES = None


def situaciones():
    global _SITUACIONES
    if _SITUACIONES is None:
        _SITUACIONES = cargar_situaciones()
    return _SITUACIONES


_DIALOGOS = None


def dialogos_json():
    """Cada situación va en docs/dialogos/<id>.json (se baja solo al abrirla, en situaciones.html o en
    «Conversa en equipo») y el índice de todas en docs/dialogos/indice.json. Devuelve {id: "dialogos/<id>.json?v=..."}
    y la dirección del índice con huella."""
    global _DIALOGOS
    if _DIALOGOS:
        return _DIALOGOS
    temas, lista = situaciones()
    dest = SALIDA / "dialogos"
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    campos = ("id", "nivel", "tema", "emoji", "titulo", "lugar", "papel", "meta", "persona", "vocab", "pasos")
    rutas, indice = {}, []
    for s in lista:
        texto = json.dumps({k: s[k] for k in campos if s.get(k) is not None}, ensure_ascii=False, separators=(",", ":"))
        (dest / f"{s['id']}.json").write_text(texto, encoding="utf-8")
        v = hashlib.md5(texto.encode()).hexdigest()[:8]
        rutas[s["id"]] = v
        indice.append({"id": s["id"], "nivel": s["nivel"], "tema": s["tema"], "emoji": s.get("emoji", ""), "titulo": s["titulo"],
                       "lugar": s.get("lugar", ""), "meta": s.get("meta", ""), "n": sum(1 for p in s["pasos"] if p.get("op")), "v": v})
    texto = json.dumps({"temas": temas, "lista": indice}, ensure_ascii=False, separators=(",", ":"))
    (dest / "indice.json").write_text(texto, encoding="utf-8")
    _DIALOGOS = (indice, f"dialogos/indice.json?v={hashlib.md5(texto.encode()).hexdigest()[:8]}")
    return _DIALOGOS


# Ficha de cada juego para su mosaico y los filtros de juegos-menu.js:
# materia (4 = las cuatro materias), qué practica (vocab | gram | oir | hablar | preg), con quién (solo | grupo | ambos),
# minutos aproximados de una partida, si tiene niveles y palabras extra para buscar.
JUEGO_FICHA = {
    "reto": ("Varias materias", "preg", "solo", 3, False, "cuestionario quiz semanal"),
    "frase": ("Inglés", "vocab oir", "solo", 5, True, "idiom expresiones frases"),
    "repaso": ("Inglés", "gram oir hablar", "solo", 10, False, "examen ubicacion verbos pasado participio writing listening"),
    "ruleta": ("4", "preg", "ambos", 10, True, "girar categorias"),
    "gallina": ("4", "preg", "solo", 5, True, "calle granja"),
    "escuadron": ("4", "preg", "solo", 5, True, "naves disparos"),
    "defensa": ("4", "preg", "solo", 5, True, "meteoritos"),
    "pesca": ("4", "preg", "solo", 3, True, "peces"),
    "liebre": ("4", "preg", "solo", 5, True, "correr carrera sin fin"),
    "carrera": ("4", "preg", "ambos", 5, True, "coches autos sala"),
    "tablero": ("Inglés y ecología", "gram preg oir hablar", "ambos", 25, True, "grammarland tiempos verbales dados mesa"),
    "duelo": ("4", "preg", "grupo", 5, False, "reto amigo versus"),
    "memorama": ("4", "vocab", "solo", 4, True, "memoria parejas cartas"),
    "palabra": ("4", "vocab", "solo", 4, True, "adivinar ortografia"),
    "sopa": ("4", "vocab", "solo", 5, True, "buscar palabras letras"),
    "ordena": ("Inglés", "gram", "solo", 5, True, "oraciones sentence orden estructura"),
    "escribe": ("Inglés", "vocab", "solo", 5, True, "ortografia spelling escribir"),
    "muro": ("Inglés", "hablar oir", "solo", 5, False, "speaking pronunciacion voz microfono"),
    "conversa": ("Inglés", "hablar oir", "grupo", 10, False, "speaking dialogos situaciones equipo microfono"),
    "pronuncia": ("Inglés", "hablar oir", "solo", 3, False, "speaking pronunciacion voz microfono"),
    "cartas": ("Varias materias", "preg", "grupo", 15, False, "baraja sala"),
    "papa": ("4", "vocab", "ambos", 5, False, "bomba palabras letra"),
    "trivia": ("4", "preg", "grupo", 10, False, "maestro sala proyectar salon"),
    "ahorcado": ("4", "vocab", "solo", 4, True, "letras adivinar"),
    "ecuacion": ("Química", "preg", "solo", 8, True, "balanceo reacciones atomos"),
    "clasifica": ("4", "preg", "solo", 3, False, "deslizar grupos"),
    "dictado": ("Inglés", "oir", "solo", 10, True, "listening escribir escuchar"),
    "dibuja": ("4", "vocab", "grupo", 15, False, "dibujar adivinar sala"),
    "vof": ("4", "preg", "solo", 2, True, "true false rapido"),
    "habla": ("Inglés", "hablar vocab", "solo", 5, False, "speaking pronunciacion microfono imagenes"),
}
PRACTICA = {"vocab": "vocabulario", "gram": "gramática y verbos", "oir": "escuchar", "hablar": "hablar", "preg": "preguntas de clase"}


def juego_mosaico(k, ico, titulo, texto):
    materia, practica, con, minutos, niveles, buscar = JUEGO_FICHA[k]
    todas = materia == "4"
    datos = [("4 materias" if todas else materia), f"≈ {minutos} min", {"solo": "Solo", "grupo": "Con otros", "ambos": "Solo o con otros"}[con]] + (["3 niveles"] if niveles else [])
    objetivo = [PRACTICA[p] for p in practica.split()]
    buscar += " " + " ".join(objetivo) + (" ingles quimica ecologia sustentable" if todas or materia == "Varias materias" else "")
    estado = '<span id="reto-estado" class="reto-estado"></span>' if k == "reto" else ""
    return (f'<a class="juego-tile juego-{k}" href="#{k}" data-p="{practica}" data-c="{con}" data-min="{minutos}" data-b="{esc(buscar)}">'
            f'<span class="juego-ico" aria-hidden="true">{ico}</span><span><strong>{titulo}</strong><span>{texto}</span>'
            f'<span class="juego-datos">{" · ".join(datos)}</span><span class="juego-datos">Practicas: {", ".join(objetivo)}</span></span>'
            f'<b class="juego-ir" aria-hidden="true">Jugar ›</b>{estado}</a>')


# Mosaicos del menú de Juegos, en orden: id, emoji, nombre y texto.
JUEGOS_MENU = [
    ("reto", "🎯", "Reto de la semana", "5 preguntas nuevas cada lunes, con explicación si fallas."),
    ("frase", "💬", "Phrasal verb y modismo del día", "Uno nuevo de cada uno cada día, con audio, ejemplo y un mini reto de 6 preguntas."),
    ("repaso", "📚", "Repaso de inglés", "Examen de nivel del A1 al C2 y repaso de verbos regulares e irregulares. Con constancia."),
    ("ruleta", "🎡", "Ruleta del saber", "Elige la temática, gira la ruleta y junta todas las semillas. Solo o contra otra persona."),
    ("gallina", "🐔", "Gallina al otro lado", "Responde bien y la gallina cruza una calle más hasta llegar a la granja."),
    ("escuadron", "🚀", "Escuadrón del saber", "Junta naves y derriba muros con números: entre más naves, más rápido disparas. Acierta y las naves de la cápsula se duplican."),
    ("defensa", "🌎", "Defensa de la Tierra", "Caen meteoritos con respuestas: destruye el correcto antes de que choque."),
    ("pesca", "🎣", "Pesca de conceptos", "Baja el anzuelo y pesca el pez que trae la respuesta correcta."),
    ("liebre", "🐇", "Corre, liebre", "Carrera libre por la sierra: esquiva nopales, junta semillas y responde preguntas para que tus poderes duren el doble."),
    ("carrera", "🏎️", "Carrera de autos", "Cada acierto avanza tu auto y tres seguidos dan turbo. En vivo con tu grupo o contra la computadora."),
    ("tablero", "🎲", "Raíces en Juego", "Juego de tablero: compra lugares de México o tiempos verbales, construye, comercia y contesta retos. En un celular o en sala."),
    ("duelo", "⚔️", "Duelo 1 contra 1", "Reta a un compañero: las mismas 10 preguntas, cada quien en su celular. Gana quien acierte más."),
    ("memorama", "🧠", "Memorama", "Voltea cartas con imágenes y encuentra las parejas."),
    ("palabra", "🔐", "Palabra secreta", "Descubre la palabra en 6 intentos. Las letras te dan pistas."),
    ("sopa", "🔤", "Sopa de letras", "Encuentra 8 palabras escondidas de cada materia."),
    ("ordena", "🧩", "Ordena la oración", "Arma oraciones en inglés tocando las palabras."),
    ("escribe", "✍️", "Escribe en inglés", "Mira la imagen y escribe la palabra sin errores."),
    ("muro", "🧱", "Muro de pronunciación", "Escucha la frase modelo, grábate y compara tu voz. Frases de cada capítulo del libro y de los sonidos que más cuestan."),
    ("conversa", "👥", "Conversa en equipo", "Diálogos y rondas de pronunciación en inglés por turnos, cada quien en su celular o pasando uno. Cada línea dicha suma puntaje."),
    ("pronuncia", "🎤", "Pronuncia", "Di frases en inglés y el celular te dice qué tan bien."),
    ("cartas", "🃏", "Reacción en cadena", "Juego de cartas de 2 a 8 jugadores, cada quien en su celular."),
    ("papa", "💣", "Papa caliente", "Escribe una palabra con la letra antes de que explote la bomba. Solo, pasando el celular o cada quien en el suyo."),
    ("trivia", "📡", "Trivia en vivo", "El maestro abre una sala y todos responden a la vez desde su celular. Con ranking."),
    ("ahorcado", "🌱", "Ahorcado científico", "Adivina el término letra por letra antes de que la planta pierda sus hojas."),
    ("ecuacion", "⚖️", "Balancea la ecuación", "Ajusta los coeficientes hasta que los átomos cuadren en los dos lados."),
    ("clasifica", "👆", "Clasifica rápido", "Desliza cada tarjeta a su lado: renovable o no, metal o no metal y más."),
    ("dictado", "🎧", "Dictado en inglés", "Escucha un texto completo o palabras y verbos, y escríbelos. Tú eliges la temática."),
    ("dibuja", "🎨", "Pictionary científico", "Uno dibuja un concepto en su celular y los demás adivinan desde el suyo. En sala."),
    ("vof", "⚡", "Verdadero o falso relámpago", "60 segundos para responder todas las que puedas. Las rachas valen doble."),
    ("habla", "🗣️", "Habla y gana", "Mira la imagen y dila en inglés con el micrófono."),
]


# Juegos que se bajan al abrirlos (juegos.js, carga()): menos espera para ver el menú en celulares lentos.
# id: juegos que contiene, scripts en orden, estilos, módulos que necesita antes y función que lo conecta.
# Un juego nuevo en un archivo aparte necesita su línea aquí. El service worker los guarda todos para jugar sin internet.
MODULOS_JUEGOS = {
    "libro": {"js": ["datos-libro.js"]},
    "extra": {"juegos": ["ahorcado", "ecuacion", "clasifica", "dictado", "trivia", "vof", "habla", "dibuja"], "js": ["juegos-extra.js"], "ini": "RAJuegosExtra"},
    "arcade": {"juegos": ["gallina", "escuadron", "defensa", "pesca", "carrera", "duelo", "liebre", "ruleta"], "js": ["juegos-arcade.js"], "css": ["juegos-arcade.css"], "pide": ["extra"], "ini": "RAJuegosArcade"},
    "tablero": {"juegos": ["tablero"], "js": ["datos-tablero.js", "juegos-tablero.js"], "css": ["juegos-tablero.css"], "pide": ["libro", "extra"], "ini": "RAJuegosTablero"},
    "muro": {"juegos": ["muro"], "js": ["datos-muro.js", "juegos-muro.js"], "css": ["juegos-muro.css"], "pide": ["libro"], "ini": "RAJuegosMuro"},
    "conversa": {"juegos": ["conversa"], "js": ["juegos-conversa.js"], "css": ["juegos-conversa.css"], "pide": ["extra", "muro"], "ini": "RAJuegosConversa"},
    "frase": {"juegos": ["frase"], "js": ["datos-frases.js", "frase-dia.js"], "css": ["frase-dia.css"], "ini": "RAFraseDia"},
    "cartas": {"js": ["cartas.js"]},
    "papasala": {"js": ["papa-sala.js"]},
}


def datos_js(nombre, expresion, valor):
    """Escribe docs/datos-<nombre>.js: datos de juegos.html que solo se bajan cuando un juego los pide."""
    texto = expresion % json.dumps(valor, ensure_ascii=False, separators=(",", ":")) + "\n"
    (SALIDA / f"datos-{nombre}.js").write_text(texto, encoding="utf-8")
    HUELLAS_DATOS[f"datos-{nombre}.js"] = hashlib.md5(texto.encode()).hexdigest()[:8]


def construir_juegos(datos):
    datos = dict(datos)
    memo = []
    for m in datos.get("memorama", []):
        m = dict(m)
        if m.get("imagenes"):
            m["pares"] = [[{"img": emoji_img(a), "alt": a}, b] for a, b in m["pares"]]
        memo.append(m)
    datos["memorama"] = memo
    datos["escribe"] = [[{"img": emoji_img(w[0]), "alt": w[0]}] + list(w[1:]) for w in datos.get("escribe", [])]
    datos["habla"] = {k: [[{"img": emoji_img(w[0]), "alt": w[0]}] + list(w[1:]) for w in v] for k, v in datos.get("habla", {}).items()}
    # En la página solo va el índice de capítulos; lo demás se suma a los mismos objetos al bajar datos-libro.js.
    libro = libro_ingles()
    indice = ("n", "titulo", "curso", "nivel", "tema")
    datos["libro"] = [{k: c[k] for k in indice if k in c} for c in libro]
    datos_js("libro", "JUEGOS.libro.forEach(function(c,i){Object.assign(c,this[i])},%s);", [{k: v for k, v in c.items() if k not in indice} for c in libro])
    datos["banco"] = preguntas_ingles()
    datos_js("tablero", "JUEGOS.tablero=%s;", cargar_yaml('tablero.yaml', {}))
    datos_js("muro", "JUEGOS.muro=%s;", cargar_yaml('muro.yaml', {}).get("sonidos", []))
    frases = cargar_yaml('frases.yaml', {})
    datos_js("frases", "JUEGOS.frases=%s;", frases)
    datos["modulos"] = {k: dict(m, **{t: [f"{f}?v={version(f)}" for f in m[t]] for t in ("js", "css") if t in m}) for k, m in MODULOS_JUEGOS.items()}
    datos["situaciones"] = dialogos_json()[1]
    datos["firebase"] = SITIO.get("firebase") or None
    datos["bomba"] = {"bomba": emoji_img("💣"), "boom": emoji_img("💥")}
    datos["iconos"] = {k: emoji_img(e) for k, e in [("Desarrollo Sustentable", "🌎"), ("Química", "⚗️"), ("Ecología y medio ambiente", "🍃"), ("Inglés", "💬")]}
    menu = "".join(juego_mosaico(*t) for t in JUEGOS_MENU)
    # Antes de dibujar: la frase de hoy en su mosaico, el lugar de «Jugados hace poco» y, si el enlace trae un juego,
    # el aviso de que se está abriendo en vez del menú. Así nada brinca cuando llega juegos.js.
    nombres = [[x["v"] for x in frases.get("phrasal", [])], [x["m"] for x in frases.get("modismos", [])]]
    def archivos_de(m):
        return [f for k in MODULOS_JUEGOS[m].get("pide", []) for f in archivos_de(k)] + datos["modulos"][m]["js"]
    previos = {j: list(dict.fromkeys(archivos_de(m))) for m, x in MODULOS_JUEGOS.items() for j in x.get("juegos", [])}
    antes = "<script>(function(){var F=" + json.dumps(nombres, ensure_ascii=False, separators=(",", ":")) + """,d=Math.floor((Date.now()-216e5)/864e5)-20806,h=function(l){return l[((d%l.length)+l.length)%l.length]},s=document.querySelector(".juego-tile.juego-frase span span");
if(s&&F[0].length&&F[1].length)s.textContent="Hoy: «"+h(F[0])+"» y «"+h(F[1])+"». Escúchalos y haz el mini reto.";
try{if((JSON.parse(localStorage.getItem("rap-jugados"))||[]).length)document.getElementById("juegos-recientes").hidden=false}catch(e){}
if(location.hash.length>1){document.getElementById("menu-juegos").hidden=true;var j=document.getElementById("juego");j.hidden=false;j.innerHTML='<p class="juego-abriendo" role="status">Abriendo el juego…</p>';(""" + json.dumps(previos, separators=(",", ":")) + """[location.hash.slice(1).split("/")[0]]||[]).forEach(function(u){var x=document.createElement("link");x.rel="preload";x.as="script";x.href=u;document.head.appendChild(x)})}})();</script>"""
    contenido = f"""<link rel="stylesheet" href="juegos-extra.css?v={version('juegos-extra.css')}"><section id="menu-juegos">
  <section class="autor"><h1>Juegos</h1><p>Juegos cortos para repasar desde el celular. No necesitas cuenta: tus récords se guardan en tu teléfono. Si tu maestro te dio una clave, entra para ganar cupones de puntos y llevar tu racha.</p>
  <p class="nota-reco">Esta semana: <strong id="reto-titulo"></strong></p></section>
  <div id="juegos-ajustes" class="juegos-ajustes"></div>
  <div id="juegos-cuenta" class="juegos-cuenta"></div>
  <div id="clase-barra" class="clase-barra"></div>
  <div id="juegos-tema" class="juegos-tema"></div>
  <div id="juegos-libro" class="juegos-tema juegos-libro"></div>
  {juego_dia_html("")}
  <div id="juegos-recientes" class="juegos-recientes" hidden></div>
  <h2 class="juegos-h2">Elige un juego</h2>
  <div id="juegos-filtros" class="juegos-filtros"></div>
  <div class="juegos-menu">{menu}</div>
</section>
<section id="juego" class="juego-panel" hidden></section>
{SCRIPT_JUEGO_DIA}
{antes}
<script>window.AUDIOS = {json.dumps(audios_ingles(), ensure_ascii=False, separators=(",", ":"))};</script><script src="voz.js?v={version('voz.js')}"></script>
<script src="porque.js?v={version('porque.js')}"></script>
<script>window.JUEGOS = {json.dumps(datos, ensure_ascii=False, separators=(",", ":"))};</script>
<p class="creditos-juegos"><a href="clase.html">🧑‍🏫 Panel del docente</a></p>
<p class="creditos-juegos">Ilustraciones: <a href="https://github.com/jdecked/twemoji">Twemoji</a>, licencia CC BY 4.0. Diccionarios: <a href="https://github.com/words">an-array-of-spanish-words y an-array-of-english-words</a>, licencia MIT.{' Pronunciaciones y fotos: <a href="creditos.html">Wikimedia Commons y Lingua Libre</a> (ver autores y licencias).' if AUDIOS or FOTOS_VOCAB else ''}</p>
{script_nube()}
<script src="puntos.js?v={version('puntos.js')}"></script>
<script src="juegos-menu.js?v={version('juegos-menu.js')}"></script>
<script src="juegos.js?v={version('juegos.js')}"></script>"""
    (SALIDA / "juegos.html").write_text(
        pagina("Juegos", contenido, "", "Reto de la semana y juegos para repasar química, sustentabilidad, biología e inglés desde el celular."),
        encoding="utf-8")


def fotos_sitio():
    """Fotos de contenido/fotos/ con el nombre de dónde se usan, para la página de créditos."""
    d = json.loads((FOTOS / "creditos.json").read_text(encoding="utf-8"))
    return {f"{c.get('uso') or k}{' (' + k.split('-', 1)[1] + ')' if not k.startswith('banner') else ''}": c for k, c in d.items() if (FOTOS / c["archivo"]).exists()}


def construir_creditos():
    """creditos.html: autor, licencia y fuente de cada audio y foto de Wikimedia usados en los juegos."""
    if not (AUDIOS or FOTOS_VOCAB):
        return
    def lista(titulo, datos, nota):
        filas = "".join(
            f'<li><strong>{esc(k)}</strong>: «{esc(c.get("titulo", "").removeprefix("File:"))}», de {esc(c.get("autor", "Autor desconocido"))}. '
            f'<a href="{esc(c.get("licencia_url") or c.get("fuente", ""))}">{esc(c.get("licencia", ""))}</a> · '
            f'<a href="{esc(c.get("fuente", ""))}">Ver en Wikimedia Commons</a></li>'
            for k, c in sorted(datos.items()))
        return f'<h2>{titulo} ({len(datos)})</h2><p>{nota}</p><ul class="creditos-lista">{filas}</ul>' if datos else ""
    contenido = f"""<section class="autor"><h1>Créditos de imágenes y audios</h1>
<p>Los juegos de inglés usan pronunciaciones grabadas por personas reales y fotos con licencia libre de <a href="https://commons.wikimedia.org/">Wikimedia Commons</a> y <a href="https://lingualibre.org/">Lingua Libre</a>. Gracias a cada autor. Si una palabra no tiene grabación, el juego usa la voz del navegador.</p></section>
<h2>Imágenes del sitio</h2>
<p><strong>Láminas de cuaderno de campo</strong> (portada, Estudiar, Glosario, Técnicas, Logros, cuentos y dibujos sueltos): hechas con ayuda de inteligencia artificial (Codex, de OpenAI) a partir de descripciones propias. Son ilustraciones, no sirven para identificar especies.</p>
<p><strong>Laboratorio y Juegos en 3D</strong>: modelados con código propio y calculados con <a href="https://www.blender.org/">Blender</a>.</p>
<p><strong>Raíces del pie de página</strong>: crecen con el algoritmo de colonización del espacio. <strong>Portadas de los escritos</strong>: curvas de nivel que salen del nombre de cada trabajo.</p>
<p><strong>Relieve de Zacatecas</strong>: datos de altitud de <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> (SRTM y otras fuentes públicas); límite estatal de INEGI, vía <a href="https://www.geoboundaries.org/">geoBoundaries</a>, licencia CC BY 3.0 IGO.</p>
{lista("Fotos del sitio", fotos_sitio(), "Fotos recortadas y reducidas de tamaño.")}
{lista("Pronunciaciones en inglés", AUDIOS, "Audios convertidos a MP3 por Wikimedia Commons. Se usan sin otros cambios.")}
{lista("Fotos del vocabulario", FOTOS_VOCAB, "Fotos reducidas de tamaño para los juegos.")}
<p class="creditos-juegos">Ilustraciones de los juegos: <a href="https://github.com/jdecked/twemoji">Twemoji</a>, licencia CC BY 4.0.</p>"""
    (SALIDA / "creditos.html").write_text(
        pagina("Créditos de imágenes y audios", contenido, "", "Autores y licencias de las pronunciaciones y fotos libres que usan los juegos de inglés de Raíces y Alas.", indexar=False),
        encoding="utf-8")


def script_nube():
    return f"""<script>window.RA_FIREBASE = {json.dumps(SITIO.get("firebase") or None)}; window.RA_APPCHECK = {json.dumps(SITIO.get("appcheck") or None)};</script>
<script src="nube.js?v={version('nube.js')}"></script>"""


# Materias que el panel del docente sugiere al subir un trabajo (se suman las de los trabajos del sitio).
MATERIAS_TRABAJOS = ["Biología", "Química", "Ecología y medio ambiente", "Desarrollo Sustentable", "Inglés"]


def construir_clase():
    contenido = f"""<section class="autor"><h1>Panel del docente</h1>
<p>Abre la clase de hoy, asigna la actividad, mira qué está haciendo cada alumno y proyecta la trivia o el marcador.</p></section>
<section id="panel-clase" class="juego-panel"></section>
<script>window.RA_URL = {json.dumps(SITIO['url'])}; window.RA_MATERIAS = {json.dumps(sorted({str(t['materia']) for t in cargar_trabajos()} | set(MATERIAS_TRABAJOS)), ensure_ascii=False)};</script>
<script>window.LIBRO_CAPS = {json.dumps([[c["n"], c["titulo"], c["nivel"], c["curso"]] for c in cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])], ensure_ascii=False)};</script>
<script>window.CONVERSA_SITS = {json.dumps([[x["id"], x.get("emoji", "") + " " + x["titulo"], x["nivel"], x["tema"]] for x in situaciones()[1]], ensure_ascii=False, separators=(",", ":"))}; window.CONVERSA_TEMAS = {json.dumps([[x["id"], x["emoji"] + " " + x["nombre"]] for x in situaciones()[0]], ensure_ascii=False)};</script>
{script_nube()}
<script src="puntos.js?v={version('puntos.js')}"></script>
<script src="candado.js?v={version('candado.js')}"></script>
<script src="clase.js?v={version('clase.js')}"></script>"""
    (SALIDA / "clase.html").write_text(pagina("Panel del docente", contenido, "", "Panel del docente: clase en vivo, trivia para proyectar y seguimiento del grupo.", indexar=False), encoding="utf-8")


# Lo que se puede elegir en proyectar.html (dirección, ícono, nombre, qué es).
PROYECTAR = [
    ("index.html", "🏠", "Portada", "El sitio completo, desde el inicio"),
    ("estudiar.html", "🧠", "Estudiar", "Las clases del libro de inglés"),
    ("estudiar/gramatica.html", "📐", "Guía de gramática", "Temas de A1 a C2 con ejemplos"),
    ("juegos.html", "🎮", "Juegos", "Para jugar con todo el grupo"),
    ("situaciones.html", "🗣️", "Situaciones en inglés", "Diálogos de la vida real"),
    ("cuentos.html", "📖", "Cuentos en inglés", "El grupo elige qué pasa"),
    ("laboratorio.html", "🧪", "Laboratorio", "Los seis experimentos"),
    ("glosario.html", "🔤", "Glosario", "Palabras de ciencia explicadas"),
    ("material.html", "📚", "Material", "Libros, apuntes y guías"),
    ("trabajos.html", "📰", "Trabajos", "Escritos, carteles y proyectos"),
    ("convocatorias.html", "📣", "Convocatorias", "Concursos, ferias y becas"),
    ("orientacion.html", "🧭", "Orientación", "Test y carreras"),
]


def construir_proyectar():
    """Proyectar el sitio en el salón: proyectar.js lo muestra en un marco y proyecta-dentro.js lo aísla de los datos del docente."""
    contenido = f"""<section class="autor"><h1>Proyectar la página</h1>
<p>Muestra el sitio en el proyector o la televisión del salón sin enseñar datos tuyos ni de tus alumnos. Elige dónde empezar; después puedes ir a cualquier sección desde el menú.</p></section>
<section id="proyectar" class="juego-panel"></section>
<script>window.RA_PROY_SECCIONES = {json.dumps(PROYECTAR, ensure_ascii=False)};</script>
<script src="candado.js?v={version('candado.js')}"></script>
<script src="proyectar.js?v={version('proyectar.js')}"></script>"""
    (SALIDA / "proyectar.html").write_text(pagina("Proyectar la página", contenido, "", "Muestra Raíces y Alas en el proyector del salón sin enseñar datos personales.", indexar=False), encoding="utf-8")


SCRIPT_ORIENTACION = """<script>
(function () {
  var form = document.getElementById("ov-test"); if (!form) return;
  var res = document.getElementById("ov-resultado");
  var areas = JSON.parse(form.dataset.areas);
  form.addEventListener("click", function (e) {
    var b = e.target.closest(".ov-op"); if (!b) return;
    b.parentNode.querySelectorAll(".ov-op").forEach(function (x) { x.classList.toggle("activo", x === b); });
    b.closest(".ov-pregunta").dataset.valor = b.dataset.v;
    var faltan = form.querySelectorAll(".ov-pregunta:not([data-valor])").length;
    document.getElementById("ov-faltan").textContent = faltan ? "Te faltan " + faltan + " de " + form.querySelectorAll(".ov-pregunta").length + "." : "¡Listo! Ya puedes ver tu resultado.";
    document.getElementById("ov-ver").disabled = faltan > 0;
  });
  document.getElementById("ov-ver").addEventListener("click", function () {
    var puntos = {}, maximo = {};
    form.querySelectorAll(".ov-pregunta").forEach(function (p) { puntos[p.dataset.area] = (puntos[p.dataset.area] || 0) + Number(p.dataset.valor || 0); maximo[p.dataset.area] = (maximo[p.dataset.area] || 0) + 2; });
    var orden = areas.slice().sort(function (a, b) { return (puntos[b.id] || 0) - (puntos[a.id] || 0); });
    var top = orden.filter(function (a, i) { return i < 2 || (i === 2 && (puntos[a.id] || 0) >= maximo[a.id] * 0.6); }).filter(function (a) { return puntos[a.id] > 0; });
    if (!top.length) { res.innerHTML = "<p>Parece que nada te llamó la atención todavía. No pasa nada: lee las carreras de abajo y vuelve a intentarlo otro día.</p>"; res.hidden = false; return; }
    res.innerHTML = "<h3>Tus áreas con más puntos</h3>" + top.map(function (a) {
      return '<div class="ov-area-res"><span class="ov-emoji">' + a.emoji + '</span><div><strong>' + a.nombre + '</strong> · ' + puntos[a.id] + ' de ' + maximo[a.id] + ' puntos<p>' + a.descripcion + '</p><button type="button" class="accion" data-area="' + a.id + '">Ver sus carreras</button></div></div>';
    }).join("") + '<p class="nota-reco">El test es una guía para empezar a buscar, no una respuesta final. Platica tus resultados con tu familia y con tus profes.</p>';
    res.hidden = false;
    try { localStorage.setItem("ra-orientacion", JSON.stringify({ a: top.map(function (a) { return a.id; }), d: Date.now() })); } catch (e) {}
    res.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  res.addEventListener("click", function (e) { var b = e.target.closest("[data-area]"); if (!b) return; filtra(b.dataset.area); document.getElementById("carreras").scrollIntoView({ behavior: "smooth" }); });
  var chips = document.querySelectorAll("#ov-filtro .chip");
  function filtra(area) {
    chips.forEach(function (c) { c.classList.toggle("activo", c.dataset.f === area); });
    document.querySelectorAll(".ov-carrera").forEach(function (c) { c.hidden = area !== "todas" && c.dataset.area !== area; });
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { filtra(c.dataset.f); }); });
  var cajaAreas = document.getElementById("ov-areas");
  if (cajaAreas) cajaAreas.addEventListener("click", function (e) { var b = e.target.closest("button[data-area]"); if (!b) return; filtra(b.dataset.area); cajaAreas.querySelectorAll("button").forEach(function (x) { x.classList.toggle("activo", x === b); }); document.getElementById("ov-filtro").scrollIntoView({ behavior: "smooth", block: "start" }); });
})();
</script>"""


def construir_orientacion(datos):
    areas = datos.get("areas", [])
    nombre_area = {a["id"]: a for a in areas}
    unis = {u["id"]: u for u in datos.get("universidades", [])}
    opciones_ov = "".join(f'<button type="button" class="ov-op" data-v="{v}">{t}</button>' for v, t in ((2, "Me encanta"), (1, "Más o menos"), (0, "No mucho")))
    preguntas = "".join(
        f'<div class="ov-pregunta" data-area="{esc(p["area"])}"><p><span class="ov-num">{i}</span>{esc(p["texto"])}</p><div class="ov-ops">{opciones_ov}</div></div>'
        for i, p in enumerate(datos.get("test", []), 1))
    chips = '<button type="button" class="chip activo" data-f="todas">Todas</button>' + "".join(
        f'<button type="button" class="chip" data-f="{esc(a["id"])}">{a["emoji"]} {esc(a["nombre"])}</button>' for a in areas)
    tarjetas = []
    for c in datos.get("carreras", []):
        a = nombre_area.get(c["area"], {"nombre": "", "emoji": ""})
        donde = ", ".join(f'<a href="#u-{esc(u)}">{esc(unis[u]["nombre"].split(" (")[0])}</a>' for u in c.get("donde", []) if u in unis)
        tarjetas.append(f"""<details class="ov-carrera" data-area="{esc(c['area'])}">
  <summary><span class="ov-emoji">{c.get('emoji', '')}</span><span><strong>{esc(c['nombre'])}</strong><span class="ov-area">{esc(a['nombre'])}</span></span></summary>
  <dl>
    <dt>¿Qué se estudia?</dt><dd>{esc(c['que'])}</dd>
    <dt>Materias de prepa que ayudan</dt><dd>{esc(c['materias'])}</dd>
    <dt>¿Dónde se trabaja?</dt><dd>{esc(c['trabajo'])}</dd>
    <dt>¿Dónde estudiarla en Zacatecas?</dt><dd>{donde}</dd>
  </dl>
</details>""")
    lista_unis = []
    for u in datos.get("universidades", []):
        enlace = f'<a class="accion" href="{esc(u["enlace"])}" target="_blank" rel="noopener">Sitio oficial</a>' if u.get("enlace") else ""
        lista_unis.append(f"""<article class="ov-uni" id="u-{esc(u['id'])}">
  <h3>{esc(u['nombre'])}</h3>
  <p class="conv-organiza">📍 {esc(u.get('donde', ''))}</p>
  <p>{esc(u.get('ofrece', ''))}</p>
  <p class="ov-admision"><strong>Admisión:</strong> {esc(u.get('admision', ''))}</p>
  {enlace}
</article>""")
    pasos = "".join(f'<li><strong>{esc(p["titulo"])}</strong><span>{esc(p["texto"])}</span></li>' for p in datos.get("pasos", []))
    testimonios = datos.get("testimonios") or []
    if testimonios:
        tes = '<div class="ov-testimonios">' + "".join(
            f'<blockquote class="ov-testimonio"><p>{esc(t["texto"])}</p><footer>{esc(t.get("nombre", "Exalumno"))} · {esc(t.get("carrera", ""))}{(" · " + esc(t["escuela"])) if t.get("escuela") else ""}</footer></blockquote>'
            for t in testimonios) + "</div>"
    else:
        tes = '<div class="ov-pronto"><span class="ov-emoji">🎓</span><div><strong>Muy pronto</strong><p>Aquí vas a leer a exalumnos que ya están en la universidad: qué estudian, qué les costó trabajo y qué consejo te darían. ¿Eres exalumno y quieres participar? Cuéntale a tu docente.</p></div></div>'
    contenido = f"""<section class="autor">
  <h1>Orientación vocacional</h1>
  <p>¿No sabes qué estudiar después de la prepa? Haz el test, conoce las carreras y revisa dónde puedes estudiarlas en Zacatecas y cuándo abren sus convocatorias.</p>
  <div class="chips ov-saltos"><a class="chip" href="#test">🧭 Test</a><a class="chip" href="#carreras">📚 Carreras</a><a class="chip" href="#universidades">🏫 Universidades</a><a class="chip" href="#pasos">🗓️ Pasos de admisión</a><a class="chip" href="#testimonios">🎓 Testimonios</a></div>
</section>
<section id="test" class="ov-caja">
  <h2>🧭 ¿Qué me late?</h2>
  <p class="nota-reco">Responde las {len(datos.get('test', []))} frases con lo primero que pienses. Te toma unos 5 minutos. No hay respuestas buenas ni malas, y nadie más ve tus resultados.</p>
  <div id="ov-test" data-areas="{esc(json.dumps(areas, ensure_ascii=False))}">{preguntas}</div>
  <p id="ov-faltan" class="nota-reco">Te faltan {len(datos.get('test', []))} de {len(datos.get('test', []))}.</p>
  <button type="button" id="ov-ver" class="boton" disabled>Ver mi resultado</button>
  <div id="ov-resultado" class="ov-resultado" hidden></div>
</section>
<section id="carreras">
  <h2>📚 Carreras explicadas</h2>
  <p class="nota-reco">Elige un área para ver sus carreras y toca una carrera para ver qué se estudia, qué materias de prepa ayudan y dónde se trabaja.</p>
  {areas_orientacion(areas)}
  <div class="chips" id="ov-filtro">{chips}</div>
  <div class="ov-carreras">{''.join(tarjetas)}</div>
</section>
<section id="universidades">
  <h2>🏫 ¿Dónde estudiar en Zacatecas?</h2>
  <p class="nota-reco">Escuelas públicas del estado. Las fechas cambian cada año: confírmalas siempre en el sitio oficial. Becas y concursos están en <a href="convocatorias.html">Convocatorias</a>.</p>
  <div class="ov-unis">{''.join(lista_unis)}</div>
</section>
<section id="pasos" class="ov-caja">
  <h2>🗓️ Pasos para entrar a la universidad</h2>
  <ol class="ov-pasos">{pasos}</ol>
</section>
<section id="testimonios">
  <h2>🎓 Testimonios de exalumnos</h2>
  {tes}
</section>
{SCRIPT_ORIENTACION}"""
    (SALIDA / "orientacion.html").write_text(
        pagina("Orientación vocacional", contenido, "", "Test vocacional, carreras explicadas, universidades de Zacatecas y pasos de admisión para alumnos de preparatoria."),
        encoding="utf-8")


def orientacion_inicio():
    c = foto("banner-orientacion")
    img = img_html("fotos/" + c["archivo"], "", 'alt="" loading="lazy" decoding="async"', "(max-width: 700px) 100vw, 420px") if c else ""
    return f"""<section class="ov-inicio">
  <span class="ov-img">{img}</span>
  <div><p class="conv-tema">Orientación vocacional</p><h2>¿Qué vas a estudiar después de la prepa?</h2>
  <p>Haz un test de 30 frases, conoce 16 carreras y revisa dónde estudiarlas en Zacatecas.</p></div>
  <a class="boton" href="orientacion.html">Hacer el test</a>
</section>"""


def laboratorio_inicio():
    n = len(cargar_yaml('laboratorio.yaml', {}).get("experimentos", []))
    if not n:
        return ""
    return f"""<section class="ov-inicio lab-inicio">
  <span class="ov-img">{visual_html("lab-cabecera", "", 'alt="" loading="lazy" decoding="async"', "(max-width: 700px) 100vw, 420px")}</span>
  <div><p class="conv-tema">Laboratorio virtual</p><h2>Experimenta sin peligro</h2>
  <p>{n} experimentos: mezcla sustancias, calienta gases hasta que revienten, mide el pH y mira de qué color arde cada metal.</p></div>
  <a class="boton" href="laboratorio.html">Entrar al laboratorio</a>
</section>"""


def glosario_inicio():
    n = len(cargar_yaml('glosario.yaml', {}).get("terminos", []))
    if not n:
        return ""
    return f"""<section class="ov-inicio glo-inicio">
  <span class="ov-img ov-lamina">{visual_html("glosario", "", 'alt="" loading="lazy" decoding="async"', "(max-width: 700px) 100vw, 420px")}</span>
  <div><p class="conv-tema">Glosario científico</p><h2>¿No entendiste una palabra?</h2>
  <p>{n} términos de Química, Biología y Desarrollo Sustentable, explicados con ejemplos.</p>
  <form class="glo-mini" action="glosario.html" role="search"><input name="q" type="search" placeholder="Ej. pH, mitosis, huella hídrica" aria-label="Buscar en el glosario"><button class="boton" type="submit">Buscar</button></form></div>
</section>"""


SCRIPT_GLOSARIO = """<script>
(function () {
  var n = function (t) { return (t || "").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, ""); };
  var q = document.getElementById("glo-q"), info = document.getElementById("glo-info");
  var items = [].slice.call(document.querySelectorAll(".glo-termino"));
  var grupos = [].slice.call(document.querySelectorAll(".glo-letra"));
  var materia = "todas";
  items.forEach(function (it) { it._b = n(it.textContent); it._t = n(it.querySelector("h3").textContent); });
  function filtra(inicio) {
    var palabras = n(q.value).split(/\\s+/).filter(Boolean), vistos = 0;
    items.forEach(function (it) {
      var ok = (materia === "todas" || it.dataset.m === materia) && palabras.every(function (p) { return it._b.indexOf(p) >= 0; });
      it.hidden = !ok; if (ok) vistos++;
    });
    grupos.forEach(function (g) { g.hidden = !g.querySelector(".glo-termino:not([hidden])"); });
    document.getElementById("glo-vacio").hidden = vistos > 0;
    info.textContent = vistos + (vistos === 1 ? " término" : " términos");
    if (inicio === true) return;
    if (palabras.length || materia !== "todas") history.replaceState(null, "", "?" + (q.value ? "q=" + encodeURIComponent(q.value) : "") + (materia !== "todas" ? (q.value ? "&" : "") + "m=" + materia : ""));
    else history.replaceState(null, "", location.pathname);
  }
  q.addEventListener("input", filtra);
  q.form.addEventListener("submit", function (e) { e.preventDefault(); q.blur(); });
  document.querySelectorAll("#glo-materias .chip").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#glo-materias .chip").forEach(function (x) { x.classList.toggle("activo", x === b); });
      materia = b.dataset.f; filtra();
    });
  });
  document.querySelectorAll(".glo-ver a, .glo-abc a").forEach(function (a) {
    a.addEventListener("click", function () {
      if (q.value || materia !== "todas") { q.value = ""; materia = "todas"; document.querySelectorAll("#glo-materias .chip").forEach(function (x) { x.classList.toggle("activo", x.dataset.f === "todas"); }); filtra(); }
    });
  });
  // Término del día: cambia solo cada día (hora de México).
  var dia = Math.floor((Date.now() - 216e5) / 864e5), t = items[(dia * 37) % items.length];
  if (t) {
    var c = document.getElementById("glo-dia");
    c.querySelector("strong").textContent = t.querySelector("h3").textContent;
    c.querySelector("p").textContent = t.querySelector(".glo-def").textContent;
    c.querySelector("a").href = "#" + t.id; c.hidden = false;
  }
  var p = new URLSearchParams(location.search);
  if (p.get("q")) q.value = p.get("q");
  var m = p.get("m");
  if (m) { var b = document.querySelector('#glo-materias .chip[data-f="' + m + '"]'); if (b) b.click(); }
  filtra(true);
  var arriba = document.getElementById("glo-arriba");
  addEventListener("scroll", function () { arriba.hidden = scrollY < 600; }, { passive: true });
  arriba.addEventListener("click", function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); setTimeout(function () { q.focus(); }, 400); });
  document.querySelectorAll(".glo-copiar").forEach(function (b) {
    b.addEventListener("click", function () {
      var url = location.origin + location.pathname + "#" + b.closest(".glo-termino").id;
      if (navigator.share) navigator.share({ title: b.closest(".glo-termino").querySelector("h3").textContent, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { b.textContent = "✓ Enlace copiado"; setTimeout(function () { b.textContent = "🔗 Compartir"; }, 1800); });
    });
  });
})();
</script>"""


def orden_glosario(t):
    return unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()


def construir_glosario(datos):
    materias = {m["id"]: m for m in datos.get("materias", [])}
    terminos = sorted(datos.get("terminos", []), key=lambda t: orden_glosario(t["termino"]))
    if not terminos:
        return
    ids = {t["termino"]: slug(t["termino"]) for t in terminos}
    grupos = {}
    for t in terminos:
        letra = orden_glosario(t["termino"])[0].upper()
        grupos.setdefault(letra if letra.isalpha() else "#", []).append(t)
    abc = "".join(f'<a href="#letra-{l}">{l}</a>' for l in grupos)
    chips = '<button type="button" class="chip activo" data-f="todas">Todas</button>' + "".join(
        f'<button type="button" class="chip" data-f="{esc(m["id"])}">{m["emoji"]} {esc(m["nombre"])}</button>' for m in materias.values())
    bloques = []
    for letra, lista in grupos.items():
        tarjetas = []
        for t in lista:
            m = materias.get(t["materia"], {"nombre": "", "emoji": "", "id": t["materia"]})
            ejemplo = f'<p class="glo-ej"><strong>Ejemplo:</strong> {esc(t["ejemplo"])}</p>' if t.get("ejemplo") else ""
            ver = "".join(f'<a href="#{ids[v]}">{esc(v)}</a>' for v in t.get("ver", []) if v in ids)
            ver = f'<p class="glo-ver"><span>Ver también:</span> {ver}</p>' if ver else ""
            tarjetas.append(f"""<article class="glo-termino glo-{esc(m['id'])}" id="{ids[t['termino']]}" data-m="{esc(t['materia'])}">
  <h3>{esc(t['termino'])}</h3>
  <span class="glo-materia">{m['emoji']} {esc(m['nombre'])}</span>
  <p class="glo-def">{esc(t['definicion'])}</p>
  {ejemplo}{ver}
  <button type="button" class="glo-copiar">🔗 Compartir</button>
</article>""")
        bloques.append(f'<section class="glo-letra" id="letra-{letra}"><h2>{letra}</h2><div class="glo-lista">{"".join(tarjetas)}</div></section>')
    cuenta = ", ".join(f"{sum(1 for t in terminos if t['materia'] == k)} de {m['nombre']}" for k, m in materias.items())
    contenido = f"""<section class="autor">
  <h1>Glosario científico</h1>
  <p>Las palabras que más usamos en clase, explicadas en corto y con ejemplos: {len(terminos)} términos ({cuenta}).</p>
</section>
<div class="glo-buscador">
  <form class="buscador" role="search"><input id="glo-q" type="search" placeholder="Escribe una palabra: átomo, mitosis, pH…" autocomplete="off" aria-label="Buscar en el glosario"></form>
  <div class="chips" id="glo-materias">{chips}</div>
  <nav class="glo-abc" aria-label="Ir a la letra">{abc}</nav>
  <p class="nota-reco" id="glo-info">{len(terminos)} términos</p>
</div>
<aside class="glo-dia" id="glo-dia" hidden><span class="conv-tema">Término del día</span><strong></strong><p></p><a href="#">Ver completo</a></aside>
<p id="glo-vacio" class="ov-pronto" hidden>No encontré esa palabra. Prueba con otra o revisa cómo la escribiste. Si crees que debería estar, pídesela a tu docente.</p>
{''.join(bloques)}
<a class="glo-arriba" href="#glo-q" id="glo-arriba" hidden>🔍 Buscar</a>
{SCRIPT_GLOSARIO}"""
    datos_ld = [{
        "@context": "https://schema.org",
        "@type": "DefinedTermSet",
        "name": f"Glosario científico de {SITIO['nombre']}",
        "inLanguage": "es-MX",
        "url": f"{SITIO['url']}/glosario.html",
        "hasDefinedTerm": [{"@type": "DefinedTerm", "name": t["termino"], "description": t["definicion"],
                            "url": f"{SITIO['url']}/glosario.html#{ids[t['termino']]}"} for t in terminos],
    }]
    (SALIDA / "glosario.html").write_text(
        pagina("Glosario científico", contenido, "", f"Glosario de {len(terminos)} términos de Química, Biología y Desarrollo Sustentable explicados con ejemplos, para buscar desde el celular.", datos=datos_ld),
        encoding="utf-8")


def construir_estudiar(datos):
    """Sección «Estudiar»: el alumno elige materia, cómo quiere estudiar y qué se le dificulta, y el material
    se adapta a él (estaticos/estudiar.js). Las clases en partes cortas van en estudiar/<slug>.html."""
    materias = datos.get("materias", [])
    nombres = {m["id"]: m["nombre"] for m in materias}
    nombres["general"] = "Para todas las materias"
    lecciones = datos.get("lecciones") or []
    leidos_js = {}
    for l in lecciones:
        leidos_js[l["slug"]] = len(l.get("partes", []))
    css = f'<link rel="stylesheet" href="{{base}}estudiar.css?v={version("estudiar.css")}">'
    js = (f'<script src="{{base}}voz.js?v={version("voz.js")}" defer></script><script src="{{base}}porque.js?v={version("porque.js")}" defer></script>'
          f'<script src="{{base}}estudiar.js?v={version("estudiar.js")}" defer></script>')
    datos_js = {
        "materias": [{"id": m["id"], "nombre": m["nombre"], "activa": bool(m.get("activa"))} for m in materias],
        "dificultades": [{"id": d["id"], "texto": d["texto"], "ayuda": d.get("ayuda", ""), "ajustes": d.get("ajustes") or {}, "recomienda": d.get("recomienda") or []} for d in datos.get("dificultades", [])],
        "modos": [{"id": m["id"], "nombre": m["nombre"]} for m in datos.get("modos", [])],
        "lecciones": leidos_js,
        "sentidos": sentidos_ingles(),
    }
    script_datos = "<script>window.ESTUDIO=" + json.dumps(datos_js, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";</script>"

    # --- Materias ---
    chips_m = []
    for m in materias:
        if m.get("activa"):
            chips_m.append(f'<button type="button" class="es-materia" data-materia="{esc(m["id"])}" aria-pressed="false"><span class="es-emoji" aria-hidden="true">{m.get("emoji", "")}</span><strong>{esc(m["nombre"])}</strong><small>{esc(m.get("texto", ""))}</small></button>')
        else:
            chips_m.append(f'<div class="es-materia es-pronto" aria-disabled="true"><span class="es-emoji" aria-hidden="true">{m.get("emoji", "")}</span><strong>{esc(m["nombre"])}</strong><small>{esc(m.get("texto", ""))}</small><span class="es-etq-pronto">Próximamente</span></div>')

    # --- Dificultades ---
    casillas = "".join(
        f'<label class="es-casilla"><input type="checkbox" name="dif" value="{esc(d["id"])}"><span class="es-emoji" aria-hidden="true">{d.get("emoji", "")}</span><span>{esc(d["texto"])}</span></label>'
        for d in datos.get("dificultades", []))

    # --- Lecciones (tarjetas) ---
    def tarjeta_leccion(l, base):
        n = len(l.get("partes", []))
        return (f'<a class="es-leccion" href="{base}estudiar/{esc(l["slug"])}.html" data-slug="{esc(l["slug"])}" data-materia="{esc(l.get("materia", "general"))}">'
                f'<span class="es-leccion-materia">{esc(nombres.get(l.get("materia", "general"), ""))}</span>'
                f'<strong>{esc(l["titulo"])}</strong><small>{esc(l.get("descripcion", ""))}</small>'
                f'<span class="es-mini-barra" aria-hidden="true"><span style="width:0%"></span></span>'
                f'<span class="es-leccion-avance">{n} partes cortas</span></a>')

    def lista_lecciones(materia, base):
        propias = [l for l in lecciones if l.get("materia") == materia]
        if propias and any(l.get("capitulo") for l in propias):
            # Con muchos capítulos, se agrupan por curso y nivel del libro (Inglés I · A1...) en bloques que se abren.
            libro_caps = {c["n"]: c for c in cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])}
            grupos = {}
            for l in propias:
                c = libro_caps.get(l.get("capitulo"), {})
                curso = re.sub(r"\s*\(ampliación\)", "", c.get("curso", "")) or "Otras clases"
                clave = f'{curso} · {c["nivel"]}' if c.get("nivel") else curso
                grupos.setdefault(clave, []).append(l)
            bloques = []
            for i, (clave, ls) in enumerate(grupos.items()):
                caps = [l["capitulo"] for l in ls if l.get("capitulo")]
                rango = f'capítulos {min(caps)} a {max(caps)}' if len(caps) > 1 else (f'capítulo {caps[0]}' if caps else f'{len(ls)} clases')
                bloques.append(f'<details class="es-grupo"{" open" if i == 0 else ""}><summary><strong>{esc(clave)}</strong> <small>{rango}</small></summary>'
                               f'<div class="es-grupo-lista">{"".join(tarjeta_leccion(l, base) for l in ls)}</div></details>')
            return "".join(bloques)
        if propias:
            return "".join(tarjeta_leccion(l, base) for l in propias)
        return f'<p class="es-vacio">Muy pronto vas a encontrar aquí las clases de {esc(nombres.get(materia, ""))} en partes cortas.</p>'

    # --- Modos con sus recursos por materia ---
    botones_modo, paneles = [], []
    for m in datos.get("modos", []):
        botones_modo.append(f'<button type="button" class="es-modo" role="tab" id="tab-{m["id"]}" aria-controls="modo-{m["id"]}" aria-selected="false" data-modo="{m["id"]}"><span class="es-emoji" aria-hidden="true">{m["emoji"]}</span><strong>{esc(m["nombre"])}</strong><span class="es-reco" hidden>Recomendado para ti</span></button>')
        bloques = []
        for mat in materias:
            if not mat.get("activa"):
                continue
            items = []
            for r in (m.get("recursos") or {}).get(mat["id"], []):
                extra = ' data-ingles="1"' if r.get("juego_ingles") else ""
                items.append(f'<a class="es-recurso" href="{esc(r["enlace"])}"{extra}><strong>{esc(r["titulo"])}</strong><small>{esc(r.get("texto", ""))}</small><span aria-hidden="true">→</span></a>')
            if m["id"] == "lectura":
                items.insert(0, f'<div class="es-lecciones">{lista_lecciones(mat["id"], "")}</div>')
            if not items:
                items.append('<p class="es-vacio">Muy pronto habrá material aquí.</p>')
            bloques.append(f'<div class="es-recursos" data-materia="{esc(mat["id"])}">{"".join(items)}</div>')
        paneles.append(f'<div class="es-panel" role="tabpanel" id="modo-{m["id"]}" aria-labelledby="tab-{m["id"]}" data-modo="{m["id"]}" hidden><p class="nota-reco">{esc(m.get("texto", ""))}</p>{"".join(bloques)}</div>')

    generales = [l for l in lecciones if l.get("materia") == "general"]
    guia = "".join(tarjeta_leccion(l, "") for l in generales)

    contenido = f"""{css}<section class="autor es-cabeza">
  <h1>Estudiar</h1>
  <p>Aquí estudias a tu manera. Elige la materia, dinos qué se te dificulta y escoge cómo quieres aprender: escuchando, leyendo, con actividades, jugando o con cuestionarios. El material se acomoda a ti.</p>
  <div class="es-herramientas">
    <button type="button" class="es-boton-facil" data-facil aria-pressed="false">🔤 Lectura fácil</button>
  </div>
  <a class="es-recurso es-tecnicas" href="{{base}}tecnicas.html"><strong>💡 Técnicas de estudio</strong><small>Descubre tu forma de estudiar y aprende técnicas que te ayudan a recordar más.</small><span aria-hidden="true">→</span></a>
  <a class="es-recurso es-tecnicas" href="{{base}}estudiar/ruta.html"><strong>🧭 Rutas de Inglés</strong><small>Un camino por tema: qué ya sabes, clase, práctica con pistas, cierre y repaso.</small><span aria-hidden="true">→</span></a>
  {('<div class="es-guia">' + guia + '</div>') if guia else ''}
</section>
<section class="es-paso" id="materia">
  <h2><span class="es-num">1</span> Elige tu materia</h2>
  <div class="es-materias">{"".join(chips_m)}</div>
</section>
<section class="es-paso" id="dificultades">
  <h2><span class="es-num">2</span> ¿Qué se te dificulta?</h2>
  <p class="nota-reco">Marca todas las que te pasen. Nadie más lo ve: se guarda solo en este celular.</p>
  <fieldset class="es-casillas"><legend class="solo-lectores">Lo que se me dificulta</legend>{casillas}</fieldset>
  <div class="es-plan" id="es-plan" aria-live="polite" hidden></div>
</section>
<section class="es-paso" id="como">
  <h2><span class="es-num">3</span> ¿Cómo quieres estudiar?</h2>
  <p class="nota-reco" id="es-sin-materia">Primero elige una materia.</p>
  <div class="es-modos" role="tablist" aria-label="Formas de estudiar">{"".join(botones_modo)}</div>
  {"".join(paneles)}
</section>
{script_datos}{js}"""
    (SALIDA / "estudiar.html").write_text(
        pagina("Estudiar", contenido.replace("{base}", ""), "", "Estudia a tu manera: elige materia, marca qué se te dificulta y aprende escuchando, leyendo, con actividades, juegos o cuestionarios."),
        encoding="utf-8")

    # --- Cada clase en partes cortas ---
    (SALIDA / "estudiar").mkdir(exist_ok=True)
    libro = {c["n"]: c for c in cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])}

    def revuelve_opciones(cap, i):
        # En el libro la respuesta casi siempre es la b. Se cambia de lugar para que en cada capítulo
        # las correctas queden repartidas entre a, b, c y d (2 o 3 de cada una). El orden es fijo
        # (sale del número de capítulo) y es el mismo en la página y en el PDF (leccion_tex.py).
        qs = libro[cap]["preguntas"]
        lugares = [j % 4 for j in range(len(qs))]
        azar = random.Random(f"cap-{cap}")
        azar.shuffle(lugares)
        while any(lugares[j] == lugares[j + 1] == lugares[j + 2] for j in range(len(lugares) - 2)):
            azar.shuffle(lugares)  # que no salga la misma letra tres veces seguidas
        texto, opciones, correcta = qs[i][0], list(qs[i][1]), qs[i][2]
        destino = lugares[i] % len(opciones)
        opciones[correcta], opciones[destino] = opciones[destino], opciones[correcta]
        return opciones, destino

    def pregunta_html(q, cap):
        # {libro: i} toma la pregunta i del capítulo del libro (contenido/libro-ingles.yaml).
        if "libro" in q:
            p = libro[cap]["preguntas"][q["libro"]]
            ops, c = revuelve_opciones(cap, q["libro"])
            q = {"p": p[0], "opciones": ops, "correcta": c, "explica": p[3]}
        ops = "".join(f'<button type="button" class="es-op" data-i="{j}">{esc(o)}</button>' for j, o in enumerate(q["opciones"]))
        return (f'<div class="es-op-caja" data-correcta="{int(q["correcta"])}"><p><strong>{esc(q["p"])}</strong></p><div class="es-ops">{ops}</div>'
                f'<p class="es-explica" hidden>{esc(q.get("explica", ""))}</p></div>')

    for l in lecciones:
        cap = l.get("capitulo")
        partes = l.get("partes", [])
        total = len(partes)
        secciones = []
        for i, p in enumerate(partes):
            en = p.get("idioma") == "en"
            lang = ' lang="en"' if en else ""
            trad = f'<details class="es-traduccion"><summary>Ver en español</summary><p>{esc(p["traduccion"])}</p></details>' if p.get("traduccion") else ""
            preg = ""
            if p.get("pregunta"):
                preg = f'<div class="es-pregunta" hidden><p class="es-pregunta-titulo">Para recordarlo mejor</p>{pregunta_html(p["pregunta"], cap)}</div>'
            ejemplos = ""
            if p.get("ejemplos"):
                ejemplos = '<ul class="es-ejemplos">' + "".join(
                    f'<li><button type="button" class="es-di no-leer" data-t="{esc(e[0])}" aria-label="Escuchar: {esc(e[0])}">🔊</button>'
                    f'<span class="es-en" lang="en">{esc(e[0])}</span><span class="es-trad">{esc(e[1]) if len(e) > 1 else ""}</span></li>'
                    for e in p["ejemplos"]) + "</ul>"
            secciones.append(f"""<section class="es-parte" id="parte-{i + 1}" data-i="{i}"{' data-idioma="en"' if en else ''}>
  <p class="es-parte-num">Parte {i + 1} de {total}</p>
  <h2{lang}>{esc(p['titulo'])}</h2>
  <div class="es-texto"{lang}>{md_a_html(p.get('texto', ''))}</div>
  {ejemplos}{trad}
  <div class="es-acciones">
    <button type="button" class="es-escuchar no-leer" aria-pressed="false">🔊 Escuchar</button>
    <button type="button" class="es-leido no-leer" aria-pressed="false">☐ Ya lo leí</button>
  </div>
  {preg}
  <div class="es-navega no-leer" hidden><button type="button" class="boton-claro es-ant">← Anterior</button><button type="button" class="boton es-sig">Siguiente parte →</button></div>
</section>""")
        ideas = "".join(f"<li>{esc(x)}</li>" for x in l.get("ideas", []))
        resumen = f'<details class="es-resumen" id="es-resumen"><summary>📌 Resumen: lo más importante</summary><ul>{ideas}</ul></details>' if ideas else ""
        final = ""
        if cap and cap in libro:
            preguntas = "".join(pregunta_html({"libro": i}, cap) for i in range(len(libro[cap].get("preguntas", []))))
            final += f"""<section class="es-prueba no-leer" id="es-prueba">
  <h2>✅ Prueba de práctica</h2>
  <p class="es-sin-presion">Sin reloj y sin calificación: es solo para que veas qué ya sabes. Contesta con calma; al final ves cuántas llevas bien.</p>
  <div class="es-prueba-preguntas">{preguntas}</div>
  <p class="es-prueba-total" aria-live="polite"></p>
</section>"""
            juegos_cap = [("memorama", "🃏", "Memorama"), ("dictado", "🎧", "Dictado"), ("escribe", "✍️", "Escribe en inglés"), ("vof", "⚡", "Verdadero o falso"), ("palabra", "🔤", "Palabra secreta"), ("ordena", "🧩", "Ordena la oración")]
            enlaces = f'<a class="es-recurso" href="ruta.html#cap-{cap}"><strong>🧭 Ruta de este tema</strong><small>Práctica con pistas, prueba de cierre y repaso</small><span aria-hidden="true">→</span></a>'
            enlaces += f'<a class="es-recurso" href="tarjetas.html#cap-{cap}"><strong>🃏 Tarjetas de repaso</strong><small>Vocabulario, verbos y frases de este capítulo, con audio</small><span aria-hidden="true">→</span></a>'
            enlaces += "".join(f'<a class="es-recurso" href="gramatica.html#{esc(t["id"])}"><strong>📘 {esc(t["titulo"])}</strong><small>Guía de gramática</small><span aria-hidden="true">→</span></a>'
                               for t in cargar_yaml("gramatica-ingles.yaml", {}).get("temas", []) if cap in t.get("caps", []))
            enlaces += "".join(f'<a class="es-recurso" href="../juegos.html#{j}" data-cap="{cap}"><strong>{e} {n}</strong><small>Con el vocabulario de este capítulo</small><span aria-hidden="true">→</span></a>' for j, e, n in juegos_cap)
            final += f"""<section class="es-practica no-leer" id="es-practica">
  <h2>🎮 Sigue practicando</h2>
  <p>Repasa con tarjetas, consulta la gramática del capítulo o juega con sus palabras y frases.</p>
  <div class="es-recursos">{enlaces}</div>
</section>"""
        if l.get("pdf"):
            final += f'<p class="es-pdf no-leer"><a class="boton-claro" href="../material/{esc(l["pdf"])}" download>📄 Descargar esta clase en PDF</a></p>'
        cuerpo = f"""{css}<article class="es-clase" data-slug="{esc(l['slug'])}" data-total="{total}">
<a class="es-volver no-leer" href="../estudiar.html">← Estudiar</a>
<p class="es-leccion-materia">{esc(nombres.get(l.get('materia', 'general'), ''))}</p>
<h1>{esc(l['titulo'])}</h1>
<div class="es-avance no-leer" role="progressbar" aria-label="Avance de la clase" aria-valuemin="0" aria-valuemax="{total}" aria-valuenow="0">
  <span class="es-avance-barra"><span></span></span><span class="es-avance-texto">0 de {total} partes</span>
</div>
<div class="es-herramientas no-leer">
  <button type="button" class="es-boton-facil" data-facil aria-pressed="false">🔤 Lectura fácil</button>
  <button type="button" class="es-boton-una" aria-pressed="false">☝️ Una parte a la vez</button>
  <button type="button" class="es-boton-enfoque" aria-pressed="false">🎯 Sin distracciones</button>
</div>
<div class="es-adaptado no-leer" id="es-adaptado" hidden></div>
{resumen}
<div class="es-partes">{''.join(secciones)}</div>
<div class="es-fin no-leer" id="es-fin" hidden><p class="es-emoji" aria-hidden="true">🎉</p><h2>¡Terminaste la clase!</h2><p>Leíste las {total} partes. {"Ahora haz la prueba de práctica de aquí abajo o sigue con la ruta del tema." if final else ""}</p><p>{f'<a class="boton" href="ruta.html#cap-{cap}">🧭 Seguir la ruta</a> ' if cap and cap in libro else ""}<a class="boton-claro" href="../estudiar.html#como">Elegir otra forma de estudiar</a></p></div>
{final}
<div class="es-pausa no-leer" id="es-pausa" role="alertdialog" aria-labelledby="es-pausa-t" hidden><div><p class="es-emoji" aria-hidden="true">🌿</p><h2 id="es-pausa-t">Toma una pausa</h2><p>Llevas un buen rato estudiando. Levántate, estírate o toma agua durante un minuto.</p><button type="button" class="boton" id="es-pausa-ok">Listo, sigo</button></div></div>
</article>
{script_datos.replace('window.ESTUDIO', 'window.ESTUDIO')}{js}"""
        (SALIDA / "estudiar" / f"{l['slug']}.html").write_text(
            pagina(l["titulo"], cuerpo.replace("{base}", "../"), "../", l.get("descripcion", "")), encoding="utf-8")



def construir_rutas(estudiar):
    """Rutas de Inglés (estudiar/ruta.html#cap-N): objetivos, diagnóstico, clase, práctica con pistas, prueba de cierre
    y repaso días después, una por capítulo del libro. Datos: contenido/rutas-ingles.yaml (objetivos), las clases, la guía
    de gramática y el banco de preguntas. Lógica en estaticos/ruta.js; las pistas y el porqué, en estaticos/porque.js."""
    objetivos = cargar_yaml("rutas-ingles.yaml", {}).get("objetivos") or {}
    libro = cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])
    clases = {l["capitulo"]: l for l in estudiar.get("lecciones") or [] if l.get("capitulo")}
    temas = cargar_yaml("gramatica-ingles.yaml", {}).get("temas") or []
    bancos = preguntas_ingles()
    if not (objetivos and bancos):
        return
    caps = []
    for c in libro:
        n = c["n"]
        if n not in objetivos or n not in clases or str(n) not in bancos:
            raise SystemExit(f"rutas-ingles.yaml: al capítulo {n} le faltan objetivos, clase o preguntas")
        curso = re.sub(r"\s*\(ampliación\)", "", c.get("curso", ""))
        caps.append({"n": n, "t": c["titulo"], "m": c.get("tema", ""), "g": f'{curso} · {c.get("nivel", "")}', "o": objetivos[n],
                     "s": clases[n]["slug"], "k": len(clases[n].get("partes", [])), "gr": [[t["id"], t["titulo"]] for t in temas if n in t.get("caps", [])],
                     "u": "../" + bancos[str(n)]})
    datos = json.dumps({"caps": caps, "sentidos": "../" + sentidos_ingles()}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    cuerpo = f"""<link rel="stylesheet" href="../estudiar.css?v={version("estudiar.css")}"><div class="rt-pagina">
<h1 class="solo-lector" id="rt-h1" hidden>Rutas de Inglés</h1>
<header id="rt-intro">
<a class="es-volver no-leer" href="../estudiar.html">← Estudiar</a>
<p class="es-leccion-materia">Inglés</p>
<h1>Rutas de Inglés</h1>
<p>Cada ruta te lleva por un tema del libro: ves qué ya sabes, lees la clase, practicas con pistas, haces una prueba de cierre y días después compruebas si lo recuerdas. Puedes parar cuando quieras; tu avance se guarda en este aparato.</p>
<details class="rt-criterio"><summary>¿Cuándo se considera que ya sé un tema?</summary><dl>
<dt>En práctica</dt><dd>Ya empezaste. Leer la clase o jugar cuenta como práctica, no como prueba de que ya lo sabes.</dd>
<dt>Cierre aprobado</dt><dd>Contestaste bien 8 de 10 preguntas nuevas, sin pistas.</dd>
<dt>Dominio estimado</dt><dd>Por lo menos 3 días después volviste a sacar 8 de 10 con otras preguntas. Es una estimación del sitio, no una calificación ni un certificado.</dd>
</dl></details>
</header>
<noscript><p>Para usar las rutas necesitas activar JavaScript. Las clases de <a href="../estudiar.html">Estudiar</a> se pueden leer sin él.</p></noscript>
<div id="rt-zona"></div>
</div><script>window.RUTAS={datos};</script><script src="../voz.js?v={version("voz.js")}" defer></script><script src="../estudiar.js?v={version("estudiar.js")}" defer></script><script src="../porque.js?v={version("porque.js")}" defer></script><script src="../ruta.js?v={version("ruta.js")}" defer></script>"""
    (SALIDA / "estudiar" / "ruta.html").write_text(
        pagina("Rutas de Inglés", cuerpo, "../", "Un camino por cada tema de inglés: diagnóstico, clase, práctica con pistas, prueba de cierre y repaso para comprobar que lo recuerdas."),
        encoding="utf-8")


def revuelve_gramatica(tid, i, opciones, correcta):
    """Cambia de lugar las opciones de la mini prueba de gramática para que la correcta no sea siempre
    la misma letra. Es fijo (sale del id del tema) e igual en la página y en el PDF (gramatica_tex.py)."""
    orden = list(range(len(opciones)))
    random.Random(f"gram-{tid}-{i}").shuffle(orden)
    return [opciones[j] for j in orden], orden.index(correcta)


def construir_estudiar_extra(estudiar):
    """Material extra de Estudiar para Inglés: guía de gramática por tema (estudiar/gramatica.html, datos en
    contenido/gramatica-ingles.yaml) y tarjetas de repaso con listas de vocabulario y audio
    (estudiar/tarjetas.html, datos del libro en contenido/libro-ingles.yaml). Lógica en estaticos/estudiar-extra.js."""
    gram = cargar_yaml("gramatica-ingles.yaml", {})
    libro = cargar_yaml("libro-ingles.yaml", {}).get("capitulos", [])
    clases = {l["capitulo"]: l for l in estudiar.get("lecciones") or [] if l.get("capitulo")}
    v_es = version("estudiar.css"); v_x = version("estudiar-extra.js")
    cabeza = (f'<link rel="stylesheet" href="../estudiar.css?v={v_es}">')
    audios = ("<script>window.AUDIOS = " + json.dumps(audios_ingles(), ensure_ascii=False, separators=(",", ":")) + ";</script>"
              f'<script src="../voz.js?v={version("voz.js")}"></script>')
    scripts = (f'{audios}<script src="../porque.js?v={version("porque.js")}" defer></script><script src="../estudiar.js?v={version("estudiar.js")}" defer></script>'
               f'<script src="../estudiar-extra.js?v={v_x}" defer></script>')
    (SALIDA / "estudiar").mkdir(exist_ok=True)

    # --- Guía de gramática ---
    temas = gram.get("temas") or []
    if temas:
        niveles = [n for n in ["A1", "A2", "B1", "B2", "C1", "C2"] if any(t["nivel"] == n for t in temas)]
        chips = '<button type="button" class="gr-nivel" data-nivel="" aria-pressed="true">Todos</button>' + "".join(
            f'<button type="button" class="gr-nivel" data-nivel="{n}" aria-pressed="false">{n}</button>' for n in niveles)
        indice = "".join(f'<li><a href="#{esc(t["id"])}"><span class="gr-etq">{esc(t["nivel"])}</span> {esc(t["titulo"])}</a></li>' for t in temas)
        arts = []
        for t in temas:
            cuando = "".join(f"<li>{esc(x)}</li>" for x in t.get("cuando", []))
            formula = "".join(f'<tr><th scope="row">{esc(f[0])}</th><td lang="en">{esc(f[1])}</td></tr>' for f in t.get("formula", []))
            ejemplos = "".join(
                f'<li><button type="button" class="es-di no-leer" data-di="{esc(e[0])}" aria-label="Escuchar: {esc(e[0])}">🔊</button>'
                f'<span class="es-en" lang="en">{esc(e[0])}</span><span class="es-trad">{esc(e[1])}</span></li>' for e in t.get("ejemplos", []))
            errores = "".join(
                f'<li><span class="gr-mal" lang="en"><span aria-label="Incorrecto">✗</span> {esc(e[0])}</span>'
                f'<span class="gr-bien" lang="en"><span aria-label="Correcto">✓</span> {esc(e[1])}</span><small>{esc(e[2])}</small></li>' for e in t.get("errores", []))
            preguntas = []
            for i, q in enumerate(t.get("preguntas", [])):
                ops, c = revuelve_gramatica(t["id"], i, list(q[1]), q[2])
                bot = "".join(f'<button type="button" class="es-op" data-i="{j}">{esc(o)}</button>' for j, o in enumerate(ops))
                preguntas.append(f'<div class="es-op-caja" data-correcta="{c}"><p><strong>{esc(q[0])}</strong></p><div class="es-ops">{bot}</div><p class="es-explica" hidden>{esc(q[3])}</p></div>')
            caps = [n for n in t.get("caps", []) if n in clases]
            enlaces = " ".join(f'<a href="{esc(clases[n]["slug"])}.html">Capítulo {n}</a>' for n in caps)
            arts.append(f"""<article class="gr-tema" id="{esc(t['id'])}" data-nivel="{esc(t['nivel'])}">
  <p class="gr-cabeza"><span class="gr-etq">{esc(t['nivel'])}</span>{(' <span class="gr-caps">Se ve en: ' + enlaces + '</span>') if enlaces else ''}</p>
  <h2>{esc(t['titulo'])}</h2>
  <p class="gr-idea">{esc(t.get('idea', ''))}</p>
  <h3>¿Cuándo se usa?</h3><ul>{cuando}</ul>
  <h3>Cómo se forma</h3><div class="gr-tabla-caja"><table class="gr-formula">{formula}</table></div>
  <h3>Ejemplos</h3><ul class="es-ejemplos">{ejemplos}</ul>
  {('<h3>Cuidado con estos errores</h3><ul class="gr-errores">' + errores + '</ul>') if errores else ''}
  <details class="gr-prueba no-leer"><summary>✅ Pruébate con 3 preguntas</summary>{''.join(preguntas)}</details>
  <p class="gr-arriba no-leer"><a href="#gr-temas">↑ Volver a los temas</a></p>
</article>""")
        pdf = gram.get("pdf")
        boton_pdf = f'<a class="boton-claro" href="../material/{esc(pdf)}" download>📄 Descargar la guía en PDF</a>' if pdf else ""
        cuerpo = f"""{cabeza}<div class="gr-pagina">
<a class="es-volver no-leer" href="../estudiar.html">← Estudiar</a>
<p class="es-leccion-materia">Inglés</p>
<h1>Guía de gramática</h1>
<p>Los {len(temas)} temas de gramática del libro, del A1 al C2, explicados en corto: para qué sirve cada uno, cómo se forma, ejemplos con audio, los errores más comunes y 3 preguntas para probarte.</p>
<div class="es-herramientas no-leer">{boton_pdf}<a class="boton-claro" href="tarjetas.html">🃏 Tarjetas de vocabulario</a></div>
<div class="gr-filtros no-leer" id="gr-temas">
  <label class="gr-buscar"><span class="solo-lectores">Buscar un tema</span><input type="search" id="gr-buscar" placeholder="Buscar: pasado, can, if, there is…" autocomplete="off"></label>
  <div class="gr-niveles" role="group" aria-label="Nivel">{chips}</div>
</div>
<ol class="gr-indice no-leer">{indice}</ol>
<p class="es-vacio" id="gr-vacio" hidden>No hay temas con esa búsqueda.</p>
{''.join(arts)}
</div>{scripts}"""
        (SALIDA / "estudiar" / "gramatica.html").write_text(
            pagina("Guía de gramática de inglés", cuerpo, "../", "Gramática de inglés del A1 al C2 por tema: cuándo se usa, cómo se forma, ejemplos con audio, errores comunes y mini prueba."),
            encoding="utf-8")

    # --- Tarjetas de repaso y listas de vocabulario ---
    if libro:
        cuad = gram.get("cuadernillos") or {}
        datos = {"caps": [{
            "n": c["n"], "t": c["titulo"], "nivel": c.get("nivel", ""), "curso": re.sub(r"\s*\(ampliación\)", "", c.get("curso", "")),
            "tema": c.get("tema", ""), "v": c.get("vocab") or [], "vb": c.get("verbos") or [],
            "o": [[o[0], o[1]] for o in c.get("oraciones") or []],
            "clase": clases[c["n"]]["slug"] if c["n"] in clases else "", "pdf": cuad.get(c["n"], ""),
        } for c in libro]}
        grupos = {}
        for c in libro:
            curso = re.sub(r"\s*\(ampliación\)", "", c.get("curso", ""))
            grupos.setdefault(f'{curso} · {c.get("nivel", "")}', []).append(c)
        opciones = "".join(f'<optgroup label="{esc(g)}">' + "".join(f'<option value="{c["n"]}">Cap. {c["n"]} · {esc(c["titulo"])}</option>' for c in cs) + "</optgroup>" for g, cs in grupos.items())
        cuerpo = f"""{cabeza}<div class="tj-pagina">
<a class="es-volver no-leer" href="../estudiar.html">← Estudiar</a>
<p class="es-leccion-materia">Inglés</p>
<h1>Tarjetas de repaso</h1>
<p>Repasa el vocabulario, los verbos y las frases de cada capítulo del libro. Mira la tarjeta, piensa la respuesta y voltéala. Si te la sabes, sale del montón; si no, vuelve a salir en un rato. También puedes ver la lista completa con audio.</p>
<noscript><p>Para usar las tarjetas necesitas activar JavaScript.</p></noscript>
<div id="tj-app" hidden>
  <label class="tj-elige"><span>Capítulo del libro</span><select id="tj-cap">{opciones}</select></label>
  <p class="tj-tema" id="tj-tema"></p>
  <div class="tj-fila" role="group" aria-label="Qué repasar">
    <button type="button" data-mazo="v" aria-pressed="true">🔤 Vocabulario <small></small></button>
    <button type="button" data-mazo="vb" aria-pressed="false">🔁 Verbos <small></small></button>
    <button type="button" data-mazo="o" aria-pressed="false">💬 Frases <small></small></button>
  </div>
  <div class="tj-fila" role="group" aria-label="Cómo ver las tarjetas">
    <button type="button" data-dir="en" aria-pressed="true">Inglés → español</button>
    <button type="button" data-dir="es" aria-pressed="false">Español → inglés</button>
  </div>
  <div class="tj-fila" role="group" aria-label="Vista">
    <button type="button" data-vista="tarjetas" aria-pressed="true">🃏 Tarjetas</button>
    <button type="button" data-vista="lista" aria-pressed="false">📋 Lista con audio</button>
  </div>
  <div class="tj-progreso" id="tj-progreso" aria-live="polite"></div>
  <div class="tj-zona" id="tj-zona" aria-live="polite"></div>
  <div class="es-herramientas no-leer">
    <a class="boton-claro" id="tj-clase" href="../estudiar.html">📖 Leer la clase del capítulo</a>
    <a class="boton-claro" id="tj-pdf" href="#" download hidden>📄 Cuadernillo de práctica (PDF)</a>
    <a class="boton-claro" href="gramatica.html">📘 Guía de gramática</a>
    <button type="button" class="boton-claro" id="tj-reinicia">↺ Empezar de cero este montón</button>
  </div>
</div>
</div><script>window.TARJETAS={json.dumps(datos, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")};</script>{scripts}"""
        (SALIDA / "estudiar" / "tarjetas.html").write_text(
            pagina("Tarjetas de repaso de inglés", cuerpo, "../", "Tarjetas de repaso y listas con audio del vocabulario, los verbos y las frases de los 28 capítulos del libro de inglés."),
            encoding="utf-8")
NIVELES_SITUACIONES = {"A1": "Para empezar", "A2": "Básico", "B1": "Intermedio", "B2": "Avanzado"}


def construir_situaciones():
    """Simulador «Situaciones en inglés»: 300 diálogos de la vida real en 15 temáticas, del A1 al B2, con voz del
    navegador, micrófono y opción de tocar o escribir. Datos: contenido/situaciones.yaml (temáticas y las primeras 13)
    y contenido/situaciones/<temática>.txt; cada diálogo se baja al abrirlo (docs/dialogos/<id>.json). Lógica en
    estaticos/situaciones.js (todo se guarda solo en el teléfono, en ra-situaciones)."""
    temas = situaciones()[0]
    lista = dialogos_json()[0]
    if not lista:
        return
    bloques = []
    for tema in temas:
        propias = [s for s in lista if s["tema"] == tema["id"]]
        if not propias:
            continue
        tarjetas = "".join(
            f'<a class="si-tarjeta" href="#{esc(s["id"])}" data-id="{esc(s["id"])}" data-nivel="{s["nivel"]}">'
            f'<span class="si-emoji" aria-hidden="true">{s["emoji"]}</span><strong>{esc(s["titulo"])}</strong>'
            f'<small><b>{s["nivel"]}</b> · {esc(s["lugar"])}</small>'
            f'<span class="si-logro" hidden></span></a>' for s in propias)
        bloques.append(f'<section class="si-nivel-bloque" data-tema="{tema["id"]}"><h2>{tema["emoji"]} {esc(tema["nombre"])} <small>{len(propias)}</small></h2><div class="si-grid">{tarjetas}</div></section>')
    filtros = '<button type="button" data-filtro-nivel="todos" aria-pressed="true">Todos</button>' + "".join(
        f'<button type="button" data-filtro-nivel="{n}" aria-pressed="false" title="{NIVELES_SITUACIONES[n]}">{n}</button>' for n in NIVELES_SITUACIONES if any(s["nivel"] == n for s in lista))
    opciones_tema = '<option value="">Todas las temáticas</option>' + "".join(f'<option value="{t["id"]}">{t["emoji"]} {esc(t["nombre"])}</option>' for t in temas)
    datos_js = json.dumps({"lista": lista, "temas": temas}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    contenido = f"""<link rel="stylesheet" href="situaciones.css?v={version("situaciones.css")}">
<section class="autor si-cabeza" id="si-cabeza">
  <h1>Situaciones en inglés</h1>
  <p>Practica el inglés que se usa en la vida real: {len(lista)} situaciones en {len(temas)} temáticas, como pedir comida, preguntar cómo llegar, ir al doctor o presentarte en una entrevista. La otra persona te habla en voz alta y tú respondes con tu voz, tocando una opción o escribiendo. Empieza en A1 y sube cuando te salga con 3 estrellas.</p>
  <div class="si-filtros" role="group" aria-label="Filtrar por nivel">{filtros}</div>
  <div class="si-filtros si-filtros-tema"><select id="si-tema" aria-label="Temática">{opciones_tema}</select><button type="button" id="si-azar" class="boton-claro">🎲 Una al azar</button><span id="si-cuenta" class="si-cuenta" aria-live="polite"></span></div>
</section>
<div id="si-lista">{"".join(bloques)}</div>
<section id="si-sim" class="si-sim" hidden aria-label="Simulación"></section>
<noscript><p>Para practicar necesitas activar JavaScript.</p></noscript>
<script>window.SITUACIONES={datos_js};</script>
<script src="voz.js?v={version("voz.js")}" defer></script>
<script src="situaciones.js?v={version("situaciones.js")}" defer></script>"""
    (SALIDA / "situaciones.html").write_text(
        pagina("Situaciones en inglés", contenido, "", f"Simulador de {len(lista)} situaciones reales en inglés en {len(temas)} temáticas, del nivel A1 al B2: pide comida, pregunta direcciones o preséntate en una entrevista hablando con tu voz."),
        encoding="utf-8")


NIVEL_CURSO = {"A1": "Inglés I", "A2": "Inglés II", "B1": "Inglés III", "B2": "Inglés IV", "C1": "Inglés V", "C2": "Mastery"}


def cargar_cuentos():
    """Cuentos interactivos en inglés (contenido/cuentos.yaml). Revisa que cada opción lleve a una escena que exista
    y reparte la respuesta correcta de las preguntas entre a, b, c y d (orden fijo, sale del slug)."""
    cuentos = cargar_yaml("cuentos.yaml", {}).get("cuentos", [])
    lecciones = {l["capitulo"]: l["slug"] for l in cargar_yaml("estudiar.yaml", {}).get("lecciones", []) or [] if l.get("capitulo")}
    salida = []
    for c in cuentos:
        esc_ = c["escenas"]
        for k, s in esc_.items():
            for o in s.get("opciones", []):
                if o[1] not in esc_:
                    raise SystemExit(f"cuentos.yaml: en «{c['slug']}», la opción «{o[0]}» lleva a «{o[1]}», que no existe.")
            if not s.get("opciones") and s.get("final") not in ("bueno", "regular", "sorpresa"):
                raise SystemExit(f"cuentos.yaml: la escena «{k}» de «{c['slug']}» no tiene opciones ni final.")
        azar = random.Random("cuento-" + c["slug"])
        preguntas = []
        lugares = list(range(4)); azar.shuffle(lugares)
        for i, (p, ops, bien, expl) in enumerate(c.get("preguntas", [])):
            ops = list(ops); destino = lugares[i % 4] % len(ops)
            ops[bien], ops[destino] = ops[destino], ops[bien]
            preguntas.append({"p": p, "o": ops, "c": destino, "e": expl})
        escenas = {}
        for k, s in esc_.items():
            e = {"t": s["texto"].strip(), "es": s.get("es", "").strip()}
            if s.get("opciones"):
                e["o"] = [[o[0], o[1], o[2] if len(o) > 2 else ""] for o in s["opciones"]]
            else:
                e["f"] = s["final"]; e["ti"] = s.get("titulo", "")
            escenas[k] = e
        salida.append({
            "slug": c["slug"], "titulo": c["titulo"], "titulo_es": c.get("titulo_es", ""), "nivel": c["nivel"],
            "curso": NIVEL_CURSO.get(c["nivel"], ""), "cap": c.get("capitulo"), "leccion": lecciones.get(c.get("capitulo"), ""),
            "emoji": c.get("emoji", "📖"), "resumen": c.get("resumen", ""), "vocab": c.get("vocab", []),
            "preguntas": preguntas, "inicio": next(iter(esc_)), "escenas": escenas,
            "finales": sum(1 for s in esc_.values() if not s.get("opciones")),
        })
    return salida


def construir_cuentos(cuentos):
    """Cuentos interactivos en inglés: el alumno elige qué pasa. Todo se arma en el navegador (estaticos/cuentos.js)."""
    if not cuentos:
        return
    niveles = [n for n in NIVEL_CURSO if any(c["nivel"] == n for c in cuentos)]
    chips = '<button type="button" class="cu-chip" data-nivel="" aria-pressed="true">Todos</button>' + "".join(
        f'<button type="button" class="cu-chip" data-nivel="{n}" aria-pressed="false">{n}</button>' for n in niveles)
    bloques = []
    for n in niveles:
        tarjetas = "".join(
            f'<a class="cu-tarjeta" href="#{c["slug"]}" data-slug="{c["slug"]}">'
            f'{visual_html("cuento-" + c["slug"], "", 'class="cu-img" alt="" loading="lazy" decoding="async"') if (VISUAL / ("cuento-" + c["slug"] + ".webp")).exists() else '<span class="cu-emoji" aria-hidden="true">' + c["emoji"] + '</span>'}'
            f'<span class="cu-etq">{n} · {esc(c["curso"])}</span>'
            f'<strong lang="en">{esc(c["titulo"])}</strong><em>{esc(c["titulo_es"])}</em>'
            f'<small>{esc(c["resumen"])}</small>'
            f'<span class="cu-avance" data-total="{c["finales"]}">{c["finales"]} finales por descubrir</span></a>'
            for c in cuentos if c["nivel"] == n)
        bloques.append(f'<section class="cu-bloque" data-nivel="{n}"><h2><span class="cu-nivel">{n}</span> {esc(NIVEL_CURSO[n])}</h2><div class="cu-grid">{tarjetas}</div></section>')
    datos = json.dumps(cuentos, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    palabras = {v[0].lower() for c in cuentos for v in c["vocab"]}
    audios = json.dumps({k: v for k, v in audios_ingles().items() if k in palabras}, ensure_ascii=False, separators=(",", ":"))
    contenido = f"""<link rel="stylesheet" href="cuentos.css?v={version('cuentos.css')}">
<div id="cu-inicio">
<section class="autor cu-cabeza">
  <h1>Cuentos en inglés</h1>
  <p>Historias cortas donde tú decides qué pasa. Lee en inglés, escucha cada escena, toca las palabras marcadas para ver qué significan y busca todos los finales. Hay cuentos para cada nivel, del A1 al C2, y cada uno va con un capítulo del libro de inglés.</p>
  <div class="cu-chips" role="group" aria-label="Filtrar por nivel">{chips}</div>
</section>
{"".join(bloques)}
</div>
<article id="cu-lector" class="cu-lector" hidden></article>
<div id="cu-globo" class="cu-globo" role="dialog" aria-label="Significado" hidden></div>
<script>window.CUENTOS={datos};window.AUDIOS={audios};</script>
<script src="voz.js?v={version('voz.js')}" defer></script>
<script src="cuentos.js?v={version('cuentos.js')}" defer></script>"""
    (SALIDA / "cuentos.html").write_text(
        pagina("Cuentos en inglés", contenido, "", "Cuentos interactivos en inglés del A1 al C2: tú eliges qué pasa, escuchas cada escena y aprendes vocabulario con traducción."),
        encoding="utf-8")


RESPALDO = {"alto": ("Mucha evidencia", "tc-alto"), "medio": ("Buena evidencia", "tc-medio"), "apoyo": ("Te ayuda a organizarte", "tc-apoyo")}


def construir_tecnicas(datos):
    """Página «Técnicas de estudio»: test de 15 frases sobre gustos y hábitos (perfiles, no estilos VAK),
    técnicas con respaldo, receta de sesión con reloj, mitos y fuentes. Lógica en estaticos/tecnicas.js;
    lo del alumno se guarda solo en su teléfono (ra-tecnicas)."""
    if not datos:
        return
    tecnicas = datos.get("tecnicas", [])
    nom = {t["id"]: t for t in tecnicas}
    perfiles = datos.get("perfiles", [])
    test = datos.get("test", [])
    css = f'<link rel="stylesheet" href="tecnicas.css?v={version("tecnicas.css")}">'
    js = f'<script src="tecnicas.js?v={version("tecnicas.js")}" defer></script>'
    datos_js = {
        "perfiles": [{k: p.get(k) for k in ("id", "emoji", "nombre", "lema", "texto", "tecnicas", "reto", "reto_texto")} for p in perfiles],
        "tecnicas": {t["id"]: {"emoji": t["emoji"], "nombre": t["nombre"], "frase": t["frase"]} for t in tecnicas},
        "sesion": datos.get("sesion", []),
    }
    script_datos = "<script>window.TECNICAS=" + json.dumps(datos_js, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";</script>"

    ops = "".join(f'<button type="button" class="ov-op" data-v="{v}" aria-pressed="false">{t}</button>' for v, t in ((2, "Casi siempre"), (1, "A veces"), (0, "Casi nunca")))
    frases = "".join(
        f'<div class="ov-pregunta tc-frase" data-perfil="{esc(f["perfil"])}"><p><span class="ov-num">{i}</span>{esc(f["frase"])}</p><div class="ov-ops">{ops}</div></div>'
        for i, f in enumerate(test, 1))

    tarjetas = []
    for t in tecnicas:
        resp, clase = RESPALDO.get(t.get("respaldo", "medio"), RESPALDO["medio"])
        pasos = "".join(f"<li>{esc(x)}</li>" for x in t.get("pasos", []))
        enlace = ""
        if t.get("enlace"):
            enlace = f'<a class="tc-enlace" href="{esc(t["enlace"]["url"])}">{esc(t["enlace"]["texto"])} <span aria-hidden="true">→</span></a>'
        tarjetas.append(f"""<details class="tc-tecnica" id="t-{esc(t['id'])}" data-id="{esc(t['id'])}">
  <summary><span class="tc-emoji" aria-hidden="true">{t['emoji']}</span><span class="tc-titulo"><strong>{esc(t['nombre'])}</strong><small>{esc(t['frase'])}</small><span class="tc-etqs"><span class="tc-resp {clase}">{resp}</span><span class="tc-tuya" hidden>Va contigo</span><span class="tc-probada" hidden>✓ Ya la probaste</span></span></span></summary>
  <div class="tc-cuerpo">
    <h3>¿Qué es?</h3><p>{esc(t['que'])}</p>
    <h3>¿Por qué funciona?</h3><p>{esc(t['porque'])}</p>
    <h3>Cómo hacerlo</h3><ol class="tc-pasos">{pasos}</ol>
    <p class="tc-ejemplo"><strong>Ejemplo.</strong> {esc(t['ejemplo'])}</p>
    <p class="tc-cuidado"><strong>Ojo:</strong> {esc(t['cuidado'])}</p>
    <p class="tc-tiempo">⏱️ {esc(t['tiempo'])}</p>
    <div class="tc-acciones">{enlace}<button type="button" class="tc-probe" data-id="{esc(t['id'])}" aria-pressed="false">Ya la probé</button></div>
  </div>
</details>""")

    sesion = "".join(f'<li data-min="{s["minutos"]}"><span class="tc-min">{s["minutos"]} min</span><span>{esc(s["paso"])}</span></li>' for s in datos.get("sesion", []))
    total_min = sum(s["minutos"] for s in datos.get("sesion", []))
    mitos = "".join(f'<details class="tc-mito"><summary><span class="tc-x" aria-hidden="true">✗</span>{esc(m["mito"])}</summary><p><strong>Lo que se sabe:</strong> {esc(m["realidad"])}</p></details>' for m in datos.get("mitos", []))
    fuentes = "".join(f'<li>{esc(f["texto"])} <a href="{esc(f["url"])}" rel="noopener">{esc(f["url"].replace("https://", ""))}</a></li>' for f in datos.get("fuentes", []))
    perfiles_lista = "".join(f'<li><span aria-hidden="true">{p["emoji"]}</span> <strong>{esc(p["nombre"])}</strong>: {esc(p["lema"])}</li>' for p in perfiles)

    contenido = f"""{css}<section class="autor tc-cabeza">
  <h1>Técnicas de estudio</h1>
  <p>Estudiar más horas no siempre sirve. Lo que cuenta es <em>cómo</em> estudias. Aquí descubres tu forma de estudiar y aprendes técnicas que, según la investigación, ayudan a entender y a recordar por más tiempo.</p>
  <div class="chips tc-saltos"><a class="chip" href="#test">🧭 Tu forma de estudiar</a><a class="chip" href="#tecnicas">💡 Técnicas</a><a class="chip" href="#sesion">⏱️ Sesión de {total_min} min</a><a class="chip" href="#mitos">🤔 Mitos</a></div>
  <p class="tc-contador" id="tc-contador" hidden></p>
</section>
<section id="test" class="ov-caja tc-test">
  <h2>🧭 ¿Cómo estudias tú?</h2>
  <p class="nota-reco">Contesta las {len(test)} frases pensando en cómo estudias de verdad, no en cómo deberías. Te toma unos 3 minutos y nadie más ve tus respuestas.</p>
  <div id="tc-frases">{frases}</div>
  <p id="tc-faltan" class="nota-reco" aria-live="polite">Te faltan {len(test)} de {len(test)}.</p>
  <div id="tc-resultado" class="tc-resultado" aria-live="polite" hidden></div>
  <details class="tc-perfiles"><summary>Las cinco formas de estudiar</summary><ul>{perfiles_lista}</ul>
  <p class="nota-reco">Casi nadie es de una sola forma. Tu resultado dice qué te gusta y qué ya haces bien, no cómo aprende tu cerebro. Las técnicas de abajo le sirven a todos.</p></details>
</section>
<section id="tecnicas" class="tc-seccion">
  <h2>💡 Técnicas que sí funcionan</h2>
  <p class="nota-reco">Toca una técnica para ver cómo se hace. Las de <span class="tc-resp tc-alto">Mucha evidencia</span> son las que más ayudan en casi cualquier materia; empieza por ellas.</p>
  <div class="tc-lista">{"".join(tarjetas)}</div>
</section>
<section id="sesion" class="ov-caja tc-sesion">
  <h2>⏱️ Una sesión de {total_min} minutos</h2>
  <p class="nota-reco">Junta varias técnicas en un solo rato. Sirve para cualquier materia. Si quieres, el reloj te va guiando paso por paso.</p>
  <ol class="tc-receta" id="tc-receta">{sesion}</ol>
  <div class="tc-reloj" id="tc-reloj" hidden><p class="tc-reloj-paso" id="tc-reloj-paso"></p><p class="tc-reloj-tiempo" id="tc-reloj-tiempo" aria-live="off">0:00</p></div>
  <div class="tc-acciones"><button type="button" class="boton" id="tc-empezar">▶ Empezar sesión</button><button type="button" class="boton-claro" id="tc-siguiente" hidden>Siguiente paso</button><button type="button" class="boton-claro" id="tc-parar" hidden>Terminar</button></div>
</section>
<section id="mitos" class="tc-seccion">
  <h2>🤔 Mitos sobre estudiar</h2>
  <p class="nota-reco">Muchas costumbres se sienten útiles pero ayudan poco. Toca cada una para ver qué se sabe.</p>
  <div class="tc-mitos">{mitos}</div>
</section>
<section class="tc-seccion tc-siguen">
  <h2>¿Y ahora?</h2>
  <p>Escoge una técnica y pruébala esta semana con Inglés. Cuando la hayas usado, márcala con «Ya la probé».</p>
  <div class="chips"><a class="chip" href="estudiar.html">🧠 Ir a Estudiar</a><a class="chip" href="juegos.html#repasa">🔁 Repaso espaciado</a><a class="chip" href="juegos.html#cuaderno">📒 Cuaderno de errores</a></div>
  <details class="tc-fuentes"><summary>¿De dónde sale esto?</summary><ul>{fuentes}</ul></details>
</section>
{script_datos}{js}"""
    (SALIDA / "tecnicas.html").write_text(
        pagina("Técnicas de estudio", contenido, "", "Descubre tu forma de estudiar y aprende técnicas con respaldo científico: ponerte a prueba, repasar en días distintos, mezclar temas, explicar fácil y más."),
        encoding="utf-8")


def construir_laboratorio(datos):
    """Laboratorio virtual: menú de experimentos y un simulador por ancla (laboratorio.html#gases).
    Datos en contenido/laboratorio.yaml; lógica en estaticos/laboratorio.js."""
    exps = datos.get("experimentos") or []
    if not exps:
        return
    tarjetas = "".join(
        f'<a class="lab-tarjeta" href="#{esc(e["id"])}">{visual_html("lab-" + e["id"], "", 'class="lab-img" alt="" loading="lazy" decoding="async"') if (VISUAL / ("lab-" + e["id"] + ".webp")).exists() else '<span class="lab-ico" aria-hidden="true">' + e["emoji"] + '</span>'}'
        f'<strong>{esc(e["nombre"])}</strong><small>{esc(e["texto"])}</small><span class="lab-num">{i:02d}</span></a>'
        for i, e in enumerate(exps, 1))
    secciones = "".join(
        f'<section class="lab-exp" id="lab-{esc(e["id"])}" data-exp="{esc(e["id"])}" hidden>'
        f'<a class="lab-volver" href="#">← Todos los experimentos</a>'
        f'<h2 aria-level="1">{e["emoji"]} {esc(e["nombre"])}</h2><p>{esc(e["texto"])}</p>'
        f'<div class="lab-guia"></div><div class="lab-zona"></div><div class="lab-cierre"></div><div class="lab-misiones"></div></section>'
        for e in exps)
    datos_js = {k: datos.get(k) for k in ("sustancias", "reacciones", "flama", "densidad", "gases", "misiones", "guia")}
    script = "<script>window.LAB=" + json.dumps(datos_js, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";</script>"
    n_reac = len(datos.get("reacciones") or [])
    contenido = f"""<link rel="stylesheet" href="laboratorio.css?v={version("laboratorio.css")}">
<section class="autor lab-cabeza">
  <h1>Laboratorio</h1>
  <p>Tu laboratorio de bolsillo. Mezcla sustancias, calienta gases hasta que revienten, neutraliza ácidos gota a gota y descubre por qué unas cosas flotan y otras se hunden. Cada experimento empieza con una pregunta. Anota lo que observas y al final escribe tu conclusión.</p>
  <p class="lab-seguridad"><span aria-hidden="true">🥽</span><span><b>Todo es simulado.</b> Aquí puedes hacer lo que en la vida real sería peligroso, como echar sodio al agua o mezclar cloro con vinagre. No lo repitas en casa: los avisos de cada reacción te dicen por qué.</span></p>
</section>
<div id="lab-menu">
  <div class="lab-menu">{tarjetas}</div>
  <p class="nota-reco" id="lab-cuenta"></p>
  <p class="nota-reco">En la Mesa de mezclas hay {n_reac} reacciones escondidas y 4 indicadores de pH. Tus descubrimientos se guardan solo en este celular.</p>
</div>
{secciones}
{script}<script src="laboratorio.js?v={version("laboratorio.js")}" defer></script>"""
    (SALIDA / "laboratorio.html").write_text(
        pagina("Laboratorio virtual", contenido, "",
               "Laboratorio virtual para experimentar desde el celular: mezclas y reacciones químicas, gases a presión, pH, ensayo a la flama, densidad y cambios de estado."),
        encoding="utf-8")


LOGROS_JS = "{}"
SECCIONES_LOGROS = ["index", "trabajos", "trabajo", "autores", "estudiar", "juegos", "laboratorio", "material", "glosario",
                    "convocatorias", "orientacion", "noticias", "situaciones", "cuentos", "tecnicas", "acerca", "buscar", "logros"]


def preparar_logros():
    """Totales del sitio que necesita estaticos/logros.js para medir los logros (window.RAT en cada página):
    reacciones del laboratorio y cuáles explotan, respuestas de «Predice y comprueba», experimentos, finales de
    cada cuento, clases del libro, técnicas y secciones que cuentan para «Explorador»."""
    global LOGROS_JS
    lab = cargar_yaml('laboratorio.yaml', {})
    reac = lab.get("reacciones") or []
    lok = {f"{exp}-{i}": m["correcta"] for exp, lista in (lab.get("misiones") or {}).items() for i, m in enumerate(lista)}
    cu = {}
    for c in cargar_yaml("cuentos.yaml", {}).get("cuentos", []):
        cu[c["slug"]] = sum(1 for e in (c.get("escenas") or {}).values() if isinstance(e, dict) and e.get("final"))
    lecs = cargar_yaml('estudiar.yaml', {}).get("lecciones", [])
    datos = {
        "reac": len(reac),
        "boom": [r["id"] for r in reac if (r.get("efectos") or {}).get("explosion")],
        "lok": lok,
        "lexp": [e["id"] for e in lab.get("experimentos") or []],
        "cu": cu,
        "lec": sum(1 for l in lecs if l.get("capitulo")) or len(lecs),
        "tec": len(cargar_yaml('tecnicas.yaml', {}).get("tecnicas", [])),
        "sec": SECCIONES_LOGROS,
    }
    LOGROS_JS = json.dumps(datos, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def construir_logros():
    """Página «Mis logros»: carné con nivel y XP, próximos logros, todos los logros por sección y recompensas.
    Todo lo arma estaticos/logros.js (que va en todas las páginas) dentro de #logros-app."""
    contenido = f"""<link rel="stylesheet" href="logros.css?v={version("logros.css")}">
<section class="autor lg-cabeza">
  <h1>Mis logros</h1>
  <p>Todo científico empieza con una pregunta y una libreta para anotar lo que encuentra. Esta es la tuya. Experimenta en el laboratorio, estudia, lee, juega y explora tu futuro: cada descubrimiento queda registrado aquí y te hace crecer, de semilla hasta alas. Algunos hallazgos están escondidos. Para dar con ellos tendrás que observar con atención, como en el trabajo de campo.</p>
</section>
<div id="logros-app"><p class="nota-reco">Cargando tus logros…</p></div>
<noscript><p>Para ver tus logros necesitas activar JavaScript.</p></noscript>"""
    (SALIDA / "logros.html").write_text(
        pagina("Mis logros", contenido, "", "Logros de Raíces y Alas: cumple retos en juegos, laboratorio, estudio, inglés y orientación, sube de nivel y desbloquea recompensas."),
        encoding="utf-8")


def construir_cambios():
    """cambios.html: registro de cambios (contenido/cambios.yaml) y reporte de fallas para dárselo al maestro."""
    lista = cargar_yaml("cambios.yaml", [])
    if not lista:
        return
    ver = f"{lista[0]['fecha']}.{lista[0]['pr']}"
    filas = "".join(
        f'<section class="cambio"><h2>{esc(c["titulo"])}</h2><p class="nota-reco">{fecha_texto(c["fecha"])} · cambio {c["pr"]}</p>'
        f'<ul>{"".join(f"<li>{esc(x)}</li>" for x in c["cambios"])}</ul></section>' for c in lista)
    contenido = f"""<article class="texto"><h1>Qué ha cambiado</h1>
<p>Versión del sitio: <strong>{ver}</strong></p>
<section class="falla" id="falla"><h2>¿Algo no funciona?</h2>
<p>Escribe qué pasó, copia el reporte y dáselo a tu maestro. Lleva la versión del sitio, tu navegador y el tamaño de tu pantalla. No lleva tu nombre ni tu avance, y no se envía solo.</p>
<label for="falla-que">Qué estabas haciendo y qué salió mal</label>
<textarea id="falla-que" rows="3" maxlength="600"></textarea>
<p><button type="button" class="boton" id="falla-copia">Copiar reporte</button></p>
<p id="falla-msg" role="status"></p><textarea id="falla-texto" rows="6" readonly hidden aria-label="Texto del reporte"></textarea></section>
{filas}</article>
<script>(function(){{var b=document.getElementById("falla-copia"),m=document.getElementById("falla-msg"),c=document.getElementById("falla-texto");
b.addEventListener("click",function(){{var a={{}};try{{a=JSON.parse(localStorage.getItem("ra-ajustes")||"{{}}")}}catch(e){{}}
var t=["Reporte de Raíces y Alas","Versión: {ver}","Qué pasó: "+(document.getElementById("falla-que").value.trim()||"(sin descripción)"),"Navegador: "+navigator.userAgent,"Pantalla: "+innerWidth+" x "+innerHeight,"Ajustes Aa: "+(Object.keys(a).filter(function(k){{return a[k]}}).join(", ")||"ninguno"),"Con internet: "+(navigator.onLine?"sí":"no")].join("\\n");
function mano(){{c.hidden=false;c.value=t;c.focus();c.select();m.textContent="Tu navegador no dejó copiarlo. Mantén presionado el texto de abajo y cópialo."}}
if(navigator.clipboard)navigator.clipboard.writeText(t).then(function(){{m.textContent="Reporte copiado. Pégalo en un mensaje para tu maestro."}},mano);else mano()}})}})();</script>"""
    (SALIDA / "cambios.html").write_text(pagina("Qué ha cambiado", contenido, "", "Registro de cambios de Raíces y Alas: qué se agregó o se arregló en cada versión del sitio y cómo reportar una falla."), encoding="utf-8")


def lecciones_hoy():
    """Para hoy.js: [slug, título, número de partes] de las clases de Inglés, en orden."""
    return [[l["slug"], l["titulo"], len(l.get("partes") or [])] for l in cargar_yaml("estudiar.yaml", {}).get("lecciones", []) if l.get("materia") == "ingles"]


def sigue_inicio():
    """«Sigue donde te quedaste» en la portada: solo sale si en ese aparato ya hay avance (hoy.js). Va dentro de la
    página y se dibuja antes que lo de abajo, para que nada brinque. Quien visita por primera vez ve la portada de siempre."""
    hoy = (ESTATICOS / "hoy.js").read_text(encoding="utf-8")
    hoy = hoy[hoy.index("*/") + 2:].strip()
    datos = json.dumps([lecciones_hoy(), {t[0]: t[2] for t in JUEGOS_MENU}], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f"""<section id="ed-sigue" class="ed-sigue" aria-labelledby="ed-sigue-t" hidden>
  <h2 id="ed-sigue-t">Sigue donde te quedaste</h2>
  <div class="ed-sigue-pasos"></div>
  <p class="ed-sigue-mas"><a href="perfil.html">Mi perfil</a><a href="buscar.html">Buscar un tema</a></p>
</section>
<script>{hoy}
(function(){{try{{if(!RAHoy.hayAvance())return;var D={datos},c=document.querySelector(".ed-sigue-pasos"),n=function(t,k,x){{var e=document.createElement(t);if(k)e.className=k;if(x)e.textContent=x;return e}};
RAHoy.pasos(D[0],D[1]).slice(0,3).forEach(function(o,i){{var a=n("a",i?"ed-sigue-otro":"ed-sigue-1"),s=n("span"),q=n("i","",o.i);q.setAttribute("aria-hidden","true");a.href=o.u;s.appendChild(n("small","",o.k));s.appendChild(n("strong","",o.t));if(!i)s.appendChild(n("span","",o.d));a.appendChild(q);a.appendChild(s);if(!i)a.appendChild(n("b","ed-boton",o.b));c.appendChild(a)}});
document.getElementById("ed-sigue").hidden=false}}catch(e){{}}}})();</script>
"""


def construir_perfil():
    """Página «Mi perfil»: carné, números de cada sección, insignias recientes, historial de avance, constancias
    y botón para borrar todo el progreso del teléfono con doble confirmación. Lo arma estaticos/perfil.js
    (con lo que expone logros.js) dentro de #perfil-app; usa logros.css para el carné."""
    lecciones = lecciones_hoy()
    contenido = f"""<link rel="stylesheet" href="logros.css?v={version("logros.css")}">
<link rel="stylesheet" href="perfil.css?v={version("perfil.css")}">
<section class="autor pf-cabeza">
  <h1>Mi perfil</h1>
  <p>Tu carné, tus insignias y cómo vas avanzando en todo el sitio, en un solo lugar. Todo se guarda solo en este celular o computadora.</p>
</section>
<div id="perfil-app"><p class="nota-reco">Cargando tu perfil…</p></div>
<noscript><p>Para ver tu perfil necesitas activar JavaScript.</p></noscript>
<script>window.RAPF = {json.dumps({"lecciones": lecciones}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")};</script>
<script src="hoy.js?v={version("hoy.js")}" defer></script>
<script src="perfil.js?v={version("perfil.js")}" defer></script>"""
    (SALIDA / "perfil.html").write_text(
        pagina("Mi perfil", contenido, "", "Mi perfil en Raíces y Alas: carné, insignias, historial de avance y constancias, con opción para borrar el progreso.", indexar=False),
        encoding="utf-8")


def construir_buscar(trabajos, material, noticias, convs, cuentos=()):
    idx = []
    for c in cuentos:
        idx.append({"t": c["titulo"], "c": f"Cuento en inglés · {c['nivel']}", "d": c["resumen"], "u": f"cuentos.html#{c['slug']}",
                    "x": c["titulo_es"] + " " + " ".join(v[0] for v in c["vocab"])})
    for t in trabajos:
        idx.append({"t": t["titulo"], "c": "Trabajo · " + TIPOS[t["tipo"]],
                    "d": t["resumen"], "u": f"trabajos/{t['slug']}.html",
                    "x": " ".join([", ".join(t["autores"]), t["materia"], t["nivel"], " ".join(t.get("palabras_clave", []))])})
    for m in material["publicaciones"]:
        idx.append({"t": m["titulo"], "c": TIPOS_MATERIAL.get(m.get("tipo"), ("Material",))[0], "d": m.get("descripcion", ""),
                    "u": "material.html#libros", "x": m.get("subtitulo", "")})
    for m in material["clases"]:
        idx.append({"t": m["titulo"], "c": f"Material de clase · {m['materia']}", "d": f"{TIPOS_MATERIAL.get(m.get('tipo'), ('Material',))[0]} · Ciclo {m['ciclo']}",
                    "u": f"material/{m['archivo']}", "x": m["nivel"]})
    for m in material["formatos"]:
        idx.append({"t": m["titulo"], "c": "Formato", "d": m.get("descripcion", ""), "u": f"material/{m['archivo']}", "x": ""})
    for n in noticias:
        idx.append({"t": n["titulo"], "c": "Noticia", "d": n.get("fuente", ""), "u": "noticias.html", "x": " ".join(str(v) for v in n.values())})
    for c in convs:
        idx.append({"t": c["titulo"], "c": "Convocatoria · " + c.get("tema", ""), "d": c.get("cuando") or f"Cierra el {fecha_texto(c['cierre'])}", "u": "convocatorias.html",
                    "x": c.get("descripcion", "") + " " + c.get("organiza", "")})
    ov = cargar_yaml('orientacion.yaml', {})
    for c in ov.get("carreras", []):
        idx.append({"t": c["nombre"], "c": "Orientación vocacional · Carrera", "d": c["que"], "u": "orientacion.html#carreras", "x": c["trabajo"] + " " + c["materias"]})
    for u in ov.get("universidades", []):
        idx.append({"t": u["nombre"], "c": "Orientación vocacional · Universidad", "d": u.get("ofrece", ""), "u": f"orientacion.html#u-{u['id']}", "x": u.get("donde", "")})
    for t in cargar_yaml('glosario.yaml', {}).get("terminos", []):
        idx.append({"t": t["termino"], "c": "Glosario", "d": t["definicion"], "u": f"glosario.html#{slug(t['termino'])}", "x": t.get("ejemplo", "")})
    contenido = f"""<section class="autor"><h1>Buscar</h1>
  <form class="buscador" role="search" onsubmit="return false"><input id="q" type="search" placeholder="Busca un tema, un autor, una materia…" autocomplete="off" autofocus aria-label="Buscar"></form>
  <p class="nota-reco" id="q-info">Busca entre trabajos, material de clase, libros, noticias, convocatorias y el glosario.</p></section>
<ul class="resultados" id="resultados"></ul>
<script>
(function () {{
  var I = {json.dumps(idx, ensure_ascii=False, separators=(",", ":"))};
  var n = function (t) {{ return (t || "").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, ""); }};
  I.forEach(function (r) {{ r.b = n(r.t + " " + r.c + " " + r.d + " " + r.x); r.tn = n(r.t); }});
  var q = document.getElementById("q"), ul = document.getElementById("resultados"), info = document.getElementById("q-info");
  function busca() {{
    var palabras = n(q.value).split(/\\s+/).filter(Boolean);
    ul.innerHTML = "";
    if (!palabras.length) {{ info.textContent = "Busca entre trabajos, material de clase, libros, noticias, convocatorias y el glosario."; return; }}
    var res = I.filter(function (r) {{ return palabras.every(function (p) {{ return r.b.indexOf(p) >= 0; }}); }})
      .sort(function (a, b) {{ return palabras.filter(function (p) {{ return b.tn.indexOf(p) >= 0; }}).length - palabras.filter(function (p) {{ return a.tn.indexOf(p) >= 0; }}).length; }});
    info.textContent = res.length ? res.length + (res.length === 1 ? " resultado" : " resultados") : "No encontré nada. Prueba con otra palabra.";
    res.slice(0, 50).forEach(function (r) {{
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = r.u; a.innerHTML = "<span class='res-cat'></span><strong></strong><span class='res-desc'></span>";
      a.children[0].textContent = r.c; a.children[1].textContent = r.t; a.children[2].textContent = r.d;
      li.appendChild(a); ul.appendChild(li);
    }});
    history.replaceState(null, "", "?q=" + encodeURIComponent(q.value));
  }}
  q.addEventListener("input", busca);
  var p = new URLSearchParams(location.search).get("q"); if (p) {{ q.value = p; busca(); }}
}})();
</script>"""
    (SALIDA / "buscar.html").write_text(pagina("Buscar", contenido, "", "Busca trabajos, material, noticias y convocatorias de Raíces y Alas.", indexar=False), encoding="utf-8")

# Íconos de línea propios para la fila «Explora» de la portada editorial.
ED_ICONOS = {
    "trabajos": '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    "estudiar": '<path d="M12 6c-2-1.6-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.4 12 6z"/><path d="M12 6v14.5"/>',
    "tecnicas": '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    "juegos": '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6" fill="currentColor" stroke="none" opacity=".9"/>',
    "material": '<path d="M12 3 3 8l9 5 9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    "glosario": '<path d="M12 2c.6 5 1.9 8.4 10 10-8.1 1.6-9.4 5-10 10-.6-5-1.9-8.4-10-10 8.1-1.6 9.4-5 10-10z"/>',
    "laboratorio": '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    "orientacion": '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    "convocatorias": '<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/>',
}
ED_EXPLORA = [
    ("trabajos", "trabajos.html", "Trabajos", "de alumnos"),
    ("estudiar", "estudiar.html", "Estudiar", "a tu manera"),
    ("tecnicas", "tecnicas.html", "Técnicas", "de estudio"),
    ("juegos", "juegos.html", "Juegos", "para repasar"),
    ("laboratorio", "laboratorio.html", "Laboratorio", "virtual"),
    ("material", "material.html", "Material", "didáctico"),
    ("glosario", "glosario.html", "Glosario", "científico"),
    ("orientacion", "orientacion.html", "Orientación", "vocacional"),
    ("convocatorias", "convocatorias.html", "Convocatorias", "y becas"),
]


def ed_icono(clave):
    return (f'<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" '
            f'stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">{ED_ICONOS[clave]}</svg>')


def ed_etiqueta(n, texto):
    return f'<p class="ed-etq"><b>{n:02d}</b> / {esc(texto)}</p>'


def ed_tarjeta(t, i):
    enlace = f"trabajos/{t['slug']}.html"
    if t.get("imagen"):
        img = img_trabajo(t, "", 'alt="" loading="lazy" decoding="async"', "(max-width: 700px) 100vw, 400px")
    else:
        img = f'<span class="ed-sin-imagen fondo-{t["tipo"]}">{tapa_generada(t["slug"], t["tipo"])}<span>{esc(t["titulo"])}</span></span>'
    return f"""<article class="ed-tarjeta">
  <a class="ed-tarjeta-img" href="{enlace}" tabindex="-1" aria-hidden="true">{img}</a>
  <div class="ed-tarjeta-pie">
    <h3><a href="{enlace}">{esc(t['titulo'])}</a></h3>
    <span class="ed-num">{i:02d}</span>
  </div>
  <p class="ed-tarjeta-tipo">{TIPOS[t['tipo']]} · {fecha_texto(t.get('fecha', ''))}</p>
</article>"""


EXPLORA_IMG = {   # imagen de cada acceso de «Explora»: ("foto" | "visual", nombre)
    "trabajos": ("foto", "banner-trabajos"), "estudiar": ("visual", "estudiar"), "tecnicas": ("visual", "tecnicas"),
    "juegos": ("visual", "lab-juegos"), "laboratorio": ("visual", "lab-cabecera"), "material": ("foto", "banner-material"),
    "glosario": ("visual", "glosario"), "orientacion": ("foto", "banner-orientacion"), "convocatorias": ("foto", "banner-convocatorias"),
}


def explora_img(clave):
    de, nombre = EXPLORA_IMG[clave]
    attrs, sizes = 'alt="" loading="lazy" decoding="async"', "(max-width: 700px) 33vw, 380px"
    if de == "foto":
        c = foto(nombre)
        return img_html("fotos/" + c["archivo"], "", attrs, sizes) if c else ed_icono(clave)
    return visual_html(nombre, "", attrs, sizes)


def inicio_editorial(trabajos):
    """Portada: baja del cielo a la raíz. Lámina arriba, contenido en medio y raíces en el pie."""
    tarjetas = "".join(ed_tarjeta(t, i) for i, t in enumerate(trabajos[:3], 1))
    secciones = [
        ("Actualidad", noticia_inicio(cargar_noticias())),
        ("Últimas publicaciones", None),
        ("Aprende jugando", juegos_inicio() + laboratorio_inicio()),
        ("Lo mejor del periodo", destacados_html(trabajos, "")),
        ("Tu futuro", orientacion_inicio() + glosario_inicio()),
        ("Oportunidades", convocatorias_inicio(cargar_yaml('convocatorias.yaml', []))),
        ("Para clase", material_inicio(cargar_material(), "")),
        ("Conoce y cuida", naturaleza_inicio()),
    ]
    n, bloques = 2, ""
    for titulo, html in secciones:
        if html is None:
            n += 1
            bloques += f"""<div class="ed-bloque ed-ultimas">
  <div class="ed-cabeza">{ed_etiqueta(n, titulo)}<a class="ed-enlace" href="trabajos.html">Ver todos <span aria-hidden="true">→</span></a></div>
  <div class="ed-tarjetas">{tarjetas}</div>
</div>
"""
        elif html.strip():
            n += 1
            bloques += f'<div class="ed-bloque">{ed_etiqueta(n, titulo)}{html}</div>\n'
    explora = "".join(f'<a href="{h}"><span class="ex-img ex-{EXPLORA_IMG[c][0]} ex-{c}">{explora_img(c)}</span><span>{t}<small>{s}</small></span></a>' for c, h, t, s in ED_EXPLORA)
    return f"""<div class="ed-inicio">
{sigue_inicio()}<section class="ed-heroe">
  <div class="ed-heroe-texto">
    <p class="ed-kicker">Divulgación científica · Preparatoria y universidad</p>
    <h1><span>De las aulas</span> <span>al mundo</span></h1>
    <p class="ed-sub">Escritos, carteles y proyectos de ciencia hechos por alumnos, con juegos, material y convocatorias para seguir aprendiendo.</p>
    <a class="ed-boton" href="trabajos.html">Ver trabajos <span aria-hidden="true">→</span></a>
  </div>
  <figure class="ed-lamina"><picture><source media="(max-width: 859px)" srcset="visual/portada-cel.webp">{visual_html("portada", "", 'alt="Corte del semidesierto de Zacatecas: murciélagos y monarcas junto a un maguey en flor, y debajo del suelo sus raíces, las de un mezquite y un hormiguero" fetchpriority="high"', "(max-width: 1200px) 88vw, 1080px")}</picture></figure>
</section>
<section class="ed-sobre">
  <figure class="ed-relieve">{visual_html("relieve", "", 'alt="Relieve del estado de Zacatecas: azul lo más bajo, naranja lo más alto" loading="lazy" decoding="async"', "(max-width: 860px) 90vw, 520px")}<figcaption>Zacatecas en relieve, hecho con datos reales de altitud</figcaption></figure>
  <div class="ed-sobre-texto">
    {ed_etiqueta(1, "El proyecto")}
    <h2>Hecho para que se lea</h2>
    <p>Muchos trabajos excelentes se quedan en una clase o en una revisión. Raíces y Alas los publica para que más gente los lea, y les da a sus autores un primer acercamiento a la publicación académica.</p>
    <p>Cada trabajo tiene su propia página y un enlace permanente, para mostrarlo hoy y cuando egresen.</p>
    <a class="ed-enlace" href="acerca.html">Saber más <span aria-hidden="true">→</span></a>
  </div>
</section>
<section class="ed-explora" aria-label="Explora">
  {ed_etiqueta(2, "Explora")}
  <nav class="ed-explora-fila">{explora}</nav>
</section>
{bloques}<section class="ed-llamado">
  <h2>¿Hiciste un buen trabajo?</h2>
  <span class="ed-llamado-raya" aria-hidden="true"></span>
  <div>
    <p>Pídele a tu docente que lo publique en Raíces y Alas. Descarga el formato, llénalo con tu equipo y entrégalo junto con tu trabajo.</p>
    <a class="ed-boton" href="material/formato-de-entrega.pdf" download>Formato de entrega <span aria-hidden="true">→</span></a>
  </div>
  <div class="ed-plantas" aria-hidden="true">{visual_html("planta-maguey", "", 'class="pl-maguey" alt="" loading="lazy" decoding="async"')}{visual_html("planta-biznaga", "", 'class="pl-biznaga" alt="" loading="lazy" decoding="async"')}</div>
</section>
</div>"""



def construir_inicio(trabajos):
    base = ""
    scripts = f"""{SCRIPT_CONVOCATORIAS}
{SCRIPT_JUEGO_DIA}
<script>window.JUEGOS = {json.dumps({'retos': [{'titulo': r['titulo'], 'materia': r['materia']} for r in cargar_yaml('juegos.yaml', {}).get('retos', [])]}, ensure_ascii=False)};(function(){{var R=window.JUEGOS.retos;if(!R.length)return;var s=Math.floor(((Date.now()-216e5)/864e5+3)/7);var r=R[((s%R.length)+R.length)%R.length];document.getElementById('reto-titulo').textContent=r.titulo+' · '+r.materia;}})();</script>"""
    ultimas = "".join(tarjeta_noticia(t, base) for t in trabajos[:3])
    contenido = f"""<div class="franja-aviso">
  <p>¿Hiciste un buen trabajo en clase y quieres que más gente lo lea? Pídele a tu docente que lo publique en Raíces y Alas.</p>
  <a class="boton-claro" href="material/formato-de-entrega.pdf" download>Formato de entrega</a>
</div>
<section class="heroe">
  <div class="heroe-texto">
    <h1>Raíces y Alas, la vitrina de los trabajos de alumnos</h1>
    <p>De las aulas al mundo: escritos, carteles y proyectos de preparatoria y universidad.</p>
    <a class="boton" href="trabajos.html">Ver trabajos</a>
  </div>
  <div class="heroe-imagen mancha-1"><img src="ilustracion-portada.svg" alt=""></div>
</section>
<section class="sobre">
  <div class="sobre-imagen mancha-2"><img src="ilustracion-sobre.svg" alt=""></div>
  <div class="sobre-texto">
    <h2>Sobre Raíces y Alas</h2>
    <p>Muchos trabajos excelentes se quedan en una clase o en una revisión. Raíces y Alas los publica para que más gente los lea, y les da a sus autores un primer acercamiento a la publicación académica.</p>
    <p>Cada trabajo tiene su propia página y un enlace permanente, para que sus autores lo puedan mostrar hoy y cuando egresen.</p>
    <a class="boton" href="acerca.html">Saber más</a>
  </div>
</section>
{naturaleza_inicio()}
{noticia_inicio(cargar_noticias())}
{juegos_inicio()}
{laboratorio_inicio()}
{destacados_html(trabajos, base)}
<section class="ultimas">
  <h2 class="titulo-centro">Últimas publicaciones</h2>
  <div class="noticias">{ultimas}</div>
  <p class="centro"><a class="boton" href="trabajos.html">Ver todos los trabajos</a></p>
</section>
{orientacion_inicio()}
{glosario_inicio()}
{convocatorias_inicio(cargar_yaml('convocatorias.yaml', []))}
{material_inicio(cargar_material(), base)}
{scripts}"""
    if SITIO.get("diseno") == "editorial":
        contenido = inicio_editorial(trabajos) + scripts
    datos = [{
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": SITIO["nombre"],
        "alternateName": f"{SITIO['nombre']}: {SITIO['lema']}",
        "url": SITIO["url"] + "/",
        "inLanguage": "es-MX",
        "description": SITIO["descripcion"],
        "potentialAction": {
            "@type": "SearchAction",
            "target": SITIO["url"] + "/buscar.html?q={search_term_string}",
            "query-input": "required name=search_term_string",
        },
    }]
    (SALIDA / "index.html").write_text(pagina("", contenido, base, datos=datos), encoding="utf-8")


def construir_muro(trabajos):
    base = ""
    valores = lambda campo: sorted({str(t[campo]) for t in trabajos})
    filtros = (
        opciones("tipo", [k for k in TIPOS if k in valores("tipo")], "Tipo")
        + opciones("nivel", valores("nivel"), "Nivel")
        + opciones("materia", valores("materia"), "Materia")
        + opciones("generacion", valores("generacion"), "Generación")
    )
    posts = "\n".join(publicacion(t, base) for t in trabajos)
    contenido = f"""<h1 class="titulo-muro">Trabajos</h1>
<p><a href="{base}autores/index.html">✍️ Ver a los autores ›</a></p>
<p class="nota-reco">Escritos, carteles y proyectos de alumnos. Lee, descarga y comparte.</p>
<div class="inicio">
  <section class="muro" aria-label="Publicaciones">
    <div class="filtros" aria-label="Filtros">{filtros}</div>
    <h2 class="solo-lector">Publicaciones</h2>
    <p class="conteo" id="conteo"></p>
    <div class="feed" id="rejilla">
{posts}
    </div>
  </section>
  {recomendados_html()}
</div>
<script src="filtros.js?v={version('filtros.js')}"></script>
{script_publicados()}"""
    (SALIDA / "trabajos.html").write_text(pagina("Trabajos", contenido, base, "Escritos, carteles y proyectos de ciencia hechos por alumnos de preparatoria y universidad: química, biología, ecología, sustentabilidad e inglés."), encoding="utf-8")


def script_publicados():
    """Trabajos que el docente sube desde su panel (Firebase): los agrega publicados.js al cargar la página."""
    return f"""<script>window.RA_URL = {json.dumps(SITIO['url'])};</script>
{script_nube()}
<script src="publicados.js?v={version('publicados.js')}"></script>"""


def construir_trabajo_nube():
    """trabajo.html?id=…: página de un trabajo subido desde el panel del docente (el contenido llega de Firebase)."""
    contenido = f"""<div id="trabajo-nube"><article class="trabajo"><p class="nota">Cargando el trabajo…</p></article></div>
<script src="filtros.js?v={version('filtros.js')}"></script>
{script_publicados()}"""
    (SALIDA / "trabajo.html").write_text(pagina("Trabajo", contenido, "", "Escrito, cartel o proyecto de alumnos publicado en Raíces y Alas.", indexar=False), encoding="utf-8")


def construir_trabajo(t):
    base = "../"
    clave = ""
    if t["palabras_clave"]:
        clave = '<p class="clave"><strong>Palabras clave:</strong> ' + ", ".join(esc(p) for p in t["palabras_clave"]) + "</p>"
    imagen = ""
    if t.get("imagen") and t["tipo"] == "cartel":
        imagen = (
            f'<a class="cartel" href="{esc(t["imagen"])}" target="_blank" rel="noopener">'
            + img_trabajo(t, "../", f'alt="Cartel: {esc(t["titulo"])}"', "(max-width: 800px) 100vw, 800px") + '</a>'
            + '<p class="nota">Toca la imagen para verla completa.</p>'
        )
    elif t.get("imagen") and t["imagen"] not in t["cuerpo"]:
        imagen = img_trabajo(t, "../", 'class="imagen-principal" alt=""', "(max-width: 800px) 100vw, 800px")
    boton_pdf = ""
    if t["tiene_pdf"]:
        boton_pdf = (
            f'<a class="boton-pdf" href="pdf/{t["slug"]}.pdf" download>'
            'Descargar PDF</a>'
        )
    enlace = f"{SITIO['url']}/trabajos/{t['slug']}.html"
    contenido = f"""<article class="trabajo borde-{t['tipo']}">
  <div class="etiquetas">{etiquetas(t)}</div>
  <h1>{esc(t['titulo'])}</h1>
  <p class="por">Por {autores_html(t, base)}</p>
  <p class="resumen-grande">{esc(t['resumen'])}</p>
  {clave}
  {boton_pdf}
  {imagen}
  <div class="texto">{t['cuerpo']}</div>
  <aside class="cita">
    <strong>Cómo citar este trabajo</strong>
    <p>{esc(', '.join(t['autores']))} ({esc(t['generacion'])}). <em>{esc(t['titulo'])}</em>. {SITIO['nombre']}. {enlace}</p>
  </aside>
</article>"""
    destino = SALIDA / "trabajos" / f"{t['slug']}.html"
    datos = {
        "@context": "https://schema.org",
        "@type": "ScholarlyArticle" if t["tipo"] == "escrito" else "CreativeWork",
        "headline": t["titulo"],
        "name": t["titulo"],
        "description": t["resumen"],
        "author": [{"@type": "Person", "name": a} for a in t["autores"]],
        "inLanguage": "es-MX",
        "url": enlace,
        "isPartOf": {"@type": "WebSite", "name": SITIO["nombre"], "url": SITIO["url"] + "/"},
        "educationalLevel": str(t["nivel"]),
        "about": str(t["materia"]),
    }
    if t["palabras_clave"]:
        datos["keywords"] = ", ".join(map(str, t["palabras_clave"]))
    if t.get("fecha"):
        datos["datePublished"] = str(t["fecha"])
    img = ""
    if t.get("imagen") and not str(t["imagen"]).lower().endswith(".svg"):
        img = str(t["imagen"])
        if not img.startswith("http"):
            img = SITIO["url"] + "/trabajos/" + img.lstrip("./")
        datos["image"] = img
    destino.write_text(
        pagina(t["titulo"], contenido, base, t["resumen"], og_tipo="article", datos=[datos], imagen=img),
        encoding="utf-8",
    )


def construir_autores(trabajos):
    por_autor = {}
    for t in trabajos:
        for a in t["autores"]:
            por_autor.setdefault(a, []).append(t)
    base = "../"
    (SALIDA / "autores").mkdir(exist_ok=True)
    for autor, lista in por_autor.items():
        tarjetas = "\n".join(tarjeta(t, base) for t in lista)
        n = len(lista)
        contenido = f"""<section class="autor">
  <h1>{esc(autor)}</h1>
  <p>{n} trabajo{'s' if n != 1 else ''} publicado{'s' if n != 1 else ''} en {SITIO['nombre']}.</p>
</section>
<h2 class="solo-lector">Publicaciones</h2>
<section class="rejilla">{tarjetas}</section>"""
        (SALIDA / "autores" / f"{slug(autor)}.html").write_text(
            pagina(autor, contenido, base, f"Trabajos de {autor} en {SITIO['nombre']}."), encoding="utf-8"
        )
    items = "".join(
        f'<li><a href="{slug(a)}.html">{esc(a)}</a> <span>{len(l)}</span></li>'
        for a, l in sorted(por_autor.items(), key=lambda x: slug(x[0]))
    )
    contenido = f'<section class="autor"><h1>Autores</h1><ul class="lista-autores">{items}</ul></section>'
    (SALIDA / "autores" / "index.html").write_text(pagina("Autores", contenido, base, f"Alumnos que han publicado escritos, carteles y proyectos en {SITIO['nombre']}."), encoding="utf-8")


def construir_paginas():
    for ruta in sorted((CONTENIDO / "paginas").glob("*.md")):
        meta, cuerpo = leer_md(ruta)
        contenido = f'<article class="trabajo"><div class="texto">{md_a_html(cuerpo)}</div></article>'
        (SALIDA / f"{ruta.stem}.html").write_text(
            pagina(meta.get("titulo", ruta.stem), contenido, "", meta.get("descripcion", "")), encoding="utf-8"
        )


def construir_app():
    """App instalable (PWA): manifest con íconos y atajos, y la página que sale sin internet."""
    iconos = [
        {"src": "iconos/icono-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "iconos/icono-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "iconos/icono-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "iconos/icono-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ]
    atajo = lambda nombre, url, desc: {"name": nombre, "short_name": nombre, "url": url, "description": desc,
                                       "icons": [{"src": "iconos/icono-192.png", "sizes": "192x192", "type": "image/png"}]}
    manifest = {
        "id": "./",
        "name": f"{SITIO['nombre']}: {SITIO['lema']}",
        "short_name": SITIO["nombre"],
        "description": "Trabajos de alumnos, juegos para aprender, glosario científico, material didáctico y convocatorias.",
        "lang": "es-MX",
        "dir": "ltr",
        "start_url": "./index.html?app=1",
        "scope": "./",
        "display": "standalone",
        "display_override": ["standalone", "minimal-ui"],
        "orientation": "any",
        "background_color": "#fbfaf7",
        "theme_color": "#7b4bd6",
        "categories": ["education", "games"],
        "icons": iconos,
        "shortcuts": [
            atajo("Juegos", "juegos.html", "Juegos para aprender"),
            atajo("Mis puntos", "juegos.html#puntos", "Cupones, racha y misiones"),
            atajo("Glosario", "glosario.html", "Glosario científico"),
            atajo("Material", "material.html", "Material didáctico"),
        ],
    }
    (SALIDA / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    contenido = """<section class="sin-conexion">
<p style="font-size:3rem;margin:0">📶</p>
<h1>Estás sin internet</h1>
<p>Esta página todavía no está guardada en tu celular. Cuando tengas señal, ábrela una vez y después funcionará sin internet.</p>
<p>Mientras tanto, los juegos sí funcionan sin conexión (menos los de sala en vivo).</p>
<p><a class="boton" href="juegos.html">🎮 Ir a Juegos</a> <a class="boton-claro" href="index.html">Inicio</a></p>
</section>"""
    (SALIDA / "sin-conexion.html").write_text(
        pagina("Sin conexión", contenido, "", "Página que se muestra cuando no hay internet.", indexar=False), encoding="utf-8")


def construir_sw():
    """Service worker para que el sitio (y los juegos que no son de sala) funcione sin internet.
    Los JS y CSS se guardan con la misma dirección que piden las páginas (?v=huella) para no bajarlos dos veces.
    No se guardan de antemano firebase.js (solo para salas y cuentas, que necesitan internet) ni clase.js (panel del docente)."""
    paginas = ["./", "index.html", "juegos.html", "estudiar.html", "cuentos.html", "situaciones.html", "tecnicas.html", "laboratorio.html", "glosario.html", "logros.html", "perfil.html", "sin-conexion.html"]
    archivos = ["favicon.svg", "manifest.webmanifest"]
    archivos += [f"iconos/{f.name}" for f in sorted((SALIDA / "iconos").glob("*.png"))]
    for f in sorted(SALIDA.iterdir()):
        if f.is_file() and f.suffix in (".css", ".js") and f.name not in ("sw.js", "sw-plantilla.js", "firebase.js", "clase.js"):
            archivos.append(f"{f.name}?v={version(f.name)}")
    if (SALIDA / "fuentes" / "archivo.woff2").exists():
        archivos.append("fuentes/archivo.woff2")
    img = SALIDA / "juegos-img"
    if img.exists():
        archivos += [f"juegos-img/{f.name}" for f in sorted(img.iterdir()) if f.suffix == ".svg"]
    huellas = {u: hashlib.md5((SALIDA / u.split("?")[0]).read_bytes()).hexdigest()[:10] for u in archivos}
    huella = hashlib.md5(json.dumps(huellas, sort_keys=True).encode() + b"".join(
        (SALIDA / (p if p != "./" else "index.html")).read_bytes() for p in paginas)).hexdigest()[:10]
    texto = (ESTATICOS / "sw-plantilla.js").read_text(encoding="utf-8")
    # Bancos de preguntas del libro de inglés: no se bajan de antemano (pesan), pero si el teléfono ya tenía
    # uno con la misma huella (?v=) se pasa a la copia nueva para que siga funcionando sin internet.
    preguntas = sorted(f"preguntas/{f.name}?v={hashlib.md5(f.read_bytes()).hexdigest()[:8]}" for f in (SALIDA / "preguntas").glob("*.json")) if (SALIDA / "preguntas").exists() else []
    texto = (texto.replace("__VERSION__", huella).replace("__PAGINAS__", json.dumps(paginas))
             .replace("__ARCHIVOS__", json.dumps(huellas, separators=(",", ":")))
             .replace("__PREGUNTAS__", json.dumps(preguntas, separators=(",", ":"))))
    (SALIDA / "sw.js").write_text(texto, encoding="utf-8")


def finalizar_seo():
    """Pone la dirección canónica de cada página y genera sitemap.xml y robots.txt."""
    urls = []
    for ruta in sorted(SALIDA.rglob("*.html")):
        rel = ruta.relative_to(SALIDA).as_posix()
        publica = "" if rel == "index.html" else rel
        texto = ruta.read_text(encoding="utf-8")
        if RUTA not in texto:
            continue
        texto = texto.replace(RUTA, publica)
        ruta.write_text(texto, encoding="utf-8")
        if 'content="noindex' not in texto:
            prioridad = "1.0" if not publica else ("0.8" if publica.count("/") == 0 else "0.6")
            urls.append((f"{SITIO['url']}/{publica}", prioridad))
    urls.sort(key=lambda x: (-float(x[1]), x[0]))
    filas = "\n".join(
        f"  <url><loc>{esc(u)}</loc><priority>{p}</priority></url>" for u, p in urls
    )
    (SALIDA / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{filas}\n</urlset>\n",
        encoding="utf-8",
    )
    (SALIDA / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITIO['url']}/sitemap.xml\n", encoding="utf-8"
    )


def main():
    if SALIDA.exists():
        shutil.rmtree(SALIDA)
    (SALIDA / "trabajos").mkdir(parents=True)
    for f in ESTATICOS.iterdir():
        if f.name == "sw-plantilla.js":
            continue
        if f.is_dir():
            shutil.copytree(f, SALIDA / f.name)
        else:
            shutil.copy(f, SALIDA / f.name)
    medios = CONTENIDO / "trabajos" / "medios"
    if medios.exists():
        shutil.copytree(medios, SALIDA / "trabajos" / "medios")
    mat = CONTENIDO / "material"
    if mat.exists():
        shutil.copytree(mat, SALIDA / "material")
    if VISUAL.exists():
        shutil.copytree(VISUAL, SALIDA / "visual")
    if FOTOS.exists():
        shutil.copytree(FOTOS, SALIDA / "fotos", ignore=shutil.ignore_patterns("*.json"))
    reco_img = CONTENIDO / "recomendados"
    if reco_img.exists():
        shutil.copytree(reco_img, SALIDA / "recomendados")
    pdfs = CONTENIDO / "trabajos" / "pdf"
    if pdfs.exists():
        shutil.copytree(pdfs, SALIDA / "trabajos" / "pdf")
    (SALIDA / ".nojekyll").write_text("")
    optimizar_imagenes()
    minificar()
    preparar_logros()
    trabajos = cargar_trabajos()
    construir_inicio(trabajos)
    construir_muro(trabajos)
    construir_trabajo_nube()
    construir_noticias(cargar_noticias())
    for t in trabajos:
        construir_trabajo(t)
    construir_autores(trabajos)
    construir_material(cargar_material())
    construir_paginas()
    convs = cargar_yaml('convocatorias.yaml', [])
    construir_convocatorias(convs)
    construir_juegos(cargar_yaml('juegos.yaml', {}))
    construir_creditos()
    construir_orientacion(cargar_yaml('orientacion.yaml', {}))
    construir_estudiar(cargar_yaml('estudiar.yaml', {}))
    construir_estudiar_extra(cargar_yaml('estudiar.yaml', {}))
    construir_rutas(cargar_yaml('estudiar.yaml', {}))
    construir_situaciones()
    cuentos = cargar_cuentos()
    construir_cuentos(cuentos)
    construir_tecnicas(cargar_yaml('tecnicas.yaml', {}))
    construir_laboratorio(cargar_yaml('laboratorio.yaml', {}))
    construir_glosario(cargar_yaml('glosario.yaml', {}))
    construir_logros()
    construir_perfil()
    construir_cambios()
    construir_clase()
    construir_proyectar()
    construir_buscar(trabajos, cargar_material(), cargar_noticias(), convs, cuentos)
    construir_app()
    finalizar_seo()
    construir_sw()
    print(f"Listo: {len(trabajos)} trabajos en {SALIDA}")


if __name__ == "__main__":
    main()
