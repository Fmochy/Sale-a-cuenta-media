# Cartas digitales para hostelería

1. Crea `clientes/<id>.json` copiando `muestra.json` (textos en es, en, fr, de, it; `a` = alérgenos del plato).
2. `pip install segno && python3 generar.py <id>` deja en `salida/<id>/` la web, la carta A4, la tabla de alérgenos y, si hay `url`, el cartel de mesa.
3. El cliente firma `alergenos.pdf` **antes** de publicar. Nunca se deducen alérgenos sin su confirmación.
4. `python3 venta/material.py "Nombre" "Teléfono"` genera el folleto y la foto del anuncio.

Este repositorio es público: los datos de clientes y `salida/` están en `.gitignore`.

## Web de autoservicio

En `web/`: el bar se hace la carta solo y paga al publicarla. Ver `web/README.md`.
