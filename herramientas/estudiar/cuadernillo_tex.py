#!/usr/bin/env python3
"""Cuadernillos de práctica por capítulo del libro de inglés (PDF para Material y para Tarjetas).

Uso:
  python3 herramientas/estudiar/cuadernillo_tex.py <n>        → escribe el .tex del capítulo n en la salida estándar
  python3 herramientas/estudiar/cuadernillo_tex.py --todos    → hace y compila los 28 en
                                                                contenido/material/2026-2027/ingles/cuadernillos/
Cada cuadernillo trae: vocabulario y verbos del capítulo, ejercicios (traducir, escribir en inglés, completar
verbos, ordenar oraciones, verdadero o falso, opción múltiple y escritura libre) y las respuestas en la última
página. Sale de contenido/libro-ingles.yaml y del banco contenido/preguntas-ingles/cap-NN.yaml. Es determinista
(el azar sale del número de capítulo). Compila con pdflatex, sin babel.
"""
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from leccion_tex import tex  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
CARPETA = "2026-2027/ingles/cuadernillos"


def slug(t):
    import unicodedata
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"^extension (b1|b2|c1): ", "", t).replace("'", "").replace("’", "")
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return "-".join(t.split("-")[:4])


def archivo(c):
    return f"{CARPETA}/cap-{c['n']:02d}-{slug(c['titulo'])}.pdf"


def linea(ancho="5cm"):
    return rf"\rule{{{ancho}}}{{0.4pt}}"


def cuadernillo(c, banco):
    azar = random.Random(f"cuadernillo-{c['n']}")
    vocab = [v for v in c.get("vocab") or [] if not re.search(r"\d", v[0])]
    verbos = c.get("verbos") or []
    resp = []

    # Vocabulario y verbos
    lista_vocab = "\n".join(rf"\item[] \textbf{{{tex(v[0])}}} · {tex(v[1])}" for v in c.get("vocab") or [])
    tabla_verbos = ""
    if verbos:
        filas = "\n".join(rf"\textbf{{{tex(v[0])}}} & {tex(v[1])} & {tex(v[2])} & {tex(v[3])} \\ \hline" for v in verbos)
        tabla_verbos = (r"\subsection*{Verbos}" "\n" r"\begin{tabularx}{\linewidth}{|l|l|l|X|}\hline\rowcolor{gris}Forma base & Pasado & Participio & Español \\ \hline" "\n" + filas + "\n" r"\end{tabularx}")

    ejercicios, n_ej = [], 0

    def ejercicio(titulo, instruccion, cuerpo):
        nonlocal n_ej
        n_ej += 1
        ejercicios.append(rf"\ejercicio{{{n_ej}}}{{{titulo}}}" + "\n" + instruccion + "\n\n\\smallskip\n" + cuerpo)
        return n_ej

    # A y B: traducir
    mezcla = vocab[:]
    azar.shuffle(mezcla)
    a, b = mezcla[:8], mezcla[8:16]
    items = "\n".join(rf"\item \textbf{{{tex(v[0])}}}~\hrulefill" for v in a)
    k = ejercicio("Traduce al español", "Escribe el significado de cada palabra.", r"\begin{enumerate}[itemsep=6pt]\begin{multicols}{2}" + items + r"\end{multicols}\end{enumerate}")
    resp.append((k, "; ".join(f"{i + 1}. {tex(v[1])}" for i, v in enumerate(a))))
    if b:
        items = "\n".join(rf"\item {tex(v[1])}~\hrulefill" for v in b)
        k = ejercicio("Escríbelo en inglés", "Escribe la palabra en inglés. Cuida la ortografía.", r"\begin{enumerate}[itemsep=6pt]\begin{multicols}{2}" + items + r"\end{multicols}\end{enumerate}")
        resp.append((k, "; ".join(f"{i + 1}. {tex(v[0])}" for i, v in enumerate(b))))

    # C: verbos
    if len(verbos) >= 3:
        vs = verbos[:]
        azar.shuffle(vs)
        vs = vs[:8]
        filas, claves = [], []
        for i, v in enumerate(vs):
            dar = azar.choice([0, 3])  # se da la forma base o el significado
            celdas = [tex(v[j]) if j == dar else "" for j in range(4)]
            filas.append(rf"{i + 1} & " + " & ".join(celdas) + r" \\[4pt] \hline")
            claves.append(f"{i + 1}. " + ", ".join(tex(v[j]) for j in range(4) if j != dar))
        k = ejercicio("Completa la tabla de verbos", "Llena los espacios vacíos con las formas que faltan.",
                      r"\begin{tabularx}{\linewidth}{|c|X|X|X|X|}\hline\rowcolor{gris} & Forma base & Pasado & Participio & Español \\ \hline" + "\n" + "\n".join(filas) + r"\end{tabularx}")
        resp.append((k, "; ".join(claves)))

    # D: ordenar oraciones
    ors = [o[0] for o in c.get("oraciones") or [] if 3 <= len(o[0].split()) <= 11]
    azar.shuffle(ors)
    ors = ors[:5]
    if ors:
        items = []
        for o in ors:
            pal = o.split()
            rev = pal[:]
            for _ in range(10):
                azar.shuffle(rev)
                if rev != pal:
                    break
            items.append(r"\item " + " / ".join(tex(p) for p in rev) + r"\\[2pt]" + linea(r"\linewidth"))
        k = ejercicio("Ordena las oraciones", "Acomoda las palabras para formar una oración correcta y escríbela en la línea.",
                      r"\begin{enumerate}[itemsep=8pt]" + "\n".join(items) + r"\end{enumerate}")
        resp.append((k, "; ".join(f"{i + 1}. {tex(o)}." for i, o in enumerate(ors))))

    # E: verdadero o falso
    vof = (banco.get("vof") or [])[:]
    azar.shuffle(vof)
    vof = vof[:6]
    if vof:
        items = "\n".join(rf"\item {tex(v[0])} \hfill (\quad V \quad / \quad F \quad)" for v in vof)
        k = ejercicio("Verdadero o falso", "Encierra V si es verdadero o F si es falso. Si es falso, escribe en tu libreta por qué.",
                      r"\begin{enumerate}[itemsep=5pt]" + items + r"\end{enumerate}")
        resp.append((k, "; ".join(f"{i + 1}. {'V' if v[1] else 'F'}" + ("" if v[1] else f" ({tex(v[2])})") for i, v in enumerate(vof))))

    # F: opción múltiple (del banco, sin repetir las de la prueba de la clase)
    del_libro = {q[0] for q in c.get("preguntas") or []}
    pool = [q for q in banco.get("preguntas") or [] if q[0] not in del_libro and len(q[1]) == 4]
    elegidas, vistos = [], set()
    for tipo, cuantas in (("Gramática", 4), ("Verbos", 2), ("Ortografía", 2), ("Vocabulario", 2)):
        cand = [q for q in pool if q[4] == tipo]
        azar.shuffle(cand)
        for q in cand:
            if len([x for x in elegidas if x[4] == tipo]) >= cuantas:
                break
            if q[0] not in vistos:
                elegidas.append(q)
                vistos.add(q[0])
    resto = [q for q in pool if q[0] not in vistos]
    azar.shuffle(resto)
    elegidas += resto[:max(0, 8 - len(elegidas))]
    elegidas = elegidas[:8]
    azar.shuffle(elegidas)
    if elegidas:
        items, claves = [], []
        for i, q in enumerate(elegidas):
            orden = list(range(4))
            azar.shuffle(orden)
            ops = [q[1][j] for j in orden]
            correcta = orden.index(q[2])
            items.append(rf"\item {tex(q[0])}\\ " + r" \quad ".join(f"{chr(97 + j)}) {tex(o)}" for j, o in enumerate(ops)))
            claves.append(f"{i + 1}. {chr(97 + correcta)}")
        k = ejercicio("Elige la respuesta correcta", "Encierra la letra de la respuesta correcta.",
                      r"\begin{enumerate}[itemsep=5pt]" + "\n".join(items) + r"\end{enumerate}")
        resp.append((k, "; ".join(claves)))

    # G: escritura libre
    muestra = ", ".join(tex(v[0]) for v in mezcla[16:22] or mezcla[:6])
    ejercicio("Escribe", rf"Escribe en inglés de 5 a 8 oraciones tuyas sobre el tema del capítulo ({tex(c.get('tema', '').lower())}). Usa por lo menos cinco palabras del vocabulario, por ejemplo: \textit{{{muestra}}}. Después léelas en voz alta.",
              "\n".join(r"\par\medskip" + linea(r"\linewidth") for _ in range(6)))

    claves = "\n".join(rf"\textbf{{Ejercicio {k}.}} {txt}\par\smallskip" for k, txt in resp)
    return rf"""\documentclass[11pt]{{article}}
\usepackage[utf8]{{inputenc}}
\usepackage[T1]{{fontenc}}
\DeclareUnicodeCharacter{{2192}}{{\ensuremath{{\rightarrow}}}}
\DeclareUnicodeCharacter{{2014}}{{---}}
\DeclareUnicodeCharacter{{2026}}{{\ldots}}
\DeclareUnicodeCharacter{{00B0}}{{\ensuremath{{^\circ}}}}
\DeclareUnicodeCharacter{{026A}}{{\textsc{{i}}}}
\usepackage{{lmodern}}
\usepackage[letterpaper,margin=1.8cm]{{geometry}}
\usepackage[table]{{xcolor}}
\usepackage{{tabularx,array,enumitem,needspace,multicol}}
\usepackage[most]{{tcolorbox}}
\definecolor{{azul}}{{HTML}}{{1D3FCF}}
\definecolor{{gris}}{{HTML}}{{E5E1D8}}
\definecolor{{suave}}{{HTML}}{{4F4D48}}
\definecolor{{crema}}{{HTML}}{{F5E5DA}}
\setlength{{\parindent}}{{0pt}}
\setlength{{\parskip}}{{4pt}}
\setlength{{\columnsep}}{{1.2cm}}
\hyphenpenalty=10000 \exhyphenpenalty=10000 \sloppy
\renewcommand{{\arraystretch}}{{1.3}}
\newcommand{{\ejercicio}}[2]{{\par\bigskip\needspace{{6\baselineskip}}{{\color{{azul}}\sffamily\bfseries\large #1. #2}}\par\nopagebreak}}
\pagestyle{{plain}}
\begin{{document}}
{{\color{{azul}}\textsf{{\small\bfseries INGLÉS · RAÍCES Y ALAS · CUADERNILLO DE PRÁCTICA}}}}\par
{{\LARGE\bfseries\sffamily Capítulo {c['n']} · {tex(c['titulo'])}}}\par
{tex(c.get('tema', ''))}. Nivel {c.get('nivel', '')}.

\medskip
Nombre: {linea('8cm')} \hfill Fecha: {linea('3.5cm')}

\begin{{tcolorbox}}[colback=crema,colframe=crema,arc=2pt]
\textbf{{Cómo usar este cuadernillo.}} Primero lee el vocabulario en voz alta. Luego resuelve los ejercicios sin ver la lista; si te atoras, búscala y sigue. Al final revisa con las respuestas de la última página. En Estudiar → Tarjetas de repaso puedes oír cada palabra.
\end{{tcolorbox}}

\section*{{Vocabulario}}
\begin{{multicols}}{{3}}
\begin{{itemize}}[leftmargin=0pt,itemsep=0pt,label={{}}]
{lista_vocab}
\end{{itemize}}
\end{{multicols}}
{tabla_verbos}

\section*{{Ejercicios}}
{chr(10).join(ejercicios)}

\newpage
\section*{{Respuestas}}
Revisa cuando termines. En el ejercicio de escritura no hay una sola respuesta: pide a un compañero o a tu maestro que lo lea.

{claves}
\end{{document}}
"""


def datos():
    libro = yaml.safe_load((RAIZ / "contenido" / "libro-ingles.yaml").read_text(encoding="utf-8"))["capitulos"]
    for c in libro:
        banco = yaml.safe_load((RAIZ / "contenido" / "preguntas-ingles" / f"cap-{c['n']:02d}.yaml").read_text(encoding="utf-8"))
        yield c, banco


def todos():
    destino = RAIZ / "contenido" / "material" / CARPETA
    destino.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for c, banco in datos():
            t = Path(tmp) / f"cap{c['n']}.tex"
            t.write_text(cuadernillo(c, banco), encoding="utf-8")
            for _ in range(2):
                r = subprocess.run(["pdflatex", "-interaction=nonstopmode", "-halt-on-error", t.name], cwd=tmp, capture_output=True, text=True, errors="replace")
            if r.returncode:
                sys.exit(f"Error en el capítulo {c['n']}:\n" + r.stdout[-2000:])
            shutil.copy(Path(tmp) / f"cap{c['n']}.pdf", RAIZ / "contenido" / "material" / archivo(c))
            print("Listo:", archivo(c))


if __name__ == "__main__":
    if sys.argv[1:] == ["--todos"]:
        todos()
    else:
        n = int(sys.argv[1])
        c, banco = next((c, b) for c, b in datos() if c["n"] == n)
        sys.stdout.write(cuadernillo(c, banco))
