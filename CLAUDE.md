# Raíces y Alas: instrucciones para Claude

Sitio estático en GitHub Pages con trabajos de alumnos (escritos, carteles y proyectos). El plan completo está en `PLAN.md`. Todo el sitio y los mensajes al docente van en español.

## Cómo funciona

- El contenido vive en `contenido/`:
  - `contenido/trabajos/<slug>.md`: un archivo por trabajo, con la ficha en YAML (ver `contenido/plantillas/trabajo.md`).
  - `contenido/trabajos/medios/`: imágenes de carteles y fotos de proyectos.
  - `contenido/paginas/`: páginas fijas (Acerca).
- `estaticos/` tiene el CSS y el JS.
- `python3 build.py` genera el sitio en `docs/`. GitHub Pages publica desde `main` → `/docs`.
- Las páginas de autor se generan solas a partir del campo `autores`.
- Portada estilo revista (`index.html`): franja de aviso, portada con ilustración, "Sobre Raíces y Alas", Destacados, últimas 3 publicaciones y Material didáctico. Las ilustraciones son SVG propios en `estaticos/`. El muro tipo red social con filtros y "Recomendado para ti" está en `trabajos.html`.
- "Destacados" sale del campo `destacado: semana | mes | año` de cada ficha (solo debe haber un trabajo por periodo; al cambiarlo, quitar la marca del anterior). "Recomendado para ti" sale de `contenido/recomendados.yaml`, que elige el docente. Cada recomendado lleva una portada de color según su tipo; para usar una imagen propia, guardarla en `contenido/recomendados/` y ponerla en el campo `imagen`.
- "Recomendado para ti" es un banco: cada semana el navegador muestra 4 distintos, en orden y rotando solos. Para agregar, sumar entradas a `contenido/recomendados.yaml`.
- Noticia de la semana: `contenido/noticias.yaml` (la más reciente arriba). Sale en la portada y el archivo está en `noticias.html`. Cada lunes Claude busca una noticia reciente y confiable (temas, en orden: logros impresionantes de alumnos, becas y convocatorias, y noticias de educación) (de preferencia de México y de fuente oficial o medio serio), la resume en 2 párrafos con "¿Por qué te importa?" y el enlace a la fuente, y la publica sin esperar aprobación (decisión del docente).
- Material didáctico: `contenido/material.yaml` tiene tres listas: `publicaciones` (libros y artículos, con DOI de Zenodo o PDF), `formatos` y `clases` (cada una con `ciclo`, `materia`, `nivel`, `tipo`: apuntes | guia | actividad | practica, y `orden`). Los PDF de clase van en `contenido/material/<ciclo>/<materia>/`; las portadas en `contenido/material/portadas/`. `material.html` agrupa las clases por ciclo escolar y materia; la portada muestra los primeros 3 libros. No se suben proyectos de alumnos, proyectos que se dejan ni exámenes. Revisar que los PDF no nombren escuelas (en portadas de libros usar SVG propio). Solo se publica el libro de inglés nuevo (decisión del docente). Las planeaciones van sin las "decisiones de diseño" ni la "lectura breve", que son solo para el docente.
- Convocatorias: `contenido/convocatorias.yaml` (nacionales: concursos, ferias, olimpiadas, becas y apoyos). Cada una con `cierre` (fecha) o `cuando` (texto si no hay fecha fija), enlace oficial y `revisado`. `convocatorias.html` las ordena por cierre, marca las que cierran en 14 días y pasa solas a "Ya cerraron" las vencidas. La portada muestra los 3 próximos cierres. Verificar fechas en la fuente oficial antes de agregar.
- Juegos (`juegos.html`, pensado para celular): datos en `contenido/juegos.yaml` y lógica en `estaticos/juegos.js`. Reto de la semana (banco de cuestionarios de 5 preguntas que rota solo cada lunes), memorama con imágenes, palabra secreta (adivinar en 6 intentos, diseño propio con hexágonos), sopa de letras, ordena la oración, escribe en inglés y pronuncia (micrófono, funciona en Chrome). Memorama, sopa y palabra secreta van por materia: Desarrollo Sustentable, Química, Ecología y medio ambiente, Inglés. Las imágenes son de Twemoji (CC BY 4.0) en `estaticos/juegos-img/` (ver LEEME.txt); en el YAML se escribe el emoji y build.py busca su SVG. Papa caliente (`papa:` en el YAML; solo o en grupo pasando el celular). Solo acepta palabras reales: las revisa contra `estaticos/diccionario-es.txt` o `diccionario-en.txt` (Inglés), MIT, ver `diccionarios-licencia.txt`; las palabras del banco de la materia también valen. Reacción en cadena: juego de cartas multijugador propio (lógica en `estaticos/cartas.js`), salas con código de 4 letras en Firebase Realtime Database (`salas/<CÓDIGO>`, entrada anónima); el `firebaseConfig` va en `SITIO["firebase"]` de build.py y, si está vacío, el juego dice "Muy pronto". `estaticos/firebase.js` es el SDK empaquetado (regenerar en `herramientas/firebase/` con `npm install && npm run build`). Para probar sin Firebase: `juegos.html?local=1#cartas` (sala en el mismo navegador). La carta ❓ usa las preguntas de `retos`. Papa caliente en sala (`estaticos/papa-sala.js`, `#papa/<CÓDIGO>`): misma ruta `salas/` con `tipo: "papa"`. La conexión (Firebase y sala local de prueba) está en `estaticos/nube.js`. Registro de clase: al terminar cada juego sale una constancia (nombre, resultado, hora, reloj en vivo y código de 4 caracteres); si el alumno entró con el código de clase, se envía a `clases/<CÓDIGO de 5>/resultados`. El docente abre la sesión y ve los resultados en vivo en `clase.html` (noindex, liga al pie de Juegos), con descarga CSV. Reglas de Firebase: `herramientas/firebase/reglas.json` (pegarlas en Realtime Database → Reglas). Solo la cuenta Google del docente (su UID está en las reglas) puede abrir clases y ver resultados; el panel pide entrar con Google o correo. Racha y récords se guardan en el teléfono (localStorage). Para agregar, sumar entradas al YAML.
- Juegos extra (`estaticos/juegos-extra.js` y `juegos-extra.css`, se conectan a juegos.js con `RAJuegosExtra`): ahorcado científico (`ahorcado:`), balancea la ecuación (`ecuaciones:`, con `sol` verificada), clasifica rápido (`clasifica:`), dictado en inglés (`dictado:`) y trivia en vivo por sala (usa las preguntas de `retos`; salas en Firebase `salas/<CÓDIGO>` con `tipo: trivia`; probar con `juegos.html?local=1#trivia` en varias pestañas). Al terminar usan la constancia del registro de clase si existe.
- Buscador (`buscar.html`, 🔍 en el menú): busca en trabajos, material, libros, noticias y convocatorias, sin acentos. El índice se genera solo en build.py.
- SEO (lo hace build.py solo): cada página lleva description (máx. ~158 caracteres), canonical, Open Graph con `compartir.png` (o la imagen del trabajo) y favicon; la portada y los trabajos llevan datos estructurados (JSON-LD). Al final se generan `sitemap.xml` y `robots.txt`. `buscar.html` va con noindex. Las páginas de `contenido/paginas/` aceptan `descripcion:` en la ficha. El código de Google Search Console va en `SITIO["google"]` de build.py (solo el valor de content).
- La portada habla del proyecto, no del docente. Su presentación va en "Acerca".
- `python3 pdf.py` genera el PDF con diseño de Raíces y Alas de cada trabajo (plantilla `contenido/plantillas/trabajo.tex`) en `contenido/trabajos/pdf/`. Requiere pandoc, pdflatex y rsvg-convert. Si existe el PDF, la página del trabajo muestra el botón "Descargar PDF". Con `pdf: no` en la ficha no se genera.

## Agregar un trabajo

1. Extraer el texto del archivo que manda el docente (Word, PDF o foto).
2. Crear `contenido/trabajos/<slug>.md` con la ficha completa. El slug va en minúsculas, sin acentos y con guiones.
3. Solo dar formato. No cambiar el contenido del alumno; corregir ortografía solo si el docente lo pide.
4. Proponer resumen y palabras clave y pedir al docente que los apruebe.
5. Ejecutar `python3 pdf.py <slug>` y revisar el PDF (que quepa bien y no traiga datos personales).
6. Ejecutar `python3 build.py`, revisar el resultado y hacer commit de `contenido/` y `docs/` juntos.

## Reglas

- No usar nombres ni logos de escuelas. Solo nivel: Preparatoria o Universidad.
- No publicar fotos con rostros de alumnos.
- Los trabajos `ejemplo-*` son de muestra. Se borran cuando haya trabajos reales.
- No renombrar el archivo de un trabajo publicado: su enlace debe ser permanente.
