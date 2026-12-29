"""El porqué de las preguntas cuya plantilla solo repetía la respuesta: {capítulo: {respuesta correcta: explicación}}.
gramatica.py lo usa al armar cada pregunta. En español hasta el A2 (capítulos 1 a 10) y en inglés desde el B1."""
PORQUES = {
    5: {"No, thank you. That's all.": "That's all = es todo. Se usa para decir que ya no quieres nada más.",
        "Can we have the check, please?": "La cuenta es the check, y se pide con Can we have…?",
        "How much is the soup?": "El precio se pregunta con How much is…? (How many es para contar cosas).",
        "I'd like a coffee, please.": "I'd like (quisiera) y please suenan más corteses que I want."},
    6: {"She leaves home at 8.": "Con she el verbo lleva -s (leaves), la hora lleva at, y «salir de casa» es leave home, sin of.",
        "We arrive at school early.": "«Llegar a» un lugar es arrive at, no arrive to.",
        "I get up at seven.": "«Levantarse» es get up, y la hora lleva at.",
        "What time does the class begin?": "En la pregunta va does y luego el verbo sin -s."},
    8: {"take out the trash": "«Sacar» algo de la casa es take out: take out the trash."},
    9: {"What": "What pregunta por una cosa o acción. What is it like? pregunta cómo es algo.", "Why": "Why pregunta la razón; la respuesta empieza con Because.",
        "Where": "Where pregunta por un lugar: To the park.",
        "I'm helping my mom.": "Lo que pasa ahora: am/is/are + verbo con -ing.",
        "We're visiting my grandparents tomorrow.": "Un plan ya organizado: am/is/are + verbo con -ing, y el día.",
        "What are you doing now?": "En la pregunta are va antes de you: What are you doing?"},
    11: {"It was great, thanks. And yours?": "The question is about the past (was), so the answer uses was.", "Pretty good, thanks.": "How's it going? asks how you are.",
         "Likewise.": "Likewise = igualmente. It returns the same nice words.", "Nice to meet you too.": "Add too (también) to say the same back.",
         "Don't worry about it.": "Use it to accept an apology: no te preocupes.", "You're welcome.": "It's the usual answer to thank you: de nada.",
         "I'm a student.": "What do you do? asks about your job or studies.", "I'm from Zacatecas.": "Where… from? asks about the place you come from.",
         "Could you speak more slowly, please?": "Speak needs an adverb (slowly), and after could the verb is in base form.",
         "Entrega tu tarea": "hand in = entregar.", "No alcancé a oír": "I didn't catch that = no entendí o no oí lo que dijiste.", "Guarden sus celulares": "put away = guardar algo en su lugar.",
         "Does she work here?": "Does already shows the third person, so work has no -s.", "He has two brothers.": "With he, have changes to has; after two, the noun is plural.",
         "I arrived at school late.": "Arrive at a place (not to); the past is arrived.", "I didn't go.": "After didn't, use the base form: go, not went.",
         "I like listening to music.": "Before a thing or a person, listen needs to: listen to music.", "I live in Zacatecas.": "Use in with cities, and no -s with I.",
         "I'm hungry.": "English uses to be for hunger, thirst and cold: I'm hungry (tengo hambre).", "I'm married to Luis.": "Married to someone, not with.",
         "It depends on the weather.": "Depend goes with on, and with it the verb takes -s.", "It's important.": "English needs a subject: It's… (Its, without apostrophe, means su).",
         "My sister is a doctor.": "Jobs need a or an: a doctor.", "She can speak English.": "After can, use the base form, without -s or to.",
         "The news is good.": "News ends in -s but it is singular.", "We are going to study.": "are + going to + base form.",
         "I'm 17 years old.": "Age uses to be, not have.", "She doesn't like it.": "After doesn't, the verb has no -s.", "People are nice.": "People is plural: people are.",
         "I enjoy dancing.": "After enjoy, use -ing.", "He is taller.": "Short adjectives take -er, without more.", "There are two books.": "There are + plural noun."},
    13: {"May I come in?": "May I…? is the polite way to ask for permission.", "a polite request": "Could you…? asks someone to do something for you.",
         "Would you like some coffee?": "Would you like…? offers something; Do you like…? asks about tastes."},
    16: {"a polite request": "Could you possibly…? asks for a favor, not for information.", "a very polite request": "I was wondering if you could… is an indirect way to ask for a favor.",
         "an offer": "The speaker wants to do something for you: Shall I…? / Would you like me to…?"},
    17: {"half a kilo": "One pound is 454 grams, close to half a kilo.", "try": "try on = probarse ropa. The pronoun goes in the middle: try it on.",
         "refund": "refund = your money back (reembolso).", "receipt": "receipt = ticket de compra; recipe = receta de cocina.", "return": "return = devolver un producto. Devolve is a false friend.",
         "tight": "tight = apretado; loose = flojo.", "suits": "It suits you = te queda bien (looks good). It fits = es tu talla.",
         "fit": "It fits = es tu talla. It suits you = se te ve bien.", "size": "Clothes have a size (talla).",
         "papas de bolsa": "In the U.S., chips come in a bag; fries are hot.", "papas a la francesa": "In the U.S., fries are hot potatoes; chips come in a bag."},
    18: {"crises": "Words ending in -is change to -es: crisis → crises."},
    22: {"among": "among = in the middle of many things; between = with two.", "between": "between = with two people or things; among = with many.",
         "throughout": "throughout = during all of it, from start to end.", "within": "within = before that time ends (dentro de un plazo).",
         "opposite": "opposite = on the other side, face to face.", "beneath": "beneath = under, covered by something.",
         "alongside": "alongside = next to something, all along it.", "beyond": "beyond = on the far side of (más allá de)."},
    24: {"You are cordially invited to our dinner.": "Formal invitations use full sentences, without contractions: You are cordially invited to…",
         "I'm afraid I won't be able to attend.": "Formal English softens the no: I'm afraid… and attend instead of come.",
         "Sorry, I can't make it.": "can't make it = no puedo ir, common with friends.", "hearing": "Look forward to takes -ing, because to is a preposition here."},
    25: {"¿Le dejo un recado?": "take a message = tomar un recado.", "Colgar": "hang up = colgar; hold on = esperar; pick up = contestar.",
         "Espera en la línea": "hold on = esperar un momento; hang up = colgar.", "Te comunico": "put someone through = pasar la llamada a otra persona.",
         "Se corta la llamada": "On the phone, you're breaking up = tu voz se corta."},
    27: {"How dare": "How dare you…! = ¡cómo te atreves! It's a fixed phrase: dare never changes."},
    28: {"request": "ask for (everyday) → request (formal).", "attention": "The fixed phrase is pay attention; care goes with take care."},
}
PRONOMBRES = {"She": "una mujer", "He": "un hombre", "It": "una cosa o un lugar", "They": "varias personas o cosas", "We": "tú o alguien más y yo"}


def porque(n, p, ok, e):
    """La explicación con el porqué, o la misma si la plantilla ya lo decía."""
    if n == 2 and p.startswith("¿Qué pronombre usas") and ok in PRONOMBRES:
        return f"{ok} = {PRONOMBRES[ok]}: {e}"
    if p.startswith(("Superlativo de", "Superlative of")) and "." in e:
        es = p.startswith("Superlativo")
        if ok.startswith("the most"):
            return e + (" Adjetivo largo: the most." if es else " Long adjective: the most.")
        if ok not in ("the best", "the worst", "the farthest"):
            return e + (" Adjetivo corto: the …-est." if es else " Short adjective: the …-est.")
    x = PORQUES.get(n, {}).get(ok)
    simple = "".join(c for c in e.lower() if c.isalpha())
    base = "".join(c for c in ok.lower() if c.isalpha())
    # Solo si la plantilla se quedaba en la respuesta (sola o con la pregunta repetida).
    resto = simple.replace(base, "").replace("correct", "").replace("locoes", "")
    return x if x and (len(resto) < 4 or "→" in e or "Correct" in e or "correcto" in e) else e
