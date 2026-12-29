# Publicar, revisar y regresar una versión

## Antes de publicar

1. Agregar arriba en `contenido/cambios.yaml` qué cambió para quien usa el sitio (el `pr` es el número del cambio en GitHub).
2. `python3 build.py`
3. `python3 herramientas/revisar/revisar.py` (enlaces, archivos, ids, claves privadas, service worker; unos segundos).
4. `node herramientas/revisar/navegador.js` (errores, pantallas de 320 a 1280 px, letra grande, menú, avance al recargar; menos de un minuto). Si cambió algo que pese (juegos, fotos, estilos), también `node herramientas/revisar/velocidad.js`. Si cambió algo de voz o micrófono, `node herramientas/revisar/voz.js`. Si cambió lo que muestra datos de alumnos o del docente, `node herramientas/revisar/proyectar.js`.
5. Si cambiaron las reglas de Firebase: `herramientas/firebase/prueba-acceso.mjs` y `prueba-reglas.mjs` con el emulador. Las pega el docente en la consola después de publicar.
6. Si cambió lo que se guarda o se manda: actualizar `contenido/paginas/privacidad.md`.
7. Subir juntos el contenido y `docs/`. Con una falla en los pasos 3 o 4 no se publica.

Lo automático usa Chromium. En un teléfono de verdad hay que probar lo que toque micrófono, voz, instalación o salas. Falta probar en Safari de iPhone y en Firefox.

## Si una versión sale mal

1. Buscar su número en `cambios.html` o en GitHub (Pull requests → Closed).
2. En ese pull request, botón **Revert**, y unir el que GitHub crea. En unos minutos el sitio vuelve a la versión anterior.
3. Si hay cambios posteriores que chocan: `git revert <commit>`, `python3 build.py`, los pasos 3 y 4 de arriba, y publicar.

Regresar una versión no borra el avance: vive en el navegador de cada alumno y en Firebase, no en estos archivos. Para que siga siendo cierto, no renombrar ni cambiar la forma de una clave `ra-*` o `rap-*` que ya exista; si hace falta, leer también la forma vieja.

Las reglas de Firebase no se revierten con el sitio. La versión anterior está en el historial de `herramientas/firebase/reglas.json` y en la consola de Firebase; se vuelve a pegar a mano.

## Recuperar datos

- Sitio: todo está en GitHub, con su historial.
- Avance de un alumno en su aparato: solo con la copia que haya descargado en Mi perfil → Configuración.
- Clases y cuentas: en Firebase. Antes de borrar algo en «Datos y limpieza», descargar los CSV. Para una copia completa: consola de Firebase → Realtime Database → menú ⋮ → Exportar JSON. Lleva nombres de alumnos: no subirla al repositorio.

## Cuando alguien reporta una falla

`cambios.html` tiene un botón que copia la versión, el navegador y la pantalla para dárselo al docente. Con eso se intenta repetir la falla, se arregla y se anota en `contenido/cambios.yaml` empezando con «Arreglo:».

## Una vez al mes

- `python3 herramientas/revisar/revisar.py --enlaces` abre también los enlaces externos. Los que dicen AVISO se abren a mano.
- Convocatorias y fechas de admisión: comprobar en la fuente oficial y cambiar `revisado`.
- En el panel, Datos y limpieza: borrar clases y salas viejas.
