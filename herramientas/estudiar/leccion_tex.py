#!/usr/bin/env python3
"""Hace el .tex (para PDF) de una clase de la sección Estudiar, para subirla también a Material.

Uso: python3 herramientas/estudiar/leccion_tex.py <slug> > salida.tex
Toma la clase de contenido/estudiar.yaml y, si tiene `capitulo`, la prueba de práctica de
contenido/libro-ingles.yaml (sin respuestas: se revisan en la página). Compila con pdflatex, sin babel.
"""
import random
import re
import sys
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[2]


def tex(s):
    s = str(s)
    for a, b in (("\\", r"\textbackslash{}"), ("&", r"\&"), ("%", r"\%"), ("$", r"\$"), ("#", r"\#"),
                 ("_", r"\_"), ("{", r"\{"), ("}", r"\}"), ("~", r"\textasciitilde{}"), ("^", r"\^{}")):
        s = s.replace(a, b)
    s = s.replace("\\textbackslash\\{\\}", r"\textbackslash{}")
    s = s.replace("’", "'").replace("“", "``").replace("”", "''")
    s = re.sub(r'"([^"]+)"', r"``\1''", s)
    s = re.sub(r"[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F]", "", s)
    return s


def md(texto):
    """Markdown mínimo: párrafos, listas con '- ', **negritas** y *cursivas*."""
    out, lista = [], False
    for bloque in texto.strip().split("\n"):
        l = bloque.rstrip()
        if l.startswith("- "):
            if not lista:
                out.append(r"\begin{itemize}[leftmargin=1.4em,itemsep=2pt]")
                lista = True
            out.append(r"\item " + inline(l[2:]))
            continue
        if lista:
            out.append(r"\end{itemize}")
            lista = False
        out.append(inline(l) if l else "")
    if lista:
        out.append(r"\end{itemize}")
    return "\n".join(out)


def inline(s):
    s = tex(s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\\textbf{\1}", s)
    s = re.sub(r"\*(.+?)\*", r"\\emph{\1}", s)
    return s


def main(slug):
    datos = yaml.safe_load((RAIZ / "contenido" / "estudiar.yaml").read_text(encoding="utf-8"))
    l = next(x for x in datos["lecciones"] if x["slug"] == slug)
    libro = {c["n"]: c for c in yaml.safe_load((RAIZ / "contenido" / "libro-ingles.yaml").read_text(encoding="utf-8"))["capitulos"]}
    cap = l.get("capitulo")
    partes = []
    for i, p in enumerate(l["partes"], 1):
        cuerpo = md(p.get("texto", ""))
        if p.get("ejemplos"):
            filas = "\n".join(rf"\textbf{{{tex(e[0])}}} & {tex(e[1]) if len(e) > 1 else ''} \\" for e in p["ejemplos"])
            cuerpo += "\n\n\\medskip\\begin{tabularx}{\\linewidth}{@{}>{\\raggedright\\arraybackslash}p{0.46\\linewidth}X@{}}\n\\rowcolor{gris}\\textsf{\\small Inglés} & \\textsf{\\small Español}\\\\\n" + filas + "\n\\end{tabularx}"
        if p.get("traduccion"):
            cuerpo += "\n\n{\\small\\color{suave}\\textit{En español:} " + tex(p["traduccion"]) + "}"
        partes.append(f"\\parte{{{i}}}{{{len(l['partes'])}}}{{{tex(p['titulo'])}}}\n{cuerpo}\n")
    ideas = "\n".join(r"\item " + inline(x) for x in l.get("ideas", []))
    prueba = ""
    if cap and cap in libro:
        items = []
        qs = libro[cap].get("preguntas", [])
        lugares = [j % 4 for j in range(len(qs))]  # igual que revuelve_opciones() en build.py
        azar = random.Random(f"cap-{cap}")
        azar.shuffle(lugares)
        while any(lugares[j] == lugares[j + 1] == lugares[j + 2] for j in range(len(lugares) - 2)):
            azar.shuffle(lugares)  # que no salga la misma letra tres veces seguidas
        for k, q in enumerate(qs):
            opciones = list(q[1])
            destino = lugares[k] % len(opciones)
            opciones[q[2]], opciones[destino] = opciones[destino], opciones[q[2]]
            ops = " \\quad ".join(f"{chr(97 + j)}) {tex(o)}" for j, o in enumerate(opciones))
            items.append(rf"\item {tex(q[0])}\\ {ops}")
        prueba = ("\\section*{Prueba de práctica}\nSin reloj y sin calificación: contesta en tu libreta y revisa tus respuestas en la sección "
                  "\\textbf{Estudiar} de Raíces y Alas, donde cada pregunta trae su explicación.\n\\begin{enumerate}[itemsep=6pt]\n"
                  + "\n".join(items) + "\n\\end{enumerate}\n")
    return rf"""\documentclass[11pt]{{article}}
\usepackage[utf8]{{inputenc}}
\usepackage[T1]{{fontenc}}
\DeclareUnicodeCharacter{{026A}}{{\textsc{{i}}}}
\DeclareUnicodeCharacter{{2192}}{{\ensuremath{{\rightarrow}}}}
\usepackage{{lmodern}}
\usepackage[letterpaper,margin=2cm]{{geometry}}
\usepackage[table]{{xcolor}}
\usepackage{{tabularx,array,enumitem,needspace}}
\usepackage[most]{{tcolorbox}}
\definecolor{{azul}}{{HTML}}{{1D3FCF}}
\definecolor{{gris}}{{HTML}}{{E5E1D8}}
\definecolor{{suave}}{{HTML}}{{4F4D48}}
\definecolor{{crema}}{{HTML}}{{F5E5DA}}
\setlength{{\parindent}}{{0pt}}
\setlength{{\parskip}}{{6pt}}
\hyphenpenalty=10000 \exhyphenpenalty=10000 \sloppy
\renewcommand{{\arraystretch}}{{1.35}}
\newcommand{{\parte}}[3]{{\par\bigskip\needspace{{7\baselineskip}}{{\color{{suave}}\textsf{{\footnotesize PARTE #1 DE #2}}}}\\[-2pt]{{\Large\bfseries\sffamily #3}}\par\nopagebreak}}
\pagestyle{{plain}}
\begin{{document}}
{{\color{{azul}}\textsf{{\small\bfseries INGLÉS · RAÍCES Y ALAS · ESTUDIAR}}}}\par
{{\LARGE\bfseries\sffamily {tex(l['titulo'])}}}\par
{tex(l.get('descripcion', ''))}
\begin{{tcolorbox}}[colback=crema,colframe=crema,arc=2pt,title={{\color{{black}}\bfseries Resumen: lo más importante}},coltitle=black,colbacktitle=crema]
\begin{{itemize}}[leftmargin=1.2em,itemsep=2pt]
{ideas}
\end{{itemize}}
\end{{tcolorbox}}
Lee una parte a la vez. Al terminar cada una, di en voz alta los ejemplos en inglés. En la sección Estudiar de la página puedes escuchar cada ejemplo.
{''.join(partes)}
{prueba}
\end{{document}}
"""


if __name__ == "__main__":
    sys.stdout.write(main(sys.argv[1]))
