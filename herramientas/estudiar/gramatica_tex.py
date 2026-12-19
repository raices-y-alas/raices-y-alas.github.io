#!/usr/bin/env python3
"""Hace el .tex de la Guía de gramática de inglés (contenido/gramatica-ingles.yaml) para Material.

Uso: python3 herramientas/estudiar/gramatica_tex.py > guia.tex   (compilar con pdflatex, sin babel)
Las respuestas de la mini prueba van al final. El orden de las opciones es el mismo que en la página
(revuelve_gramatica en build.py).
"""
import random
import sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from leccion_tex import tex  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]


def revuelve_gramatica(tid, i, opciones, correcta):
    orden = list(range(len(opciones)))
    random.Random(f"gram-{tid}-{i}").shuffle(orden)
    return [opciones[j] for j in orden], orden.index(correcta)


PREAMBULO = r"""\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\DeclareUnicodeCharacter{2192}{\ensuremath{\rightarrow}}
\DeclareUnicodeCharacter{2014}{---}
\DeclareUnicodeCharacter{2026}{\ldots}
\DeclareUnicodeCharacter{00B0}{\ensuremath{^\circ}}
\usepackage{lmodern}
\usepackage[letterpaper,margin=1.8cm]{geometry}
\usepackage[table]{xcolor}
\usepackage{tabularx,array,enumitem,needspace,multicol,pifont}
\usepackage[most]{tcolorbox}
\definecolor{azul}{HTML}{1D3FCF}
\definecolor{gris}{HTML}{E5E1D8}
\definecolor{suave}{HTML}{4F4D48}
\definecolor{crema}{HTML}{F5E5DA}
\definecolor{rojo}{HTML}{B02525}
\definecolor{verde}{HTML}{237A35}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\hyphenpenalty=10000 \exhyphenpenalty=10000 \sloppy
\renewcommand{\arraystretch}{1.3}
\newcommand{\sub}[1]{\par\smallskip{\sffamily\bfseries\color{azul}#1}\par\nopagebreak}
\pagestyle{plain}
"""


def main():
    temas = yaml.safe_load((RAIZ / "contenido" / "gramatica-ingles.yaml").read_text(encoding="utf-8"))["temas"]
    cuerpo, claves = [], []
    for k, t in enumerate(temas, 1):
        cuando = "\n".join(rf"\item {tex(x)}" for x in t.get("cuando", []))
        formula = "\n".join(rf"{tex(f[0])} & \textbf{{{tex(f[1])}}} \\ \hline" for f in t.get("formula", []))
        ejemplos = "\n".join(rf"\textbf{{{tex(e[0])}}} & {tex(e[1])} \\" for e in t.get("ejemplos", []))
        errores = "\n".join(rf"\item {{\color{{rojo}}\ding{{55}}~{tex(e[0])}}}\quad {{\color{{verde}}\ding{{51}}~\textbf{{{tex(e[1])}}}}}\\ {{\small\color{{suave}}{tex(e[2])}}}" for e in t.get("errores", []))
        preg, resp = [], []
        for i, q in enumerate(t.get("preguntas", [])):
            ops, c = revuelve_gramatica(t["id"], i, list(q[1]), q[2])
            preg.append(rf"\item {tex(q[0])}\\ " + r" \quad ".join(f"{chr(97 + j)}) {tex(o)}" for j, o in enumerate(ops)))
            resp.append(f"{i + 1}~{chr(97 + c)}")
        claves.append(rf"\textbf{{{k}.}} {tex(t['titulo'])}: " + ", ".join(resp))
        caps = ", ".join(str(n) for n in t.get("caps", []))
        cuerpo.append(rf"""
\needspace{{9\baselineskip}}
\begin{{tcolorbox}}[colback=azul,colframe=azul,arc=2pt,boxsep=2pt,left=6pt,top=3pt,bottom=3pt]
{{\color{{white}}\sffamily\bfseries\large {k}. {tex(t['titulo'])}\hfill\normalsize {t['nivel']}\quad{{\footnotesize cap. {caps}}}}}
\end{{tcolorbox}}
\textit{{{tex(t.get('idea', ''))}}}
\sub{{¿Cuándo se usa?}}
\begin{{itemize}}[leftmargin=1.2em,itemsep=0pt,topsep=0pt]
{cuando}
\end{{itemize}}
\sub{{Cómo se forma}}
\begin{{tabularx}}{{\linewidth}}{{@{{}}>{{\raggedright\arraybackslash}}p{{0.27\linewidth}}X@{{}}}}
\hline
{formula}
\end{{tabularx}}
\sub{{Ejemplos}}
\begin{{tabularx}}{{\linewidth}}{{@{{}}>{{\raggedright\arraybackslash}}p{{0.5\linewidth}}>{{\raggedright\arraybackslash}}X@{{}}}}
{ejemplos}
\end{{tabularx}}
{(r'\sub{Cuidado con estos errores}' + chr(10) + r'\begin{itemize}[leftmargin=1.2em,itemsep=2pt,topsep=0pt]' + chr(10) + errores + chr(10) + r'\end{itemize}') if errores else ''}
\sub{{Pruébate}}
\begin{{enumerate}}[leftmargin=1.6em,itemsep=3pt,topsep=0pt]
{chr(10).join(preg)}
\end{{enumerate}}
\bigskip
""")
    indice = "\n".join(rf"\item {tex(t['titulo'])} \hfill {{\color{{suave}}{t['nivel']}}}" for t in temas)
    return PREAMBULO + rf"""\begin{{document}}
{{\color{{azul}}\textsf{{\small\bfseries INGLÉS · RAÍCES Y ALAS · ESTUDIAR}}}}\par
{{\LARGE\bfseries\sffamily Guía de gramática del A1 al C2}}\par
Los {len(temas)} temas de gramática del libro de inglés, uno por uno: para qué sirve cada tema, cómo se forma, ejemplos, los errores más comunes y tres preguntas para probarte. Las respuestas están en la última página. En la sección Estudiar de la página puedes escuchar todos los ejemplos.

\begin{{tcolorbox}}[colback=crema,colframe=crema,arc=2pt,title={{\color{{black}}\bfseries Temas}},coltitle=black,colbacktitle=crema]
\begin{{multicols}}{{2}}
\begin{{enumerate}}[leftmargin=1.6em,itemsep=0pt,label=\arabic*.]
{indice}
\end{{enumerate}}
\end{{multicols}}
{{\small S = sujeto, V = verbo en forma base, V-ing = verbo con -ing, V3 = participio.}}
\end{{tcolorbox}}
{''.join(cuerpo)}
\newpage
\section*{{Respuestas de «Pruébate»}}
\begin{{multicols}}{{2}}
\small
{chr(10).join(c + r'\par' for c in claves)}
\end{{multicols}}
\end{{document}}
"""


if __name__ == "__main__":
    sys.stdout.write(main())
