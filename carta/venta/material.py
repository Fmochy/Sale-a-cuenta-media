#!/usr/bin/env python3
"""Folleto A5 y foto de anuncio. python venta/material.py "Nombre" "600 000 000" (sin datos deja huecos para rellenar a mano)."""
import json, pathlib, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent; sys.path.insert(0, str(R))
import segno
from generar import base_print, pdf, e
c = json.loads((R / "clientes/muestra.json").read_text())
nombre, tel = (sys.argv[1:] + ["", ""])[:2]
PRECIO, CAMBIO = "120 €", "15 €"
qr = segno.make(c["url"], error="m").svg_inline(scale=1, omitsize=True, border=2)
out = R / "salida/venta"; out.mkdir(parents=True, exist_ok=True)
incluye = ["Carta en el móvil en español, inglés, francés, alemán e italiano", "El cliente marca su alergia y ve qué puede pedir", "Carta en papel A4 y cartel de mesa con QR, en PDF para imprimir", "Tabla de los 14 alérgenos de cada plato, lista para revisar y firmar"]
css = f"""main{{padding:7mm 11mm}}h1{{font-size:28pt;color:{c['color']};text-wrap:balance}}ul{{padding-left:5mm;margin:4mm 0;font-size:12.5pt}}li{{margin-bottom:1.3mm}}.g{{display:grid;grid-template-columns:1fr 36mm;gap:6mm;align-items:center}}
.pr{{font:800 40pt/1 Alegreya;color:{c['acento']}}}svg{{width:100%;display:block}}small{{font-size:10.5pt;color:#444}}.t{{border-top:1.5px solid #17181c;margin-top:5mm;padding-top:3mm;font-weight:700;font-size:14pt}}.az{{height:30mm}}"""
quien = f"{e(nombre)} · {e(tel)}" if tel else "Nombre: ________________ &nbsp; Tel.: ________________"
pdf([(out / "folleto-a5.pdf", base_print(c, css, f"""<div class=az></div><main><h1>Tu carta, en cinco idiomas y con los alérgenos al día</h1>
<ul>{''.join(f'<li>{x}</li>' for x in incluye)}</ul><div class=g><div><div class=pr>{PRECIO}</div><b>Pago único, sin cuota mensual</b><br>Mándame una foto de tu carta. Si el resultado no te convence, no pagas.<br><small>Hasta 60 platos. Cambios posteriores: {CAMBIO} por tanda. Primer año de alojamiento incluido.</small></div><div>{qr}<small>Mira un ejemplo</small></div></div>
<div class=t>{quien}</div></main>""", "A5"))])
shot = R / "salida/muestra/index.html"
h = base_print(c, f"""body{{width:1080px;height:1080px;overflow:hidden;background:{c['color']};color:#fff;display:grid;grid-template-columns:1fr 440px;gap:50px;padding:70px 70px 0}}h1{{font-size:88px;margin-bottom:34px}}p{{font-size:38px;line-height:1.25;margin:0 0 26px}}.k{{font:800 100px/1 Alegreya}}
.m{{width:440px;height:960px;border:14px solid #10131c;border-bottom:0;border-radius:54px 54px 0 0;overflow:hidden;background:#fff}}.m img{{width:100%;display:block}}""", f"""<div><h1>Carta digital con QR y alérgenos</h1><p>Cinco idiomas, carta en papel y cartel de mesa.</p><p>Tú mandas una foto. Yo hago el resto.</p><div class=k>{PRECIO}</div><p>Pago único, sin cuota</p></div><div class=m><img src="movil.png"></div>""")
(out / "anuncio.html").write_text(h)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();let p=await b.newPage({{viewport:{{width:390,height:900}},deviceScaleFactor:2,locale:'es-ES'}});await p.goto('{shot.as_uri()}');await p.click('[data-a=gluten]');await p.evaluate(()=>document.activeElement.blur());await p.screenshot({{path:'{out}/movil.png'}});
p=await b.newPage({{viewport:{{width:1080,height:1080}},deviceScaleFactor:1.5}});await p.goto('{(out/'anuncio.html').as_uri()}');await p.waitForTimeout(300);await p.screenshot({{path:'{out}/anuncio.png'}});await b.close()}})()"""
subprocess.run(["node", "-e", js], check=True)
(out / "anuncio.html").unlink(); (out / "movil.png").unlink()
print(*sorted(x.name for x in out.iterdir()))
