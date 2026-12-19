"""Lee las situaciones en formato compacto (contenido/situaciones/<temática>.txt) y las revisa.

El formato está explicado arriba de cada archivo. build.py usa leer() y revisar(); también se puede correr solo:
    python3 herramientas/situaciones/compacto.py      → cuenta y revisa todas
"""
from pathlib import Path

NIVELES = ("A1", "A2", "B1", "B2")


def _partes(texto, minimo, donde):
    p = [x.strip() for x in texto.split("|")]
    if len(p) < minimo:
        raise ValueError(f"{donde}: faltan campos separados por «|»")
    return p


def leer(ruta, tema):
    out, s = [], None
    for n, linea in enumerate(Path(ruta).read_text(encoding="utf-8").splitlines(), 1):
        l = linea.strip()
        donde = f"{Path(ruta).name}:{n}"
        if not l or (l.startswith("#") and not l.startswith("## ")):
            continue
        if l.startswith("## "):
            p = _partes(l[3:], 5, donde)
            s = {"id": p[0], "nivel": p[1], "emoji": p[2], "titulo": p[3], "lugar": p[4], "tema": tema, "pasos": [], "_donde": donde}
            out.append(s)
            continue
        if s is None:
            raise ValueError(f"{donde}: texto antes de la primera situación")
        clave = l.split(":", 1)[0]
        if clave in ("papel", "meta") and ":" in l:
            s[clave] = l.split(":", 1)[1].strip()
        elif clave == "con" and ":" in l:
            p = _partes(l.split(":", 1)[1], 3, donde)
            s["persona"] = {"nombre": p[0], "emoji": p[1], "voz": p[2]}
        elif clave == "vocab" and ":" in l:
            s["vocab"] = [[a.strip(), b.strip()] for a, b in (x.split("=", 1) for x in l.split(":", 1)[1].split(";") if x.strip())]
        elif l[0] == ">":
            p = _partes(l[1:], 2, donde)
            paso = {"di": p[0], "es": p[1]}
            if len(p) > 2 and p[2]:
                paso["pista"] = p[2]
            s["pasos"].append(paso)
        elif l[0] in "+~-":
            if not s["pasos"]:
                raise ValueError(f"{donde}: opción antes de la primera línea «>»")
            p = _partes(l[1:], 3, donde)
            o = {"t": p[0], "es": p[1], "ok": {"+": 2, "~": 1, "-": 0}[l[0]], "fb": p[2]}
            if len(p) > 3 and p[3]:
                o["tambien"] = [x.strip() for x in p[3].split(";") if x.strip()]
            s["pasos"][-1].setdefault("op", []).append(o)
        else:
            raise ValueError(f"{donde}: no entiendo esta línea: {l[:60]}")
    return out


def revisar(lista):
    """Revisa que cada situación esté completa y que los saltos (va) lleven a pasos que existan."""
    errores, ids = [], set()
    for s in lista:
        d = s.get("_donde", s.get("id"))
        if s["id"] in ids:
            errores.append(f"{d}: id repetido {s['id']}")
        ids.add(s["id"])
        if s.get("nivel") not in NIVELES:
            errores.append(f"{d}: nivel {s.get('nivel')}")
        for k in ("papel", "meta", "persona", "pasos", "titulo", "lugar", "tema"):
            if not s.get(k):
                errores.append(f"{d}: falta {k}")
        pasos = s.get("pasos") or []
        if not pasos or pasos[-1].get("op"):
            errores.append(f"{d}: el último paso debe ser el cierre (sin opciones)")
        pid = {p["id"] for p in pasos if p.get("id")}
        for i, p in enumerate(pasos[:-1]):
            ops = p.get("op") or []
            if not ops:
                errores.append(f"{d}: el paso {i + 1} no tiene opciones")
            if not any(o["ok"] == 2 for o in ops):
                errores.append(f"{d}: el paso {i + 1} no tiene una opción natural (+)")
            if not p.get("pista"):
                errores.append(f"{d}: el paso {i + 1} no tiene pista")
            for o in ops:
                if o.get("va") and o["va"] not in pid:
                    errores.append(f"{d}: va a un paso que no existe ({o['va']})")
    return errores


if __name__ == "__main__":
    import sys
    raiz = Path(__file__).resolve().parents[2] / "contenido" / "situaciones"
    total, por = [], {}
    for f in sorted(raiz.glob("*.txt")):
        l = leer(f, f.stem)
        por[f.stem] = {}
        for s in l:
            por[f.stem][s["nivel"]] = por[f.stem].get(s["nivel"], 0) + 1
        total += l
    for t, n in por.items():
        print(t, sum(n.values()), n)
    print("Total nuevas:", len(total))
    e = revisar(total)
    print("\n".join(e) or "Sin errores.")
    sys.exit(1 if e else 0)
