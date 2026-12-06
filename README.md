# Raíces y Alas: de las aulas al mundo

Vitrina de trabajos de alumnos de preparatoria y universidad: escritos, carteles y proyectos de cualquier materia.

Sitio: https://raices-y-alas.github.io/

## Estructura

- `contenido/trabajos/`: un archivo Markdown por trabajo, con su ficha.
- `contenido/paginas/`: páginas fijas.
- `estaticos/`: estilos y filtros.
- `build.py`: genera el sitio en `docs/`.

Para generar el sitio:

```
pip install markdown pyyaml
python3 pdf.py      # PDF de cada trabajo (pandoc + pdflatex)
python3 build.py
```

Proyecto de Luis Enrique Báez Padilla. Cada trabajo pertenece a sus autores.
