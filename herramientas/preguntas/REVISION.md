# Revisiones del banco de Inglés

Registro de qué se ha revisado en `contenido/preguntas-ingles/` (28 capítulos, 300 preguntas cada uno). Lo más reciente va arriba.
Lo automático se repite con `python3 herramientas/preguntas/revisa.py` y corre solo antes de publicar.

## 2026-12-28

Quién: Claude. Falta que el docente lea una muestra.

Qué se leyó a mano:

- Las plantillas de gramática de los 28 capítulos (`gramatica.py`).
- Las 280 preguntas escritas en `libro-ingles.yaml`.
- Las preguntas de ordenar palabras (unas 170).

Qué se corrigió:

- Preguntas con dos respuestas correctas: recipientes, verbos de movimiento, make y do, just / already / yet, estilo indirecto, unless y when, acquire y purchase.
- Formas que también se usan y estaban como error: got, travelling, «danced and sang» en otro orden.
- Preguntas que daban la respuesta porque la palabra es igual en los dos idiomas (taxi, laptop, sushi).
- Explicaciones que solo repetían la respuesta. Ahora dicen la regla (`porques.py`).
- El generador daba resultados distintos cada vez. Ahora siempre da los mismos.

Qué falta:

- Una lectura del docente. Con 10 preguntas por capítulo alcanza para encontrar errores que se repiten, porque casi todas salen de plantillas.
- La dificultad de cada pregunta no se ha medido con alumnos. El nivel es el del capítulo.
- Las otras materias no entraron en esta revisión.
