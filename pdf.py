#!/usr/bin/env python3
"""Genera el PDF con diseño de Raíces y Alas para cada trabajo.

Uso:
  python3 pdf.py              # todos los trabajos sin PDF o con cambios
  python3 pdf.py <slug> ...   # solo esos trabajos (se regeneran siempre)

Los PDF quedan en contenido/trabajos/pdf/<slug>.pdf y se suben al repositorio.
Un trabajo con `pdf: no` en su ficha no lleva PDF.
Requiere: pandoc, pdflatex y rsvg-convert (solo para carteles en SVG).
"""
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

from build import CONTENIDO, SITIO, TIPOS, leer_md

TRABAJOS = CONTENIDO / "trabajos"
SALIDA_PDF = TRABAJOS / "pdf"
PLANTILLA = CONTENIDO / "plantillas" / "trabajo.tex"

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

ESPECIALES = {
    "\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#",
    "_": r"\_", "{": r"\{", "}": r"\}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}",
}


def tex(texto):
    return "".join(ESPECIALES.get(c, c) for c in str(texto))


def fecha_larga(valor):
    if isinstance(valor, date):
        return f"{valor.day} de {MESES[valor.month - 1]} de {valor.year}"
    return tex(valor) if valor else ""


def md_a_latex(cuerpo):
    r = subprocess.run(
        ["pandoc", "-f", "markdown", "-t", "latex", "--wrap=preserve"],
        input=cuerpo, capture_output=True, text=True, check=True,
    )
    return r.stdout


def imagen_cartel(meta, carpeta_tmp):
    ruta = TRABAJOS / meta["imagen"]
    if ruta.suffix.lower() == ".svg":
        destino = Path(carpeta_tmp) / (ruta.stem + "-imagen.pdf")
        subprocess.run(["rsvg-convert", "-f", "pdf", "-o", str(destino), str(ruta)], check=True)
        ruta = destino
    return (
        "\\begin{center}\n"
        f"\\includegraphics[width=\\linewidth,height=0.5\\textheight,keepaspectratio]{{{ruta}}}\n"
        "\\end{center}\n"
    )


def generar(ruta_md):
    meta, cuerpo = leer_md(ruta_md)
    slug = ruta_md.stem
    if str(meta.get("pdf", "")).lower() in ("no", "false"):
        return None
    autores = meta["autores"] if isinstance(meta["autores"], list) else [meta["autores"]]
    url = f"{SITIO['url']}/trabajos/{slug}.html"
    clave = ""
    if meta.get("palabras_clave"):
        clave = r"\textbf{Palabras clave:} " + ", ".join(tex(p) for p in meta["palabras_clave"])
    cita = (
        f"{tex(', '.join(autores))} ({tex(meta['generacion'])}). "
        f"\\textit{{{tex(meta['titulo'])}}}. Raíces y Alas. \\url{{{url}}}"
    )
    with tempfile.TemporaryDirectory() as tmp:
        imagen = imagen_cartel(meta, tmp) if meta["tipo"] == "cartel" and meta.get("imagen") else ""
        reemplazos = {
            "<<TIPO>>": meta["tipo"],
            "<<TIPO_NOMBRE>>": TIPOS[meta["tipo"]],
            "<<NIVEL>>": tex(meta["nivel"]),
            "<<MATERIA>>": tex(meta["materia"]),
            "<<GENERACION>>": tex(meta["generacion"]),
            "<<TITULO>>": tex(meta["titulo"]),
            "<<AUTORES>>": tex(", ".join(autores)),
            "<<RESUMEN>>": tex(meta["resumen"]),
            "<<CLAVE>>": clave,
            "<<IMAGEN>>": imagen,
            "<<CUERPO>>": md_a_latex(cuerpo),
            "<<CITA>>": cita,
            "<<FECHA>>": fecha_larga(meta.get("fecha")),
            "<<URL>>": tex(url),
            "<<RUTA_TRABAJOS>>": str(TRABAJOS),
        }
        doc = PLANTILLA.read_text(encoding="utf-8")
        for k, v in reemplazos.items():
            doc = doc.replace(k, v)
        archivo = Path(tmp) / f"{slug}.tex"
        archivo.write_text(doc, encoding="utf-8")
        for _ in range(2):  # dos pasadas para el total de páginas
            r = subprocess.run(
                ["pdflatex", "-interaction=nonstopmode", "-halt-on-error", archivo.name],
                cwd=tmp, capture_output=True, text=True,
            )
            if r.returncode != 0:
                errores = [l for l in r.stdout.splitlines() if l.startswith("!")]
                raise SystemExit(f"{slug}: error de LaTeX: {errores[:3]}")
        SALIDA_PDF.mkdir(exist_ok=True)
        destino = SALIDA_PDF / f"{slug}.pdf"
        shutil.copy(Path(tmp) / f"{slug}.pdf", destino)
    return destino


def main():
    elegidos = set(sys.argv[1:])
    for ruta in sorted(TRABAJOS.glob("*.md")):
        destino = SALIDA_PDF / f"{ruta.stem}.pdf"
        if elegidos:
            if ruta.stem not in elegidos:
                continue
        elif destino.exists() and destino.stat().st_mtime >= ruta.stat().st_mtime:
            continue
        hecho = generar(ruta)
        if hecho:
            print(f"PDF: {hecho.relative_to(CONTENIDO.parent)}")


if __name__ == "__main__":
    main()
