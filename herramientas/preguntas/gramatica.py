"""Preguntas de gramática de cada capítulo del Libro de Inglés (las usa genera.py).

Cada capítulo tiene una función cNN(g, c) que agrega preguntas con:
  g.hueco(frase con ___, correcta, [incorrectas], explicación)   -> «Completa: …»
  g.mc(pregunta, correcta, [incorrectas], explicación)
  g.vf(afirmación, True/False, explicación)
Las incorrectas deben serlo SIEMPRE (no solo «menos naturales»): así cada pregunta tiene una sola respuesta.
"""
import re

from porques import porque

T = "Gramática"


class G:
    def __init__(self, n, rnd, L):
        self.n, self.rnd, self._L = n, rnd, L
        self.q, self.v = [], []

    def L(self, es, en):
        return self._L(self.n, es, en)

    def mc(self, p, ok, malas, e, t=T):
        p = p.replace(" de el ", " del ").replace(" a el ", " al ")
        malas = [m for m in dict.fromkeys(malas) if m != ok]
        creibles = [m for m in malas if not re.search(r"([a-z])\1\1", str(m))]  # «addded» no engaña a nadie
        if len(creibles) >= 3:
            malas = creibles
        if len(malas) > 3:
            malas = self.rnd.sample(malas, 3)
        if len(malas) == 3:
            e = porque(self.n, p, ok, e)
            self.q.append({"p": p, "o": [ok] + malas, "e": e, "t": t})

    def hueco(self, frase, ok, malas, e, t=T):
        self.mc(self.L("Completa: ", "Complete: ") + frase, ok, malas, e, t)

    def vf(self, p, v, e):
        self.v.append({"p": p, "v": bool(v), "e": e})

    def toma(self, lista, k):
        lista = list(lista)
        return self.rnd.sample(lista, min(k, len(lista)))

    def correcta(self, ok, malas, e):
        """«¿Cuál es correcta?» con una buena y tres con error."""
        self.mc(self.L("¿Cuál está bien?", "Which is correct?"), ok, malas, e)


def capitulo(n, c, rnd, L):
    g = G(n, rnd, L)
    f = globals().get(f"c{n:02d}")
    if f:
        f(g, c)
    return g.q, g.v


# ======================================================================
# Herramientas compartidas
# ======================================================================
UNI = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
       "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
DEC = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def numero(x):
    if x < 20:
        return UNI[x]
    if x < 100:
        return DEC[x // 10] + ("-" + UNI[x % 10] if x % 10 else "")
    if x < 1000:
        return UNI[x // 100] + " hundred" + (" " + numero(x % 100) if x % 100 else "")
    return numero(x // 1000) + " thousand" + (" " + numero(x % 1000) if x % 1000 else "")


ORD_ESP = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}


def ordinal(x):
    w = numero(x)
    partes = w.split("-")
    u = partes[-1]
    if u in ORD_ESP:
        u = ORD_ESP[u]
    elif u.endswith("y"):
        u = u[:-1] + "ieth"
    else:
        u = u + "th"
    return "-".join(partes[:-1] + [u])


def abrev(x):
    if 10 < x % 100 < 14:
        return f"{x}th"
    return f"{x}" + {1: "st", 2: "nd", 3: "rd"}.get(x % 10, "th")


PROPIOS = ("Ana", "Luis", "Pedro", "Mr.", "Ms.", "Sofía", "I")


def medio(s):
    """Sujeto en medio de la oración: minúscula salvo nombres propios e I."""
    return s if s.startswith(PROPIOS) else s[0].lower() + s[1:]


def tercera(v):
    irr = {"have": "has", "do": "does", "go": "goes", "be": "is"}
    if v in irr:
        return irr[v]
    if re.search(r"(s|sh|ch|x|z|o)$", v):
        return v + "es"
    if re.search(r"[^aeiou]y$", v):
        return v[:-1] + "ies"
    return v + "s"


def ing(v):
    esp = {"lie": "lying", "die": "dying", "tie": "tying", "be": "being", "see": "seeing", "travel": "traveling"}
    if v in esp:
        return esp[v]
    if v.endswith("ie"):
        return v[:-2] + "ying"
    if v.endswith("e") and not v.endswith("ee"):
        return v[:-1] + "ing"
    if re.search(r"^[^aeiou]*[aeiou][bdgmnprt]$", v):
        return v + v[-1] + "ing"
    return v + "ing"


def pasado_reg(v):
    if v.endswith("e"):
        return v + "d"
    if re.search(r"[^aeiou]y$", v):
        return v[:-1] + "ied"
    if re.search(r"^[^aeiou]*[aeiou][bdgmnpt]$", v):
        return v + v[-1] + "ed"
    return v + "ed"


SUJ_SING = ["He", "She", "My mother", "Ana", "The teacher", "My brother", "Luis", "Your friend", "Our neighbor", "The doctor"]
SUJ_PLUR = ["We", "They", "My parents", "Ana and Luis", "The students", "My friends", "Our teachers", "You"]

# Verbos irregulares (base, pasado, participio, español) para los capítulos de tiempos perfectos.
IRREG = [("be", "was/were", "been", "ser"), ("begin", "began", "begun", "empezar"), ("break", "broke", "broken", "romper"),
         ("bring", "brought", "brought", "traer"), ("build", "built", "built", "construir"), ("buy", "bought", "bought", "comprar"),
         ("catch", "caught", "caught", "atrapar"), ("choose", "chose", "chosen", "elegir"), ("come", "came", "come", "venir"),
         ("do", "did", "done", "hacer"), ("drink", "drank", "drunk", "beber"), ("drive", "drove", "driven", "manejar"),
         ("eat", "ate", "eaten", "comer"), ("fall", "fell", "fallen", "caer"), ("feel", "felt", "felt", "sentir"),
         ("find", "found", "found", "encontrar"), ("fly", "flew", "flown", "volar"), ("forget", "forgot", "forgotten", "olvidar"),
         ("get", "got", "gotten", "obtener"), ("give", "gave", "given", "dar"), ("go", "went", "gone", "ir"),
         ("grow", "grew", "grown", "crecer"), ("have", "had", "had", "tener"), ("hear", "heard", "heard", "oír"),
         ("keep", "kept", "kept", "guardar"), ("know", "knew", "known", "saber"), ("leave", "left", "left", "salir"),
         ("lose", "lost", "lost", "perder"), ("make", "made", "made", "hacer"), ("meet", "met", "met", "conocer"),
         ("pay", "paid", "paid", "pagar"), ("read", "read", "read", "leer"), ("ride", "rode", "ridden", "montar"),
         ("run", "ran", "run", "correr"), ("say", "said", "said", "decir"), ("see", "saw", "seen", "ver"),
         ("sell", "sold", "sold", "vender"), ("send", "sent", "sent", "enviar"), ("sing", "sang", "sung", "cantar"),
         ("sleep", "slept", "slept", "dormir"), ("speak", "spoke", "spoken", "hablar"), ("spend", "spent", "spent", "gastar"),
         ("steal", "stole", "stolen", "robar"), ("swim", "swam", "swum", "nadar"), ("take", "took", "taken", "tomar"),
         ("teach", "taught", "taught", "enseñar"), ("tell", "told", "told", "contar"), ("think", "thought", "thought", "pensar"),
         ("throw", "threw", "thrown", "lanzar"), ("wake", "woke", "woken", "despertar"), ("wear", "wore", "worn", "llevar puesto"),
         ("win", "won", "won", "ganar"), ("write", "wrote", "written", "escribir")]
PP = {b: p for b, _, p, _ in IRREG}
PAS = {b: s for b, s, _, _ in IRREG}
# Irregulares que no están en IRREG pero salen en otras plantillas (cap. 16: "the phone rang", "I hurt my ankle").
PAS.update({"ring": "rang", "hurt": "hurt"}); PP.update({"ring": "rung", "hurt": "hurt"})


def participio(v):
    return PP.get(v, pasado_reg(v))


def pasado(v):
    return PAS.get(v, pasado_reg(v)).split("/")[0]


def participios(g, k, verbos=None):
    lista = verbos or IRREG
    for b, s, p, es in g.toma(lista, k):
        if b == "be":
            continue
        malas = [s.split("/")[0], b + "ed", b + "en", b] if s != p else [b + "ed", b + "en", b, p[:-1] + "en" if p.endswith("t") else p + "ed"]
        malas = [m for m in malas if m != p and not (b == "get" and m == "got") and "eee" not in m]  # got también es participio
        if len(set(malas)) < 3:
            malas.append(p + "ed")
        g.mc(g.L(f"Participio de «{b}» ({es}):", f"Past participle of «{b}» ({es}):"), p, malas, f"{b} → {s} → {p}.", "Verbos")


# ---------- to be ----------
BE_COMP = ["from Zacatecas", "at home", "very tired", "happy today", "in the classroom", "late again", "hungry", "at the park",
           "busy right now", "ready for the exam", "from Mexico", "in the kitchen", "very nice", "at school today", "thirsty"]
BE_SUJ = [("I", "am"), ("You", "are"), ("He", "is"), ("She", "is"), ("It", "is"), ("We", "are"), ("They", "are"),
          ("My mother", "is"), ("My friends", "are"), ("Ana", "is"), ("Ana and Luis", "are"), ("The teacher", "is"),
          ("The students", "are"), ("Your brother", "is"), ("Our parents", "are"), ("The dog", "is"), ("My cousins", "are")]


def be_presente(g, k=30):
    combos = [(s, f, c) for s, f in BE_SUJ for c in BE_COMP if not (s == "It" and c in ("from Zacatecas", "ready for the exam"))]
    for s, f, c in g.toma(combos, k):
        g.hueco(f"{s} ___ {c}.", f, [x for x in ["am", "is", "are", "be"] if x != f],
                g.L(f"Con {s} se usa {f}: I am, you/we/they are, he/she/it is.", f"With «{s}» we use «{f}»."))
    neg = {"am": "am not", "is": "isn't", "are": "aren't"}
    for s, f, c in g.toma(combos, k // 2):
        ok = ("'m not" if s == "I" else neg[f])
        if s == "I":
            g.hueco(f"I ___ {c}.", "'m not", ["isn't", "aren't", "don't"], g.L("Con I el negativo es I'm not (no existe I amn't).", "With I, the negative is I'm not."))
            continue
        g.hueco(f"{s} ___ {c}.", ok, [x for x in ["isn't", "aren't", "am not", "don't", "doesn't"] if x != ok],
                g.L(f"Negativo de {f}: {ok}.", f"Negative of «{f}»: «{ok}»."))
    for s, f, c in g.toma([x for x in combos if x[0] != "I"], k // 2):
        q = {"am": "Am", "is": "Is", "are": "Are"}[f]
        sj = medio(s)
        g.hueco(f"___ {sj} {c}?", q, [x for x in ["Am", "Is", "Are", "Do", "Does"] if x != q],
                g.L(f"En preguntas con to be el verbo va primero: {q} {sj}…?", f"Questions with «be» start with the verb: {q} {sj}…?"))


def tercera_persona(g, k=25):
    verbos = ["live in Zacatecas", "like pizza", "work in a hospital", "watch TV at night", "have a cat", "play soccer", "study English",
              "go to school by bus", "speak French", "eat a lot of vegetables", "read the news", "wash the dishes", "teach math",
              "fix computers", "do homework after lunch", "drink coffee", "listen to music", "walk to work", "cry at sad movies", "carry a big backpack"]
    combos = [(s, v) for s in SUJ_SING + SUJ_PLUR + ["I"] for v in verbos]
    for s, v in g.toma(combos, k):
        b, resto = v.split(" ", 1)
        sing = s in SUJ_SING
        ok = tercera(b) if sing else b
        malas = [b if sing else tercera(b), ing(b), ("is " if sing else "are ") + b]
        exp = g.L(f"Con {s} (tercera persona del singular) el verbo lleva -s: {ok}." if sing else f"Con {s} el verbo va en su forma base: {ok}.",
                  f"With «{s}» the verb takes -s: {ok}." if sing else f"With «{s}» we use the base form: {ok}.")
        g.hueco(f"{s} ___ {resto}.", ok, malas, exp)
    for s, v in g.toma(combos, k // 2):
        b, resto = v.split(" ", 1)
        sing = s in SUJ_SING
        ok = "doesn't" if sing else "don't"
        g.hueco(f"{s} ___ {b} {resto}.", ok, ["doesn't" if not sing else "don't", "isn't" if sing else "aren't", "not"],
                g.L(f"Negativo en presente simple: {ok} + verbo base.", f"Present simple negative: {ok} + base verb."))
    for s, v in g.toma([x for x in combos if x[0] != "I"], k // 2):
        b, resto = v.split(" ", 1)
        sing = s in SUJ_SING
        ok = "Does" if sing else "Do"
        sj = medio(s)
        g.hueco(f"___ {sj} {b} {resto}?", ok, ["Do" if sing else "Does", "Is" if sing else "Are", "Has" if sing else "Have"],
                g.L(f"Pregunta en presente simple: {ok} + sujeto + verbo base.", f"Present simple question: {ok} + subject + base verb."))
    for s, v in g.toma([x for x in combos if x[0] in SUJ_SING], k // 3):
        b, resto = v.split(" ", 1)
        g.hueco(f"{s} doesn't ___ {resto}.", b, [tercera(b), ing(b), "to " + b],
                g.L("Después de doesn't el verbo va en forma base (sin -s).", "After «doesn't» use the base form (no -s)."))


def tercera_ortografia(g, k=18):
    lista = ["watch", "study", "go", "do", "have", "play", "fix", "wash", "kiss", "fly", "buy", "teach", "cry", "miss", "relax",
             "enjoy", "try", "catch", "push", "say", "finish", "worry", "stay", "mix"]
    for v in g.toma(lista, k):
        ok = tercera(v)
        malas = sorted({v + "s", v + "es", v[:-1] + "ies" if v.endswith("y") else v + "ies", v + "z", v[:-1] + "es"})
        g.mc(g.L(f"Tercera persona de «{v}» (he/she/it):", f"Third person of «{v}» (he/she/it):"), ok, [m for m in malas if m != ok],
             g.L(f"he/she/it {ok}.", f"he/she/it {ok}."), "Ortografía")


def comparativos(g, k=25):
    adjs = [("big", "bigger", "the biggest"), ("small", "smaller", "the smallest"), ("tall", "taller", "the tallest"),
            ("old", "older", "the oldest"), ("young", "younger", "the youngest"), ("fast", "faster", "the fastest"),
            ("cheap", "cheaper", "the cheapest"), ("expensive", "more expensive", "the most expensive"), ("easy", "easier", "the easiest"),
            ("difficult", "more difficult", "the most difficult"), ("happy", "happier", "the happiest"), ("hot", "hotter", "the hottest"),
            ("cold", "colder", "the coldest"), ("good", "better", "the best"), ("bad", "worse", "the worst"), ("far", "farther", "the farthest"),
            ("long", "longer", "the longest"), ("interesting", "more interesting", "the most interesting"), ("beautiful", "more beautiful", "the most beautiful"),
            ("important", "more important", "the most important"), ("busy", "busier", "the busiest"), ("funny", "funnier", "the funniest"),
            ("thin", "thinner", "the thinnest"), ("heavy", "heavier", "the heaviest"), ("pretty", "prettier", "the prettiest"),
            ("nice", "nicer", "the nicest"), ("large", "larger", "the largest"), ("wet", "wetter", "the wettest"),
            ("popular", "more popular", "the most popular"), ("dangerous", "more dangerous", "the most dangerous"), ("strong", "stronger", "the strongest"),
            ("quiet", "quieter", "the quietest"), ("modern", "more modern", "the most modern"), ("safe", "safer", "the safest"),
            ("early", "earlier", "the earliest"), ("famous", "more famous", "the most famous"), ("dry", "drier", "the driest")]
    for a, comp, sup in g.toma(adjs, k):
        if comp.startswith("more"):
            m1 = [a + "er", "more " + a + "er", "most " + a]
        elif comp in ("better", "worse", "farther"):
            m1 = [a + "er", "more " + a, "gooder" if a == "good" else "more " + comp]
        else:
            m1 = ["more " + a, "more " + comp, a + "r" if not a.endswith("e") else a + "er"]
            if a == "dry":  # dryer también se usa
                m1 = ["more dry", "more drier", "dryest"]
            if a.endswith("y") and a != "dry":
                m1.append(a + "er")
            if comp.endswith(a[-1] * 2 + "er"):
                m1.append(a + "er")
        g.mc(g.L(f"Comparativo de «{a}»:", f"Comparative of «{a}»:"), comp, [x for x in m1 if x != comp],
             g.L(f"{a} → {comp} → {sup}.", f"{a} → {comp} → {sup}."))
        if sup.startswith("the most"):
            m2 = ["the " + a + "est", "the more " + a, "most " + a]
        else:
            m2 = ["the most " + a, "the " + comp, sup.replace("the ", "the more ")]
        g.mc(g.L(f"Superlativo de «{a}»:", f"Superlative of «{a}»:"), sup, [x for x in m2 if x != sup],
             g.L(f"{a} → {comp} → {sup}.", f"{a} → {comp} → {sup}."))


def num_distractores(x):
    w = numero(x)
    m = set()
    m.add(w.replace("forty", "fourty"))
    m.add(w.replace("ninety", "ninty"))
    m.add(w.replace("twelve", "twelf"))
    if 13 <= x % 100 <= 19:
        m.add(numero(x - x % 100 + (x % 10) * 10))
    elif x % 100 >= 20 and x % 10 == 0 and (x % 100) // 10 >= 3:
        m.add(numero(x - x % 100 + 10 + (x % 100) // 10))
    m.add(numero(x + 1))
    m.add(numero(x - 1))
    m.add(numero(x + 10) if x + 10 < 10000 else numero(x - 10))
    if x >= 20 and x < 100 and x % 10:
        m.add(numero((x % 10) * 10 + x // 10) if (x % 10) >= 2 else numero(x + 2))
    m.discard(w)
    return sorted(m)


def numeros(g, rango, k):
    xs = g.toma(range(*rango), k)
    for i, x in enumerate(xs):
        if i % 2 == 0:
            g.mc(g.L(f"¿Cómo se escribe {x:,} en inglés?", f"How do you write {x:,} in words?"), numero(x), num_distractores(x),
                 f"{x:,} = {numero(x)}.", "Vocabulario")
        else:
            ds = sorted({str(x + 1), str(x - 1), str(x + 10), str(x - 10)} - {str(x)})
            if 13 <= x % 100 <= 19:
                ds.insert(0, str(x - x % 100 + (x % 10) * 10))
            g.mc(g.L(f"¿Qué número es «{numero(x)}»?", f"Which number is «{numero(x)}»?"), f"{x:,}", [f"{int(d):,}" for d in ds[:3]],
                 f"{numero(x)} = {x:,}.", "Vocabulario")


# ======================================================================
# Capítulos
# ======================================================================
def c01(g, c):
    letras = {"A": "«ei»", "B": "«bi»", "C": "«si»", "D": "«di»", "E": "«i»", "F": "«ef»", "G": "«yi»", "H": "«eich»", "I": "«ai»",
              "J": "«yei»", "K": "«kei»", "L": "«el»", "M": "«em»", "N": "«en»", "O": "«ou»", "P": "«pi»", "Q": "«kiu»", "R": "«ar»",
              "S": "«es»", "T": "«ti»", "U": "«iu»", "V": "«vi»", "W": "«dábol-iu»", "X": "«eks»", "Y": "«uai»", "Z": "«zi»"}
    confusas = {"A": ["«a»", "«e»", "«ai»"], "E": ["«e»", "«ei»", "«ai»"], "I": ["«i»", "«ei»", "«e»"], "G": ["«ye»", "«ji»", "«yei»"],
                "J": ["«yi»", "«jota»", "«je»"], "H": ["«ache»", "«ei»", "«ech»"], "U": ["«u»", "«ou»", "«iu-i»"], "Y": ["«ye»", "«i»", "«ai»"],
                "R": ["«erre»", "«or»", "«er»"], "W": ["«uve»", "«dábol-vi»", "«vi»"], "O": ["«o»", "«au»", "«iu»"], "Q": ["«ku»", "«kei»", "«kiu-i»"]}
    for L_, s in letras.items():
        malas = confusas.get(L_) or g.toma([v for k, v in letras.items() if k != L_], 3)
        g.mc(f"¿Cómo suena la letra {L_} en inglés?", s, malas, f"La {L_} se dice {s}.", "Vocabulario")
    numeros(g, (11, 101), 34)
    saludos = [("Llegas a la escuela a las 8 de la mañana.", "Good morning!"), ("Llegas a casa de tu tía a las 4 de la tarde.", "Good afternoon!"),
               ("Llegas a una cena a las 9 de la noche.", "Good evening!"), ("Te vas a dormir.", "Good night!"),
               ("Te despides de un amigo al mediodía.", "Goodbye!"), ("Conoces a alguien por primera vez.", "Nice to meet you."),
               ("Alguien te dice Nice to meet you.", "Nice to meet you too."), ("Alguien te pregunta How are you?", "I'm fine, thank you."),
               ("Le das las gracias a alguien.", "Thank you!"), ("No entendiste y quieres que lo repitan.", "Can you repeat that, please?")]
    todos = [s for _, s in saludos]
    for sit, ok in saludos:
        g.mc(f"¿Qué dices? {sit}", ok, [x for x in todos if x != ok and not (ok.startswith("Good") and x.startswith("Nice") and False)],
             f"En esa situación se dice {ok}")
    ordenes = [("Open your book", "Abre tu libro"), ("Close your book", "Cierra tu libro"), ("Raise your hand", "Levanta la mano"),
               ("Sit down", "Siéntate"), ("Stand up", "Ponte de pie"), ("Listen", "Escucha"), ("Be quiet", "Guarda silencio"),
               ("Take out your notebook", "Saca tu cuaderno"), ("Work in pairs", "Trabajen en parejas"), ("Repeat after me", "Repite después de mí"),
               ("Look at the board", "Mira el pizarrón"), ("Write your name", "Escribe tu nombre"), ("Turn off your phone", "Apaga tu celular"),
               ("Come in", "Pasa")]
    for en, es in ordenes:
        g.mc(f"¿Qué significa «{en}»?", es, [x for _, x in ordenes if x != es], f"{en} = {es}.")
    a_an = [("apple", "an"), ("umbrella", "an"), ("hour", "an"), ("university", "a"), ("egg", "an"), ("orange", "an"), ("book", "a"),
            ("eraser", "an"), ("pencil", "a"), ("uniform", "a"), ("elephant", "an"), ("ice cream", "an"), ("idea", "an"), ("house", "a"),
            ("honest man", "an"), ("European city", "a"), ("old chair", "an"), ("red pen", "a"), ("English teacher", "an"), ("big window", "a"),
            ("easy test", "an"), ("one-dollar coin", "a"), ("animal", "an"), ("unicorn", "a"), ("onion", "an"), ("artist", "an")]
    for s, ok in a_an:
        e = ("An va antes de sonido de vocal" if ok == "an" else "A va antes de sonido de consonante") + f": {ok} {s}."
        if s in ("hour", "honest man"):
            e = f"La h de {s.split()[0]} es muda: suena a vocal, por eso {ok} {s}."
        if s in ("university", "uniform", "European city", "one-dollar coin", "unicorn"):
            e = f"{s.split()[0].capitalize()} empieza con sonido «iu» o «uan» (consonante): {ok} {s}."
        g.hueco(f"___ {s}", ok, ["an" if ok == "a" else "a", "two", "many"], e)
    colores = [("azul + amarillo", "green"), ("rojo + amarillo", "orange"), ("rojo + azul", "purple"), ("rojo + blanco", "pink"),
               ("negro + blanco", "gray"), ("el color del cielo", "blue"), ("el color del pasto", "green"), ("el color de la nieve", "white"),
               ("el color del chocolate", "brown"), ("el color de un plátano", "yellow"), ("el color de una fresa", "red"), ("el color del carbón", "black")]
    cols = ["red", "blue", "yellow", "green", "orange", "purple", "pink", "gray", "white", "black", "brown"]
    for d, ok in colores:
        g.mc(f"¿Qué color es {d}?", ok, [x for x in cols if x != ok], f"Es {ok}.", "Vocabulario")
    for es, ok, malas in [("un carro rojo", "a red car", ["a car red", "a reds car", "red a car"]), ("dos carros rojos", "two red cars", ["two cars red", "two reds cars", "two red car"]),
                          ("una mochila azul", "a blue backpack", ["a backpack blue", "a blues backpack", "blue a backpack"]),
                          ("tres lápices amarillos", "three yellow pencils", ["three pencils yellow", "three yellows pencils", "three yellow pencil"]),
                          ("una silla negra", "a black chair", ["a chair black", "black a chair", "a blacks chair"]),
                          ("cuatro libros verdes", "four green books", ["four books green", "four greens books", "four green book"])]:
        g.mc(f"¿Cómo se dice «{es}»?", ok, malas, "El adjetivo va antes del sustantivo y no cambia en plural.")
    titulos = [("Mr. Báez", "un hombre (con su apellido)"), ("Ms. López", "una mujer, sin decir si es casada"), ("Mrs. Ruiz", "una mujer casada"),
               ("Miss Ana", "una niña o mujer soltera, a veces con el nombre de pila")]
    for t, d in titulos:
        g.mc(f"¿Para quién se usa {t.split()[0]}?", d, [x for _, x in titulos if x != d], f"{t.split()[0]} se usa para {d}.")
    for x in g.toma(range(13, 20), 6):
        g.vf(f"{numero(x).capitalize()} es el número {x}.", True, f"{numero(x)} = {x}.")
        g.vf(f"{numero(x).capitalize()} es el número {(x % 10) * 10}.", False, f"{numero(x)} = {x}; {(x % 10) * 10} es {numero((x % 10) * 10)}.")
    for s, ok in g.toma(a_an, 8):
        malo = "an" if ok == "a" else "a"
        g.vf(f"Se dice «{malo} {s}».", False, f"Se dice {ok} {s}.")
        g.vf(f"Se dice «{ok} {s}».", True, f"Correcto: {ok} {s}.")
    g.vf("Good afternoon se usa después del mediodía.", True, "Good afternoon: de las 12 a las 6 de la tarde, más o menos.")
    g.vf("La letra G en inglés suena «yi».", True, "G = «yi» y J = «yei».")
    g.vf("La letra J en inglés suena «yi».", False, "J = «yei»; la G es la que suena «yi».")
    g.vf("Raise your hand significa «siéntate».", False, "Raise your hand = levanta la mano; Sit down = siéntate.")


def c02(g, c):
    be_presente(g, 34)
    pron = [("Ana", "She"), ("Luis", "He"), ("el libro", "It"), ("Ana y Luis", "They"), ("tú y yo", "We"), ("la mesa", "It"),
            ("los libros", "They"), ("mi mamá", "She"), ("mi papá", "He"), ("Pedro y yo", "We"), ("la escuela", "It"), ("mis amigas", "They"),
            ("el maestro", "He"), ("la computadora", "It"), ("mis primos y yo", "We")]
    allp = ["I", "You", "He", "She", "It", "We", "They"]
    for es, ok in pron:
        g.mc(f"¿Qué pronombre usas para «{es}»?", ok, [x for x in allp if x != ok], f"{es} → {ok}.")
    pos = [("de él", "his"), ("de ella", "her"), ("de ellos", "their"), ("mi", "my"), ("tu", "your"), ("nuestro", "our"), ("de nosotros", "our")]
    cosas = [("libro", "book"), ("mamá", "mother"), ("casa", "house"), ("perro", "dog"), ("maestro", "teacher"), ("escuela", "school"),
             ("hermana", "sister"), ("carro", "car"), ("nombre", "name"), ("cuarto", "room")]
    hechos = set()
    for (es, en), (pe, pn) in g.toma([(x, y) for x in cosas for y in pos], 26):
        if (en, pn) in hechos:
            continue
        hechos.add((en, pn))
        esp = f"{'el' if es not in ('mamá', 'casa', 'escuela', 'hermana') else 'la'} {es} {pe}" if pe.startswith("de") else f"{pe} {es}"
        malas = [x + " " + en for x in ["his", "her", "their", "my", "your", "our", "its"] if x != pn][:5]
        malas += [("he" if pn == "his" else "she" if pn == "her" else "they" if pn == "their" else "me" if pn == "my" else "you" if pn == "your" else "we") + " " + en]
        g.mc(f"«{esp}» se dice…", f"{pn} {en}", malas, f"{pe} → {pn}. El posesivo va antes del sustantivo.")
    nac = [("Mexico", "Mexican"), ("Canada", "Canadian"), ("Japan", "Japanese"), ("France", "French"), ("Spain", "Spanish"), ("Brazil", "Brazilian"),
           ("Italy", "Italian"), ("Germany", "German"), ("China", "Chinese"), ("the United States", "American"), ("England", "English"),
           ("Argentina", "Argentinian"), ("Colombia", "Colombian"), ("Peru", "Peruvian"), ("Korea", "Korean"), ("Russia", "Russian"),
           ("Portugal", "Portuguese"), ("Greece", "Greek"), ("Chile", "Chilean"), ("Egypt", "Egyptian")]
    for p, n in nac:
        malas = [p + "ish" if not p.endswith("ish") else p + "an", p + "ese" if not n.endswith("ese") else p + "an", g.toma([x for _, x in nac if x != n], 1)[0]]
        if p.startswith("the"):
            malas = ["Unitedian", "Statesian", "Americish"]
        g.mc(f"Nacionalidad de alguien de {p}:", n, [m for m in malas if m != n], f"{p} → {n}. Las nacionalidades se escriben con mayúscula.")
    sent = [("tengo hambre", "I'm hungry.", ["I have hungry.", "I'm hunger.", "I have hunger."]),
            ("tengo sed", "I'm thirsty.", ["I have thirsty.", "I have thirst.", "I'm thirst."]),
            ("tengo frío", "I'm cold.", ["I have cold.", "I'm colds.", "I have a cold now."]),
            ("tengo 15 años", "I'm 15 years old.", ["I have 15 years.", "I have 15 years old.", "I'm 15 years."]),
            ("tengo miedo", "I'm afraid.", ["I have fear.", "I have afraid.", "I'm fear."]),
            ("tengo calor", "I'm hot.", ["I have hot.", "I have heat.", "I'm heat."]),
            ("ella tiene 12 años", "She's 12 years old.", ["She has 12 years.", "She have 12 years.", "She's 12 year old."]),
            ("tenemos prisa", "We're in a hurry.", ["We have hurry.", "We have a hurry.", "We're hurry."])]
    for es, ok, malas in sent:
        g.mc(f"¿Cómo se dice «{es}»?", ok, malas, "Para edad, hambre, sed, frío, calor y miedo el inglés usa to be, no have.")
    cortas = [("Are you a student?", "Yes, I am.", ["Yes, I'm.", "Yes, I are.", "Yes, you am."]),
              ("Is she your sister?", "Yes, she is.", ["Yes, she's.", "Yes, she are.", "Yes, her is."]),
              ("Are they at home?", "No, they aren't.", ["No, they isn't.", "No, they not.", "No, them aren't."]),
              ("Is he from Canada?", "No, he isn't.", ["No, he aren't.", "No, he not.", "No, he don't."]),
              ("Are we late?", "Yes, we are.", ["Yes, we're.", "Yes, we is.", "Yes, us are."]),
              ("Is it cold today?", "Yes, it is.", ["Yes, it's.", "Yes, is it.", "Yes, it are."]),
              ("Am I right?", "Yes, you are.", ["Yes, I am.", "Yes, you is.", "Yes, you're."])]
    for p, ok, malas in cortas:
        g.mc(f"Respuesta corta correcta a «{p}»", ok, malas, "En respuestas cortas afirmativas no se contrae: Yes, I am. / Yes, she is.")
    wh = [("___ are you from? — From Zacatecas.", "Where"), ("___ is your name? — Ana.", "What"), ("___ old are you? — Sixteen.", "How"),
          ("___ is your teacher? — Mr. Báez.", "Who"), ("___ is your birthday? — In May.", "When"), ("___ are you? — Fine, thanks.", "How"),
          ("___ is your favorite subject? — Biology.", "What"), ("___ is the bathroom? — Over there.", "Where")]
    for f_, ok in wh:
        g.hueco(f_, ok, [x for x in ["Where", "What", "How", "Who", "When"] if x != ok], f"La respuesta pide {ok}.")
    trabajos = [("engineer", "an"), ("doctor", "a"), ("nurse", "a"), ("artist", "an"), ("lawyer", "a"), ("actor", "an"), ("architect", "an"),
                ("teacher", "a"), ("electrician", "an"), ("farmer", "a"), ("officer", "an"), ("accountant", "an")]
    for t, ok in trabajos:
        g.hueco(f"She is ___ {t}.", ok, ["an" if ok == "a" else "a", "—", "the"] if False else ["an" if ok == "a" else "a", "two", "some"],
                f"Con profesiones se usa a/an: {ok} {t}.")
    contr = [("I am", "I'm"), ("You are", "You're"), ("He is", "He's"), ("She is", "She's"), ("It is", "It's"), ("We are", "We're"), ("They are", "They're"),
             ("is not", "isn't"), ("are not", "aren't")]
    for l, ok in contr:
        g.mc(f"Contracción de «{l}»:", ok, [x for _, x in contr if x != ok], f"{l} → {ok}.")
    for s, f in g.toma(BE_SUJ, 10):
        malo = "is" if f != "is" else "are"
        g.vf(f"Se dice «{s} {malo} from Mexico».", False, f"Se dice {s} {f} from Mexico.")
        g.vf(f"Se dice «{s} {f} from Mexico».", True, f"Con {s} va {f}.")
    g.vf("«I have 15 years» es correcto en inglés.", False, "Se dice I'm 15 (years old).")
    g.vf("Las nacionalidades se escriben con mayúscula en inglés.", True, "Mexican, French, Japanese…")
    g.vf("«His» se usa para algo que es de una mujer.", False, "His = de él; her = de ella.")


def c03(g, c):
    tercera_persona(g, 30)
    tercera_ortografia(g, 18)
    plur = [("child", "children", ["childs", "childrens", "childes"]), ("tooth", "teeth", ["tooths", "teeths", "toothes"]),
            ("foot", "feet", ["foots", "feets", "footes"]), ("man", "men", ["mans", "mens", "manes"]), ("woman", "women", ["womans", "womens", "womanes"]),
            ("person", "people", ["persones", "peoples", "personies"]), ("mouse", "mice", ["mices", "mousees", "meese"]),
            ("knife", "knives", ["knifes", "knivs", "knifees"]), ("leaf", "leaves", ["leafs", "leafes", "leavs"]), ("wife", "wives", ["wifes", "wifees", "wivs"]),
            ("baby", "babies", ["babys", "babyes", "babis"]), ("box", "boxes", ["boxs", "boxies", "boxen"]), ("bus", "buses", ["buss", "busies", "bus"]),
            ("watch", "watches", ["watchs", "watchies", "watchis"]), ("potato", "potatoes", ["potatos", "potatoies", "potatis"]),
            ("city", "cities", ["citys", "cityes", "citis"]), ("toy", "toys", ["toies", "toyes", "tois"]), ("glass", "glasses", ["glass", "glassies", "glasss"]),
            ("fish", "fish", ["fishs", "fishies", "fishen"]), ("sheep", "sheep", ["sheeps", "shoop", "sheepes"]), ("dress", "dresses", ["dresss", "dressies", "dressen"]),
            ("family", "families", ["familys", "familyes", "familis"])]
    for s, ok, malas in plur:
        g.mc(f"Plural de «{s}»:", ok, malas, f"{s} → {ok}.", "Ortografía")
    nombres = [("Ana", "dog", "perro"), ("Luis", "car", "carro"), ("my sister", "room", "cuarto"), ("the teacher", "bag", "bolsa"),
               ("my father", "phone", "celular"), ("Pedro", "house", "casa"), ("my grandmother", "garden", "jardín"), ("Sofía", "cat", "gato")]
    for d, cosa, es in nombres:
        ok = f"{d}'s {cosa}"
        g.mc(f"«{'La' if es in ('bolsa', 'casa') else 'El'} {es} de {d.replace('my sister', 'mi hermana').replace('the teacher', 'el maestro').replace('my father', 'mi papá').replace('my grandmother', 'mi abuela')}» se dice…",
             ok, [f"{d}s {cosa}", f"{cosa}'s {d}", f"{d} {cosa}'s"], f"Posesivo con 's: {ok}.")
    g.mc("«La casa de mis papás» se dice…", "my parents' house", ["my parent's house", "my parents's house", "house's my parents"], "Con plural terminado en -s solo se agrega el apóstrofo: parents'.")
    g.mc("«Los juguetes de los niños» se dice…", "the children's toys", ["the childrens' toys", "the children toys's", "the childs' toys"], "Children no termina en -s, así que lleva 's: children's.")
    look = [("What does she look like?", "su apariencia física"), ("What is she like?", "su personalidad"), ("What does she like?", "sus gustos"),
            ("How is she?", "cómo está (salud o ánimo)")]
    for q, ok in look:
        g.mc(f"«{q}» pregunta por…", ok, [x for _, x in look if x != ok], f"{q} → {ok}.")
    hasq = [("He ___ blue eyes.", "has", ["have", "is", "are"]), ("I ___ two sisters.", "have", ["has", "am", "haves"]),
            ("My grandmother ___ white hair.", "has", ["have", "is", "are"]), ("They ___ a big dog.", "have", ["has", "are", "is"]),
            ("She ___ long curly hair.", "has", ["have", "is", "haves"]), ("We ___ three cousins in Texas.", "have", ["has", "are", "is"]),
            ("My uncle ___ a beard.", "has", ["have", "is", "are"]), ("You ___ beautiful eyes.", "have", ["has", "are", "is"])]
    for f_, ok, malas in hasq:
        g.hueco(f_, ok, malas, "have con I/you/we/they; has con he/she/it.")
    orden = [("pelo largo, rizado y castaño", "long curly brown hair", ["brown curly long hair", "curly brown long hair", "hair long curly brown"]),
             ("ojos grandes y azules", "big blue eyes", ["blue big eyes", "eyes big blue", "big eyes blue"]),
             ("un gato negro y pequeño", "a small black cat", ["a black small cat", "a cat small black", "a small cat black"]),
             ("pelo corto y lacio", "short straight hair", ["straight short hair", "hair short straight", "short hair straight"])]
    for es, ok, malas in orden:
        g.mc(f"¿Cómo se dice «{es}»?", ok, malas, "Orden de los adjetivos: tamaño/largo → forma → color → sustantivo.")
    fam = [("el papá de tu papá", "grandfather"), ("la hermana de tu mamá", "aunt"), ("el hijo de tu tío", "cousin"), ("el hermano de tu papá", "uncle"),
           ("la mamá de tu mamá", "grandmother"), ("tu papá y tu mamá", "parents"), ("el hijo de tu hermana", "nephew"), ("la hija de tu hermano", "niece")]
    for d, ok in fam:
        g.mc(f"¿Quién es {d}?", ok, [x for _, x in fam if x != ok], f"{d} = your {ok}.", "Vocabulario")
    for s in g.toma(SUJ_SING, 6):
        g.vf(f"Se dice «{s} like pizza».", False, f"Con {s} el verbo lleva -s: {s} likes pizza.")
    for s in g.toma(["I", "You", "We", "They", "My parents"], 4):
        g.vf(f"Se dice «{s} lives in Zacatecas».", False, f"Con {s} no se agrega -s: {s} live in Zacatecas.")
    for s, ok, _ in g.toma(plur, 8):
        g.vf(f"El plural de {s} es {ok}.", True, f"{s} → {ok}.")
    g.vf("What is she like? pregunta cómo se ve físicamente.", False, "Pregunta por la personalidad; la apariencia es What does she look like?")
    g.vf("Después de doesn't el verbo no lleva -s.", True, "She doesn't like (no: doesn't likes).")


def c04(g, c):
    th = [("a sofa", "is"), ("two chairs", "are"), ("some milk", "is"), ("a lot of books", "are"), ("a lamp", "is"), ("three bedrooms", "are"),
          ("a big garden", "is"), ("some towels", "are"), ("an old mirror", "is"), ("many plants", "are"), ("a TV", "is"), ("five windows", "are"),
          ("some water", "is"), ("two bathrooms", "are"), ("a key on the table", "is"), ("some cups", "are")]
    for s, ok in th:
        g.hueco(f"There ___ {s} in the house.", ok, [x for x in ["is", "are", "am", "be"] if x != ok], "There is + singular o incontable; there are + plural.")
    for s, ok in g.toma(th, 10):
        if s.startswith(("some", "a lot", "many")):
            continue
        neg = "isn't" if ok == "is" else "aren't"
        q = "Is" if ok == "is" else "Are"
        g.hueco(f"There ___ {s} in the kitchen.", neg, ["isn't" if neg == "aren't" else "aren't", "don't", "doesn't"], f"Negativo: there {neg}.")
        g.hueco(f"___ there {s} in your room?", q, ["Are" if q == "Is" else "Is", "Do", "Does"], f"Pregunta: {q} there…?")
    sa = [("Are there ___ glasses?", "any"), ("There aren't ___ chairs.", "any"), ("I want ___ juice.", "some"), ("There are ___ apples on the table.", "some"),
          ("Is there ___ bread?", "any"), ("We have ___ cookies.", "some"), ("Would you like ___ coffee?", "some"), ("There isn't ___ sugar.", "any"),
          ("I don't have ___ pens.", "any"), ("Can I have ___ water, please?", "some")]
    for f_, ok in sa:
        g.hueco(f_, ok, ["any" if ok == "some" else "some", "a", "an"], "Some en afirmativas y ofrecimientos; any en negativas y preguntas.")
    preps = [("debajo de", "under"), ("sobre", "on"), ("dentro de", "in"), ("detrás de", "behind"), ("junto a", "next to"), ("enfrente de", "in front of")]
    obj = [("El gato", "The cat", "la cama", "the bed"), ("El libro", "The book", "la mesa", "the table"), ("La llave", "The key", "la caja", "the box"),
           ("La lámpara", "The lamp", "el sillón", "the sofa"), ("El perro", "The dog", "la puerta", "the door"), ("La mochila", "The backpack", "la silla", "the chair"),
           ("La toalla", "The towel", "la regadera", "the shower"), ("El celular", "The phone", "el refrigerador", "the fridge")]
    lugares_ok = {"the bed": {"under", "on", "next to"}, "the table": {"on", "under", "next to", "behind"}, "the box": {"in", "on", "next to", "behind"},
                  "the sofa": {"next to", "behind", "on", "in front of"}, "the door": {"behind", "next to", "in front of"}, "the chair": {"on", "under", "next to", "behind"},
                  "the shower": {"in", "next to"}, "the fridge": {"in", "on", "next to", "behind"}}
    combos = [(o, p) for o in obj for p in preps if p[1] in lugares_ok[o[3]]]
    for (ce, cn, le, ln), (pe, pn) in g.toma(combos, 26):
        malas = [f"{cn} is {x} {ln}." for _, x in preps if x != pn]
        g.mc(f"«{ce} está {pe} {le}» se dice…", f"{cn} is {pn} {ln}.", malas, f"{pe} = {pn}.")
    g.mc("«El sillón está entre la mesa y la lámpara» se dice…", "The sofa is between the table and the lamp.",
         ["The sofa is among the table and the lamp.", "The sofa is next the table and the lamp.", "The sofa is behind of the table and the lamp."], "Entre dos cosas = between.")
    dem = [("___ books (aquí, cerca)", "These"), ("___ book (aquí, cerca)", "This"), ("___ house (allá, lejos)", "That"), ("___ cars (allá, lejos)", "Those"),
           ("___ pen (en mi mano)", "This"), ("___ mountains (a lo lejos)", "Those"), ("___ keys (aquí en la mesa)", "These"), ("___ girl (al otro lado de la calle)", "That"),
           ("___ shoes (los que traigo puestos)", "These"), ("___ birds (en el cielo)", "Those"), ("___ chair (aquí junto a mí)", "This"), ("___ building (allá, lejos)", "That")]
    for f_, ok in dem:
        g.hueco(f_, ok, [x for x in ["This", "That", "These", "Those"] if x != ok], "This/these: cerca; that/those: lejos. These y those son plurales.")
    cuartos = [("el refrigerador", "kitchen"), ("la cama", "bedroom"), ("la regadera", "bathroom"), ("el sillón y la tele", "living room"),
               ("el carro", "garage"), ("las plantas y el pasto", "garden"), ("el inodoro", "bathroom"), ("la estufa", "kitchen"), ("la almohada", "bedroom")]
    for o, ok in cuartos:
        g.mc(f"¿En qué parte de la casa está normalmente {o}?", ok, [x for x in ["kitchen", "bedroom", "bathroom", "living room", "garage", "garden"] if x != ok],
             f"{o} → {ok}.", "Vocabulario")
    op = [("clean", "dirty"), ("noisy", "quiet"), ("cheap", "expensive"), ("big", "small"), ("bright", "dark"), ("tidy", "messy"), ("old", "new"),
          ("comfortable", "uncomfortable"), ("hot", "cold"), ("open", "closed")]
    for a, b in op:
        g.mc(f"Lo contrario de «{a}»:", b, [y for x, y in op if y != b] + [x for x, y in op if x != a], f"{a} ↔ {b}.", "Vocabulario")
    g.correcta("There are two bathrooms.", ["There is two bathrooms.", "Have two bathrooms.", "There are two bathroom."], "Hay + plural = there are + sustantivo en plural.")
    g.correcta("How many bedrooms are there?", ["How many bedrooms there are?", "How much bedrooms are there?", "How many bedroom are there?"], "How many + plural + are there?")
    g.correcta("Is there a balcony?", ["There is a balcony?", "Is a balcony there is?", "Are there a balcony?"], "Pregunta: Is there + singular?")
    for s, ok in g.toma(th, 8):
        malo = "are" if ok == "is" else "is"
        g.vf(f"Se dice «There {malo} {s}».", False, f"Se dice There {ok} {s}.")
    for (ce, cn, le, ln), (pe, pn) in g.toma(combos, 6):
        g.vf(f"«{cn} is {pn} {ln}» significa «{ce.lower()} está {pe} {le}».", True, f"{pn} = {pe}.")
    g.vf("These es el plural de this.", True, "this → these; that → those.")
    g.vf("Those se usa para cosas que están cerca.", False, "Those = aquellos (lejos). Para cerca: these.")
    g.vf("En preguntas se usa any: Are there any chairs?", True, "Any en preguntas y negativas.")


def c05(g, c):
    cuenta = [("milk", "much"), ("eggs", "many"), ("water", "much"), ("apples", "many"), ("money", "much"), ("people", "many"), ("sugar", "much"),
              ("cookies", "many"), ("time", "much"), ("rice", "much"), ("bread", "much"), ("bananas", "many"), ("cheese", "much"), ("tomatoes", "many"),
              ("juice", "much"), ("potatoes", "many"), ("coffee", "much"), ("onions", "many"), ("salt", "much"), ("carrots", "many")]
    for s, ok in cuenta:
        q = "do you want" if s not in ("money", "time", "people") else ("do you have" if s != "people" else "are there")
        g.hueco(f"How ___ {s} {q}?", ok, ["many" if ok == "much" else "much", "lot", "some"], "How much + incontable; how many + plural contable.")
    inc = ["bread", "milk", "rice", "water", "cheese", "sugar", "money", "coffee", "salt", "juice"]
    cont = ["egg", "apple", "banana", "tomato", "potato", "onion", "carrot", "spoon", "plate", "fork", "knife", "strawberry"]
    for w in g.toma(inc, 8):
        g.mc("¿Cuál es incontable?", w, g.toma(cont, 3), f"{w} es incontable: no se dice two {w}s.")
    for w in g.toma(cont, 6):
        g.mc("¿Cuál es contable?", w, g.toma(inc, 3), f"{w} se puede contar: one {w}, two {w}s.")
    fewlittle = [("I have ___ friends in Canada.", "a few"), ("There's ___ milk in the fridge.", "a little"), ("We need ___ eggs for the cake.", "a few"),
                 ("Add ___ salt.", "a little"), ("She has ___ money.", "a little"), ("I know ___ words in Japanese.", "a few"),
                 ("Can I have ___ sugar?", "a little"), ("There are ___ apples on the table.", "a few")]
    for f_, ok in fewlittle:
        g.hueco(f_, ok, ["a little", "much", "a lot"] if ok == "a few" else ["a few", "many", "a lot"], "A few + plural; a little + incontable. A lot necesita of: a lot of friends.")
    freq = [("always", "siempre"), ("usually", "normalmente"), ("often", "seguido"), ("sometimes", "a veces"), ("hardly ever", "casi nunca"), ("never", "nunca")]
    for en, es in freq:
        g.mc(f"¿Qué significa «{en}»?", es, [x for _, x in freq if x != es], f"{en} = {es}.", "Vocabulario")
    oraciones = [("I have breakfast at home", "always", "I always have breakfast at home.", ["I have always breakfast at home.", "Always I have breakfast at home.", "I have breakfast at home always."]),
                 ("He is late", "usually", "He is usually late.", ["Usually is he late.", "He is late usually always.", "He late is usually."]),
                 ("We eat fish", "never", "We never eat fish.", ["We eat never fish.", "Never we eat fish.", "We eat fish never."]),
                 ("They are hungry", "always", "They are always hungry.", ["Always they are hungry.", "They are hungry always.", "They hungry always are."]),
                 ("She drinks coffee", "hardly ever", "She hardly ever drinks coffee.", ["She drinks hardly ever coffee.", "Hardly ever she drinks coffee.", "She drinks coffee hardly ever ever."]),
                 ("I am tired", "never", "I am never tired.", ["I am tired never.", "Never I am tired.", "I never am never tired."]),
                 ("My dad cooks dinner", "always", "My dad always cooks dinner.", ["My dad cooks always dinner.", "Always my dad cooks dinner.", "My dad cooks dinner always."]),
                 ("You are hungry", "never", "You are never hungry.", ["You are hungry never.", "Never you are hungry.", "You never are hungry never."])]
    for base, adv, ok, malas in oraciones:
        g.mc(f"¿Dónde va «{adv}»? ({base})", ok, malas, "El adverbio de frecuencia va antes del verbo principal, pero después de to be.")
    precios = [(3.50, "three fifty"), (1.25, "one twenty-five"), (12.99, "twelve ninety-nine"), (5.75, "five seventy-five"), (20.10, "twenty ten"),
               (8.40, "eight forty"), (15.30, "fifteen thirty")]
    for x, ok in precios:
        d, c_ = int(x), round((x - int(x)) * 100)
        malas = [f"{numero(c_)} {numero(d)}", f"{numero(d)} {numero(c_ + 10 if c_ < 90 else c_ - 10)}", f"{numero(d + 1)} {numero(c_)}"]
        g.mc(f"¿Cómo se dice ${x:.2f} de forma rápida?", ok, malas, f"${x:.2f} = {ok} ({numero(d)} dollar{'s' if d != 1 else ''} and {numero(c_)} cents).", "Vocabulario")
    numeros(g, (100, 9999), 18)
    anos = [(2026, "twenty twenty-six"), (1998, "nineteen ninety-eight"), (1810, "eighteen ten"), (1985, "nineteen eighty-five"),
            (2019, "twenty nineteen"), (1910, "nineteen ten"), (1492, "fourteen ninety-two")]
    for a, ok in anos:
        malas = [numero(a), ok.replace("nineteen", "ninety").replace("twenty", "two") if "nineteen" in ok or "twenty" in ok else ok + "s",
                 " ".join(reversed(ok.split(" ", 1)))]
        if a >= 2000:  # «two thousand…» también es correcto
            malas = [" ".join(UNI[int(x)] for x in str(a)), f"twenty hundred {numero(a % 100)}", f"two hundred {numero(a % 100)}"]
        g.mc(f"¿Cómo se lee el año {a} normalmente?", ok, malas, f"Los años se leen en pares: {a} = {ok}.", "Vocabulario")
    rest = [("¿Qué es más cortés para pedir?", "I'd like a coffee, please.", ["I want a coffee.", "Give me a coffee.", "Coffee."]),
            ("¿Cómo pides la cuenta?", "Can we have the check, please?", ["Give me the bill.", "Can we have the count?", "We want to pay the account."]),
            ("El mesero pregunta: Anything else? Tú no quieres más.", "No, thank you. That's all.", ["Yes, no.", "Nothing, please.", "No, that's everything nothing."]),
            ("¿Cómo preguntas el precio de la sopa?", "How much is the soup?", ["How many is the soup?", "How much the soup is?", "How much costs the soup?"]),
            ("¿Qué significa «For here or to go?»?", "¿Para aquí o para llevar?", ["¿Para ti o para ella?", "¿Pagas aquí o allá?", "¿Te quedas o te vas?"])]
    for p, ok, malas in rest:
        g.mc(p, ok, malas, f"Lo correcto es: {ok}")
    for w in g.toma(inc, 5):
        g.vf(f"Se dice «How many {w} do you want?».", False, f"{w} es incontable: How much {w}…?")
    for w in g.toma(cont, 5):
        g.vf(f"Se dice «How many {w}s do you want?».", True, f"{w} es contable: How many {w}s…?")
    g.vf("Hardly ever significa «casi siempre».", False, "Hardly ever = casi nunca.")
    g.vf("El adverbio de frecuencia va después de to be: She is always late.", True, "Con to be va después; con otros verbos, antes.")
    g.vf("I'd like es más cortés que I want.", True, "I'd like = me gustaría.")


def c06(g, c):
    xs = g.toma(range(1, 32), 24)
    for x in xs:
        ok = ordinal(x)
        malas = {numero(x) + "th", ordinal(x + 1), ordinal(x - 1) if x > 1 else ordinal(x + 2)}
        if x in (1, 2, 3, 5, 8, 9, 12, 21, 22, 23):
            malas.add(numero(x) + "th")
        if x == 3:
            malas.add("threeth")
        if x == 12:
            malas.add("twelveth")
        if x == 9:
            malas.add("nineth")
        if x == 5:
            malas.add("fiveth")
        g.mc(f"Ordinal de {x}:", ok, g.rnd.sample(sorted(malas - {ok}), len(malas - {ok})), f"{x} → {ok} ({abrev(x)}).", "Vocabulario")
    for x in g.toma([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31, 30, 15, 101], 12):
        ok = abrev(x)
        malas = {f"{x}st", f"{x}nd", f"{x}rd", f"{x}th"} - {ok}
        g.mc(f"Abreviatura de «{ordinal(x)}»:", ok, g.rnd.sample(sorted(malas), len(malas)), f"{ordinal(x)} = {ok}.", "Ortografía")
    aux = [("___ you like jazz?", "Do"), ("___ you swim?", "Can"), ("___ she a doctor?", "Is"), ("___ he live here?", "Does"),
           ("___ they your cousins?", "Are"), ("___ your mom speak English?", "Does"), ("___ we go now?", "Can"), ("___ you hungry?", "Are"),
           ("___ your friends play soccer?", "Do"), ("___ it expensive?", "Is"), ("___ Luis work on Saturdays?", "Does"), ("___ I come in?", "Can")]
    for f_, ok in aux:
        opc = ["Do", "Does", "Is", "Are", "Can"]
        malas = [x for x in opc if x != ok]
        if ok == "Can":
            # Con sujeto + verbo, do/does también sería correcto; se quitan para que solo quede una respuesta.
            malas = ["Is", "Are", "Am"] if "you" in f_ or "we" in f_ else ["Is", "Are", "Am"]
            g.hueco(f_.replace("?", "? (poder)"), ok, malas, "Can + sujeto + verbo para preguntar por habilidad o permiso.")
            continue
        if ok in ("Do", "Does"):
            malas = [x for x in ["Do", "Does", "Is", "Are", "Am"] if x != ok]
        else:
            malas = [x for x in ["Is", "Are", "Am", "Do", "Does"] if x != ok]
        g.hueco(f_, ok, malas, f"{ok}: " + ("to be + adjetivo o sustantivo." if ok in ("Is", "Are") else "do/does + sujeto + verbo base."))
    objp = [("I", "me", "a mí"), ("he", "him", "a él"), ("she", "her", "a ella"), ("we", "us", "a nosotros"), ("they", "them", "a ellos"), ("it", "it", "a eso")]
    frases = ["I call ___ every day", "Can you help ___?", "She loves ___ a lot", "Look at ___!", "Please listen to ___", "We visit ___ on Sundays"]
    for (s, ok, es), f_ in g.toma([(o, f) for o in objp for f in frases], 22):
        if "help" in f_ and ok == "it":
            continue
        g.hueco(f_.replace("___", "___") + f" ({es})", ok, [x for x in ["me", "him", "her", "us", "them", "it", "I", "he", "she", "we", "they"] if x != ok and x != s][:3] + [s],
                f"Después del verbo va el pronombre objeto: {s} → {ok}.")
    who = [("Who ___ here?", "lives", ["does live", "do live", "live"]), ("Who ___ you? (a quién llamas)", "do you call", ["calls you", "you call", "does you call"]),
           ("Who ___ the guitar in your family?", "plays", ["does play", "play", "do plays"]), ("What ___ for breakfast? (tú)", "do you eat", ["you eat", "eats you", "does you eat"]),
           ("Where ___ your father work?", "does", ["do", "is", "are"]), ("What time ___ you get up?", "do", ["does", "are", "is"])]
    for f_, ok, malas in who:
        g.hueco(f_, ok, malas, "Si Who es el sujeto no se usa do/does: Who lives here? En los demás casos: do/does + sujeto + verbo.")
    whose = [("___ phone is this?", "Whose"), ("___ is your favorite color? (de entre azul y rojo)", "Which"), ("___ do you go to the gym? — Twice a week.", "How often"),
             ("___ bag is that? — It's Ana's.", "Whose"), ("___ bus do you take, the 5 or the 7?", "Which"), ("___ do you see your cousins? — Every weekend.", "How often")]
    for f_, ok in whose:
        g.hueco(f_, ok, [x for x in ["Whose", "Which", "How often", "Who", "Where"] if x != ok], f"{ok} = " + {"Whose": "de quién", "Which": "cuál (entre opciones)", "How often": "qué tan seguido"}[ok] + ".")
    rutina = [("Me levanto a las siete.", "I get up at seven.", ["I get up in seven.", "I up get at seven.", "I gets up at seven."]),
              ("Ella sale de la casa a las 8.", "She leaves home at 8.", ["She leave home at 8.", "She leaves home in 8.", "She leaves of home at 8."]),
              ("Llegamos a la escuela temprano.", "We arrive at school early.", ["We arrive to school early.", "We arrives at school early.", "We arrive at school earlier early."]),
              ("¿A qué hora empieza la clase?", "What time does the class begin?", ["What time begins the class?", "What time does the class begins?", "What time do the class begin?"])]
    for es, ok, malas in rutina:
        g.mc(f"«{es}» se dice…", ok, malas, f"Correcto: {ok}")
    for x in g.toma(range(1, 32), 8):
        g.vf(f"{abrev(x)} se lee «{ordinal(x)}».", True, f"{abrev(x)} = {ordinal(x)}.")
    g.vf("El ordinal de 3 es «threeth».", False, "Es third.")
    g.vf("El ordinal de 12 es «twelfth».", True, "twelve → twelfth (la ve cambia a f).")
    g.vf("Se dice «Who does live here?».", False, "Si who es el sujeto: Who lives here?")
    g.vf("Him es el pronombre objeto de he.", True, "he → him.")
    g.vf("Us es el pronombre objeto de they.", False, "they → them; we → us.")


def c07(g, c):
    tiempo = [("at", "8 o'clock"), ("at", "noon"), ("at", "night"), ("at", "midnight"), ("on", "Monday"), ("on", "March 5th"), ("on", "my birthday"),
              ("in", "2010"), ("in", "July"), ("in", "the morning"), ("in", "summer"), ("in", "the afternoon"),
              ("on", "Friday night"), ("in", "the evening"), ("at", "7:30"), ("on", "Independence Day"), ("in", "the 90s"), ("in", "winter"),
              ("on", "Sundays"), ("at", "lunchtime"), ("in", "December"), ("on", "May 10th")]
    for ok, t in tiempo:
        g.hueco(f"The party is ___ {t}.", ok, [x for x in ["in", "on", "at", "to"] if x != ok], "at + hora; on + día o fecha; in + mes, año, estación o parte del día (pero at night).")
    for h in g.toma(range(1, 12), 8):
        for m in g.toma([0, 5, 10, 15, 20, 30, 40, 45, 50, 55], 2):
            sig = numero(h % 12 + 1)
            hh = numero(h)
            if m == 0:
                ok = f"{hh} o'clock"
                malas = [f"{sig} o'clock", f"{hh} hours", f"half past {hh}"]
            elif m == 15:
                ok = f"a quarter past {hh}"
                malas = [f"a quarter to {hh}", f"a quarter past {sig}", f"a quarter to {sig}"]
            elif m == 30:
                ok = f"half past {hh}"
                malas = [f"half to {sig}", f"half past {sig}", f"a quarter past {hh}"]
            elif m == 45:
                ok = f"a quarter to {sig}"
                malas = [f"a quarter past {hh}", f"a quarter to {hh}", f"a quarter past {sig}"]
            elif m < 30:
                ok = f"{numero(m)} past {hh}"
                malas = [f"{numero(m)} to {hh}", f"{numero(m)} past {sig}", f"{numero(m)} to {sig}"]
            else:
                ok = f"{numero(60 - m)} to {sig}"
                malas = [f"{numero(60 - m)} past {hh}", f"{numero(60 - m)} to {hh}", f"{numero(m)} past {sig}"]
            g.mc(f"¿Cómo se dice la hora {h}:{m:02d}?", ok, malas, f"{h}:{m:02d} = {ok}. Past = después de la hora; to = antes de la siguiente.", "Vocabulario")
    imp = [("No llegues tarde.", "Don't be late.", ["Not be late.", "Don't late.", "No be late."]), ("Da vuelta a la izquierda.", "Turn left.", ["Turns left.", "You turn to left.", "Turning left."]),
           ("No des vuelta a la derecha.", "Don't turn right.", ["Not turn right.", "Doesn't turn right.", "No turn right."]),
           ("Vamos al parque.", "Let's go to the park.", ["Let's going to the park.", "Let's to go to the park.", "Lets go the park."]),
           ("Sigue derecho dos cuadras.", "Go straight for two blocks.", ["Go straight for two block.", "Going straight two blocks.", "Go right for two blocks."]),
           ("Cruza la calle.", "Cross the street.", ["Crossing the street.", "Crosses the street.", "To cross the street."]),
           ("No corras.", "Don't run.", ["No run.", "Not running.", "Don't running."]), ("Vamos a comer.", "Let's eat.", ["Let's eating.", "Let's to eat.", "Lets us eating."])]
    for es, ok, malas in imp:
        g.mc(f"«{es}» se dice…", ok, malas, "Imperativo: verbo base. Negativo: Don't + verbo. Para proponer: Let's + verbo.")
    dias = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    for i, d in enumerate(dias):
        g.mc(f"¿Qué día va después de {d}?", dias[(i + 1) % 7], [x for x in dias if x not in (d, dias[(i + 1) % 7])], f"{d} → {dias[(i + 1) % 7]}.", "Vocabulario")
    meses = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    es_m = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
    for i in g.toma(range(12), 10):
        g.mc(f"¿Cómo se dice «{es_m[i]}»?", meses[i], g.toma([m for m in meses if m != meses[i]], 3), f"{es_m[i]} = {meses[i]} (con mayúscula).", "Vocabulario")
    fechas = [("05/06", "6 de mayo"), ("12/01", "1 de diciembre"), ("03/10", "10 de marzo"), ("07/04", "4 de julio"), ("11/02", "2 de noviembre")]
    for f_, ok in fechas:
        m, d = f_.split("/")
        inv = f"{int(m)} de {es_m[int(d) - 1]}"
        g.mc(f"En EE. UU., la fecha {f_} es…", ok, [inv, f"{int(d) + 1} de {es_m[int(m) - 1]}", f"{int(m)} de {es_m[int(m) - 1]}"], "En EE. UU. se escribe primero el mes y luego el día.")
    lugares = [("Compras pan en la…", "bakery"), ("Compras medicinas en la…", "drugstore"), ("Ves una película en el…", "movie theater"),
               ("Pones gasolina en la…", "gas station"), ("Mandas una carta en la…", "post office"), ("Pides un libro prestado en la…", "library"),
               ("Sacas dinero del…", "bank"), ("Vas al doctor en el…", "hospital"), ("Compras comida para la semana en el…", "supermarket")]
    for p, ok in lugares:
        g.mc(p, ok, [x for _, x in lugares if x != ok], f"{ok}.", "Vocabulario")
    for ok, t in g.toma(tiempo, 10):
        malo = "in" if ok != "in" else "on"
        g.vf(f"Se dice «{malo} {t}».", False, f"Se dice {ok} {t}.")
    g.vf("7:45 se dice «a quarter to eight».", True, "Faltan 15 minutos para las 8.")
    g.vf("2:30 se dice «half past three».", False, "2:30 = half past two.")
    g.vf("Los días de la semana se escriben con mayúscula en inglés.", True, "Monday, Tuesday…")
    g.vf("En EE. UU., 04/07 es el 4 de julio.", False, "Primero va el mes: 04/07 = 7 de abril.")
    g.vf("Let's se usa para proponer algo: Let's go!", True, "Let's + verbo base = vamos a…")


def c08(g, c):
    act = [("soccer", "play"), ("tennis", "play"), ("basketball", "play"), ("video games", "play"), ("chess", "play"), ("the guitar", "play"), ("the piano", "play"),
           ("swimming", "go"), ("camping", "go"), ("shopping", "go"), ("running", "go"), ("dancing", "go"), ("fishing", "go"), ("hiking", "go"),
           ("yoga", "do"), ("karate", "do"), ("exercise", "do"), ("homework", "do"), ("the dishes", "do"), ("judo", "do"), ("the drums", "play"), ("baseball", "play")]
    for a, ok in act:
        subj = g.toma(["I", "We", "They", "You"], 1)[0]
        g.hueco(f"{subj} ___ {a} on weekends.", ok, [x for x in ["play", "go", "do", "make"] if x != ok],
                "play + deportes con pelota, juegos e instrumentos; go + actividades en -ing; do + yoga, artes marciales, ejercicio y tareas.")
    for v in g.toma(["swim", "dance", "run", "write", "play", "ride", "make", "sit", "shop", "lie", "get", "study", "draw", "cook", "read", "swim", "skate", "travel", "stop", "come", "take", "begin"], 18):
        ok = ing(v)
        malas = {v + "ing", v + v[-1] + "ing" if v != "travel" else "travling", v[:-1] + "ing" if v.endswith("e") else v + "eing", v + "s"} - {ok}
        g.mc(f"Forma -ing de «{v}»:", ok, g.rnd.sample(sorted(malas), len(malas)), f"{v} → {ok}.", "Ortografía")
    can = [("She ___ swim very well.", "can", ["cans", "can to", "is can"]), ("I ___ play the piano. (no puedo)", "can't", ["don't can", "not can", "doesn't can"]),
           ("___ you speak French?", "Can", ["Do can", "Are can", "Cans"]), ("He can ___ the guitar.", "play", ["plays", "playing", "to play"]),
           ("My dog can ___ very fast.", "run", ["runs", "running", "to run"]), ("They ___ come tomorrow. (no pueden)", "can't", ["don't can", "aren't can", "not can"])]
    for f_, ok, malas in can:
        g.hueco(f_, ok, malas, "Can no cambia (no lleva -s) y va seguido de verbo base.")
    for s in SUJ_SING[:4] + ["I", "They"]:
        g.correcta(f"{s} can swim.", [f"{s} cans swim.", f"{s} can swims.", f"{s} can to swim."], "Can + verbo base, igual para todas las personas.")
    gustos = [("I enjoy ___.", "reading", ["read", "to reading", "reads"]), ("She loves ___ photos.", "taking", ["take", "takes", "to taking"]),
              ("We don't like ___ the dishes.", "washing", ["wash", "washes", "to washing"]), ("He hates ___ early.", "getting up", ["get up", "gets up", "to getting up"]),
              ("Do you like ___?", "dancing", ["dance", "dances", "to dancing"]), ("My mom enjoys ___.", "cooking", ["cook", "cooks", "to cooking"])]
    for f_, ok, malas in gustos:
        g.hueco(f_, ok, malas, "Después de like, love, hate y enjoy el verbo va con -ing.")
    have = [("I ___ wash the dishes every day.", "have to", ["has to", "have", "must to"]), ("She ___ clean her room.", "has to", ["have to", "has", "must to"]),
            ("We ___ take out the trash.", "have to", ["has to", "haves to", "having to"]), ("He doesn't ___ cook today.", "have to", ["has to", "have", "having to"]),
            ("___ you have to work on Sundays?", "Do", ["Does", "Are", "Have"]), ("___ she have to get up early?", "Does", ["Do", "Is", "Has"])]
    for f_, ok, malas in have:
        g.hueco(f_, ok, malas, "have to / has to = tener que. Negativo y pregunta con do/does + have to.")
    quehaceres = [("make", "the bed", "tender la cama"), ("do", "the laundry", "lavar la ropa"), ("take out", "the trash", "sacar la basura"),
                  ("wash", "the dishes", "lavar los trastes"), ("vacuum", "the floor", "aspirar el piso"), ("water", "the plants", "regar las plantas"),
                  ("walk", "the dog", "pasear al perro"), ("sweep", "the floor", "barrer el piso")]
    for v, o, es in quehaceres:
        g.mc(f"«{es}» se dice…", f"{v} {o}", [f"{x} {o}" for x, _, _ in quehaceres if x != v][:6], f"{es} = {v} {o}.", "Vocabulario")
    adj = [("Ese libro no tiene nada interesante: es…", "boring"), ("Un baño caliente es…", "relaxing"), ("Correr 10 km es…", "tiring"), ("Una fiesta con amigos es…", "fun"),
           ("Un chiste que te hace reír es…", "funny")]
    for p, ok in adj:
        g.mc(p, ok, [x for _, x in adj if x != ok], f"{ok}.", "Vocabulario")
    for a, ok in g.toma(act, 10):
        malo = "play" if ok != "play" else "do"
        g.vf(f"Se dice «{malo} {a}».", False, f"Se dice {ok} {a}.")
    g.vf("Se dice «She cans swim».", False, "Can nunca lleva -s: She can swim.")
    g.vf("La forma -ing de swim es swimming.", True, "Se duplica la m: swimming.")
    g.vf("Después de enjoy el verbo va con -ing.", True, "I enjoy reading.")
    g.vf("Fun y funny significan lo mismo.", False, "Fun = divertido; funny = chistoso, que da risa.")


def c09(g, c):
    clima = [("sun", "sunny"), ("cloud", "cloudy"), ("rain", "rainy"), ("wind", "windy"), ("fog", "foggy"), ("snow", "snowy"), ("storm", "stormy")]
    for s, ok in clima:
        g.mc(f"Adjetivo del clima que viene de «{s}»:", ok, [s + "y" if ok != s + "y" else s + s[-1] + "y", s + "ing", s + "ful", s + "ish"], f"{s} → {ok}.", "Ortografía")
    hace = [("Hace calor.", "It's hot.", ["It makes hot.", "Is hot.", "It has hot."]), ("Hace frío.", "It's cold.", ["It makes cold.", "Is cold.", "It has cold."]),
            ("Está lloviendo.", "It's raining.", ["It's rain.", "Is raining.", "It rains now now."]), ("Hace viento.", "It's windy.", ["It makes wind.", "Is windy.", "It has wind."]),
            ("Está nublado.", "It's cloudy.", ["It's cloud.", "Is cloudy.", "It has clouds now is."]), ("Está nevando.", "It's snowing.", ["It's snow.", "Is snowing.", "It snowing."])]
    for es, ok, malas in hace:
        g.mc(f"«{es}» se dice…", ok, malas, "Para el clima se usa It's + adjetivo o It's + verbo en -ing.")
    verbos = ["dance", "cook", "read", "run", "sleep", "study", "play soccer", "watch TV", "swim", "write a letter", "eat", "drive"]
    senales = [("Look!", True), ("Listen!", True), ("right now", True), ("at the moment", True), ("every day", False), ("on Sundays", False), ("usually", False), ("twice a week", False)]
    for (s, f), v, (sen, cont) in g.toma([(s, v, x) for s in [("She", "is"), ("He", "is"), ("They", "are"), ("We", "are"), ("My dad", "is"), ("The kids", "are")]
                                           for v in verbos for x in senales], 34):
        b, *resto = v.split(" ", 1)
        resto = (" " + resto[0]) if resto else ""
        sing = f == "is"
        simple = tercera(b) if sing else b
        contf = f"{f} {ing(b)}"
        if sen in ("Look!", "Listen!"):
            frase = f"{sen} {s} ___{resto}."
        elif sen == "usually":
            frase = f"{s} usually ___{resto}."
        else:
            frase = f"{s} ___{resto} {sen}."
        if sen == "usually":
            ok = simple
            malas = [contf, ing(b), b if sing else tercera(b)]
        elif cont:
            ok = contf
            malas = [simple, ing(b), f"{'are' if sing else 'is'} {ing(b)}"]
        else:
            ok = simple
            malas = [contf, ing(b), b if sing else tercera(b)]
        g.hueco(frase, ok, malas, "Presente continuo (am/is/are + -ing) para lo que pasa ahora; presente simple para rutinas.")
    est = ["want", "like", "know", "need", "love", "understand", "believe", "prefer"]
    din = ["eat", "run", "play", "read", "cook", "dance", "swim", "write"]
    for w in g.toma(est, 6):
        g.mc("¿Cuál casi nunca va en presente continuo?", w, g.toma(din, 3), f"{w} es un verbo de estado: I {w}, no I'm {ing(w)}.")
    fiestas = [("Day of the Dead", "November 2"), ("Mexican Independence Day", "September 16"), ("Christmas", "December 25"), ("Halloween", "October 31"),
               ("Valentine's Day", "February 14"), ("New Year's Eve", "December 31"), ("Mother's Day in Mexico", "May 10"), ("Children's Day in Mexico", "April 30"),
               ("US Independence Day", "July 4")]
    for f_, ok in fiestas:
        g.mc(f"¿Cuándo es {f_}?", ok, g.toma([x for _, x in fiestas if x != ok], 3), f"{f_}: {ok}.", "Vocabulario")
    why = [("___ are you sad? — Because I'm tired.", "Why"), ("___ are you doing? — I'm cooking.", "What"), ("___ is she going? — To the park.", "Where"),
           ("___ are you wearing a hat? — Because it's sunny.", "Why"), ("___ is it like today? — It's windy. (the weather)", "What")]
    for f_, ok in why:
        g.hueco(f_, ok, [x for x in ["Why", "What", "Where", "When", "Who"] if x != ok], f"{ok}.")
    futuro = [("Mañana visitamos a mis abuelos (ya está planeado).", "We're visiting my grandparents tomorrow.", ["We visiting my grandparents tomorrow.", "We visit my grandparents yesterday.", "We're visit my grandparents tomorrow."]),
              ("¿Qué estás haciendo ahora?", "What are you doing now?", ["What do you doing now?", "What you are doing now?", "What are you do now?"]),
              ("Estoy ayudando a mi mamá.", "I'm helping my mom.", ["I helping my mom.", "I'm help my mom.", "I am helps my mom."])]
    for es, ok, malas in futuro:
        g.mc(f"«{es}» se dice…", ok, malas, f"Correcto: {ok}")
    for v in g.toma(din, 6):
        g.vf(f"«I'm {ing(v)}» está en presente continuo.", True, f"am + {ing(v)}.")
    for w in g.toma(est, 4):
        g.vf(f"Es natural decir «I'm {ing(w)} it».", False, f"{w} casi nunca va en continuo: I {w} it.")
    g.vf("Foggy significa «con niebla».", True, "fog = niebla.")
    g.vf("Para el clima se dice «It makes cold».", False, "Se dice It's cold.")
    g.vf("Thanksgiving en EE. UU. es el cuarto jueves de noviembre.", True, "Así es.")
    g.vf("Look! It's raining. usa presente continuo porque pasa ahora.", True, "Look! indica que pasa en este momento.")


def c10(g, c):
    comparativos(g, 34)
    go = [(s, f) for s, f in BE_SUJ if s != "It"]
    planes = ["study medicine", "travel to Canada", "buy a new phone", "visit my grandparents", "learn French", "get a job", "move to Monterrey", "save money"]
    for (s, f), p in g.toma([(x, y) for x in go for y in planes], 18):
        p2 = p.replace("my", "his" if s in ("He", "Your brother") else "her" if s in ("She", "My mother", "Ana") else "my" if s == "I" else "their" if s not in ("You", "We") else "our" if s == "We" else "your")
        g.hueco(f"{s} ___ going to {p2}.", f, [x for x in ["am", "is", "are", "be"] if x != f], f"going to: {s} {f} going to + verbo.")
    for s, f in g.toma(go, 6):
        g.hueco(f"{s} {f} going ___ study tonight.", "to", ["for", "at", "—"] if False else ["for", "at", "in"], "going to + verbo base.")
    than = [("Monterrey is bigger ___ Zacatecas.", "than"), ("She's the youngest ___ the three sisters.", "of"), ("It's the tallest building ___ the city.", "in"),
            ("My phone is as old ___ yours.", "as"), ("This test is easier ___ the last one.", "than"), ("He's the best student ___ the class.", "in")]
    for f_, ok in than:
        g.hueco(f_, ok, [x for x in ["than", "that", "of", "in", "as"] if x != ok], "Comparativo + than; superlativo + in (lugar o grupo) u of (número de personas); as … as.")
    ev = [("Look at those clouds! It ___ rain.", "is going to", ["is going", "going to", "go to"]), ("I ___ visit my aunt next weekend. (plan)", "am going to", ["going to", "am go to", "am going"]),
          ("They ___ play soccer tomorrow.", "are going to", ["is going to", "going to", "are going"]), ("Be careful! You ___ fall!", "are going to", ["is going to", "are going", "go to"])]
    for f_, ok, malas in ev:
        g.hueco(f_, ok, malas, "be going to + verbo: planes y predicciones con evidencia.")
    g.mc("«Gonna» es la forma hablada de…", "going to", ["go to", "going", "got to"], "gonna = going to (solo al hablar).")
    asas = [("Zacatecas no es tan caluroso como Monterrey.", "Zacatecas isn't as hot as Monterrey.", ["Zacatecas isn't so hot than Monterrey.", "Zacatecas isn't as hotter as Monterrey.", "Zacatecas isn't hot as Monterrey as."]),
            ("Soy tan trabajador como mi mamá.", "I'm as hard-working as my mom.", ["I'm as hard-working than my mom.", "I'm so hard-working like my mom.", "I'm as more hard-working as my mom."])]
    for es, ok, malas in asas:
        g.mc(f"«{es}» se dice…", ok, malas, "as + adjetivo + as.")
    for a, comp in [("big", "biger"), ("happy", "happyer"), ("good", "gooder"), ("expensive", "expensiver"), ("bad", "badder"), ("hot", "hoter")]:
        g.vf(f"El comparativo de {a} es «{comp}».", False, "Revisa las reglas: bigger, happier, better, more expensive, worse, hotter.")
    for a, comp in [("big", "bigger"), ("happy", "happier"), ("good", "better"), ("far", "farther"), ("cheap", "cheaper")]:
        g.vf(f"El comparativo de {a} es «{comp}».", True, f"{a} → {comp}.")
    g.vf("Se dice «more taller».", False, "Solo taller.")
    g.vf("Después de un comparativo va than: bigger than.", True, "bigger than, more interesting than.")


def c11(g, c):
    be_presente(g, 18)
    tercera_persona(g, 18)
    comparativos(g, 12)
    err = [("I'm 17 years old.", ["I have 17 years.", "I have 17 years old.", "I'm 17 years."]), ("She doesn't like it.", ["She don't like it.", "She doesn't likes it.", "She no like it."]),
           ("People are nice.", ["People is nice.", "The people is nice.", "Peoples are nice."]), ("I enjoy dancing.", ["I enjoy to dance.", "I enjoy dance.", "I enjoy dances."]),
           ("He is taller.", ["He is more tall.", "He is more taller.", "He is tallest."]), ("There are two books.", ["There is two books.", "Have two books.", "There are two book."]),
           ("I'm hungry.", ["I have hungry.", "I have hunger.", "I'm hunger."]), ("It's important.", ["Is important.", "It important.", "Its important."]),
           ("I live in Zacatecas.", ["I live on Zacatecas.", "I lives in Zacatecas.", "I living in Zacatecas."]), ("Does she work here?", ["Do she work here?", "Does she works here?", "She works here?"]),
           ("I didn't go.", ["I didn't went.", "I no went.", "I don't went."]), ("My sister is a doctor.", ["My sister is doctor.", "My sister is an doctor.", "My sister are a doctor."]),
           ("He has two brothers.", ["He have two brothers.", "He has two brother.", "He haves two brothers."]), ("We are going to study.", ["We going to study.", "We are going to studying.", "We are go to study."]),
           ("I like listening to music.", ["I like listen music.", "I like listening music.", "I like to listening music."]), ("She can speak English.", ["She can speaks English.", "She cans speak English.", "She can to speak English."]),
           ("The news is good.", ["The news are good.", "The new is good.", "The newses are good."]), ("I'm married to Luis.", ["I'm married with Luis.", "I'm marry with Luis.", "I married to Luis."]),
           ("It depends on the weather.", ["It depends of the weather.", "It depend on the weather.", "Depends of the weather."]), ("I arrived at school late.", ["I arrived to school late.", "I arrive to school late.", "I arrived in school lately."])]
    for ok, malas in err:
        g.correcta(ok, malas, f"Correct: {ok}")
    small = [("How was your weekend?", "It was great, thanks. And yours?"), ("Nice to meet you.", "Nice to meet you too."), ("How's it going?", "Pretty good, thanks."),
             ("What do you do?", "I'm a student."), ("Where are you from?", "I'm from Zacatecas."), ("It's a pleasure to meet you.", "Likewise."),
             ("Thank you so much!", "You're welcome."), ("Sorry I'm late.", "Don't worry about it.")]
    for p, ok in small:
        g.mc(f"Best answer to «{p}»", ok, [x for _, x in small if x != ok], f"«{p}» → «{ok}»")
    temas = [("A safe topic for small talk with a stranger:", "the weather", ["their salary", "their religion", "their weight"]),
             ("What does «I didn't catch that» mean?", "No alcancé a oír", ["No lo atrapé", "No lo compré", "No me gustó"]),
             ("What does «Hand in your homework» mean?", "Entrega tu tarea", ["Haz tu tarea a mano", "Levanta la mano", "Guarda tu tarea"]),
             ("What does «Put away your phones» mean?", "Guarden sus celulares", ["Tiren sus celulares", "Presten sus celulares", "Enciendan sus celulares"]),
             ("How do you ask someone to speak slowly?", "Could you speak more slowly, please?", ["Speak slow!", "Could you speak more slow please?", "Can you speaking slowly?"])]
    for p, ok, malas in temas:
        g.mc(p, ok, malas, f"{ok}.")
    ones = [("Which shoes? — The black ___.", "ones"), ("Which jacket? — The red ___.", "one"), ("I don't like these glasses. I prefer the old ___.", "ones"),
            ("My phone is old. I need a new ___.", "one"), ("Which pens are yours? — The blue ___.", "ones")]
    for f_, ok in ones:
        g.hueco(f_, ok, ["one" if ok == "ones" else "ones", "it", "them"], "one reemplaza a un sustantivo singular; ones a uno plural.")
    for ok, malas in g.toma(err, 10):
        g.vf(f"«{malas[0]}» is correct.", False, f"Correct: {ok}")
        g.vf(f"«{ok}» is correct.", True, "This sentence is correct.")


def c12(g, c):
    regs = ["play", "work", "study", "watch", "live", "stop", "plan", "try", "dance", "visit", "cry", "listen", "travel", "start", "need", "decide",
            "walk", "carry", "clean", "arrive", "open", "enjoy", "want", "hug", "shop", "close", "cook", "worry", "rain", "jump"]
    for v in g.toma(regs, 22):
        ok = pasado_reg(v) if v != "travel" else "traveled"
        malas = {v + "ed", v + "d", v[:-1] + "ied", v + v[-1] + "ed", v + "t"} - {ok}
        if v.endswith("y") and v[-2] in "aeiou":
            malas.add(v[:-1] + "ied")
        g.mc(f"Past simple of «{v}»:", ok, g.rnd.sample(sorted(malas), len(malas)), f"{v} → {ok} (regular).", "Ortografía")
    pron = [("wanted", "/ɪd/"), ("needed", "/ɪd/"), ("decided", "/ɪd/"), ("started", "/ɪd/"), ("visited", "/ɪd/"), ("ended", "/ɪd/"),
            ("worked", "/t/"), ("watched", "/t/"), ("stopped", "/t/"), ("cooked", "/t/"), ("washed", "/t/"), ("laughed", "/t/"), ("danced", "/t/"),
            ("played", "/d/"), ("lived", "/d/"), ("cleaned", "/d/"), ("opened", "/d/"), ("called", "/d/"), ("studied", "/d/"), ("arrived", "/d/")]
    for w, ok in pron:
        g.mc(f"How do you pronounce the -ed in «{w}»?", ok, [x for x in ["/t/", "/d/", "/ɪd/", "/ed/"] if x != ok],
             "/ɪd/ after t or d; /t/ after p, k, s, sh, ch, f; /d/ after other sounds.")
    ww = [(s, "was" if f in ("is", "am") else "were") for s, f in BE_SUJ]
    comp = ["at the concert yesterday", "tired last night", "at home on Sunday", "in Cancún last summer", "very happy yesterday", "late this morning", "at the zoo last week"]
    for (s, ok), c_ in g.toma([(x, y) for x in ww for y in comp], 20):
        g.hueco(f"{s} ___ {c_}.", ok, [x for x in ["was", "were", "is", "are", "did"] if x != ok and not (x in ("is", "are"))] + ["be"], f"Past of be: I/he/she/it was; you/we/they were.")
    edin = [("bored", "boring"), ("interested", "interesting"), ("excited", "exciting"), ("tired", "tiring"), ("surprised", "surprising"),
            ("confused", "confusing"), ("amazed", "amazing"), ("frightened", "frightening"), ("embarrassed", "embarrassing"), ("disappointed", "disappointing"),
            ("relaxed", "relaxing"), ("annoyed", "annoying")]
    for ed, ingf in edin:
        g.hueco(f"The movie was so ___.", ingf, [ed, ingf[:-3] + "s", ingf[:-3]], "-ing describes the thing that causes the feeling.") if ed not in ("tired", "relaxed") else None
        g.hueco(f"I was really ___ after the trip.", ed, [ingf, ed[:-1] if ed.endswith("ed") else ed + "ed", ed + "ly"], "-ed describes how a person feels.")
    adv = [("quick", "quickly"), ("careful", "carefully"), ("good", "well"), ("fast", "fast"), ("hard", "hard"), ("easy", "easily"), ("happy", "happily"),
           ("bad", "badly"), ("slow", "slowly"), ("quiet", "quietly"), ("loud", "loudly"), ("beautiful", "beautifully"), ("angry", "angrily"), ("early", "early"),
           ("terrible", "terribly"), ("gentle", "gently")]
    for a, ok in adv:
        malas = {a + "ly", a[:-1] + "ily" if a.endswith("y") else a + "ily", a, a + "lly"} - {ok}
        if ok == a:
            malas = {a + "ly", a + "lly", a + "ily"}
        g.mc(f"Adverb of «{a}»:", ok, g.rnd.sample(sorted(malas), len(malas)), f"{a} → {ok}.", "Ortografía")
    ago = [("Hace dos años", "two years ago", ["ago two years", "before two years", "two years before ago"]), ("Hace una semana", "a week ago", ["ago a week", "one week before", "since a week"]),
           ("Hace tres días", "three days ago", ["ago three days", "three days since", "before three days"])]
    for es, ok, malas in ago:
        g.mc(f"{es} =", ok, malas, "ago goes after the time period.")
    for (s, ok), c_ in g.toma([(x, y) for x in ww for y in comp], 6):
        malo = "were" if ok == "was" else "was"
        g.vf(f"«{s} {malo} {c_}» is correct.", False, f"{s} {ok}.")
    for w, ok in g.toma(pron, 6):
        g.vf(f"The -ed in «{w}» sounds {ok}.", True, "Rule: /ɪd/ after t/d; /t/ after voiceless sounds; /d/ after voiced sounds.")
    g.vf("«I was boring at the party» means you felt bored.", False, "Felt = bored; boring describes the thing or person that causes it.")
    g.vf("The adverb of good is well.", True, "She sings well.")
    g.vf("Ago goes before the period: ago two years.", False, "two years ago.")


def c13(g, c):
    verbos = [("go", "went"), ("see", "saw"), ("eat", "ate"), ("buy", "bought"), ("win", "won"), ("read", "read"), ("sell", "sold"), ("lose", "lost"), ("play", "played"), ("study", "studied")]
    suj = ["she", "you", "they", "he", "your team", "Ana"]
    for (b, p), s in g.toma([(v, s) for v in verbos for s in suj], 18):
        g.hueco(f"Did {s} ___ to the party? " if b == "go" else f"Did {s} ___ it?", b, [p, b + "s" if b not in ("go",) else "goes", ing(b)], "After did we use the base form.")
    for (b, p), s in g.toma([(v, s) for v in verbos for s in ["I", "We", "She", "They", "He"]], 14):
        g.hueco(f"{s} didn't ___ anything yesterday." if b in ("buy", "eat", "see", "read", "sell", "lose") else f"{s} didn't ___ yesterday.",
                b, [p, tercera(b), ing(b)], "Negative past: didn't + base form.")
    for s in ["she", "they", "you", "he", "your parents", "the team"]:
        g.hueco(f"___ {s} win the game?", "Did", ["Do", "Was", "Were"] if s in ("they", "you", "your parents") else ["Does", "Was", "Were"], "Past simple question: Did + subject + base form.")
    wh = [("Where ___ you go on vacation?", "did"), ("What ___ she buy?", "did"), ("Why ___ they leave early?", "did"), ("Who ___ the game? (subject)", "won"),
          ("When ___ you arrive?", "did"), ("How ___ you get here?", "did"), ("Who ___ you see? (object)", "did")]
    for f_, ok in wh:
        malas = ["do", "was", "won"] if ok == "did" else ["did win", "did won", "wins"]
        g.hueco(f_, ok, [m for m in malas if m != ok] + (["does"] if ok == "did" else []), "Wh + did + subject + base form. If Who is the subject: Who won?")
    sug = [("How about ___ to the movies?", "going", ["go", "to go", "goes"]), ("Why don't we ___ a car wash?", "have", ["having", "to have", "had"]),
           ("Let's ___ a bake sale.", "organize", ["organizing", "to organize", "organized"]), ("What about ___ pizza tonight?", "ordering", ["order", "to order", "ordered"]),
           ("Shall we ___ now?", "start", ["starting", "to start", "started"]), ("Why don't you ___ your teacher?", "ask", ["asking", "to ask", "asked"])]
    for f_, ok, malas in sug:
        g.hueco(f_, ok, malas, "How about / What about + -ing; Why don't we / Let's / Shall we + base form.")
    cortes = [("The most polite request:", "Would you mind helping me?", ["Help me.", "You help me?", "I want help."]),
              ("Asking for permission politely:", "May I come in?", ["I come in?", "Can come in I?", "May I to come in?"]),
              ("Offering something politely:", "Would you like some coffee?", ["Do you want coffee or no?", "You like coffee?", "Would you like coffee some?"]),
              ("Would you like some coffee? — ___", "Yes, please.", ["Yes, I would like.", "Yes, I like.", "Yes, I'd."]),
              ("It may rain tomorrow means…", "Puede que llueva mañana", ["Mañana va a llover seguro", "Mañana llovió", "Ojalá llueva mañana"]),
              ("Could you help me, please? is…", "a polite request", ["an order", "a past ability", "a complaint"])]
    for p, ok, malas in cortes:
        g.mc(p, ok, malas, f"{ok}")
    geo = [("the Pacific Ocean", True), ("the Andes", True), ("the Nile", True), ("Mount Everest", False), ("Lake Chapala", False), ("the Sahara", True),
           ("Mexico", False), ("the United States", True), ("the Caribbean Sea", True), ("the Bahamas", True), ("Popocatépetl volcano", False), ("the Amazon", True)]
    for w, the in geo:
        nombre = w.replace("the ", "")
        ok = w
        malas = [nombre if the else "the " + w, "a " + nombre, "an " + nombre if nombre[0].lower() in "aeiou" else "some " + nombre]
        g.mc("Which uses «the» correctly?", ok, malas, "Oceans, rivers, seas, deserts, mountain ranges and plural countries take the; single mountains, lakes and most countries don't.")
    win = [("We ___ the game 3-1.", "won", ["beat", "earned", "gained"]), ("We ___ the other team 3-1.", "beat", ["won", "earned", "gained"]),
           ("They ___ the final. (perdieron)", "lost", ["missed", "losed", "loosed"]), ("We ___ $500 for the school. (recaudamos)", "raised", ["rose", "rised", "arose"])]
    for f_, ok, malas in win:
        g.hueco(f_, ok, malas, "win a game/prize; beat a person/team; lose; raise money.")
    for (b, p) in g.toma(verbos, 6):
        g.vf(f"«Did you {p}?» is correct.", False, f"After did use the base form: Did you {b}?") if b != "read" else None
        g.vf(f"«She didn't {b}» is correct.", True, "didn't + base form.")
    g.vf("How about + -ing: How about going to the beach?", True, "How about + -ing.")
    g.vf("«Did you be tired?» is correct.", False, "With be: Were you tired?")
    g.vf("We say «the Mount Everest».", False, "Single mountains don't take the: Mount Everest.")


def c14(g, c):
    used = [("We ___ write letters. (antes)", "used to", ["use to", "used", "were used to"]), ("We didn't ___ have phones.", "use to", ["used to", "using to", "uses to"]),
            ("Did you ___ play with dolls?", "use to", ["used to", "using", "uses to"]), ("My grandpa ___ work on a farm.", "used to", ["use to", "uses to", "was use to"]),
            ("I ___ be afraid of the dark.", "used to", ["use to", "am used", "using to"]), ("She didn't ___ like vegetables.", "use to", ["used to", "uses to", "using to"]),
            ("Where did you ___ live?", "use to", ["used to", "using to", "uses to"]), ("They ___ live in Fresnillo.", "used to", ["use to", "were use to", "uses to"])]
    for f_, ok, malas in used:
        g.hueco(f_, ok, malas, "used to + base form for past habits; after did/didn't: use to.")
    us = [("Jugaba con muñecas.", "I used to play with dolls.", ["I use to play with dolls.", "I usually play with dolls.", "I'm used to play with dolls."]),
          ("Normalmente me levanto a las 6.", "I usually get up at 6.", ["I used to get up at 6.", "I use to get up at 6.", "I'm used to get up at 6."]),
          ("Estoy acostumbrado a levantarme temprano.", "I'm used to getting up early.", ["I used to get up early.", "I'm used to get up early.", "I use to getting up early."]),
          ("Antes vivíamos en el centro.", "We used to live downtown.", ["We use to live downtown.", "We usually live downtown.", "We're used to live downtown."])]
    for es, ok, malas in us:
        g.mc(f"«{es}» =", ok, malas, "used to = solía; usually = normalmente; be used to + -ing = estar acostumbrado.")
    tr = [("bus", "by"), ("car", "by"), ("plane", "by"), ("train", "by"), ("subway", "by"), ("bike", "by"), ("foot", "on"), ("taxi", "by"), ("boat", "by")]
    for t, ok in tr:
        g.hueco(f"I go to work ___ {t}.", ok, [x for x in ["by", "on", "in", "with"] if x != ok], "by + transport (by bus, by car), but on foot.")
    g.hueco("I go to school ___ my dad's car.", "in", ["by", "on", "with"], "With a possessive or article: in my dad's car, on the bus.")
    g.hueco("She's ___ the bus right now.", "on", ["by", "in", "at"], "on the bus / on the train; in a car / in a taxi.")
    could = [("Could you read when you were four? — No, I ___.", "couldn't", ["can't", "didn't could", "wasn't"]), ("I ___ swim when I was five.", "could", ["can", "cans", "could to"]),
             ("The fire was big, but everybody ___ escape.", "was able to", ["could", "can", "is able to"]), ("She ___ ride a bike until she was ten. (no podía)", "couldn't", ["can't", "didn't can", "not could"]),
             ("After hours of trying, we ___ open the door.", "were able to", ["could", "can", "are able"])]
    for f_, ok, malas in could:
        g.hueco(f_, ok, malas, "could = past ability in general; was/were able to = managed to do it on one occasion.")
    jobs = [("fixes pipes and toilets", "plumber"), ("designs buildings", "architect"), ("writes news stories", "journalist"), ("flies planes", "pilot"),
            ("cuts and styles hair", "hairdresser"), ("prepares medicine at a drugstore", "pharmacist"), ("takes care of sick animals", "veterinarian"),
            ("works with electrical wires", "electrician"), ("drives big trucks", "truck driver"), ("does experiments in a lab", "scientist")]
    for d, ok in jobs:
        g.mc(f"A person who {d} is a…", ok, [x for _, x in jobs if x != ok], f"A {ok} {d}.", "Vocabulario")
    etapas = ["baby", "child", "teenager", "adult", "elderly person"]
    for i in range(len(etapas) - 1):
        g.mc(f"Which life stage comes after «{etapas[i]}»?", etapas[i + 1], [x for x in etapas if x not in (etapas[i], etapas[i + 1])], " → ".join(etapas) + ".", "Vocabulario")
    vida = [("get married", "casarse"), ("graduate", "graduarse"), ("retire", "jubilarse"), ("be born", "nacer"), ("grow up", "crecer"), ("get a job", "conseguir trabajo")]
    for en, es in vida:
        g.mc(f"What does «{en}» mean?", es, [x for _, x in vida if x != es], f"{en} = {es}.", "Vocabulario")
    desastres = [("A long period without rain:", "drought"), ("Too much water covers the streets:", "flood"), ("A huge storm with very strong winds:", "hurricane"),
                 ("A flash of light in the sky during a storm:", "lightning"), ("The ground shakes:", "earthquake")]
    for d, ok in desastres:
        g.mc(d, ok, [x for _, x in desastres if x != ok], f"{ok}.", "Vocabulario")
    participios(g, 6, [(v[0], v[1], v[2], v[3]) for v in c.get("verbos", [])])
    g.vf("«Did you used to play?» is correct.", False, "After did: use to.")
    g.vf("We say «by foot».", False, "We say on foot.")
    g.vf("«I'm used to getting up early» means you are accustomed to it.", True, "be used to + -ing.")
    g.vf("Could can describe a general ability in the past.", True, "I could swim when I was five.")
    g.vf("A plumber designs buildings.", False, "That's an architect; a plumber fixes pipes.")
    g.vf("«We used to write letters» talks about a past habit.", True, "used to = solía.")


def c15(g, c):
    cond1 = [("If it ___, we won't go to the beach.", "rains", ["will rain", "rain", "rained"]), ("If you study, you ___ pass.", "will", ["would", "are", "do"]),
             ("If she ___ early, she'll catch the bus.", "leaves", ["will leave", "leave", "left"]), ("I'll call you if I ___ time.", "have", ["will have", "had", "has"]),
             ("If they don't hurry, they ___ late.", "will be", ["are", "would be", "be"]), ("If we ___ now, we'll arrive on time.", "leave", ["will leave", "left", "leaves"]),
             ("What will you do if you ___ the exam?", "fail", ["will fail", "failed", "fails"]), ("If I see him, I ___ him.", "'ll tell", ["telling", "told", "would tell"])]
    for f_, ok, malas in cond1:
        g.hueco(f_, ok, malas, "First conditional: If + present simple, will + base form.")
    cond0 = [("If you heat ice, it ___.", "melts", ["will melts", "melted", "melting"]), ("If you mix red and blue, you ___ purple.", "get", ["got", "getting", "gets"]),
             ("Water ___ if you heat it to 100 °C.", "boils", ["boil", "boiled", "boiling"]), ("If plants don't get water, they ___.", "die", ["dies", "died", "dying"]),
             ("If you drop a glass, it ___.", "breaks", ["break", "broke", "breaking"])]
    for f_, ok, malas in cond0:
        g.hueco(f_, ok, malas, "Zero conditional (facts): If + present, present.")
    rel = [("The man ___ lives next door is a pilot.", "who"), ("The app ___ I use is free.", "which"), ("That's the girl ___ father is a doctor.", "whose"),
           ("This is the restaurant ___ we ate.", "where"), ("The woman ___ called you is my aunt.", "who"), ("The book ___ you lent me is great.", "which"),
           ("The town ___ I was born is small.", "where"), ("He's the student ___ bike was stolen.", "whose"), ("I have a friend ___ speaks Japanese.", "who"),
           ("The phone ___ I bought is broken.", "which"), ("That's the park ___ we play soccer.", "where"), ("The singer ___ song won is from Mexico.", "whose")]
    for f_, ok in rel:
        g.hueco(f_, ok, [x for x in ["who", "which", "whose", "where"] if x != ok], "who = people; which = things; whose = possession; where = places.")
    ving = [("enjoy", "-ing"), ("avoid", "-ing"), ("mind", "-ing"), ("finish", "-ing"), ("keep", "-ing"), ("practice", "-ing"), ("suggest", "-ing"), ("miss", "-ing"),
            ("decide", "to"), ("promise", "to"), ("want", "to"), ("hope", "to"), ("plan", "to"), ("need", "to"), ("agree", "to"), ("refuse", "to"), ("learn", "to"), ("afford", "to")]
    acc = [("study", "studying"), ("travel", "traveling"), ("eat", "eating"), ("read", "reading"), ("play", "playing"), ("cook", "cooking")]
    for (v, t), (b, i_) in g.toma([(x, y) for x in ving for y in acc], 22):
        suj = "I" if v not in ("mind",) else "I don't"
        ok = i_ if t == "-ing" else "to " + b
        malo = "to " + b if t == "-ing" else i_
        vv = v if suj == "I" else v
        frase = f"{'I' if v != 'mind' else 'I don'+chr(39)+'t'} {vv} ___ every day." if v in ("practice", "keep") else f"{'I' if v != 'mind' else 'I don'+chr(39)+'t'} {vv}{'d' if v in ('decide', 'promise', 'agree', 'refuse') else 'ed' if v in ('plan',) else ''} ___."
        frase = frase.replace("planed", "planned").replace("decided", "decided").replace("refused", "refused")
        g.hueco(frase, ok, [malo, b, "to " + i_], f"{v} + {'-ing' if t == '-ing' else 'to + base form'}.")
    wg = [("The phone is ringing. — I ___ get it!", "'ll", ["'m going to", "get", "am"]), ("Look at those clouds! It ___ rain.", "is going to", ["will to", "is", "going"]),
          ("I think Mexico ___ win the match.", "will", ["is", "going", "wins to"]), ("I've decided. I ___ study medicine.", "'m going to", ["will to", "going", "'m"]),
          ("I promise I ___ tell anyone.", "won't", ["don't", "am not", "not will"]), ("It's cold. — I ___ close the window.", "'ll", ["'m closing to", "close", "am"])]
    for f_, ok, malas in wg:
        g.hueco(f_, ok, malas, "will for instant decisions, promises and opinions; going to for plans and evidence.")
    un = [("You won't pass ___ you study. (a menos que)", "unless", ["as soon as", "in case", "because"], "unless = a menos que (if not)."),
          ("I'll call you ___ I arrive. (en cuanto)", "as soon as", ["unless", "in case", "until"], "as soon as = en cuanto. After it, use the present."),
          ("We'll go out ___ it stops raining. (cuando)", "when", ["unless", "in case", "until"], "when = cuando. After it, use the present, not will."),
          ("Take water ___ you get thirsty. (por si acaso)", "in case", ["unless", "until", "because"], "in case = por si acaso (you do it before, as a precaution).")]
    for f_, ok, malas, e in un:
        g.hueco(f_, ok, malas, e)
    for f_, ok, malas in g.toma(cond1, 4):
        g.vf(f"«{f_.replace('___', malas[0])}» is correct.", False, f"Correct: {f_.replace('___', ok)}")
    for f_, ok in g.toma(rel, 6):
        g.vf(f"«{f_.replace('___', ok)}» uses the right relative pronoun.", True, "who/which/whose/where.")
    g.vf("We use «which» for people.", False, "who for people; which for things.")
    g.vf("Enjoy is followed by -ing: I enjoy swimming.", True, "enjoy + -ing.")
    g.vf("Decide is followed by -ing: I decided studying.", False, "decide + to: I decided to study.")


def c16(g, c):
    pc = [("I was cooking ___ the lights went out.", "when", ["while", "during", "as soon"]), ("___ I was sleeping, the alarm went off.", "While", ["When then", "During", "Until"]),
          ("She ___ a shower when the phone rang.", "was taking", ["took", "is taking", "was take"]), ("When I arrived, they ___ dinner.", "were having", ["was having", "are having", "had have"]),
          ("I ___ my keys while I was running.", "lost", ["was lose", "losing", "were losing"]), ("We were walking home when it ___ to rain.", "started", ["was start", "starts", "starting"]),
          ("What ___ you doing at 8 last night?", "were", ["was", "did", "are"]), ("It ___ raining, so we stayed home.", "was", ["were", "is been", "did"])]
    for f_, ok, malas in pc:
        g.hueco(f_, ok, malas, "Past continuous (was/were + -ing) for the background action; past simple for the short action that interrupts it.")
    req = [("Would you mind ___ the door?", "closing", ["close", "to close", "closed"]), ("Would you mind waiting? — (Sí, claro que espero)", "No, not at all.", ["Yes, I mind.", "Yes, of course I mind.", "No, I would."]),
           ("Could you possibly ___ me your notes?", "lend", ["lending", "to lend", "lent"]), ("I was wondering if you ___ help me.", "could", ["can to", "may to", "will to"]),
           ("Would you like me ___ a taxi?", "to call", ["call", "calling", "that I call"]), ("___ I open the window? (ofrecimiento)", "Shall", ["Do", "Will", "Am"])]
    for f_, ok, malas in req:
        g.hueco(f_, ok, malas, "Would you mind + -ing; Could you possibly + base; Would you like me to + base; Shall I…? (offer).")
    would = [("We ___ visit my grandparents every summer.", "used to / would", True), ("I ___ have long hair when I was a child.", "used to", False),
             ("We ___ live in a small town.", "used to", False), ("Grandpa ___ tell us stories at night.", "used to / would", True)]
    for f_, ok, ambos in would:
        if ambos:
            g.mc(f"Which can complete it? {f_}", "both used to and would", ["only used to", "only would", "neither"], "For repeated past actions both work.")
        else:
            g.mc(f"Which can complete it? {f_}", "only used to", ["both used to and would", "only would", "neither"], "For past states (have, be, live, like) only used to.")
    seq = [("Eventually", "al final"), ("Suddenly", "de repente"), ("At last", "por fin"), ("After that", "después de eso"), ("Meanwhile", "mientras tanto"), ("First", "primero"), ("Finally", "finalmente")]
    for en, es in seq:
        g.mc(f"What does «{en}» mean?", es, [x for e2, x in seq if x != es and not {en, e2} <= {"Eventually", "At last", "Finally"}], f"{en} = {es}.", "Vocabulario")
    after = [("After ___ school, she moved to Canada.", "finishing", ["finish", "to finish", "finished to"]), ("Before ___ to bed, I read.", "going", ["go", "to go", "went"]),
             ("We waited ___ the rain stopped.", "until", ["while", "during", "since"]), ("___ we landed, they told us the news.", "As soon as", ["Until", "During", "While then"])]
    for f_, ok, malas in after:
        g.hueco(f_, ok, malas, "after/before + -ing; until = hasta que; as soon as = en cuanto.")
    offer = [("Shall I open the window? is…", "an offer", ["an order", "a complaint", "a past habit"]), ("Would you like me to help? is…", "an offer", ["a request for help", "a prohibition", "a prediction"]),
             ("Could you possibly lend me your notes? is…", "a polite request", ["an offer", "an order", "a complaint"]), ("I was wondering if you could help me. is…", "a very polite request", ["a past memory", "an order", "an offer"])]
    for p, ok, malas in offer:
        g.mc(p, ok, malas, f"{ok}.")
    stories = [("___ you're here! I waited for hours.", "At last", ["Eventually", "Suddenly", "First"]), ("We were walking, and ___, a dog appeared.", "suddenly", ["at last", "eventually", "first"]),
               ("They searched for days. ___, they found my suitcase.", "Eventually", ["Suddenly", "At first", "Meanwhile"])]
    for f_, ok, malas in stories:
        g.hueco(f_, ok, malas, "At last = finally (relief); eventually = after a long time; suddenly = unexpectedly.")
    g.vf("«Would you mind opening the window?» — «No, not at all» means you will open it.", True, "It means «I don't mind».")
    g.vf("«I would have long hair» is a correct way to talk about a past state.", False, "Use used to for states: I used to have long hair.")
    g.vf("While is usually followed by a continuous action.", True, "While I was cooking…")
    g.vf("«Would you like me to call a taxi?» is an offer.", True, "You are offering to do something.")
    g.vf("After + -ing: After finishing school…", True, "After + -ing.")
    g.vf("«Eventually» means «eventualmente».", False, "Eventually = al final, por fin (false friend).")


def c17(g, c):
    cont = [("milk", "carton"), ("eggs", "carton"), ("soda", "can"), ("tuna", "can"), ("honey", "jar"), ("jam", "jar"), ("bread", "loaf"), ("pizza", "slice"),
            ("cheese", "slice"), ("bananas", "bunch"), ("grapes", "bunch"), ("flowers", "bunch"), ("water", "bottle"), ("toothpaste", "tube"), ("soap", "bar"),
            ("chocolate", "bar"), ("cereal", "box"), ("chips", "bag"), ("coffee", "cup"), ("advice", "piece"), ("paper", "sheet"), ("furniture", "piece")]
    # Solo distractores imposibles: a bottle / a cup / a box / a piece of… también pueden ser correctos.
    no_van = {"eggs": ["loaf", "bar", "tube"], "tuna": ["loaf", "bunch", "tube"], "bread": ["bunch", "tube", "sheet"], "pizza": ["loaf", "bunch", "tube"],
              "cheese": ["bunch", "sheet", "carton"], "bananas": ["loaf", "bar", "tube"], "grapes": ["loaf", "slice", "sheet"], "flowers": ["loaf", "slice", "bar"],
              "chocolate": ["loaf", "bunch", "tube"], "chips": ["loaf", "slice", "sheet"]}
    for w, ok in cont:
        g.hueco(f"a ___ of {w}", ok, no_van.get(w, ["loaf", "slice", "bunch"]), f"a {ok} of {w}.")
    unc = [("The news ___ good.", "is", ["are", "were", "be"]), ("Can you give me some ___?", "advice", ["advices", "an advice", "a advice"]),
           ("We need more ___.", "information", ["informations", "an information", "a informations"]), ("My luggage ___ heavy.", "is", ["are", "were", "have"]),
           ("There ___ too much traffic.", "is", ["are", "were many", "have"]), ("I bought some new ___.", "furniture", ["furnitures", "a furniture", "furnitures pieces"]),
           ("How much ___ do you have?", "homework", ["homeworks", "a homework", "homeworkes"]), ("The equipment ___ expensive.", "is", ["are", "were", "have"])]
    for f_, ok, malas in unc:
        g.hueco(f_, ok, malas, "News, advice, information, luggage, traffic, furniture, homework and equipment are uncountable: no plural, singular verb.")
    qt = [("There's ___ milk. (no hay)", "no", ["none", "any", "not"]), ("How many eggs are there? — ___.", "None", ["No", "Any", "Not"]),
          ("You put ___ salt in it. (demasiada)", "too much", ["too many", "enough", "a few"]), ("There are ___ people here. (demasiadas)", "too many", ["too much", "enough of", "a little"]),
          ("There's hardly ___ oil left.", "any", ["some", "no", "none"]), ("We don't have ___ chairs for everyone.", "enough", ["too", "too much", "any enough"]),
          ("I have ___ time. (poco, casi nada)", "little", ["few", "many", "a few"]), ("___ students passed; most failed.", "Few", ["Little", "Much", "A little"])]
    for f_, ok, malas in qt:
        g.hueco(f_, ok, malas, "too much + uncountable; too many + plural; no + noun; none alone; hardly any = casi nada; few/little = pocos (negativo).")
    comp = [("un niño de diez años", "a ten-year-old boy", ["a ten-years-old boy", "a ten years old boy", "a boy ten-years-old"]),
            ("una caminata de cinco minutos", "a five-minute walk", ["a five-minutes walk", "a five minutes walk", "a walk five-minutes"]),
            ("una película de dos horas", "a two-hour movie", ["a two-hours movie", "a two hours movie", "a movie two-hours"]),
            ("un viaje de tres días", "a three-day trip", ["a three-days trip", "a three days trip", "a trip three-days"]),
            ("un billete de veinte dólares", "a twenty-dollar bill", ["a twenty-dollars bill", "a twenty dollars bill", "a bill twenty-dollars"])]
    for es, ok, malas in comp:
        g.mc(f"«{es}» =", ok, malas, "In compound adjectives the noun is singular and joined with hyphens.")
    tienda = [("It's too ___. (apretado)", "tight", ["loose", "large", "light"]), ("Can I ___ it on?", "try", ["test", "prove", "probe"]),
              ("I'd like to ___ this. (devolver)", "return", ["give back it", "devolve", "turn"]), ("Here's your ___. (ticket de compra)", "receipt", ["recipe", "ticket of buy", "bill of buy"]),
              ("Can I get a ___? (reembolso)", "refund", ["refound", "reimburse", "repay of"]), ("What ___ are you? (talla)", "size", ["number", "height", "measure"]),
              ("That color really ___ you. (te queda bien)", "suits", ["fits", "matches to", "stays"]), ("These jeans don't ___ me. (no son mi talla)", "fit", ["suit", "match", "stay"])]
    for f_, ok, malas in tienda:
        g.hueco(f_, ok, malas, f"{ok}.")
    plur = [("loaf", "loaves"), ("knife", "knives"), ("shelf", "shelves"), ("half", "halves"), ("potato", "potatoes"), ("tomato", "tomatoes"), ("sandwich", "sandwiches"), ("strawberry", "strawberries")]
    for s, ok in plur:
        g.mc(f"Plural of «{s}»:", ok, [s + "s", s + "es", ok[:-1] + "es" if not ok.endswith("ies") else s + "ies" if not s.endswith("y") else s + "s"] + [ok + "s"], f"{s} → {ok}.", "Ortografía")
    am = [("In American English, «chips» are…", "papas de bolsa", ["papas a la francesa", "fichas", "galletas"]), ("In American English, «fries» are…", "papas a la francesa", ["papas de bolsa", "frituras de maíz", "fritanga"]),
          ("I took up baking means…", "Empecé con la repostería", ["Dejé la repostería", "Tomé un pastel", "Levanté el pastel"]), ("A pound is about…", "half a kilo", ["one kilo", "one liter", "a gram"])]
    for p, ok, malas in am:
        g.mc(p, ok, malas, f"{ok}.")
    for w, ok in g.toma(cont, 8):
        g.vf(f"We say «a {ok} of {w}».", True, f"a {ok} of {w}.")
    g.vf("«Advices» is the correct plural of advice.", False, "Advice is uncountable: some advice, a piece of advice.")
    g.vf("«The news are bad» is correct.", False, "News is singular: The news is bad.")
    g.vf("«A five-minutes walk» is correct.", False, "a five-minute walk (no -s).")
    g.vf("Too many goes with plural countable nouns.", True, "too many people, too much salt.")
    g.vf("«None» can be a short answer: How many? — None.", True, "None stands alone.")


def c18(g, c):
    verbos = ["watch TV", "cook dinner", "sleep", "study", "take a shower", "read", "play video games", "drive home", "walk to school", "talk on the phone"]
    sujs = [("I", "was"), ("She", "was"), ("They", "were"), ("We", "were"), ("He", "was"), ("You", "were"), ("My parents", "were"), ("The kids", "were")]
    for (s, ok), v in g.toma([(x, y) for x in sujs for y in verbos], 22):
        b, *r = v.split(" ", 1)
        r = (" " + r[0]) if r else ""
        g.hueco(f"At 9 p.m. yesterday, {medio(s)} ___ {ing(b)}{r}.", ok,
                [x for x in ["was", "were", "is", "are", "did"] if x != ok][:3], "Past continuous: I/he/she/it was + -ing; you/we/they were + -ing.")
    sr = [("Someone ___ my phone.", "stole"), ("They ___ a bank last night.", "robbed"), ("A man ___ my bike.", "stole"), ("Two men ___ the old lady.", "robbed"),
          ("The thieves ___ the jewelry store.", "robbed"), ("He ___ $500 from the office.", "stole"), ("They ___ my wallet.", "stole"), ("Someone ___ me on the bus.", "robbed")]
    for f_, ok in sr:
        g.hueco(f_, ok, ["robbed" if ok == "stole" else "stole", "stolen", "robed"], "steal a thing; rob a person or place.")
    defs = [("a person who steals", "thief"), ("a person who enters a house to steal", "burglar"), ("a person who sees a crime", "witness"),
            ("a person the police think committed a crime", "suspect"), ("proof that you were somewhere else", "alibi"), ("a piece of information that helps solve a mystery", "clue"),
            ("the mark your finger leaves", "fingerprint"), ("money you pay as a punishment", "fine"), ("the place where prisoners stay", "jail"), ("a person who solves crimes", "detective")]
    for d, ok in defs:
        g.mc(f"Which word means «{d}»?", ok, [x for _, x in defs if x != ok], f"{ok} = {d}.", "Vocabulario")
    lat = [("crisis", "crises"), ("phenomenon", "phenomena"), ("analysis", "analyses"), ("criterion", "criteria"), ("cactus", "cacti"), ("fungus", "fungi"),
           ("nucleus", "nuclei"), ("thesis", "theses"), ("bacterium", "bacteria"), ("stimulus", "stimuli"), ("medium", "media"), ("diagnosis", "diagnoses")]
    for s, ok in lat:
        malas = [s + "s", s + "es", s[:-2] + "a" if not ok.endswith("a") else s[:-2] + "i"]
        if s.endswith("us") or s == "medium":  # cactuses, funguses y mediums también existen
            malas = [ok + "s", s + ("s" if s.endswith("us") else "es"), s[:-2] + "as"]
        g.mc(f"Plural of «{s}»:", ok, malas, f"{s} → {ok}.", "Ortografía")
    cuerpo = [("You wear a watch on your…", "wrist"), ("Your eyebrows are above your…", "eyes"), ("The joint in the middle of your arm:", "elbow"),
              ("The joint between your foot and your leg:", "ankle"), ("The part of the face below the mouth:", "chin"), ("The part of the face above the eyebrows:", "forehead"),
              ("The short, thick finger:", "thumb"), ("A dark mark on the skin after a hit:", "bruise")]
    for p, ok in cuerpo:
        g.mc(p, ok, [x for _, x in cuerpo if x != ok], f"{ok}.", "Vocabulario")
    sing = [("Physics ___ my favorite subject.", "is"), ("Mathematics ___ difficult for me.", "is"), ("The news ___ terrible.", "is"), ("The police ___ investigating.", "are"),
            ("Economics ___ interesting.", "is"), ("My jeans ___ dirty.", "are"), ("These scissors ___ sharp.", "are")]
    for f_, ok in sing:
        g.hueco(f_, ok, ["are" if ok == "is" else "is", "be", "am"], "Subjects like physics, mathematics and news are singular; police, jeans and scissors are plural.")
    knew = [("I ___ the answer.", "knew", ["was knowing", "were knowing", "knowed"]), ("She ___ the car very much.", "liked", ["was liking", "liking", "were liking"]),
            ("We ___ a strange noise.", "heard", ["were hearing", "heared", "was hearing"])]
    for f_, ok, malas in knew:
        g.hueco(f_, ok, malas, "Stative verbs (know, like, hear, believe) don't usually go in the continuous.")
    for f_, ok in g.toma(sr, 5):
        g.vf(f"«{f_.replace('___', 'robbed' if ok == 'stole' else 'stole')}» is correct.", False, f"Correct: {f_.replace('___', ok)}")
    for s, ok in g.toma(lat, 5):
        g.vf(f"The plural of {s} is {ok}.", True, f"{s} → {ok}.")
    g.vf("A witness is a person who sees a crime.", True, "witness = testigo.")
    g.vf("We use past continuous for the action that interrupts.", False, "The interrupting action goes in past simple: …when the phone rang.")
    g.vf("«Physics are difficult» is correct.", False, "Physics is singular.")


def c19(g, c):
    fs = [("2016", "since"), ("ten years", "for"), ("Monday", "since"), ("a long time", "for"), ("I was a child", "since"), ("three hours", "for"),
          ("last summer", "since"), ("ages", "for"), ("8 o'clock", "since"), ("two weeks", "for"), ("January", "since"), ("a month", "for"),
          ("my birthday", "since"), ("five minutes", "for"), ("the beginning of the year", "since"), ("several days", "for"), ("yesterday", "since"), ("half an hour", "for")]
    for t, ok in fs:
        g.hueco(f"I've lived here ___ {t}.", ok, ["for" if ok == "since" else "since", "during", "ago"], "for + period of time; since + starting point.")
    pp = [(s, "have" if s in ("I", "You", "We", "They", "My parents") else "has") for s in ["I", "You", "We", "They", "My parents", "She", "He", "My brother", "Ana"]]
    acts = [("see", "that movie"), ("eat", "sushi"), ("be", "to Canada"), ("write", "a poem"), ("try", "tacos al pastor"), ("read", "this book"), ("win", "a prize"), ("fly", "in a plane")]
    for (s, h), (v, o) in g.toma([(x, y) for x in pp for y in acts], 20):
        ok = f"{h} {participio(v) if v != 'be' else 'been'}"
        malas = [f"{'has' if h == 'have' else 'have'} {participio(v) if v != 'be' else 'been'}", f"{h} {pasado(v)}" if pasado(v) != participio(v) else f"{h} {v}", f"{h} {v}"]
        if pasado(v) == participio(v):
            malas[1] = f"{h} {v}ed" if v not in ("read",) else f"{h} {ing(v)}"
        g.hueco(f"{s} ___ {o} three times.", ok, malas, f"Present perfect: have/has + past participle ({v} → {participio(v) if v != 'be' else 'been'}).")
    participios(g, 18)
    ay = [("Have you finished ___?", "yet", ["since", "for", "ever"]), ("I've ___ finished. (ya)", "already", ["yet", "ever", "since"]),
          ("I've ___ eaten. (acabo de)", "just", ["yet", "ever", "since"]), ("Have you ___ been to New York?", "ever", ["yet", "since", "already ever"]),
          ("I've ___ tried sushi. (nunca)", "never", ["ever", "yet", "not"]), ("She hasn't called ___.", "yet", ["already", "just", "ever"]),
          ("We've ___ arrived. Sorry we're late!", "just", ["yet", "ever", "since"]), ("Is it ready? — Yes, I've ___ done it.", "already", ["yet", "ever", "since"])]
    for f_, ok, malas in ay:
        g.hueco(f_, ok, malas, "yet: questions and negatives (at the end); already: sooner than expected; just: very recently; ever/never: in your life.")
    bg = [("She has ___ to Paris. (fue y regresó)", "been"), ("She has ___ to Paris. (está allá ahora)", "gone"), ("Have you ever ___ to Oaxaca?", "been"),
          ("Where's Luis? — He's ___ to the store.", "gone")]
    for f_, ok in bg:
        g.hueco(f_, ok, ["gone" if ok == "been" else "been", "went", "was"], "been = went and came back; gone = went and is still there.")
    ps = [("I ___ Canada in 2019.", "visited", ["have visited", "have visit", "visit"]), ("I ___ Canada three times.", "have visited", ["visited in", "visit", "am visiting"]),
          ("She ___ here two years ago.", "came", ["has come", "has came", "comes"]), ("We ___ each other since 2015.", "have known", ["knew", "know", "are knowing"]),
          ("They ___ the game yesterday.", "won", ["have won", "has won", "win"]), ("___ you ever ___ a famous person?", "Have / met", ["Did / met", "Have / meet", "Did / meeting"]),
          ("I ___ my keys. I can't find them.", "have lost", ["lost ago", "lose", "losing"]), ("He ___ to the gym last Monday.", "went", ["has gone", "has went", "goes"])]
    for f_, ok, malas in ps:
        g.hueco(f_, ok, malas, "Past simple with a finished time (yesterday, in 2019, ago); present perfect with no time, ever/never, for/since.")
    voc = [("Asistir a clase =", "attend class", ["assist class", "attend to class", "assist to class"]), ("Career means…", "trayectoria profesional", ["carrera universitaria", "carretera", "carrera de autos"]),
           ("A scholarship is…", "una beca", ["una escuela", "un barco escolar", "un título"]), ("A résumé is…", "un currículum", ["un resumen", "una renuncia", "una carta"]),
           ("A raise is…", "un aumento de sueldo", ["una subida de precios", "una carrera", "un ascenso de montaña"]), ("A lecture is…", "una conferencia", ["una lectura", "un sermón corto", "un libro"])]
    for p, ok, malas in voc:
        g.mc(p, ok, malas, f"{ok}.", "Vocabulario")
    for t, ok in g.toma(fs, 8):
        malo = "for" if ok == "since" else "since"
        g.vf(f"We say «I've lived here {malo} {t}».", False, f"{ok} {t}.")
    g.vf("«He's gone» can mean «he has gone».", True, "He's = he has / he is.")
    g.vf("We can say «I have visited Canada in 2019».", False, "With a finished time use past simple: I visited Canada in 2019.")
    g.vf("Yet usually goes at the end of questions and negatives.", True, "Have you finished yet?")
    g.vf("«Attend class» means «asistir a clase».", True, "Assist = ayudar (false friend).")
    g.vf("«Career» means «carrera universitaria».", False, "Career = trayectoria profesional; university major = carrera.")


def c20(g, c):
    pasv = [("They make cars here.", "Cars are made here."), ("Someone stole the painting.", "The painting was stolen."), ("They are repairing my car.", "My car is being repaired."),
            ("They have moved the meeting.", "The meeting has been moved."), ("They will announce the results tomorrow.", "The results will be announced tomorrow."),
            ("They built the bridge in 1890.", "The bridge was built in 1890."), ("People speak Spanish in Mexico.", "Spanish is spoken in Mexico."),
            ("They sell tickets online.", "Tickets are sold online."), ("Someone has broken the window.", "The window has been broken."),
            ("They will open a new school.", "A new school will be opened."), ("They are building a hospital.", "A hospital is being built."),
            ("Someone wrote this book in 2010.", "This book was written in 2010.")]
    for act, ok in pasv:
        palabras = ok[:-1].split()
        # Distractores: tiempo cambiado o participio mal formado.
        if " being " in ok:
            malas = [ok.replace(" being ", " been "), ok.replace(" is being ", " is ").replace(" are being ", " are "), ok.replace(" being ", " be ")]
        elif " has been " in ok or " have been " in ok:
            malas = [ok.replace(" been ", " being "), ok.replace(" has been ", " was ").replace(" have been ", " were "), ok.replace(" been ", " be ")]
        elif " will be " in ok:
            malas = [ok.replace(" will be ", " will "), ok.replace(" will be ", " will being "), ok.replace(" will be ", " is ")]
        elif " was " in ok or " were " in ok:
            malas = [ok.replace(" was ", " is ").replace(" were ", " are "), ok.replace(" was ", " has ").replace(" were ", " have "), ok.replace(" was ", " was be ").replace(" were ", " were be ")]
        else:
            malas = [ok.replace(" are ", " were ").replace(" is ", " was "), ok.replace(" are ", " have ").replace(" is ", " has "), ok.replace(" are ", " are be ").replace(" is ", " is be ")]
        g.mc(f"Passive of «{act}»:", ok, [m for m in malas if m != ok], "Passive: be (in the same tense) + past participle.")
    pp = [("When I got to the station, the train ___.", "had left", ["has left", "left already", "had leave"]), ("She was tired because she ___ all day.", "had been working", ["has been working", "had working", "was been working"]),
          ("By the time we arrived, the movie ___.", "had started", ["has started", "had start", "starts"]), ("I ___ never seen snow before that trip.", "had", ["have", "has", "was"]),
          ("They were wet because they ___ in the rain.", "had been walking", ["have been walking", "had walk", "were walk"]), ("The tickets ___ sold before we arrived.", "had been", ["have been", "had", "were being been"]),
          ("I ___ waiting for an hour when she finally called.", "had been", ["have been", "was been", "had"]), ("After she ___ her homework, she went out.", "had finished", ["has finished", "had finish", "finishing had"])]
    for f_, ok, malas in pp:
        g.hueco(f_, ok, malas, "Past perfect (had + participle): the earlier of two past actions. Continuous: had been + -ing.")
    hsd = [("Me corté el pelo en la estética (alguien me lo cortó) =", "I had my hair cut.", ["I cut my hair.", "I had cut my hair.", "I have my hair cutted."]),
           ("Voy a mandar lavar mi carro =", "I'm going to get my car washed.", ["I'm going to wash my car.", "I'm going to get washed my car.", "I'm going to get my car wash."]),
           ("Nos pintaron la casa (pagamos a alguien) =", "We had our house painted.", ["We painted our house.", "We had painted our house.", "We had our house paint."]),
           ("Ella se va a revisar los ojos =", "She's going to have her eyes checked.", ["She's going to check her eyes.", "She's going to have checked her eyes.", "She's going to have her eyes check."])]
    for es, ok, malas in hsd:
        g.mc(es, ok, malas, "have/get + object + past participle = someone does it for you.")
    bes = [("My car ___ repaired right now.", "is being"), ("A helmet must ___ worn.", "be"), ("I ___ born in 2009.", "was"), ("The results will ___ announced tomorrow.", "be"),
           ("The meeting has ___ moved.", "been"), ("English ___ spoken all over the world.", "is"), ("These cars ___ made in Mexico.", "are"), ("The painting ___ stolen last year.", "was")]
    for f_, ok in bes:
        g.hueco(f_, ok, [x for x in ["is being", "be", "was", "been", "is", "are", "being"] if x != ok][:5], "Choose the form of be that matches the tense.")
    participios(g, 16)
    for act, ok in g.toma(pasv, 6):
        g.vf(f"«{ok}» is the passive of «{act}».", True, "be + past participle.")
    g.vf("«I was born in 2009» is a passive form.", True, "be born.")
    g.vf("«I had my hair cut» means I cut it myself.", False, "Someone else cut it for you.")
    g.vf("Past perfect: had + past participle.", True, "had left, had eaten.")
    g.vf("«The painting was stole» is correct.", False, "was stolen (participle).")


def c21(g, c):
    c2 = [("If I ___ rich, I would buy a house.", "were", ["am", "will be", "would be"]), ("If I won the lottery, I ___ travel.", "would", ["will", "won't to", "am"]),
          ("If I ___ you, I would start now.", "were", ["am", "was being", "be"]), ("What would you do if you ___ a million dollars?", "had", ["have", "would have", "will have"]),
          ("If she ___ more time, she would learn French.", "had", ["has", "would have", "will have"]), ("I ___ help you if I could.", "would", ["will", "can", "am"]),
          ("If we lived near the beach, we ___ swim every day.", "would", ["will", "are", "did"]), ("If he ___ harder, he'd pass.", "studied", ["studies", "would study", "will study"])]
    for f_, ok, malas in c2:
        g.hueco(f_, ok, malas, "Second conditional (imaginary present): If + past, would + base form. If I were…")
    c3 = [("If I had studied, I ___ passed.", "would have", ["would", "will have", "had"]), ("If you ___ earlier, you would have seen her.", "had come", ["came", "would come", "have come"]),
          ("She would have helped if she ___.", "had known", ["knew", "would know", "has known"]), ("If we had left on time, we ___ missed the bus.", "wouldn't have", ["won't have", "didn't", "hadn't"]),
          ("If it hadn't rained, we ___ to the beach.", "would have gone", ["would go", "will have gone", "had gone"]), ("If I ___ the alarm, I wouldn't have been late.", "had heard", ["heard", "would hear", "have heard"])]
    for f_, ok, malas in c3:
        g.hueco(f_, ok, malas, "Third conditional (imaginary past): If + had + participle, would have + participle.")
    wish = [("Ojalá tuviera más tiempo =", "I wish I had more time.", ["I wish I have more time.", "I wish I would have more time.", "I wish I had had more time now."]),
            ("Ojalá hubiera estudiado más =", "I wish I had studied more.", ["I wish I studied more.", "I wish I have studied more.", "I wish I would study more."]),
            ("Ojalá supiera nadar =", "I wish I could swim.", ["I wish I can swim.", "I wish I would swim.", "I wish I knew swimming."]),
            ("Ojalá viviera cerca de la escuela =", "I wish I lived near school.", ["I wish I live near school.", "I wish I would live near school.", "I wish I had lived near school now."]),
            ("Ojalá no hubiera dicho eso =", "I wish I hadn't said that.", ["I wish I didn't say that.", "I wish I don't say that.", "I wish I wouldn't said that."])]
    for es, ok, malas in wish:
        g.mc(es, ok, malas, "wish + past = present wish; wish + past perfect = regret about the past; wish + could = ability.")
    rep = [("I am tired.", "she was tired", ["she is tired", "she were tired", "she had tired"]), ("I like pizza.", "he liked pizza", ["he likes pizza", "he like pizza", "he had like pizza"]),
           ("I will call you.", "she would call me", ["she will call me", "she would call you", "she will called me"]), ("I can swim.", "he could swim", ["he can swim", "he could swam", "he can swam"]),
           ("I have finished.", "she had finished", ["she has finished", "she finished had", "she have finished"]), ("I went to Paris.", "he had gone to Paris", ["he goes to Paris", "he has went to Paris", "he had went to Paris"]),
           ("I'm going to study.", "she was going to study", ["she is going to study", "she going to study", "she was go to study"]), ("We are watching TV.", "they were watching TV", ["they are watching TV", "they was watching TV", "they watched TV now"]),
           ("I don't know.", "he didn't know", ["he doesn't know", "he don't know", "he hadn't know"]), ("I must go.", "she had to go", ["she must going", "she has to went", "she musted go"])]
    for d, ok, malas in rep:
        suj = ok.split()[0]
        g.mc(f"Last week: «{d}» → {'She' if suj == 'she' else 'He' if suj == 'he' else 'They'} said that…", ok, malas, "Reported speech: one tense back (am → was, will → would, can → could, have done → had done).")
    st = [("He ___ me that he was busy.", "told"), ("She ___ that she was busy.", "said"), ("They ___ us to wait.", "told"), ("He ___ goodbye and left.", "said"),
          ("She ___ the truth.", "told"), ("Can you ___ me the time?", "tell"), ("What did he ___ to you?", "say"), ("Don't ___ lies.", "tell")]
    for f_, ok in st:
        malas = ["said" if ok == "told" else "told" if ok == "said" else "say" if ok == "tell" else "tell", "spoke", "talked"]
        g.hueco(f_, ok, malas, "tell + person (tell me); say + something (say that…). Fixed: tell the truth, tell lies, say goodbye.")
    rv = [("He advised me ___.", "to rest", ["resting", "rest", "that rest"]), ("He apologized ___ late.", "for being", ["to be", "being for", "for be"]),
          ("She denied ___ the money.", "stealing", ["to steal", "steal", "that steal"]), ("He admitted ___ the window.", "breaking", ["to break", "break", "broke to"]),
          ("They refused ___.", "to pay", ["paying", "pay", "for paying"]), ("She warned me ___ late.", "not to be", ["to not being", "not being", "don't be"]),
          ("He promised ___ me.", "to call", ["calling", "call", "for calling"]), ("She reminded me ___ the tickets.", "to buy", ["buying", "buy", "for buying"])]
    for f_, ok, malas in rv:
        g.hueco(f_, ok, malas, "advise/warn/remind + person + to; promise/refuse + to; deny/admit + -ing; apologize for + -ing.")
    for d, ok, malas in g.toma(rep, 5):
        g.vf(f"«{d}» → He/She said that {malas[0]}.", False, f"Correct: {ok}.")
    g.vf("In the second conditional we can say «If I were you».", True, "were with all persons.")
    g.vf("«If I would have studied, I would have passed» is correct in standard English.", False, "If I had studied…")
    g.vf("Tell needs a person: She told me.", True, "tell + person.")
    g.vf("«I wish I have more time» is correct.", False, "I wish I had more time.")
    g.vf("Deny is followed by -ing: He denied stealing.", True, "deny + -ing.")


def c22(g, c):
    ind = [("Where is the station?", "Do you know where the station is?", ["Do you know where is the station?", "Do you know where the station it is?", "Do you know where does the station is?"]),
           ("What time does the talk start?", "Could you tell me what time the talk starts?", ["Could you tell me what time does the talk start?", "Could you tell me what time starts the talk?", "Could you tell me what time the talk does start?"]),
           ("Is there a bank near here?", "Do you know if there is a bank near here?", ["Do you know is there a bank near here?", "Do you know if is there a bank near here?", "Do you know there is a bank if near here?"]),
           ("How much does it cost?", "Can you tell me how much it costs?", ["Can you tell me how much does it cost?", "Can you tell me how much costs it?", "Can you tell me how much it does cost?"]),
           ("Did he arrive?", "I wonder whether he arrived.", ["I wonder did he arrive.", "I wonder whether did he arrive.", "I wonder whether he did arrived."]),
           ("Where does she live?", "Do you know where she lives?", ["Do you know where does she live?", "Do you know where lives she?", "Do you know where she does lives?"]),
           ("Why is he angry?", "I'd like to know why he is angry.", ["I'd like to know why is he angry.", "I'd like to know why he angry is.", "I'd like to know why does he is angry."]),
           ("Can I park here?", "Do you know if I can park here?", ["Do you know can I park here?", "Do you know if can I park here?", "Do you know I can if park here?"])]
    for d, ok, malas in ind:
        g.mc(f"Indirect form of «{d}»", ok, malas, "In indirect questions the word order is like a statement (subject + verb) and do/does/did disappear. Yes/no questions use if/whether.")
    tags = [("You're from Mexico", "aren't you"), ("She lives in Oslo", "doesn't she"), ("You don't speak Spanish", "do you"), ("He went home", "didn't he"),
            ("I'm right", "aren't I"), ("Let's go", "shall we"), ("She has finished", "hasn't she"), ("You won't tell anyone", "will you"), ("They can swim", "can't they"),
            ("It isn't cold", "is it"), ("Nobody came", "did they"), ("Open the door", "will you"), ("We should leave", "shouldn't we"), ("He's never been here", "has he"),
            ("They were late", "weren't they"), ("You'd like some tea", "wouldn't you"), ("Ana can't drive", "can she"), ("Your parents work here", "don't they")]
    for s, ok in tags:
        partes = ok.split()
        aux, pr = partes[0], partes[1]
        alt = []
        if aux.endswith("n't"):
            alt.append({"won't": "will", "can't": "can", "shan't": "shall"}.get(aux, aux[:-3]) + " " + pr if aux != "aren't" or pr != "I" else "am I")
        else:
            alt.append((aux + "n't " + pr) if aux not in ("will", "can", "shall") else {"will": "won't", "can": "can't", "shall": "shan't"}[aux] + " " + pr)
        otros = ["isn't it", "don't you", "doesn't he", "didn't they", "aren't they", "is she", "do they", "won't you", "amn't I"]
        malas = alt + [o for o in otros if o != ok and o not in alt]
        if s.startswith("Open"): malas = [o for o in malas if o != "won't you"]  # con imperativo, "won't you" también vale
        g.mc(f"{s}, ___?", ok, malas[:1] + g.toma(malas[1:], 2), "Question tags: positive sentence → negative tag and vice versa, with the same auxiliary. I'm → aren't I; Let's → shall we; nobody → they.")
    nat = [("a person from Spain", "a Spaniard", ["a Spanish", "a Spainer", "a Spanian"]), ("a person from the Netherlands", "a Dutch person", ["a Netherlander man", "a Hollandish", "a Dutchian"]),
           ("a person from Switzerland", "a Swiss person", ["a Switzerlander", "a Swissian", "a Switzish"]), ("a person from Norway", "a Norwegian", ["a Norwayan", "a Norse-ish", "a Norwayer"]),
           ("a person from Peru", "a Peruvian", ["a Peruan", "a Perunian", "a Peruish"]), ("a person from the Philippines", "a Filipino", ["a Philippinian", "a Philippish", "a Philippine-an"]),
           ("a person from the UK", "a British person", ["an Unitedian", "a Britainer", "a Brittish"]), ("a person from Thailand", "a Thai", ["a Thailander", "a Thailish", "a Thaiian"]),
           ("a person from Denmark", "a Dane", ["a Denmarker", "a Danish", "a Denmarkian"]), ("a person from Iceland", "an Icelander", ["an Icelandish", "an Icelandian", "an Icelandese"])]
    for d, ok, malas in nat:
        g.mc(f"What do you call {d}?", ok, malas, f"{d} = {ok}.", "Vocabulario")
    prep = [("A house ___ the trees. (entre muchos)", "among"), ("Sit ___ Ana and Luis. (entre dos)", "between"), ("The bank is ___ the park. (enfrente)", "opposite"),
            ("The path runs ___ the river.", "alongside"), ("The keys were ___ the papers. (debajo)", "beneath"), ("Results ___ 24 hours. (dentro de)", "within"),
            ("There's a village ___ the mountains. (más allá)", "beyond"), ("It rained ___ the night. (toda)", "throughout")]
    todos = ["among", "between", "opposite", "alongside", "beneath", "within", "beyond", "throughout"]
    for f_, ok in prep:
        g.hueco(f_, ok, [x for x in todos if x != ok], f"{ok}.")
    np_ = [("There's no point ___.", "arguing", ["to argue", "argue", "for argue"]), ("There's no need ___.", "to shout", ["shouting", "shout", "for shout"]),
           ("It's bound ___ rain.", "to", ["for", "at", "with"]), ("There seems ___ a problem.", "to be", ["being", "be", "that is"]),
           ("She appears ___ happy.", "to be", ["being", "be", "that is"]), ("Do you know ___ there will be translation?", "whether", ["that", "weather", "what"])]
    for f_, ok, malas in np_:
        g.hueco(f_, ok, malas, "no point + -ing; no need + to; be bound to; seem/appear + to be; whether = if.")
    for s, ok in g.toma(tags, 8):
        g.vf(f"«{s}, {ok}?» has the correct tag.", True, "Same auxiliary, opposite polarity.")
    g.vf("«I'm right, amn't I?» is standard English.", False, "aren't I?")
    g.vf("«Do you know where is the station?» is correct.", False, "Do you know where the station is?")
    g.vf("Among is used for more than two things.", True, "between two; among many.")
    g.vf("«Let's go, shall we?» is correct.", True, "Let's → shall we?")


def c23(g, c):
    posp = [("Is this ___? (tuyo)", "yours"), ("The idea was ___. (de ella)", "hers"), ("A friend of ___. (mío)", "mine"), ("That car is ___. (de ellos)", "theirs"),
            ("The red bag is ___. (de nosotros)", "ours"), ("Is this jacket ___? (de él)", "his"), ("These books are ___. (míos)", "mine"), ("The choice is ___. (tuya)", "yours"),
            ("She's a cousin of ___. (de nosotros)", "ours"), ("That house is ___. (de ella)", "hers")]
    for f_, ok in posp:
        malas = {"yours": ["your", "yours'", "your's"], "hers": ["her", "her's", "hers'"], "mine": ["my", "mines", "me"], "theirs": ["their", "their's", "theirs'"],
                 "ours": ["our", "our's", "ours'"], "his": ["him", "he's", "hims"]}[ok]
        g.hueco(f_, ok, malas, "Possessive pronouns (mine, yours, his, hers, ours, theirs) replace the noun and never take an apostrophe.")
    orden = [("beautiful", "old", "Italian", "leather", "jacket"), ("small", "round", "wooden", "table", None), ("nice", "new", "red", "car", None),
             ("big", "old", "brown", "dog", None), ("lovely", "long", "silk", "dress", None), ("ugly", "plastic", "chair", None, None),
             ("expensive", "black", "Japanese", "camera", None), ("cute", "little", "white", "cat", None)]
    for o in orden:
        ws = [x for x in o if x]
        noun = ws[-1]
        adjs = ws[:-1]
        ok = ("an " if adjs[0][0] in "aeiou" else "a ") + " ".join(adjs) + " " + noun
        malas = set()
        for _ in range(20):
            p = adjs[:]
            g.rnd.shuffle(p)
            if p != adjs:
                malas.add(("an " if p[0][0] in "aeiou" else "a ") + " ".join(p) + " " + noun)
        g.mc("Correct adjective order:", ok, g.rnd.sample(sorted(malas), len(malas)), "Order: opinion → size → age → shape → color → origin → material → noun.")
    estado = [("This soup ___ great.", "tastes", ["is tasting", "taste", "tasting"]), ("She ___ a shower right now.", "is having", ["has", "have", "having"]),
              ("I ___ you're right.", "think", ["am thinking", "thinks", "thinking"]), ("I ___ about my vacation.", "'m thinking", ["think", "thinks", "thinking am"]),
              ("He ___ rude today. (not usual)", "'s being", ["is", "be", "been"]), ("This ___ to me.", "belongs", ["is belonging", "belong", "belonging"]),
              ("Prices ___ every month. (trend)", "are rising", ["rises", "rising", "is rise"]), ("He's always ___ his things everywhere. (annoying)", "leaving", ["leaves", "left", "leave"]),
              ("The train ___ at six. (timetable)", "leaves", ["is leave", "leaving", "leave"]), ("I ___ what you mean.", "see", ["am seeing", "sees", "seeing"])]
    for f_, ok, malas in estado:
        g.hueco(f_, ok, malas, "State verbs (taste, think = opinion, belong, see = understand) use simple; actions in progress, temporary behavior and trends use continuous.")
    mat = [("wood", "wooden"), ("wool", "woolen"), ("gold", "golden"), ("leather", "leather"), ("cotton", "cotton"), ("silk", "silk"), ("glass", "glass"), ("metal", "metal")]
    for n, ok in mat:
        g.mc(f"A table made of {n} is a ___ table.", ok, [n + "y", n + "ish", n + "ed"] if ok != n + "en" else [n + "y", n + "ish", n + "ed"], f"made of {n} → a {ok} table.", "Vocabulario")
    comp = [("Blue-eyed means…", "de ojos azules", ["de ojo morado", "que ve azul", "triste"]), ("Left-handed means…", "zurdo", ["manco", "que dejó la mano", "torpe"]),
            ("Well-dressed means…", "bien vestido", ["con vestido", "vestido viejo", "sin vestir"]), ("Long-haired means…", "de pelo largo", ["peludo", "con mucho pelo corto", "calvo"]),
            ("A blended family is…", "familia reconstituida", ["familia mezclada de razas", "familia muy grande", "familia sin hijos"]),
            ("In-laws are…", "familia política", ["abogados", "parientes lejanos", "leyes familiares"]), ("An only child is…", "hijo único", ["un niño solo", "un niño solitario", "el único niño de la escuela"])]
    for p, ok, malas in comp:
        g.mc(p, ok, malas, f"{ok}.", "Vocabulario")
    may = [("She may not come means…", "Puede que no venga", ["No puede venir", "No debe venir", "No quiere venir"]),
           ("She may have bought it in India means…", "Quizás lo compró en la India", ["Seguro lo compró en la India", "Debe comprarlo en la India", "Puede comprarlo en la India"]),
           ("It might rain later means…", "Podría llover más tarde", ["Va a llover seguro", "Llovió más tarde", "No va a llover"])]
    for p, ok, malas in may:
        g.mc(p, ok, malas, "may/might = possibility; may have + participle = possibility in the past.")
    lb = [("Can I ___ your pen? (pedir prestado)", "borrow"), ("Can you ___ me your pen? (prestar)", "lend"), ("She ___ me $20 last week. (me prestó)", "lent"),
          ("I ___ a book from the library. (pedí prestado)", "borrowed")]
    for f_, ok in lb:
        g.hueco(f_, ok, [x for x in ["borrow", "lend", "lent", "borrowed", "lended"] if x != ok][:4], "borrow = pedir prestado; lend (lent) = prestar.")
    for f_, ok in g.toma(posp, 5):
        g.vf(f"«{f_.split('(')[0].replace('___', ok).strip()}» is correct.", True, "Possessive pronoun without apostrophe.")
    g.vf("«Her's» is the correct possessive pronoun.", False, "hers (no apostrophe).")
    g.vf("«A friend of mine» is correct.", True, "a friend of + possessive pronoun.")
    g.vf("«This soup is tasting great» is the most natural option.", False, "This soup tastes great.")
    g.vf("Lend means «pedir prestado».", False, "lend = prestar; borrow = pedir prestado.")
    g.vf("Opinion adjectives go before size: a beautiful big house.", True, "opinion → size → age…")


def c24(g, c):
    look = [("I've always ___ my mother. (admirar)", "looked up to"), ("The police are ___ the case. (investigar)", "looking into"),
            ("I ___ the word in the dictionary. (busqué)", "looked up"), ("She ___ her little brother. (cuida)", "looks after"),
            ("I'm ___ my keys. (buscando)", "looking for"), ("He ___ people who are poor. (menosprecia)", "looks down on"),
            ("___! A car is coming! (¡cuidado!)", "Look out"), ("I'm ___ the trip. (con ilusión)", "looking forward to")]
    for f_, ok in look:
        g.hueco(f_, ok, [x for _, x in look if x != ok and x.split()[0] == ok.split()[0]] + [x for _, x in look if x != ok], "Phrasal verbs with look.")
    fut = [("The rocket ___ at 11:42 tomorrow. (timetable)", "takes off", ["is taking off to", "will takes off", "take off"]), ("By 2030, I ___ my degree.", "will have finished", ["will finish already", "have finished", "will be finish"]),
           ("This time tomorrow, I ___ on a beach.", "will be lying", ["will lie down now", "lie", "am lie"]), ("I ___ some friends over on Saturday. (arrangement)", "'m having", ["have had", "having", "will having"]),
           ("Look at the sky! It ___ rain.", "'s going to", ["will to", "is raining to", "goes"]), ("I think robots ___ do most jobs one day.", "will", ["are", "going", "do"]),
           ("The launch is ___ to start. (a punto de)", "about", ["near", "close", "almost"]), ("Don't call at 8; I ___ dinner then.", "'ll be having", ["'ll have had", "have", "having"]),
           ("By the time you arrive, we ___.", "will have left", ["will leave already", "have left", "leave"]), ("Our train ___ at 6:15. (timetable)", "leaves", ["is leave", "will leaving", "leaving"])]
    for f_, ok, malas in fut:
        g.hueco(f_, ok, malas, "Timetable: present simple; arrangement: present continuous; evidence: going to; in progress at a future time: will be + -ing; completed before a future time: will have + participle.")
    esp = [("A huge system of billions of stars:", "galaxy"), ("The path of a planet around the Sun:", "orbit"), ("The force that pulls things down:", "gravity"),
           ("A rock that travels through space, often with a tail:", "comet"), ("The distance light travels in one year:", "light-year"),
           ("A place in space where gravity is so strong that light can't escape:", "black hole"), ("A machine that goes around the Earth sending signals:", "satellite"),
           ("A person trained to travel into space:", "astronaut"), ("An instrument to see distant objects:", "telescope"), ("The people who work on a spaceship:", "crew")]
    for d, ok in esp:
        g.mc(d, ok, [x for _, x in esp if x != ok], f"{ok}.", "Vocabulario")
    inv = [("Informal way to accept an invitation:", "Count me in!", ["I regret I am unable.", "Count me out.", "I decline."]),
           ("Formal way to decline:", "I'm afraid I won't be able to attend.", ["No way!", "Count me out!", "Nah, I'm busy."]),
           ("Formal invitation:", "You are cordially invited to our dinner.", ["Wanna come to dinner?", "Dinner? You in?", "Come eat, dude."]),
           ("Informal way to decline:", "Sorry, I can't make it.", ["I regret to inform you I'm unable to attend.", "Count me in!", "I'd be delighted to come."]),
           ("«I look forward to ___ from you.»", "hearing", ["hear", "to hear", "heard"])]
    for p, ok, malas in inv:
        g.mc(p, ok, malas, f"{ok}")
    g.mc("A light-year measures…", "distance", ["time", "speed", "light intensity"], "A light-year is the distance light travels in a year.")
    g.mc("Look out! means…", "¡Cuidado!", ["¡Mira afuera!", "¡Búscalo!", "¡Sal!"], "Look out = ¡cuidado!")
    for f_, ok in g.toma(look, 5):
        g.vf(f"In «{f_.split('(')[0].replace('___', ok).strip()}», the phrasal verb is «{ok}».", True, "Phrasal verbs with look.")
    g.vf("«Look forward to» is followed by -ing.", True, "I look forward to hearing from you.")
    g.vf("We use the present simple for timetables: The train leaves at 6.", True, "Timetables → present simple.")
    g.vf("A light-year measures time.", False, "It measures distance.")
    g.vf("«Count me in» means you accept.", True, "Count me in = cuenta conmigo.")
    g.vf("Look up to someone means to look for them.", False, "look up to = admire.")


def c25(g, c):
    mod = [("You ___ share your password. (prohibido)", "mustn't"), ("You ___ wear a tie. (no es necesario)", "don't have to"), ("You ___ wear a seat belt. (obligatorio)", "must"),
           ("You ___ back up your files. (consejo fuerte)", "'d better"), ("You ___ see a doctor. (consejo)", "should"), ("You ___ bring anything; there's food. (no hace falta)", "needn't"),
           ("Students ___ use phones during the exam. (prohibido)", "mustn't"), ("I ___ get up early tomorrow; it's Sunday. (no necesito)", "don't have to")]
    todos = ["mustn't", "don't have to", "must", "'d better", "should", "needn't"]
    for f_, ok in mod:
        malas = [x for x in todos if x != ok]
        if ok in ("don't have to", "needn't"):
            malas = [x for x in malas if x not in ("don't have to", "needn't")]
        if ok in ("should", "'d better"):
            malas = [x for x in malas if x not in ("should", "'d better", "must")] + ["can't"]
        g.hueco(f_, ok, malas, "mustn't = prohibited; don't have to / needn't = not necessary; must = obligation; should / had better = advice.")
    ded = [("The lights are off. They ___ be at home.", "can't"), ("She's not answering. She ___ be asleep. (seguro)", "must"), ("Take an umbrella. It ___ rain. (quizás)", "might"),
           ("The battery ___ be dead. It won't start. (seguro)", "must"), ("He can't be 40! He ___ be younger.", "must"), ("That ___ be Ana. She's in Paris! (imposible)", "can't")]
    for f_, ok in ded:
        g.hueco(f_, ok, [x for x in ["must", "can't", "might", "should"] if x != ok], "must = I'm sure it's true; can't = I'm sure it's not true; might = possible.")
    dedp = [("He's not here. He ___ missed the bus. (quizás)", "might have"), ("I'm sorry I didn't call. I ___ called you.", "should have"),
            ("She ___ forgotten. She never forgets! (imposible)", "can't have"), ("The ground is wet. It ___ rained. (seguro)", "must have"),
            ("You ___ brought a gift, but thank you!", "needn't have"), ("They ___ taken the wrong road. (seguro)", "must have")]
    for f_, ok in dedp:
        g.hueco(f_, ok, [x for x in ["might have", "should have", "can't have", "must have", "needn't have"] if x != ok][:4], "Modal + have + participle: deductions and regrets about the past.")
    mov = [("We walked ___ the tunnel. (por dentro, de lado a lado)", "through"), ("We swam ___ the river. (de un lado al otro)", "across"), ("We walked ___ the beach. (a lo largo)", "along"),
           ("The plane flew ___ the city. (por encima)", "over"), ("We ran ___ the lake. (alrededor)", "around"), ("She jumped ___ the pool. (hacia adentro)", "into"),
           ("He climbed ___ the hill. (hacia arriba)", "up"), ("The cat came ___ of the box.", "out")]
    todosm = ["through", "across", "along", "over", "around", "into", "up", "out"]
    for f_, ok in mov:
        g.hueco(f_, ok, [x for x in todosm if x != ok], "Prepositions of movement.")
    tel = [("On the phone, you say:", "This is Laura.", ["I am Laura.", "Here is Laura speaking me.", "Me, Laura."]),
           ("«Sorry, you're breaking up» means…", "Se corta la llamada", ["Estás terminando conmigo", "Estás rompiendo algo", "Te estás riendo"]),
           ("«Hold on» on the phone means…", "Espera en la línea", ["Cuelga", "Sostén el teléfono", "Llama otra vez"]),
           ("«Hang up» means…", "Colgar", ["Esperar", "Contestar", "Marcar"]), ("«I'll put you through» means…", "Te comunico", ["Te paso por la puerta", "Te cuelgo", "Te pongo a prueba"]),
           ("«Can I take a message?» means…", "¿Le dejo un recado?", ["¿Puedo leer el mensaje?", "¿Me llevo el mensaje?", "¿Me mandas un mensaje?"])]
    for p, ok, malas in tel:
        g.mc(p, ok, malas, f"{ok}.")
    tec = [("To save a copy of your files:", "back up"), ("To bring a file from the internet to your device:", "download"), ("To send a file to the internet:", "upload"),
           ("To enter your account with a password:", "log in"), ("A file you send with an email:", "attachment"), ("When a program stops working suddenly:", "crash"),
           ("When the screen stops moving:", "freeze"), ("When there's no electricity:", "power outage")]
    for d, ok in tec:
        g.mc(d, ok, [x for _, x in tec if x != ok], f"{ok}.", "Vocabulario")
    for f_, ok in g.toma(mod, 4):
        g.vf(f"In «{f_.split('(')[0].replace('___', ok).strip()}», «{ok}» matches the meaning in brackets ({f_.split('(')[1][:-1]}).", True, "Modals: obligation, prohibition, advice and no necessity.")
    g.vf("Mustn't and don't have to mean the same.", False, "mustn't = prohibited; don't have to = not necessary.")
    g.vf("«She must have forgotten» is a deduction about the past.", True, "must have + participle.")
    g.vf("We walked across the tunnel.", False, "Inside something: through the tunnel.")
    g.vf("«You should have called me» expresses a regret or criticism.", True, "should have + participle.")
    g.vf("Upload means to bring a file from the internet to your device.", False, "That's download.")


def c26(g, c):
    mix = [("If I had accepted that job, I ___ in London now.", "would be living", ["would have lived", "will live", "had lived"]),
           ("If she were more organized, she ___ the deadline yesterday.", "wouldn't have missed", ["wouldn't miss", "won't miss", "hadn't missed"]),
           ("If I hadn't eaten so much, I ___ sick now.", "wouldn't feel", ["wouldn't have felt", "won't feel", "didn't feel"]),
           ("If he spoke English, he ___ the job last month.", "would have got", ["would get", "will get", "had got"]),
           ("If we had left earlier, we ___ there by now.", "would be", ["would have been yesterday", "will be", "were"])]
    for f_, ok, malas in mix:
        g.hueco(f_, ok, malas, "Mixed conditionals: past condition → present result (would + base), or present condition → past result (would have + participle).")
    inv = [("Never ___ such a mess.", "have I seen", ["I have seen", "I saw", "seen I have"]), ("Rarely ___ out.", "do we go", ["we go", "go we", "we do go"]),
           ("Not only ___ late, but she also forgot the keys.", "was she", ["she was", "she were", "did she was"]), ("Hardly ___ arrived when it started to rain.", "had I", ["I had", "I have", "did I"]),
           ("No sooner ___ the door than the phone rang.", "had I opened", ["I had opened", "I opened", "did I opened"]), ("Under no circumstances ___ open this door.", "should you", ["you should", "you must not", "do you should"]),
           ("Little ___ know what was coming.", "did he", ["he did", "he knew", "knew he"]), ("Not until later ___ realize the truth.", "did I", ["I did", "I", "had I realize"]),
           ("Seldom ___ such talent.", "do we see", ["we see", "see we", "we do see"]), ("Only then ___ understand.", "did she", ["she did", "she", "she does"])]
    for f_, ok, malas in inv:
        g.hueco(f_, ok, malas, "After negative adverbials at the start (Never, Rarely, Not only, Hardly…) the auxiliary goes before the subject.")
    con = [("___ the rain, we went out.", "Despite", ["Although", "Even though", "However"]), ("___ it was raining, we went out.", "Although", ["Despite", "In spite of", "However"]),
           ("Take a jacket ___ it gets cold.", "in case", ["otherwise", "unless", "despite"]), ("Hurry up, ___ we'll miss the train.", "otherwise", ["in case", "despite", "whereas"]),
           ("He's tall, ___ his brother is short.", "whereas", ["despite", "in case", "therefore"]), ("It was late. ___, we kept working.", "Nevertheless", ["Despite", "Although", "Whereas"]),
           ("She didn't study. ___, she failed.", "Consequently", ["Nevertheless", "Despite", "Whereas"]), ("Which marker adds an idea?", "Furthermore", ["However", "Whereas", "Therefore"]),
           ("Which marker introduces an example?", "For instance", ["Moreover", "Nevertheless", "Whereas"]), ("Which marker concludes an essay?", "To sum up", ["For instance", "Furthermore", "Admittedly"]),
           ("___ being tired, she finished the race.", "In spite of", ["Although", "Even though", "However"]), ("You can go, ___ you're back by ten.", "provided that", ["in case", "despite", "otherwise"])]
    for f_, ok, malas in con:
        if "marker" in f_:
            g.mc(f_, ok, malas, "Linkers in academic writing.")
        else:
            g.hueco(f_, ok, malas, "Despite / in spite of + noun or -ing; although / even though + clause; however / nevertheless start a new sentence.")
    imp = [("It is believed that he lives abroad. → He is believed ___ abroad.", "to live"), ("It is said that the castle is haunted. → The castle is said ___ haunted.", "to be"),
           ("It is thought that she left yesterday. → She is thought ___ yesterday.", "to have left"), ("It is known that he was a spy. → He is known ___ a spy.", "to have been"),
           ("It is reported that they are negotiating. → They are reported ___.", "to be negotiating")]
    for f_, ok in imp:
        g.hueco(f_, ok, [x for _, x in imp if x != ok][:3], "Impersonal passive: subject + be said/believed + to + infinitive (to have + participle for the past).")
    cleft = [("Énfasis: Marie Curie discovered radium.", "It was Marie Curie who discovered radium.", ["It was Marie Curie which discovered radium.", "Was Marie Curie who discovered radium.", "It Marie Curie was who discovered radium."]),
             ("Énfasis: I need a long vacation.", "What I need is a long vacation.", ["What I need it is a long vacation.", "That I need is a long vacation.", "What do I need is a long vacation."]),
             ("Énfasis: He wants to rest.", "What he wants is to rest.", ["What does he want is to rest.", "That he wants is to rest.", "What he wants it is rest."])]
    for p, ok, malas in cleft:
        g.mc(p.replace("Énfasis", "Emphasize"), ok, malas, "Cleft sentences: It was X who…; What I need is…")
    part = [("___ in 1890, the bridge is still in use.", "Built", ["Building", "Having build", "To build"]), ("___ tired, I went to bed early.", "Feeling", ["Felt", "To feel", "Having feel"]),
            ("___ finished the exam, she left.", "Having", ["Had", "Has", "Have"]), ("___ by millions, the song became a hit.", "Loved", ["Loving", "To love", "Having love"])]
    for f_, ok, malas in part:
        g.hueco(f_, ok, malas, "Participle clauses: -ing (active), past participle (passive), having + participle (earlier action).")
    for f_, ok, malas in g.toma(inv, 4):
        g.vf(f"«{f_.replace('___', malas[0])}» is correct.", False, f"Correct: {f_.replace('___', ok)}")
    g.vf("Despite is followed by a noun or -ing, not by a full clause.", True, "Despite the rain / Despite being tired.")
    g.vf("«In case» means «a menos que».", False, "in case = por si acaso; unless = a menos que.")
    g.vf("Furthermore adds an idea.", True, "furthermore = además.")
    g.vf("«Whereas» shows contrast between two facts.", True, "He's tall, whereas his brother is short.")


def c27(g, c):
    sub = [("The doctor recommended that he ___ more water.", "drink", ["drinks", "drank", "to drink"]), ("It is essential that she ___ informed.", "be", ["is", "was", "being"]),
           ("They insisted that he ___ at once.", "leave", ["leaves", "left", "to leave"]), ("I suggest that she ___ a lawyer.", "see", ["sees", "saw", "to see"]),
           ("The law requires that every driver ___ a license.", "have", ["has", "had", "having"]), ("It's vital that he ___ on time.", "arrive", ["arrives", "arrived", "to arrive"]),
           ("We demand that the company ___ the money.", "return", ["returns", "returned", "to return"])]
    for f_, ok, malas in sub:
        g.hueco(f_ + " (formal)", ok, malas, "Subjunctive after recommend, insist, suggest, demand, require, essential, vital: base form for all persons.")
    irr = [("It's high time we ___.", "left", ["leave", "will leave", "had left already"]), ("I'd rather you ___ tell anyone.", "didn't", ["don't", "won't", "not"]),
           ("He talks as if he ___ the boss.", "were", ["is being", "will be", "be"]), ("It's about time you ___ a job.", "got", ["get", "will get", "getting"]),
           ("I'd rather you ___ here. (por favor no fumes)", "didn't smoke", ["don't smoke", "not smoke", "won't smoke"]), ("Suppose you ___ the lottery. What would you do?", "won", ["win", "will win", "winning"])]
    for f_, ok, malas in irr:
        g.hueco(f_, ok, malas, "Unreal past: it's (high) time / would rather / as if / suppose + past for the present.")
    so = [("I love jazz. — ___.", "So do I"), ("I can't swim. — ___.", "Neither can I"), ("I've seen it. — ___.", "So have I"), ("I didn't go. — ___.", "Neither did I"),
          ("I'm tired. — ___.", "So am I"), ("I won't go. — ___.", "Neither will I"), ("She can't swim. — ___.", "Neither can I"), ("I was late. — ___.", "So was I"),
          ("I haven't finished. — ___.", "Neither have I"), ("I'd like a coffee. — ___.", "So would I")]
    for f_, ok in so:
        palabra, aux = ok.split()[0], ok.split()[1]
        otra = "Neither" if palabra == "So" else "So"
        malas = [f"{otra} {aux} I", f"{palabra} {'do' if aux != 'do' else 'am'} I", f"{palabra} I {aux}"]
        g.mc(f"Agree: {f_}", ok, malas, "So + aux + I (agree with positive); Neither + aux + I (agree with negative). Same auxiliary.")
    hope = [("Will it rain? — I hope ___. (no quiero)", "not"), ("Is she coming? — I think ___. (sí)", "so"), ("Will we win? — I hope ___. (sí quiero)", "so"),
            ("Is it expensive? — I'm afraid ___. (sí, por desgracia)", "so"), ("Did he fail? — I hope ___. (no quiero)", "not")]
    for f_, ok in hope:
        g.hueco(f_, ok, ["so" if ok == "not" else "not", "it", "yes"], "I hope so / I hope not; I think so / I don't think so.")
    nom = [("rise", "the rise"), ("decide", "the decision"), ("analyze", "the analysis"), ("grow", "the growth"), ("fail", "the failure"), ("arrive", "the arrival"),
           ("refuse", "the refusal"), ("succeed", "the success"), ("improve", "the improvement"), ("develop", "the development"), ("reduce", "the reduction"),
           ("deny", "the denial"), ("approve", "the approval"), ("respond", "the response"), ("explain", "the explanation"), ("investigate", "the investigation")]
    for v, ok in nom:
        n = ok.split()[1]
        malas = ["the " + v + "ment" if not n.endswith("ment") else "the " + v + "tion", "the " + v + "ing", "the " + v + "ance" if not n.endswith("ance") else "the " + v + "al"]
        g.mc(f"Noun form of «{v}»:", ok, malas, f"{v} → {n}.", "Vocabulario")
    enf = [("___ you speak to me like that!", "How dare", ["How need", "How must", "How would"]), ("You ___ to hand in the form by Friday. (instrucción oficial)", "are", ["is", "be", "were"]),
           ("It was ___ the best concert. (por mucho)", "by far", ["for much", "by much", "so far"]), ("I have no interest ___. (en absoluto)", "whatsoever", ["at all no", "nothing", "anyhow"]),
           ("I ___ like your idea! (énfasis)", "do", ["am", "does", "did do"]), ("You ___ come if you don't want to. (no hace falta)", "needn't", ["mustn't", "can't", "daren't to"])]
    for f_, ok, malas in enf:
        g.hueco(f_, ok, malas, "Emphasis and formal structures: How dare…!, be to (official plans), by far, whatsoever, auxiliary do.")
    for f_, ok, malas in g.toma(sub, 4):
        g.vf(f"«{f_.replace('___', malas[0])}» is correct in formal English.", False, f"Subjunctive: {f_.replace('___', ok)}")
    for f_, ok in g.toma(so, 4):
        g.vf(f"«{f_.replace('___', ok)}» is a correct way to agree.", True, "So/Neither + same auxiliary + I.")
    g.vf("«It's high time we leave» is the standard form.", False, "It's high time we left.")
    g.vf("«I'd rather you didn't smoke» refers to the present.", True, "would rather + past = present wish.")
    g.vf("The noun of «grow» is «growth».", True, "grow → growth.")


def c28(g, c):
    md = [("a decision", "make"), ("a mistake", "make"), ("money", "make"), ("a phone call", "make"), ("an effort", "make"), ("progress", "make"), ("friends", "make"),
          ("noise", "make"), ("an excuse", "make"), ("homework", "do"), ("the dishes", "do"), ("business", "do"), ("your best", "do"), ("research", "do"),
          ("someone a favor", "do"), ("exercise", "do"), ("damage", "do"), ("a promise", "make"), ("a plan", "make"), ("the shopping", "do")]
    for o, ok in md:
        g.mc(f"Natural collocation: ___ {o}", ok, ["do" if ok == "make" else "make", "go", "catch"], f"{ok} {o}.")
    col = [("___ rain", "heavy", ["strong", "big", "fat"]), ("___ coffee", "strong", ["heavy", "hard", "fat"]), ("___ traffic", "heavy", ["strong", "big", "fat"]),
           ("___ wind", "strong", ["heavy", "fat", "large"]), ("___ sleep", "deep", ["tall", "strong", "fat"]), ("pay ___", "attention", ["atention", "care", "notice"]),
           ("___ a break", "take", ["do", "make", "get on"]), ("___ a cold", "catch", ["take on", "make", "grab on"]), ("___ a secret", "keep", ["save", "guard on", "hold on"]),
           ("___ a promise (no cumplirla)", "break", ["broke", "cut", "crash"]), ("___ the truth", "tell", ["say", "speak", "talk"]), ("___ a lie", "tell", ["say", "speak", "talk"]),
           ("___ temperature", "high", ["tall", "big", "strong"]), ("___ a photo", "take", ["make", "do", "get on"])]
    for f_, ok, malas in col:
        g.mc(f"Natural collocation: {f_}", ok, malas, f"{f_.replace('___', ok)}.")
    reg = [("find out", "ascertain"), ("start", "commence"), ("end", "conclude"), ("get", "acquire"), ("help", "assist"), ("fix", "rectify"), ("ask for", "request"),
           ("buy", "purchase"), ("need", "require"), ("enough", "sufficient"), ("show", "demonstrate"), ("try", "attempt")]
    for inf, form in reg:
        g.mc(f"Formal equivalent of «{inf}»:", form, [y for _, y in reg if y != form and {y, form} != {"acquire", "purchase"}], f"{inf} → {form}.")
    for inf, form in g.toma(reg, 6):
        g.mc(f"Informal equivalent of «{form}»:", inf, [x for x, _ in reg if x != inf], f"{form} → {inf}.")
    idi = [("a piece of cake", "muy fácil"), ("under the weather", "un poco enfermo"), ("once in a blue moon", "muy rara vez"), ("the tip of the iceberg", "solo una pequeña parte del problema"),
           ("a blessing in disguise", "algo malo que resultó bueno"), ("cut corners", "hacer algo al aventón para ahorrar"), ("pull someone's leg", "tomarle el pelo a alguien"),
           ("the ball is in your court", "te toca decidir"), ("hit the nail on the head", "dar en el clavo"), ("break the ice", "romper el hielo"),
           ("cost an arm and a leg", "costar carísimo"), ("let the cat out of the bag", "revelar un secreto sin querer"), ("the last straw", "la gota que derramó el vaso"),
           ("hit the books", "ponerse a estudiar"), ("spill the beans", "soltar la sopa"), ("call it a day", "dar por terminado el trabajo"), ("on the fence", "indeciso"),
           ("get cold feet", "echarse para atrás por nervios"), ("bite off more than you can chew", "abarcar más de lo que puedes")]
    for en, es in idi:
        g.mc(f"«{en.capitalize()}» means…", es, [x for _, x in idi if x != es], f"{en} = {es}.", "Vocabulario")
    con = [("thrifty", "stingy", "careful with money"), ("curious", "nosy", "interested in other people's business"), ("determined", "stubborn", "won't change their mind"),
           ("slim", "skinny", "thin"), ("confident", "arrogant", "sure of themselves"), ("assertive", "bossy", "tells others what to do")]
    for pos, neg, d in con:
        g.mc(f"Positive word for someone who is {d}:", pos, [neg, "mean", "rude"] if neg not in ("mean", "rude") else [neg, "lazy", "rude"], f"{pos} (positive) vs {neg} (negative).")
        g.mc(f"Negative word for someone who is {d}:", neg, [pos, "kind", "generous"] if pos not in ("kind", "generous") else [pos, "polite", "nice"], f"{neg} (negative) vs {pos} (positive).")
    pv = [("They ___ the meeting until Monday. (posponer)", "put off"), ("She ___ the offer. (rechazar)", "turned down"), ("I ___ an old photo. (encontré por casualidad)", "came across"),
          ("We ___ an experiment. (llevar a cabo)", "carried out"), ("I ___ some Italian on my trip. (aprendí sin estudiar)", "picked up"),
          ("The plane ___ at 6. (despegó)", "took off"), ("I can't ___ what it says. (distinguir)", "make out"), ("She ___ the topic at dinner. (sacó el tema)", "brought up")]
    todos = [x for _, x in pv]
    for f_, ok in pv:
        g.hueco(f_, ok, [x for x in todos if x != ok], "Phrasal verbs with several meanings.")
    hed = [("Hedged version of «This is wrong»:", "It could be argued that this is not entirely accurate.", ["This is totally wrong.", "This is wrong, obviously.", "Wrong!"]),
           ("Hedged version of «Prices will rise»:", "Prices are likely to rise.", ["Prices will rise for sure.", "Prices rise.", "Prices are rising a lot!"]),
           ("Which sentence is hedged?", "The results seem to suggest a link.", ["The results prove a link.", "There is a link.", "Obviously there is a link."])]
    for p, ok, malas in hed:
        g.mc(p, ok, malas, "Hedging softens claims: seem, likely, could be argued, tend to.")
    for o, ok in g.toma(md, 8):
        malo = "do" if ok == "make" else "make"
        g.vf(f"We say «{malo} {o}».", False, f"{ok} {o}.")
    for en, es in g.toma(idi, 4):
        g.vf(f"«{en.capitalize()}» means «{es}».", True, f"{en} = {es}.")
    g.vf("Stingy is a positive word.", False, "Stingy is negative; thrifty is positive.")
    g.vf("«Commence» is more formal than «start».", True, "commence = start (formal).")


# ======================================================================
# Más preguntas combinadas (sujeto × situación) para los capítulos B1–C2
# ======================================================================
PERS = [("I", "my", "I", 1), ("You", "your", "you", 2), ("She", "her", "she", 3), ("He", "his", "he", 3), ("We", "our", "we", 2), ("They", "their", "they", 2)]


def presente(v, p):
    return tercera(v) if p == 3 else v


def x11(g, c):
    be_presente(g, 10)
    tercera_persona(g, 10)


def x13(g, c):
    verbos = [("visit", "your grandparents"), ("watch", "the game"), ("call", "the teacher"), ("finish", "the project"), ("clean", "the kitchen"),
              ("buy", "the tickets"), ("see", "the volcano"), ("bring", "the snacks"), ("pay", "the bill"), ("win", "the tournament")]
    for s, v in g.toma([(s, v) for s in ["you", "she", "they", "he", "your sister", "the students"] for v in verbos], 24):
        b, o = v
        p = pasado(b)
        g.hueco(f"Did {s} ___ {o} last weekend?", b, [p, tercera(b), ing(b)] if p != b else [tercera(b), ing(b), "to " + b], "Did + subject + base form.")


def x15(g, c):
    pares = [("study hard", "pass the exam"), ("leave now", "catch the bus"), ("eat too much", "feel sick"), ("save money", "buy a bike"),
             ("practice every day", "get better"), ("go to bed late", "be tired tomorrow"), ("take the subway", "arrive early"), ("forget the tickets", "miss the concert")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in pares], 30):
        a2 = a.split(" ", 1)
        cond = presente(a2[0], p) + (" " + a2[1] if len(a2) > 1 else "")
        suj = s if s == "I" else s.lower()
        if g.rnd.random() < 0.5:
            v0 = a2[0]
            ok = presente(v0, p)
            g.hueco(f"If {suj} ___ {a2[1] if len(a2) > 1 else ''}, {suj} will {b}.".replace(" ,", ","), ok,
                    ["will " + v0, pasado(v0) if pasado(v0) != ok else ing(v0), ("to " + v0)], "First conditional: If + present simple, will + base form.")
        else:
            b2 = b.split(" ", 1)
            g.hueco(f"If {suj} {cond}, {suj} ___ {b2[1] if len(b2) > 1 else ''}.".replace(" .", "."), "will " + b2[0],
                    ["would " + b2[0], pasado(b2[0]), "will " + ing(b2[0])], "First conditional: If + present simple, will + base form.")
    personas = ["The girl", "The man", "The doctor", "My friend", "The singer", "The boy"]
    cosas = ["The book", "The phone", "The movie", "The car", "The app", "The song"]
    lugares = ["The city", "The house", "The school", "The beach", "The town", "The cafe"]
    for x in g.toma(personas, 5):
        g.hueco(f"{x} ___ helped me is very kind.", "who", ["which", "where", "whose"], "who for people.")
    for x in g.toma(cosas, 5):
        g.hueco(f"{x} ___ I like the most is old.", "which", ["who", "where", "whose"], "which (or that) for things.")
    for x in g.toma(lugares, 5):
        g.hueco(f"{x} ___ I grew up is beautiful.", "where", ["which", "who", "whose"], "where for places (= in which).")
    for x in g.toma(personas, 5):
        g.hueco(f"{x} ___ mother is a pilot lives here.", "whose", ["who", "which", "where"], "whose for possession.")
    ving = [("enjoy", "-ing"), ("avoid", "-ing"), ("finish", "-ing"), ("practice", "-ing"), ("miss", "-ing"), ("decide", "to"), ("promise", "to"), ("want", "to"),
            ("hope", "to"), ("need", "to"), ("refuse", "to"), ("learn", "to")]
    acc = [("swim", "swimming"), ("dance", "dancing"), ("drive", "driving"), ("write", "writing"), ("travel", "traveling"), ("run", "running")]
    for (v, t), (b, i_) in g.toma([(x, y) for x in ving for y in acc], 20):
        ok = i_ if t == "-ing" else "to " + b
        malo = "to " + b if t == "-ing" else i_
        g.hueco(f"She {pasado(v) if v in ('decide', 'promise', 'refuse') else tercera(v)} ___{' every weekend' if t == '-ing' else ''}.", ok, [malo, b, "to " + i_], f"{v} + {'-ing' if t == '-ing' else 'to + base form'}.")


def x16(g, c):
    pares = [("watch TV", "the phone ring"), ("cook dinner", "the lights go out"), ("walk home", "it start to rain"), ("sleep", "the alarm go off"),
             ("take a shower", "someone knock at the door"), ("drive to work", "I see an accident"), ("study", "my friend call"), ("play soccer", "I hurt my ankle")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in pares], 32):
        suj = s if s == "I" else s.lower()
        aux = "was" if p in (1, 3) else "were"
        a2 = a.split(" ", 1)
        b2 = b.split(" ")
        # b es «sujeto verbo resto»: el verbo va en pasado.
        if b2[0] == "the" or b2[0] == "my":
            bs, bv, br = " ".join(b2[:2]), b2[2], " ".join(b2[3:])
        else:
            bs, bv, br = b2[0], b2[1], " ".join(b2[2:])
        corto = f"{bs} {pasado(bv)} {br}".strip()
        if g.rnd.random() < 0.5:
            g.hueco(f"{s} ___ {a2[1] + ' ' if len(a2) > 1 else ''}when {corto}.".replace("  ", " "), f"{aux} {ing(a2[0])}",
                    [pasado(a2[0]) if pasado(a2[0]) != a2[0] else tercera(a2[0]), ("were" if aux == "was" else "was") + " " + ing(a2[0]), f"{aux} {a2[0]}"],
                    "Past continuous (was/were + -ing) for the longer action; past simple for the short one.")
        else:
            g.hueco(f"{s} {aux} {ing(a2[0])}{' ' + a2[1] if len(a2) > 1 else ''} when {bs} ___{' ' + br if br else ''}.", pasado(bv),
                    [("was " if bs not in ("I", "it") or True else "") + ing(bv), bv if bv != pasado(bv) else tercera(bv), "had " + ing(bv)],
                    "The short action that interrupts goes in past simple.")


def x17(g, c):
    pocos = [("apples", "many"), ("water", "much"), ("money", "much"), ("friends", "many"), ("homework", "much"), ("cars", "many"), ("information", "much"),
             ("questions", "many"), ("noise", "much"), ("people", "many"), ("traffic", "much"), ("mistakes", "many")]
    for w, ok in pocos:
        g.hueco(f"There's too ___ {w}." if ok == "much" else f"There are too ___ {w}.", ok, ["many" if ok == "much" else "much", "lot", "few of"],
                "too much + uncountable; too many + plural.")


def x20(g, c):
    objs = [("The car", "repair", False), ("The windows", "clean", True), ("The house", "paint", False), ("The letters", "send", True), ("The bridge", "build", False),
            ("The tickets", "sell", True), ("The cookies", "bake", True), ("The room", "clean", False), ("The road", "close", False), ("The results", "announce", True),
            ("The museum", "open", False), ("The computers", "fix", True)]
    marcas = [("yesterday", "past"), ("last week", "past"), ("in 2010", "past"), ("tomorrow", "fut"), ("next week", "fut"), ("right now", "cont"), ("at the moment", "cont")]
    for (o, v, pl), (m, t) in g.toma([(x, y) for x in objs for y in marcas], 56):
        pp = participio(v)
        formas = {"pres": ("are" if pl else "is") + " " + pp, "past": ("were" if pl else "was") + " " + pp, "cont": ("are being" if pl else "is being") + " " + pp,
                  "perf": ("have been" if pl else "has been") + " " + pp, "fut": "will be " + pp}
        ok = formas[t]
        excl = {"fut": {"pres", "cont"}, "cont": {"pres"}}.get(t, set())
        malas = [f for k, f in formas.items() if k != t and k not in excl]
        num = ok.replace("are", "is").replace("were", "was").replace("have", "has") if pl else ok.replace(" is ", " are ").replace("is ", "are ", 1).replace("was ", "were ").replace("has ", "have ")
        if num != ok and not ok.startswith("will"):
            malas = [num] + malas
        g.hueco(f"{o} ___ {m}. ({v})", ok, malas[:4], "Passive: be in the right tense + past participle.")
    pares = [("get to the cinema", "the movie start"), ("arrive at the station", "the train leave"), ("call her", "she go to bed"), ("get home", "my parents eat dinner"),
             ("wake up", "the sun come up"), ("find my keys", "the bus go")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in pares], 18):
        a2 = a.split(" ", 1)
        b2 = b.split(" ")
        if b2[0] in ("the", "my"):
            bs, bv, br = " ".join(b2[:2]), b2[2], " ".join(b2[3:])
        else:
            bs, bv, br = b2[0], b2[1], " ".join(b2[3:]) if False else " ".join(b2[2:])
        g.hueco(f"When {s if s == 'I' else s.lower()} {pasado(a2[0])} {a2[1]}, {bs} ___{' ' + br if br else ''}.", "had " + participio(bv),
                ["has " + participio(bv), "had " + bv, "have " + pasado(bv)], "Past perfect for the earlier action: had + past participle.")


def x21(g, c):
    pares = [("have more time", "learn to play the guitar"), ("live near the beach", "go surfing every day"), ("speak Japanese", "work in Tokyo"),
             ("be rich", "buy a big house"), ("know the answer", "tell the teacher"), ("have a car", "drive to school")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in pares], 24):
        suj = s if s == "I" else s.lower()
        a2 = a.split(" ", 1)
        if g.rnd.random() < 0.5:
            ok = "were" if a2[0] == "be" else pasado(a2[0])
            g.hueco(f"If {suj} ___ {a2[1]}, {suj} would {b}.", ok, ["will " + a2[0], presente(a2[0], p) if a2[0] != "be" else ("am" if p == 1 else "is" if p == 3 else "are"), "would " + a2[0]],
                    "Second conditional: If + past (were for be), would + base form.")
        else:
            cond = ("were" if a2[0] == "be" else pasado(a2[0])) + " " + a2[1]
            b2 = b.split(" ", 1)
            g.hueco(f"If {suj} {cond}, {suj} ___ {b2[1]}.", "would " + b2[0], ["will " + b2[0], pasado(b2[0]), "would " + pasado(b2[0])],
                    "Second conditional: If + past, would + base form.")
    dichos = [("I like {o}.", "liked", "like"), ("I want {o}.", "wanted", "want"), ("I need {o}.", "needed", "need"), ("I have {o}.", "had", "have"), ("I love {o}.", "loved", "love")]
    objs = ["pizza", "a new phone", "more time", "a dog", "this song"]
    for (d, ok, b), o in g.toma([(x, y) for x in dichos for y in objs], 15):
        g.mc(f"Last year: «{d.format(o=o)}» → She said that she ___ {o}.", ok, [tercera(b), b, "had " + ok if b != "have" else "has"],
             "Reported speech: present simple → past simple.")


def x22(g, c):
    sujetos = [("Ana", "she", 3), ("Luis", "he", 3), ("your parents", "they", 2), ("the kids", "they", 2), ("Mr. Ruiz", "he", 3), ("Ms. López", "she", 3), ("you", "you", 2)]
    preds = [("{be} tired", "{bent}"), ("{bent} tired", "{be}"), ("can swim", "can't"), ("can't swim", "can"), ("{v} here", "{dont}"), ("{dont} live here", "{do}"),
             ("went home", "didn't"), ("didn't go home", "did"), ("{has} finished", "{hasnt}"), ("{hasnt} finished", "{has}"), ("will come", "won't"), ("won't come", "will"),
             ("{was} late", "{wasnt}"), ("{wasnt} late", "{was}")]
    for (s, pr, p), (pred, tag) in g.toma([(x, y) for x in sujetos for y in preds], 60):
        d = {"be": "is" if p == 3 else "are", "bent": "isn't" if p == 3 else "aren't", "v": "lives" if p == 3 else "live", "dont": "doesn't" if p == 3 else "don't",
             "do": "does" if p == 3 else "do", "has": "has" if p == 3 else "have", "hasnt": "hasn't" if p == 3 else "haven't", "was": "was" if p == 3 else "were",
             "wasnt": "wasn't" if p == 3 else "weren't"}
        frase = pred.format(**d)
        ok = tag.format(**d) + " " + pr
        aux = tag.format(**d)
        neg = aux.endswith("n't")
        base_aux = {"won't": "will", "can't": "can"}.get(aux, aux[:-3] if neg else aux)
        contrario = base_aux if neg else {"will": "won't", "can": "can't"}.get(aux, aux + "n't")
        malas = [contrario + " " + pr, aux + " " + ("it" if pr != "it" else "they"), ("don't" if aux not in ("don't", "do") else "isn't") + " " + pr]
        S = s[0].upper() + s[1:]
        g.mc(f"{S} {frase}, ___?", ok, malas, "Question tag: same auxiliary, opposite polarity, and a pronoun.")
    qs = [("Where", "does", "she", "live", "lives"), ("What", "do", "they", "want", "want"), ("When", "did", "he", "arrive", "arrived"), ("Why", "does", "he", "work", "works"),
          ("How", "did", "they", "travel", "traveled"), ("What time", "does", "the store", "open", "opens"), ("Where", "did", "you", "buy it", "bought it"),
          ("How much", "does", "it", "cost", "costs"), ("Who", "did", "she", "call", "called"), ("Which bus", "do", "I", "take", "take")]
    for wh, aux, s, v, vf_ in qs:
        directa = f"{wh} {aux} {s} {v}?"
        ok = f"Can you tell me {wh.lower() if wh != 'I' else wh} {s} {vf_}?"
        malas = [f"Can you tell me {wh.lower()} {aux} {s} {v}?", f"Can you tell me {wh.lower()} {s} {aux} {v}?", f"Can you tell me {wh.lower()} {vf_} {s}?"]
        g.mc(f"Indirect question for «{directa}»", ok, malas, "Indirect questions: wh-word + subject + verb, without do/does/did.")


def x23(g, c):
    opinion = ["beautiful", "lovely", "ugly", "nice", "strange"]
    size = ["big", "small", "tiny", "huge"]
    age = ["old", "new", "young"]
    color = ["red", "black", "white", "green", "blue"]
    origin = ["Mexican", "Italian", "Japanese", "French"]
    material = ["wooden", "leather", "cotton", "silk", "metal"]
    nombres = {"wooden": ["table", "box", "chair"], "leather": ["bag", "jacket", "belt"], "cotton": ["shirt", "dress"], "silk": ["scarf", "dress"], "metal": ["box", "lamp"]}
    hechos = set()
    for _ in range(40):
        mat = g.rnd.choice(material)
        n = g.rnd.choice(nombres[mat])
        cats = [opinion, size, age, color, origin]
        g.rnd.shuffle(cats)
        elegidas = sorted(cats[:2], key=lambda l: [opinion, size, age, color, origin].index(l))
        adjs = [g.rnd.choice(l) for l in elegidas] + [mat]
        ok = ("an " if adjs[0][0] in "aeiou" else "a ") + " ".join(adjs) + " " + n
        if ok in hechos:
            continue
        hechos.add(ok)
        malas = set()
        for _ in range(20):
            p = adjs[:]
            g.rnd.shuffle(p)
            if p != adjs:
                malas.add(("an " if p[0][0] in "aeiou" else "a ") + " ".join(p) + " " + n)
        g.mc("Correct adjective order:", ok, g.rnd.sample(sorted(malas), len(malas)), "Order: opinion → size → age → color → origin → material → noun.")
    duenos = [("mine", "me"), ("yours", "you"), ("his", "him"), ("hers", "her"), ("ours", "us"), ("theirs", "them")]
    cosas = ["bike", "umbrella", "notebook", "dog", "jacket", "idea"]
    for (ok, ob), cosa in g.toma([(x, y) for x in duenos for y in cosas], 20):
        malas = {"mine": ["my", "mines", "me"], "yours": ["your", "your's", "you"], "his": ["him", "he's", "hims"], "hers": ["her", "her's", "she"],
                 "ours": ["our", "our's", "us"], "theirs": ["their", "their's", "them"]}[ok]
        g.hueco(f"This {cosa} belongs to {ob}. It's ___.", ok, malas, "Possessive pronoun: mine, yours, his, hers, ours, theirs.")


def x24(g, c):
    fp = [("finish my degree", "By 2030"), ("save enough money", "By next year"), ("read the whole book", "By Friday"), ("learn 500 new words", "By the end of the term"),
          ("move to a new city", "By 2035")]
    fc = [("lie on a beach", "This time next week"), ("fly to Cancún", "At 10 a.m. tomorrow"), ("take my exam", "At this time tomorrow"), ("work in a hospital", "In five years"),
          ("study for the test", "Tonight at nine")]
    for (s, pos, ob, p), (v, t) in g.toma([(x, y) for x in PERS for y in fp], 16):
        v2 = v.split(" ", 1)
        o = v2[1].replace("my ", pos + " ")
        suj = s if s == "I" else s.lower()
        g.hueco(f"{t}, {suj} ___ {o}.", "will have " + participio(v2[0]), [pasado(v2[0]), "will have " + v2[0] if v2[0] != participio(v2[0]) else "will had " + v2[0], "have " + participio(v2[0])],
                "Future perfect (will have + participle): finished before a future moment.")
    for (s, pos, ob, p), (v, t) in g.toma([(x, y) for x in PERS for y in fc], 16):
        v2 = v.split(" ", 1)
        o = v2[1].replace("my ", pos + " ")
        suj = s if s == "I" else s.lower()
        g.hueco(f"{t}, {suj} ___ {o}.", "will be " + ing(v2[0]), ["have " + participio(v2[0]), pasado(v2[0]), "will " + ing(v2[0])],
                "Future continuous (will be + -ing): in progress at a future moment.")
    look = [("look up", "a word in the dictionary", "busca"), ("look after", "my little sister", "cuida"), ("look for", "my glasses", "busca algo perdido"), ("look into", "the problem", "investiga")]
    for (s, pos, ob, p), (pv, o, es) in g.toma([(x, y) for x in PERS for y in look], 12):
        v, part = pv.split()
        o2 = o.replace("my ", pos + " ")
        ok = f"{presente(v, p)} {part}"
        g.hueco(f"{s} always ___ {o2}. ({es})", ok, [f"{presente(v, p)} {x}" for x in ["up", "after", "for", "into"] if x != part], "Phrasal verbs with look.")


def x25(g, c):
    pistas = [("The lights are on and the car is outside.", "must be at home", ["can't be at home", "must have been at home yesterday", "mustn't be at home"]),
              ("She's not answering and it's 3 a.m.", "must be asleep", ["can't be asleep", "mustn't sleep", "has to be sleep"]),
              ("He failed every test.", "can't have studied", ["must have studied", "should study yesterday", "can't study yesterday"]),
              ("Her eyes are red and she's holding a tissue.", "might be sick", ["can't be sick", "mustn't be sick", "should sick"]),
              ("The streets are wet.", "must have rained", ["can't have rained", "must rain yesterday", "should rained"]),
              ("He has a big smile today.", "must have heard good news", ["can't have heard good news", "must hear good news yesterday", "mustn't have heard"]),
              ("Nobody is in the classroom.", "must have gone home", ["can't have gone home", "must go home yesterday", "should went home"]),
              ("She speaks perfect French.", "must have lived in France", ["can't have lived in France", "must live in France before", "mustn't lived in France"])]
    for p, ok, malas in pistas:
        g.mc(f"«{p}» Deduction: They/He/She ___.", ok, malas, "must (have) = almost sure it's true; can't (have) = almost sure it's not; might = possible.")
    reglas = [("wear a uniform at school (obligatorio)", "have to"), ("use a phone in the exam (prohibido)", "mustn't"), ("bring lunch; there's a cafeteria (no es necesario)", "don't have to"),
              ("drive on the right in Mexico (obligatorio)", "have to"), ("smoke in the hospital (prohibido)", "mustn't"), ("pay for the museum on Sundays; it's free (no es necesario)", "don't have to"),
              ("show an ID at the airport (obligatorio)", "have to"), ("run near the pool (prohibido)", "mustn't")]
    for (s, pos, ob, p), (r, ok) in g.toma([(x, y) for x in PERS for y in reglas], 20):
        ok2 = {"have to": "has to" if p == 3 else "have to", "don't have to": "doesn't have to" if p == 3 else "don't have to", "mustn't": "mustn't"}[ok]
        todos = ["has to" if p == 3 else "have to", "doesn't have to" if p == 3 else "don't have to", "mustn't", "has" if p == 3 else "had"]
        g.hueco(f"{s} ___ {r}.", ok2, [x for x in todos if x != ok2], "have to = obligation; mustn't = prohibition; don't have to = not necessary.")


def x26(g, c):
    claus = [("I have seen", "such a beautiful place"), ("she has lied", "to me"), ("we have eaten", "such good food"), ("he has said", "a word in class")]
    advs = [("Never", True), ("Rarely", True), ("Seldom", True)]
    for (adv, _), (cl, rest) in g.toma([(x, y) for x in advs for y in claus], 12):
        s, aux, v = cl.split()
        ok = f"{aux} {s} {v}"
        g.hueco(f"{adv} ___ {rest}.", ok, [f"{s} {aux} {v}", f"{s} {v}", f"{aux} {v} {s}"], "After Never/Rarely/Seldom at the start: auxiliary + subject.")
    con = [("Despite", "the cold", True), ("Although", "it was cold", False), ("In spite of", "the traffic", True), ("Even though", "there was traffic", False),
           ("Despite", "being tired", True), ("Although", "I was tired", False), ("In spite of", "losing", True), ("Even though", "we lost", False)]
    restos = ["we went out", "she arrived on time", "they kept playing", "I finished the essay"]
    for (ok, cl, nom), r in g.toma([(x, y) for x in con for y in restos], 32):
        malas = ["Although", "Even though", "However"] if nom else ["Despite", "In spite of", "However"]
        g.hueco(f"___ {cl}, {r}.", ok, [m for m in malas if m != ok], "Despite / In spite of + noun or -ing; Although / Even though + subject + verb.")


def x27(g, c):
    verbs = ["recommended", "insisted", "suggested", "demanded", "asked", "proposed"]
    acts = [("study", "more"), ("arrive", "early"), ("be", "quiet"), ("take", "a break"), ("call", "his parents"), ("leave", "at once")]
    sujs = ["he", "she", "the students", "everyone", "my brother"]
    for (v, (a, o), s) in g.toma([(x, y, z) for x in verbs for y in acts for z in sujs], 24):
        sing = s in ("he", "she", "everyone", "my brother")
        malas = [("is" if sing else "are") if a == "be" else presente(a, 3 if sing else 2), "to " + a, pasado(a) if a != "be" else ("was" if sing else "were")]
        if not sing and a != "be":
            malas[0] = "will " + a
        g.hueco(f"The teacher {v} that {s} ___ {o}. (formal)", a, malas, "Subjunctive: recommend/insist/suggest/demand that + subject + base form (no -s).")
    afirm = [("I like chocolate.", "So do I.", "Neither do I."), ("I don't like coffee.", "Neither do I.", "So do I."), ("I can dance.", "So can I.", "Neither can I."),
             ("I'm hungry.", "So am I.", "Neither am I."), ("I wasn't there.", "Neither was I.", "So was I."), ("I've been to Oaxaca.", "So have I.", "Neither have I."),
             ("I went to the party.", "So did I.", "Neither did I."), ("I won't be late.", "Neither will I.", "So will I."), ("I'd love to go.", "So would I.", "Neither would I."),
             ("I didn't understand.", "Neither did I.", "So did I.")]
    for d, ok, opp in afirm:
        aux = ok.split()[1].rstrip(".")
        g.mc(f"«{d}» — Agree with the same idea:", ok, [opp, f"{ok.split()[0]} I {aux}.", f"{ok.split()[0]} {'do' if aux != 'do' else 'am'} I."], "So + aux + I / Neither + aux + I, with the same auxiliary.")


def x28(g, c):
    pass


def y16(g, c):
    acts = [("open", "the window"), ("close", "the door"), ("turn down", "the music"), ("help", "me with this box"), ("lend", "me your charger"),
            ("wait", "a moment"), ("call", "a taxi"), ("send", "me the file"), ("carry", "my bag"), ("explain", "it again")]
    for v, o in acts:
        b = v.split()[0]
        resto = " ".join(v.split()[1:] + [o]).strip()
        g.hueco(f"Would you mind ___ {resto}?", ing(b), [b, "to " + b, pasado(b)], "Would you mind + -ing?")
        g.hueco(f"Could you possibly ___ {resto}?", b, [ing(b), "to " + b, pasado(b)], "Could you (possibly) + base form?")
        if b not in ("lend", "explain", "help", "send"):
            g.hueco(f"Would you like me ___ {resto}?", "to " + b, [b, ing(b), "for " + ing(b)], "Would you like me to + base form? (offer)")


def y19(g, c):
    acts = [("visit", "Oaxaca"), ("see", "that movie"), ("eat", "mole"), ("meet", "a famous singer"), ("lose", "my wallet"), ("break", "my phone"), ("win", "a medal")]
    marcas = [("yesterday", "ps"), ("last year", "ps"), ("in 2019", "ps"), ("two days ago", "ps"), ("three times", "pp"), ("many times", "pp"), ("this week", "pp")]
    for (s, pos, ob, p), (v, o), (m, t) in g.toma([(x, y, z) for x in PERS for y in acts for z in marcas], 34):
        o2 = o.replace("my ", pos + " ")
        h = "has" if p == 3 else "have"
        if t == "ps":
            ok = pasado(v)
            malas = [f"{h} {participio(v)}", f"{'have' if h == 'has' else 'has'} {participio(v)}", presente(v, p)]
        else:
            ok = f"{h} {participio(v)}"
            malas = [f"{'have' if h == 'has' else 'has'} {participio(v)}", f"{h} {pasado(v)}" if pasado(v) != participio(v) else f"{h} {v}", f"am {ing(v)}" if p == 1 else f"{'is' if p == 3 else 'are'} {ing(v)}"]
        g.hueco(f"{s} ___ {o2} {m}.", ok, malas, "Finished time (yesterday, ago, in 2019) → past simple. No finished time (three times, this week) → present perfect.")


def y21(g, c):
    pares = [("study", "pass the exam"), ("leave earlier", "catch the train"), ("listen to the teacher", "avoid the problem"), ("bring an umbrella", "stay dry"), ("save money", "buy the tickets")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in pares], 20):
        suj = s if s == "I" else s.lower()
        a2, b2 = a.split(" ", 1) + [""], b.split(" ", 1)
        ok = "had " + participio(a2[0])
        g.hueco(f"If {suj} ___ {a2[1]}, {suj} would have {participio(b2[0])} {b2[1]}.".replace("  ", " "), ok,
                [pasado(a2[0]), "would have " + participio(a2[0]), "have " + participio(a2[0])], "Third conditional: If + had + participle, would have + participle.")
    deseos = [("have a car", "had a car"), ("speak English fluently", "spoke English fluently"), ("live in the city", "lived in the city"), ("be taller", "were taller"),
              ("know the answer", "knew the answer"), ("can drive", "could drive")]
    for (s, pos, ob, p), (a, ok) in g.toma([(x, y) for x in PERS[:1] + PERS[2:4] + PERS[4:] for y in deseos], 15):
        suj = s if s == "I" else s.lower()
        a2 = a.split(" ", 1)
        mal1 = presente(a2[0], p) + " " + a2[1] if a2[0] not in ("be", "can") else (("is" if p == 3 else "am" if p == 1 else "are") + " " + a2[1] if a2[0] == "be" else a)
        g.hueco(f"{s} {'wishes' if p == 3 else 'wish'} {suj} ___.", ok, [mal1, "would " + a if a2[0] != "can" else "would can drive", "had " + participio(a2[0]) + " " + a2[1] if a2[0] not in ("can",) else "can drove"],
                "wish + past simple for a present wish (were for be; could for can).")


def y24(g, c):
    sits = [("The phone is ringing. — I ___ answer it!", "'ll", ["'m going to", "answer", "'m answering"]),
            ("We've bought the tickets. We ___ visit Rome in May.", "are going to", ["will to", "visit", "would"]),
            ("Look out! That glass ___ fall!", "is going to", ["will to", "falls", "is falling to"]),
            ("I'm sure you ___ love the movie.", "will", ["are", "going", "would to"]),
            ("I ___ my dentist at 4 p.m. tomorrow. (cita)", "'m seeing", ["see", "will to see", "seeing"]),
            ("The concert ___ at 8 p.m. (programa)", "starts", ["is start", "will starting", "start"]),
            ("It's cold. — I ___ lend you my jacket.", "'ll", ["'m lending to", "lend", "'d"]),
            ("She ___ have a baby in June. (ya está embarazada)", "'s going to", ["will to", "has", "is having to"])]
    for f_, ok, malas in sits:
        g.hueco(f_, ok, malas, "will: instant decisions, offers, opinions; going to: plans and evidence; present continuous: arrangements; present simple: timetables.")


def y25(g, c):
    rutas = [("swam", "across", "the river", "de un lado al otro"), ("walked", "through", "the forest", "por dentro"), ("ran", "along", "the beach", "a lo largo"),
             ("jumped", "over", "the fence", "por encima"), ("drove", "around", "the city", "alrededor"), ("climbed", "up", "the mountain", "hacia arriba"),
             ("went", "into", "the house", "hacia adentro"), ("came", "out of", "the cave", "hacia afuera"), ("walked", "past", "the church", "pasó junto a"), ("crawled", "under", "the table", "por debajo")]
    todas = [x[1] for x in rutas]
    for (s, pos, ob, p), (v, ok, o, es) in g.toma([(x, y) for x in PERS for y in rutas], 34):
        g.hueco(f"{s} {v} ___ {o}. ({es})", ok, [x for x in todas if x != ok], "Prepositions of movement.")


def y26(g, c):
    mixtos = [("had studied medicine", "would be a doctor now"), ("hadn't missed the bus", "would be at school now"), ("had saved money", "would have a car now"),
              ("had learned English as a child", "would speak it fluently now")]
    for (s, pos, ob, p), (a, b) in g.toma([(x, y) for x in PERS for y in mixtos], 14):
        suj = s if s == "I" else s.lower()
        a2 = a.split(" ", 1)
        b2 = b.split(" ", 2)
        ok = "would " + b2[1]
        g.hueco(f"If {suj} {a.replace('my ', pos + ' ')}, {suj} ___ {b2[2]}.", ok, ["would have " + participio(b2[1]) if b2[1] != "be" else "would have been", "will " + b2[1], ("had " + participio(b2[1])) if b2[1] != "be" else "had been"],
                "Mixed conditional: past condition (had + participle) → present result (would + base form).")
    linkers = [("She was ill.", "Therefore", "she stayed home."), ("He's very talented.", "Moreover", "he works hard."),
               ("It was expensive.", "However", "we bought it."), ("The plan failed.", "Consequently", "the company lost money."),
               ("He didn't train.", "Nevertheless", "he won the race."), ("Exercise is good for you.", "Furthermore", "it improves your mood.")]
    grupos = {"Therefore": "result", "Consequently": "result", "Moreover": "add", "Furthermore": "add", "However": "contrast", "Nevertheless": "contrast"}
    for a, ok, b in linkers:
        malas = [x for x in grupos if grupos[x] != grupos[ok]]
        g.mc(f"Complete: {a} ___, {b}", ok, malas, "Therefore/Consequently = result; Moreover/Furthermore = add; However/Nevertheless = contrast.")


def y27(g, c):
    acts = [("go", "home"), ("start", "studying"), ("clean", "this room"), ("buy", "a new phone"), ("tell", "the truth"), ("leave", "now")]
    for (s, pos, ob, p), (v, o) in g.toma([(x, y) for x in PERS for y in acts], 20):
        suj = s if s == "I" else s.lower()
        g.hueco(f"It's high time {suj} ___ {o}.", pasado(v), [presente(v, p), "will " + v, participio(v) if participio(v) != pasado(v) else ing(v)],
                "It's (high) time + subject + past simple (meaning now).")


def y28(g, c):
    md = [("a cake", "make"), ("plans", "make"), ("a wish", "make"), ("an appointment", "make"), ("a list", "make"), ("a speech", "make"), ("a suggestion", "make"),
          ("the laundry", "do"), ("a crossword", "do"), ("the cooking", "do"), ("harm", "do"), ("your hair", "do"), ("the ironing", "do"), ("well in school", "do")]
    for o, ok in md:
        g.mc(f"Natural collocation: ___ {o}", ok, ["do" if ok == "make" else "make", "go", "catch"], f"{ok} {o}.")


def z26(g, c):
    g.hueco("___, the evidence is not conclusive. (hay que reconocer)", "Admittedly", ["Moreover", "Therefore", "For instance"], "Admittedly = hay que reconocer que (concession).")
    g.hueco("Many species are in danger. ___, the axolotl is almost extinct in the wild.", "For instance", ["However", "Otherwise", "Whereas"], "For instance introduces an example.")
    g.hueco("___ you lose your phone, write your number here.", "In case", ["Otherwise", "Despite", "Whereas"], "In case = por si acaso.")
    gente = [("Marie Curie", "discovered radium"), ("Neil Armstrong", "walked on the Moon first"), ("Alexander Fleming", "discovered penicillin"),
             ("Mario Molina", "won the Nobel Prize in Chemistry in 1995"), ("Tim Berners-Lee", "invented the World Wide Web"), ("Frida Kahlo", "painted The Two Fridas"),
             ("Rosalind Franklin", "took Photo 51 of DNA"), ("Ada Lovelace", "wrote the first computer program")]
    for who, did in gente:
        g.hueco(f"It was {who} ___ {did}.", "who", ["which", "what", "where"], "Cleft sentence: It was + person + who…")
    needs = ["a long vacation", "more time", "a good night's sleep", "some help", "a new laptop", "a quiet place to study"]
    for n_ in needs:
        g.hueco(f"___ I need is {n_}.", "What", ["That", "Which", "It"], "Cleft sentence: What I need is…")
    parts = [("finish", "the essay", "she went to sleep"), ("eat", "lunch", "we went back to work"), ("read", "the instructions", "he started the experiment"),
             ("lose", "my keys", "I couldn't get in"), ("see", "the movie", "they wanted to read the book")]
    for v, o, r in parts:
        g.hueco(f"___ {participio(v)} {o}, {r}.", "Having", ["Had", "Have", "Has"], "Having + participle: an action that happened before the main one.")

    notonly = [("does she speak", "French", "she also speaks German"), ("did they win", "the match", "they also broke a record"), ("is he smart", "", "he is also very kind"),
               ("can she sing", "", "she can also dance"), ("did we arrive", "late", "we also forgot the tickets"), ("has he finished", "the essay", "he has also printed it")]
    for inv, o, r in notonly:
        aux, s_, v = inv.split()
        malas = [f"{s_} {tercera(v) if aux in ('does',) else pasado(v) if aux == 'did' else aux + ' ' + v}".strip(), f"{s_} {aux} {v}", f"{v} {s_}"]
        g.hueco(f"Not only ___ {o}, but {r}.".replace("  ", " ").replace(" ,", ","), inv, malas, "Not only + auxiliary + subject + verb (inversion).")
    conds = [("___ I known, I would have helped.", "Had", ["If", "Did", "Have"]), ("___ I you, I would accept.", "Were", ["If", "Was", "Had"]),
             ("___ she called, I would have answered.", "Had", ["If", "Did", "Has"]), ("___ we left earlier, we wouldn't have missed it.", "Had", ["If", "Did", "Have"]),
             ("___ he here, he would know what to do.", "Were", ["If", "Was", "Is"])]
    for f_, ok, malas in conds:
        g.hueco(f_, ok, malas, "Formal conditionals with inversion: Had I known = If I had known; Were I you = If I were you.")


def z27(g, c):
    g.mc("Formal: «The meeting is to take place in Geneva» means…", "The meeting is planned officially for Geneva.", ["The meeting must move to Geneva.", "The meeting took place in Geneva.", "The meeting might be in Geneva."], "be to + base form = official plan or arrangement.")
    g.mc("«Need you ask?» means…", "The answer is obvious.", ["You need to ask.", "You can't ask.", "Ask me later."], "Need as a modal in formal questions: Need you ask? = it's obvious.")
    g.hueco("He daren't ___ his boss.", "tell", ["to tell", "telling", "told"], "daren't + base form (modal use).")
    mas = [("I love tacos.", "So do I."), ("I can't sing.", "Neither can I."), ("I'm from Zacatecas.", "So am I."), ("I haven't seen it.", "Neither have I."),
           ("I liked the book.", "So did I."), ("I don't eat meat.", "Neither do I."), ("I'll be there.", "So will I."), ("I wasn't ready.", "Neither was I.")]
    for d, ok in mas:
        pal, aux = ok.split()[0], ok.split()[1]
        otro = "Neither" if pal == "So" else "So"
        g.mc(f"«{d}» — Me too / Me neither:", ok, [f"{otro} {aux} I.", f"{pal} I {aux}.", f"{pal} {'do' if aux != 'do' else 'did'} I."], "So/Neither + the same auxiliary + I.")


def z20(g, c):
    pasar = [("Someone cleans the office every day.", "The office is cleaned every day."), ("They delivered the pizza at 9.", "The pizza was delivered at 9."),
             ("They will finish the road next year.", "The road will be finished next year."), ("Someone has taken my seat.", "My seat has been taken."),
             ("They grow coffee in Chiapas.", "Coffee is grown in Chiapas."), ("They invented the telephone in the 1870s.", "The telephone was invented in the 1870s.")]
    for a, ok in pasar:
        g.vf(f"«{ok}» is the passive of «{a}»", True, "be + past participle.")


EXTRA = {11: x11, 13: x13, 15: x15, 16: x16, 17: x17, 20: x20, 21: x21, 22: x22, 23: x23, 24: x24, 25: x25, 26: x26, 27: x27}
_capitulo_base = capitulo


def capitulo(n, c, rnd, L):  # noqa: F811
    g = G(n, rnd, L)
    f = globals().get(f"c{n:02d}")
    if f:
        f(g, c)
    if n in EXTRA:
        EXTRA[n](g, c)
    if f"z{n:02d}" in globals():
        globals()[f"z{n:02d}"](g, c)
    if f"y{n:02d}" in globals():
        globals()[f"y{n:02d}"](g, c)
    return g.q, g.v
