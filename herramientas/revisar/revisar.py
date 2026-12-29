#!/usr/bin/env python3
"""Revisión antes de publicar. Uso: python3 herramientas/revisar/revisar.py [--enlaces]

Revisa el sitio ya generado en docs/: enlaces y archivos internos, anclas, ids repetidos, imágenes sin texto
alternativo, títulos y descripciones, archivos del service worker, registro de cambios y claves privadas.
Con --enlaces también abre los enlaces externos (revisión mensual; necesita internet sin restricciones).
Termina con error si algo falla. La revisión en navegador está en navegador.js.
"""
import collections
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

import yaml

RAIZ = Path(__file__).resolve().parents[2]
DOCS = RAIZ / "docs"
SITIO = "https://raices-y-alas.github.io"
fallas, avisos = [], []


class Pagina(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.enlaces, self.sin_alt = collections.Counter(), [], 0
        self.titulo, self.en_titulo, self.meta, self.h1 = "", False, {}, 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids[a["id"]] += 1
        for k in ("href", "src"):
            if a.get(k):
                self.enlaces.append(a[k])
        for parte in (a.get("srcset") or "").split(","):
            if parte.strip():
                self.enlaces.append(parte.split()[0])
        if tag == "img" and "alt" not in a:
            self.sin_alt += 1
        if tag == "meta" and a.get("name"):
            self.meta[a["name"]] = a.get("content", "")
        self.en_titulo = tag == "title" or (self.en_titulo and tag != "body")
        self.h1 += tag == "h1"

    def handle_endtag(self, tag):
        if tag == "title":
            self.en_titulo = False

    def handle_data(self, d):
        if self.en_titulo:
            self.titulo += d


paginas = {}
for f in sorted(DOCS.rglob("*.html")):
    p = Pagina()
    p.feed(f.read_text(encoding="utf-8"))
    paginas[f] = p

externos, titulos = collections.defaultdict(set), collections.defaultdict(list)
for f, p in paginas.items():
    nombre = f.relative_to(DOCS).as_posix()
    for i, n in p.ids.items():
        if n > 1:
            fallas.append(f"{nombre}: el id «{i}» está {n} veces")
    if p.sin_alt:
        fallas.append(f"{nombre}: {p.sin_alt} imágenes sin alt")
    if not p.titulo.strip():
        fallas.append(f"{nombre}: sin título")
    if "noindex" not in p.meta.get("robots", ""):
        titulos[p.titulo.strip()].append(nombre)
        if not p.meta.get("description"):
            fallas.append(f"{nombre}: sin descripción")
    for u in p.enlaces:
        x = urlsplit(u)
        if u.startswith(SITIO):
            destino = DOCS / unquote(x.path).lstrip("/")
        elif x.scheme in ("http", "https"):
            externos[u].add(nombre)
            continue
        elif x.scheme or u.startswith("//"):
            continue
        else:
            destino = (f.parent / unquote(x.path)).resolve() if x.path else f
        if destino.is_dir():
            destino = destino / "index.html"
        if not destino.exists():
            fallas.append(f"{nombre}: no existe {u}")
        # En las páginas con rutas propias (juegos.html#sopa) el ancla no es un id.
        elif x.fragment and destino in paginas and not paginas[destino].ids.get(unquote(x.fragment)):
            if destino.name in ("glosario.html", "material.html", "acerca.html", "privacidad.html", "trabajos.html"):
                fallas.append(f"{nombre}: no existe el ancla {u}")

for t, ps in titulos.items():
    if len(ps) > 1:
        avisos.append(f"título repetido «{t}»: {', '.join(ps[:4])}")

# Service worker: todo lo que guarda de antemano tiene que existir.
sw = (DOCS / "sw.js").read_text(encoding="utf-8")
if "__VERSION__" in sw or "__ARCHIVOS__" in sw:
    fallas.append("sw.js: quedó sin generar")
for nombre in ("PAGINAS", "ARCHIVOS", "PREGUNTAS"):
    m = re.search(r"\b" + nombre + r"\s*=\s*([\[{].*?[\]}])\s*[;,]", sw, re.S)
    if not m:
        avisos.append(f"sw.js: no pude leer {nombre}")
        continue
    try:
        lista = json.loads(m.group(1))
    except ValueError:
        avisos.append(f"sw.js: no pude leer {nombre}")
        continue
    for u in lista:
        d = DOCS / unquote(urlsplit(str(u)).path).lstrip("/")
        if not (d.exists() or (d / "index.html").exists()):
            fallas.append(f"sw.js guarda {u}, que no existe")

# Registro de cambios: completo y del más reciente al más antiguo.
cambios = yaml.safe_load((RAIZ / "contenido" / "cambios.yaml").read_text(encoding="utf-8"))
for c in cambios:
    if not all(c.get(k) for k in ("fecha", "pr", "titulo", "cambios")):
        fallas.append(f"cambios.yaml: falta un dato en {c}")
if [str(c["fecha"]) for c in cambios] != sorted((str(c["fecha"]) for c in cambios), reverse=True):
    fallas.append("cambios.yaml: no va del más reciente al más antiguo")

# Banco de preguntas de Inglés.
sys.path.insert(0, str(RAIZ / "herramientas" / "preguntas"))
from revisa import revisa as revisa_banco  # noqa: E402
fallas += revisa_banco()

# Claves privadas en lo que se sube. La configuración web de Firebase (AIza…) es pública por diseño.
SECRETO = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\"private_key\"\s*:|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}|\bsk-[A-Za-z0-9_-]{30,}|\bAKIA[0-9A-Z]{16}\b")
for ruta in subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=RAIZ, capture_output=True, text=True, check=True).stdout.split("\0"):
    f = RAIZ / ruta
    if ruta and f.is_file() and f.suffix in {".html", ".js", ".mjs", ".json", ".py", ".yaml", ".yml", ".md", ".txt", ".css"} and f != Path(__file__).resolve():
        if SECRETO.search(f.read_text(encoding="utf-8", errors="ignore")):
            fallas.append(f"{ruta}: parece llevar una clave privada")


def abre(u):
    try:
        r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (revision de enlaces)"})
        with urllib.request.urlopen(r, timeout=20):
            return u, None
    except urllib.error.HTTPError as e:
        # 403 y 429 suelen ser sitios que no aceptan programas: se revisan a mano.
        return u, ("a mano" if e.code in (401, 403, 405, 429) else "falla", f"HTTP {e.code}")
    except Exception as e:  # noqa: BLE001
        return u, ("a mano", str(getattr(e, "reason", e))[:80])


if "--enlaces" in sys.argv:
    with ThreadPoolExecutor(12) as ex:
        for u, e in ex.map(abre, sorted(externos)):
            if e:
                (fallas if e[0] == "falla" else avisos).append(f"{e[1]}: {u} (en {sorted(externos[u])[0]})")

print(f"{len(paginas)} páginas, {sum(len(p.enlaces) for p in paginas.values())} enlaces y archivos, {len(externos)} enlaces externos")
for a in avisos:
    print("AVISO ", a)
for x in fallas:
    print("FALLA ", x)
print("Todo bien" if not fallas else f"{len(fallas)} fallas: no publicar")
sys.exit(bool(fallas))
