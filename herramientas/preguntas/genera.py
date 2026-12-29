#!/usr/bin/env python3
"""Genera el banco de 300 preguntas por capítulo del Libro de Inglés.

Uso (desde la raíz del repositorio):
    python3 herramientas/preguntas/genera.py

Lee contenido/libro-ingles.yaml (vocabulario, verbos, oraciones, preguntas y V/F de cada capítulo)
y la gramática de cada capítulo (gramatica.py, en esta carpeta). Escribe
contenido/preguntas-ingles/cap-NN.yaml con 300 preguntas por capítulo:
  preguntas: [pregunta, [opciones], correcta (desde 0), explicación, tipo]
  vof:       [afirmación, true/false, explicación]
Las preguntas y V/F escritas a mano en libro-ingles.yaml siempre entran.
El resultado es determinista: volver a correrlo da lo mismo (semilla fija).
"""
import random
import re
import sys
import unicodedata
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import gramatica  # noqa: E402

TOTAL = 300
TIPOS = ["Vocabulario", "Ortografía", "Gramática", "Verbos", "Oraciones"]


# ---------- Diccionario (para que las palabras mal escritas no sean palabras reales) ----------
def diccionario():
    ws, prev = set(), ""
    for line in (RAIZ / "estaticos" / "diccionario-en.txt").read_text(encoding="utf-8").splitlines():
        m = re.match(r"(\d*)(.*)", line)
        k = int(m.group(1) or 0)
        w = prev[:k] + m.group(2)
        ws.add(w)
        prev = w
    return ws


DIC = diccionario()


def es_palabra(w):
    return w.lower() in DIC


# ---------- Utilidades ----------
def L(n, es, en):
    """Indicación en español hasta el A2 (capítulos 1-10) y en inglés desde el B1."""
    return es if n <= 10 else en


def sin_acentos(t):
    return "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")


def raiz_es(t):
    """Palabras clave de un significado en español, para no poner sinónimos como distractores."""
    t = sin_acentos(t.lower())
    t = re.sub(r"\(.*?\)", " ", t)
    return {w for w in re.split(r"[^a-zñ]+", t) if len(w) > 2 and w not in {"los", "las", "del", "que", "con", "una", "uno", "para", "por"}}


def mc(p, correcta, malas, e, t):
    """Pregunta de opción múltiple. correcta va primero; se revuelven al guardar."""
    malas = [m for m in dict.fromkeys(malas) if m != correcta]
    creibles = [m for m in malas if not re.search(r"([a-z])\1\1", str(m))]  # «addded» no engaña a nadie
    if len(creibles) >= 3:
        malas = creibles
    if len(malas) < 3:
        return None
    return {"p": p, "o": [correcta] + malas[:3], "e": e, "t": t}


def vf(p, v, e):
    return {"p": p, "v": bool(v), "e": e}


# ---------- Faltas de ortografía creíbles ----------
VOC = "aeiou"
CAMBIOS = [("ph", "f"), ("ck", "k"), ("ght", "t"), ("wh", "w"), ("ee", "ea"), ("ea", "ee"), ("ie", "ei"), ("ei", "ie"),
           ("ou", "o"), ("oo", "u"), ("c", "s"), ("s", "c"), ("y", "i"), ("i", "y"), ("k", "c"), ("tion", "sion"),
           ("er", "ar"), ("or", "er"), ("ar", "er"), ("le", "el"), ("v", "b"), ("b", "v"), ("ll", "l"), ("ss", "s"),
           ("tt", "t"), ("rr", "r"), ("pp", "p"), ("mm", "m"), ("nn", "n"), ("x", "ks"), ("qu", "cu"), ("j", "y")]


def faltas(w, rnd):
    out = set()
    lw = w.lower()
    for a, b in CAMBIOS:
        i = lw.find(a)
        if i >= 0:
            out.add(lw[:i] + b + lw[i + len(a):])
    for i in range(1, len(lw) - 1):
        out.add(lw[:i] + lw[i + 1] + lw[i] + lw[i + 2:])  # letras cambiadas de lugar
        if lw[i] not in VOC and lw[i] != lw[i - 1] and lw[i] != lw[i + 1]:
            out.add(lw[:i] + lw[i] + lw[i:])  # consonante doble
        if lw[i] in VOC:
            for v in VOC:
                if v != lw[i]:
                    out.add(lw[:i] + v + lw[i + 1:])
    if lw.endswith("e"):
        out.add(lw[:-1])
    out = [x for x in sorted(out) if x != lw and x.isalpha() and not es_palabra(x) and abs(len(x) - len(lw)) <= 1]
    rnd.shuffle(out)
    # Primero las que se parecen más (un solo cambio de las reglas comunes).
    return out


# ---------- Pasados y participios ----------
def pasado_regular(b):
    if b.endswith("e"):
        return b + "d"
    if re.search(r"[^aeiou]y$", b):
        return b[:-1] + "ied"
    if re.search(r"[^aeiou][aeiou][bdgmnpt]$", b) and len(b) <= 4:
        return b + b[-1] + "ed"
    return b + "ed"


def variantes_pasado(b):
    s = {b + "ed", b + "d", b, b + "s", b + "ing"}
    if b[-1] not in "el":  # travelled también es correcto; leaveeed no engaña a nadie
        s.add(b + b[-1] + "ed")
    if b.endswith("y"):
        s.add(b[:-1] + "ied")
        s.add(b + "ed")
    if b.endswith("e"):
        s.add(b + "ed")
        s.add(b[:-1] + "ed")
    return sorted(x for x in s if (x.isalpha() or " " in x) and "eee" not in x)


# Verbos cuyo pasado también vale como participio: no se usa como opción incorrecta.
PASADO_TAMBIEN_PARTICIPIO = {"get", "show", "prove", "sew"}


def es_regular(v):
    base, pas, par = v[0].split()[0], v[1].split()[0], v[2].split()[0]
    return pas == par and pas == pasado_regular(base) or (pas == par and pas in (base + "ed", base + "d", base[:-1] + "ied", base + base[-1] + "ed") and base not in ("be",))


def frase_verbo(v, forma):
    """Para los phrasal verbs (look up, get up) cambia solo la primera palabra."""
    partes = v[0].split()
    resto = " ".join(partes[1:])
    return (forma + (" " + resto if resto else "")).strip()


# ---------- Generadores a partir del capítulo ----------
def vocabulario(c, n, rnd, vecinos):
    V = [v for v in c.get("vocab", [])]
    out = []
    todas = V + [v for v in vecinos if v[0] not in {x[0] for x in V}]

    def malas_es(v, k=6):
        r = raiz_es(v[1])
        cand = [x[1] for x in V + todas if x[0] != v[0] and not (raiz_es(x[1]) & r) and x[1] != v[1]]
        cand = list(dict.fromkeys(cand))
        rnd.shuffle(cand)
        return cand[:k]

    def malas_en(v, k=6):
        r = raiz_es(v[1])
        cand = [x[0] for x in V + todas if x[0].lower() != v[0].lower() and not (raiz_es(x[1]) & r)]
        cand = list(dict.fromkeys(cand))
        rnd.shuffle(cand)
        return cand[:k]

    for v in V:
        en, es = v[0], v[1]
        igual = en.lower() == es.lower()  # «taxi», «laptop»: preguntar su traducción regala la respuesta
        q = None if igual else mc(L(n, f"¿Qué significa «{en}»?", f"What does «{en}» mean?"), es, malas_es(v), f"{en} = {es}.", "Vocabulario")
        if q:
            out.append(q)
        q = None if igual else mc(L(n, f"¿Cómo se dice «{es}» en inglés?", f"How do you say «{es}» in English?"), en, malas_en(v), f"{es} = {en}.", "Vocabulario")
        if q:
            out.append(q)
        if len(v) > 2 and v[2]:
            otros = [x for x in V if len(x) > 2 and x[2] and x[2] != v[2] and x[0] != en]
            mal = [x[0] for x in otros if not (raiz_es(x[1]) & raiz_es(es))]
            rnd.shuffle(mal)
            q = mc(L(n, f"¿Qué es esto en inglés? {v[2]}", f"What is this in English? {v[2]}"), en, mal, f"{v[2]} = {en} ({es}).", "Vocabulario")
            if q:
                out.append(q)
        if re.fullmatch(r"[A-Za-z]{4,}", en):
            f = faltas(en, rnd)
            if len(f) >= 3:
                q = mc(L(n, "¿Cuál está bien escrita?", "Which word is spelled correctly?") + L(n, f" ({es})", f" ({es})"), en.lower() if en[0].islower() else en, f[:3], f"Se escribe {en}.", "Ortografía")
                if q:
                    out.append(q)
            # Letra que falta (las demás letras no forman una palabra real).
            lw = en.lower()
            pos = [i for i in range(1, len(lw)) if lw[i].isalpha()]
            rnd.shuffle(pos)
            for i in pos[:3]:
                malas = [ch for ch in "abcdefghiklmnoprstuvwy" if ch != lw[i] and not es_palabra(lw[:i] + ch + lw[i + 1:])]
                rnd.shuffle(malas)
                if len(malas) >= 3:
                    hueco = lw[:i] + "_" + lw[i + 1:]
                    q = mc(L(n, f"¿Qué letra falta? {hueco} ({es})", f"Which letter is missing? {hueco} ({es})"), lw[i], malas, f"Se escribe {lw}.", "Ortografía")
                    if q:
                        out.append(q)
                    break
    # V/F de significado
    vfs = []
    for i, v in enumerate(V):
        if i % 2 == 0:
            vfs.append(vf(L(n, f"«{v[0]}» significa «{v[1]}».", f"«{v[0]}» means «{v[1]}»."), True, f"{v[0]} = {v[1]}."))
        else:
            m = malas_es(v, 1)
            if m:
                vfs.append(vf(L(n, f"«{v[0]}» significa «{m[0]}».", f"«{v[0]}» means «{m[0]}»."), False, f"{v[0]} significa {v[1]}."))
    return out, vfs


def verbos(c, n, rnd):
    VB = c.get("verbos", [])
    out, vfs = [], []
    for v in VB:
        base, pas, par = v[0], v[1], v[2]
        es = v[3] if len(v) > 3 else ""
        b1 = base.split()[0]
        reg = es_regular(v)
        mal_p = [frase_verbo(v, x) for x in variantes_pasado(b1)] + [par]
        mal_p = [x for x in mal_p if x != pas and x not in pas.split("/")]
        rnd.shuffle(mal_p)
        q = mc(L(n, f"Pasado de «{base}»:", f"Past simple of «{base}»:"), pas, mal_p, f"{base} → {pas} → {par}" + (" (regular)." if reg else " (irregular)."), "Verbos")
        if q:
            out.append(q)
        mal_pp = [frase_verbo(v, x) for x in variantes_pasado(b1)] + ([pas] if pas != par and b1 not in PASADO_TAMBIEN_PARTICIPIO else [])
        mal_pp = [x for x in mal_pp if x != par]
        if b1 not in ("be",):
            extra = frase_verbo(v, b1 + "en")
            if extra != par and "eee" not in extra:
                mal_pp.append(extra)
        rnd.shuffle(mal_pp)
        q = mc(L(n, f"Participio de «{base}»:", f"Past participle of «{base}»:"), par, mal_pp, f"{base} → {pas} → {par}.", "Verbos")
        if q:
            out.append(q)
        if pas != base and "/" not in pas:
            otras = [x[0] for x in VB if x[0] != base and x[1] != pas]
            if len(otras) < 3:
                otras += [w for w in ["make", "take", "go", "see", "give", "find", "come", "get"] if w != base]
            rnd.shuffle(otras)
            q = mc(L(n, f"«{pas}» es el pasado de…", f"«{pas}» is the past of…"), base, otras, f"{base} → {pas}.", "Verbos")
            if q:
                out.append(q)
        if es:
            otras = [x[3] for x in VB if x[0] != base and len(x) > 3 and not (raiz_es(x[3]) & raiz_es(es))]
            if len(otras) < 3:
                otras += [w for w in ["dormir", "correr", "cocinar", "escribir", "abrir", "nadar"] if w not in es]
            rnd.shuffle(otras)
            q = mc(L(n, f"¿Qué significa el verbo «{base}»?", f"What does the verb «{base}» mean?"), es, otras, f"{base} = {es}.", "Verbos")
            if q:
                out.append(q)
        if b1 != "be":
            from gramatica import ing as _ing, tercera as _ter
            ok = frase_verbo(v, _ing(b1))
            malas = [frase_verbo(v, x) for x in sorted({b1 + "ing", b1 + b1[-1] + "ing" if b1[-1] != "l" else b1 + "s", (b1[:-1] + "ing") if b1.endswith("e") else b1 + "eing", b1 + "s", b1 + "ed" if b1[-1] == "l" else b1 + "s"}) if "eee" not in x and frase_verbo(v, x) != ok]
            q = mc(L(n, f"Forma -ing de «{base}»:", f"-ing form of «{base}»:"), ok, malas, f"{base} → {ok}.", "Verbos")
            if q:
                out.append(q)
            ok = frase_verbo(v, _ter(b1))
            malas = [frase_verbo(v, x) for x in sorted({b1 + "s", b1 + "es", b1[:-1] + "ies" if b1.endswith("y") else b1 + "ies", b1}) if "eee" not in x and frase_verbo(v, x) != ok]
            q = mc(L(n, f"«{base}» con he/she/it:", f"«{base}» with he/she/it:"), ok, malas, f"he/she/it {ok}.", "Verbos")
            if q:
                out.append(q)
        if " " not in base and b1 != "be":
            vfs.append(vf(L(n, f"«{base}» es un verbo regular.", f"«{base}» is a regular verb."), reg,
                          f"{base} → {pas}: " + ("regular, termina en -ed." if reg else "irregular, no se forma con -ed.")))
        wrong = [x for x in mal_p if " " not in x or " " in base]
        if wrong:
            if len(vfs) % 2:
                vfs.append(vf(L(n, f"El pasado de «{base}» es «{pas}».", f"The past of «{base}» is «{pas}»."), True, f"{base} → {pas}."))
            else:
                vfs.append(vf(L(n, f"El pasado de «{base}» es «{wrong[0]}».", f"The past of «{base}» is «{wrong[0]}»."), False, f"Es {pas}."))
            vfs.append(vf(L(n, f"El participio de «{base}» es «{par}».", f"The past participle of «{base}» is «{par}»."), True, f"{base} → {pas} → {par}."))
    return out, vfs


AUX = {"is", "are", "am", "was", "were", "can", "do", "does", "did", "have", "has", "had", "will", "would", "could", "may", "should", "must", "shall"}
ADV = {"always", "usually", "often", "sometimes", "never", "just", "already", "also", "really", "very", "ever", "still", "hardly", "only"}


def un_movimiento(a, b):
    """¿b se obtiene moviendo una sola palabra de a? (eso puede dar otra oración válida: put the meeting off)."""
    for i in range(len(a)):
        resto = a[:i] + a[i + 1:]
        for j in range(len(a)):
            if resto[:j] + [a[i]] + resto[j:] == b:
                return True
    return False


def baraja_oracion(ws, rnd):
    """Desordena la oración sin tocar la primera palabra. En oraciones de 5 palabras o más,
    el desorden no puede ser mover una sola palabra (podría ser otra forma correcta)."""
    for _ in range(200):
        w = ws[:]
        pasos = rnd.choice([2, 3]) if len(w) >= 5 else 1
        for _ in range(pasos):
            i = rnd.randrange(1, len(w) - 1) if len(w) > 2 else 0
            w[i], w[i + 1] = w[i + 1], w[i]
        if w == ws:
            continue
        if len(ws) >= 5 and un_movimiento(ws, w):
            continue
        if any(x.lower() in ADV for x in ws) and len(ws) < 5:
            continue
        if cambio_de_and(ws, w) or " ".join(w) in TAMBIEN_VALE:
            continue
        return w
    return None


PREGUNTA = AUX - {"had", "may"} | {"what", "where", "who", "whose", "which", "when", "why", "how", "what's", "where's", "who's"}
NO_PREGUNTA = {"Which shoes? The black ones", "What I need is a long vacation"}
# Desórdenes que también se pueden decir en inglés.
TAMBIEN_VALE = {"did you email the read"}


def con_signo(s):
    """La oración con su signo final: «?» si es pregunta."""
    es_preg = s not in NO_PREGUNTA and (s.split()[0].lower() in PREGUNTA or s == "May I come in")
    return s + ("?" if es_preg else ".")


def cambio_de_and(a, b):
    """¿b solo intercambia lo que une and / or? (danced and sang = sang and danced)."""
    for i, x in enumerate(a):
        if x in ("and", "or") and 0 < i < len(a) - 1:
            c = a[:]
            c[i - 1], c[i + 1] = c[i + 1], c[i - 1]
            if c == b:
                return True
    return False


def minuscula(w, primera):
    if w == "I" or w.startswith("I'"):
        return w
    if primera and w[0].isupper() and (es_palabra(w.lower()) or "'" in w or len(w) <= 3):
        return w.lower()
    return w


def oraciones(c, n, rnd):
    out, vfs = [], []
    for o in c.get("oraciones", []):
        s = o[0].replace(",", "")
        ws = s.split()
        if len(ws) < 3:
            continue
        ws = [minuscula(w, i == 0) for i, w in enumerate(ws)]
        correcta = " ".join(ws)
        malas = set()
        for _ in range(60):
            b = baraja_oracion(ws, rnd)
            if b:
                malas.add(" ".join(b))
            if len(malas) >= 3:
                break
        malas = sorted(malas)
        rnd.shuffle(malas)
        q = mc(L(n, "¿Cuál oración está en el orden correcto?", "Which sentence has the correct word order?"), correcta, malas, f"{con_signo(o[0])} {o[1]}", "Oraciones")
        if q:
            out.append(q)
        if malas:
            vfs.append(vf(L(n, f"Esta oración está bien ordenada: «{malas[0]}».", f"This sentence has the correct word order: «{malas[0]}»."), False, f"Lo correcto es: {con_signo(o[0])}"))
            vfs.append(vf(L(n, f"Esta oración está bien ordenada: «{o[0]}».", f"This sentence has the correct word order: «{o[0]}»."), True, o[1]))
    return out, vfs


# ---------- Armado del capítulo ----------
def revuelve(q, rnd):
    o = q["o"][:]
    idx = list(range(len(o)))
    rnd.shuffle(idx)
    return [q["p"], [o[i] for i in idx], idx.index(0), q["e"], q["t"]]


def capitulo(c, caps):
    n = c["n"]
    rnd = random.Random(1000 + n)
    vecinos = []
    for d in (-1, 1, -2, 2):
        m = n + d
        if 1 <= m <= len(caps):
            vecinos += caps[m - 1].get("vocab", [])
    voc, vf_voc = vocabulario(c, n, rnd, vecinos)
    vb, vf_vb = verbos(c, n, rnd)
    ora, vf_ora = oraciones(c, n, rnd)
    gr, vf_gr = gramatica.capitulo(n, c, rnd, L)
    gr = [g for g in gr if g]
    # Las escritas a mano en el libro siempre entran.
    manual = [[q[0], q[1], q[2], q[3], "Gramática"] for q in c.get("preguntas", [])]
    vf_manual = [list(x) for x in c.get("vof", [])]
    vistos = {sin_acentos(q[0] + "|" + str(q[1][q[2]])).lower() for q in manual}

    def unicas(lista):
        res = []
        for q in lista:
            k = sin_acentos(q["p"] + "|" + str(q["o"][0])).lower()
            if k in vistos:
                continue
            if len(set(q["o"])) != len(q["o"]):
                continue
            vistos.add(k)
            res.append(q)
        return res

    gr, voc, vb, ora = unicas(gr), unicas(voc), unicas(vb), unicas(ora)
    vistos_vf = {sin_acentos(x[0]).lower() for x in vf_manual}

    def unicas_vf(lista):
        res = []
        for x in lista:
            k = sin_acentos(x["p"]).lower()
            if k not in vistos_vf:
                vistos_vf.add(k)
                res.append([x["p"], x["v"], x["e"]])
        return res

    vfs = vf_manual + unicas_vf(vf_gr) + unicas_vf(vf_vb) + unicas_vf(vf_voc) + unicas_vf(vf_ora)
    # Reparto: unas 45 V/F, la gramática completa (es lo que enseña el capítulo) y el resto entre vocabulario, verbos y oraciones.
    n_vf = min(len(vfs), 45)
    falta = TOTAL - len(manual) - n_vf
    elegidas = []
    gr_cupo = min(len(gr), int(falta * 0.55))
    elegidas += gr[:gr_cupo]
    resto = [ora, vb, voc]
    cupo = falta - len(elegidas)
    # Oraciones y verbos completos si caben; luego vocabulario.
    for lista in resto:
        tomar = lista[:cupo] if lista is not voc else []
        elegidas += tomar
        cupo -= len(tomar)
    elegidas += voc[:cupo]
    cupo = falta - len(elegidas)
    if cupo > 0:  # si aún faltan, más gramática y más V/F
        elegidas += gr[gr_cupo:gr_cupo + cupo]
        cupo = falta - len(elegidas)
    if cupo > 0:
        n_vf = min(len(vfs), n_vf + cupo)
    # V/F: las del libro, luego intercaladas (gramática, verbos, vocabulario, oraciones).
    vfs = vfs[:n_vf]
    preguntas = manual + [revuelve(q, rnd) for q in elegidas]
    total = len(preguntas) + len(vfs)
    return {"n": n, "titulo": c["titulo"], "preguntas": preguntas, "vof": vfs}, total, {
        "gram": len(gr), "voc": len(voc), "verb": len(vb), "ora": len(ora), "vf": len(vfs)}


def main():
    libro = yaml.safe_load((RAIZ / "contenido" / "libro-ingles.yaml").read_text(encoding="utf-8"))
    caps = libro["capitulos"]
    dest = RAIZ / "contenido" / "preguntas-ingles"
    dest.mkdir(exist_ok=True)
    solo = {int(a) for a in sys.argv[1:] if a.isdigit()}
    for c in caps:
        if solo and c["n"] not in solo:
            continue
        datos, total, info = capitulo(c, caps)
        cab = (f"# Capítulo {c['n']} · {c['titulo']} ({c['nivel']}). {total} preguntas.\n"
               "# Generado con herramientas/preguntas/genera.py a partir de contenido/libro-ingles.yaml.\n"
               "# preguntas: [pregunta, [opciones], correcta desde 0, explicación, tipo]\n"
               "# vof: [afirmación, true/false, explicación]\n")
        texto = yaml.safe_dump(datos, allow_unicode=True, sort_keys=False, width=1000, default_flow_style=None)
        (dest / f"cap-{c['n']:02d}.yaml").write_text(cab + texto, encoding="utf-8")
        aviso = "" if total == TOTAL else "  ← FALTAN" if total < TOTAL else ""
        print(f"Cap. {c['n']:2d}: {total} ({info}){aviso}")


if __name__ == "__main__":
    main()
