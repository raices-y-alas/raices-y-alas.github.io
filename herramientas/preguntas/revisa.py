#!/usr/bin/env python3
"""Revisa el banco de Inglés (contenido/preguntas-ingles/). Uso: python3 herramientas/preguntas/revisa.py

Busca lo que un programa sí puede ver: 300 preguntas por capítulo, 4 opciones distintas, explicación en cada una,
claves fuera de rango, dos opciones que significan lo mismo, preguntas iguales con respuesta distinta y formas que
también son correctas (travelling, got, danced and sang / sang and danced) usadas como opción incorrecta.
No ve si una frase admite dos respuestas por su sentido: eso se lee a mano (ver REVISION.md). También lo usa
herramientas/revisar/revisar.py antes de publicar.
"""
import collections
import re
import sys
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[2]
CARGA = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
# Variantes correctas (inglés británico o doble forma) que no pueden ir como opción incorrecta.
TAMBIEN_BIEN = {"travelling", "travelled", "cancelled", "cancelling", "learnt", "dreamt", "burnt", "spelt", "smelt", "spilt", "colour", "favourite",
                "neighbour", "programme", "theatre", "centre", "organise", "practise", "labelled", "modelling", "judgement", "leapt", "jewellery",
                "proven", "dove", "lit", "mown", "sewn", "cactuses", "funguses", "mediums", "dryer"}


def sin_orden(t):
    """«danced and sang» y «sang and danced» quedan iguales."""
    return re.sub(r"(\w+) (and|or) (\w+)", lambda m: f" {m[2]} ".join(sorted((m[1], m[3]))), t.lower())


def revisa():
    fallas = []
    libro = yaml.load((RAIZ / "contenido" / "libro-ingles.yaml").read_text(encoding="utf-8"), CARGA)["capitulos"]
    sentido = collections.defaultdict(set)
    for c in libro:
        for v in c.get("vocab") or []:
            sentido[v[0].lower()].add(v[1])
        for v in c.get("verbos") or []:
            if len(v) > 3:
                sentido[v[0].lower()].add(v[3])
    for c in libro:
        n = c["n"]
        d = yaml.load((RAIZ / "contenido" / "preguntas-ingles" / f"cap-{n:02d}.yaml").read_text(encoding="utf-8"), CARGA)
        falla = lambda t, q: fallas.append(f"banco de Inglés, cap. {n}: {t}: {q}")  # noqa: E731, B023
        if len(d["preguntas"]) + len(d["vof"]) != 300:
            falla("no son 300", len(d["preguntas"]) + len(d["vof"]))
        manual = {q[0] for q in c.get("preguntas") or []}
        if not manual <= {q[0] for q in d["preguntas"]}:
            falla("libro-ingles.yaml cambió, falta correr genera.py", sorted(manual - {q[0] for q in d["preguntas"]})[0])
        iguales = collections.defaultdict(set)
        for p, ops, i, e, tipo in d["preguntas"]:
            ops = [str(o) for o in ops]
            if len(ops) != 4 or not 0 <= i < len(ops):
                falla("opciones o clave mal", p)
                continue
            ok = ops[i]
            if len({o.strip().lower() for o in ops}) < 4:
                falla("opciones repetidas", p)
            if len(str(e or "")) < 4:
                falla("sin explicación", p)
            iguales[p].add((ok, frozenset(ops)))
            m = re.search(r"«(.+?)»", p)
            if tipo == "Vocabulario" and m and m[1].lower() == ok.lower():
                falla("la pregunta dice la respuesta", p)
            for o in ops:
                if o == ok:
                    continue
                if o.lower() in TAMBIEN_BIEN or (o == "got" and ok == "gotten"):
                    falla(f"«{o}» también es correcta", p)
                if tipo == "Oraciones" and sin_orden(o) == sin_orden(ok):
                    falla(f"«{o}» también es correcta", p)
                if tipo == "Vocabulario" and m and (o in sentido.get(m[1].lower(), ()) or m[1] in sentido.get(o.lower(), ())):
                    falla(f"«{o}» también es correcta", p)
        for p, rs in iguales.items():
            if not re.search(r"¿Cuál (está|oración)|Which (is|sent|word)", p):
                for ok, ops in rs:
                    if any(ok2 != ok and ok2 in ops and ok in ops2 for ok2, ops2 in rs):
                        falla("misma pregunta con respuestas distintas", p)
        vof = collections.defaultdict(set)
        for p, v, e in d["vof"]:
            vof[p].add(v)
            if not e:
                falla("sin explicación", p)
        for p, vs in vof.items():
            if len(vs) > 1:
                falla("verdadera y falsa a la vez", p)
    return fallas


if __name__ == "__main__":
    f = revisa()
    print("\n".join(f) or "Banco de Inglés: 28 capítulos sin fallas")
    sys.exit(bool(f))
