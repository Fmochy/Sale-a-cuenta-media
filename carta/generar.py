#!/usr/bin/env python3
"""Genera el paquete completo de un restaurante a partir de clientes/<id>.json.

    python generar.py muestra

Salida en salida/<id>/: index.html (carta web de un solo archivo), carta-a4.pdf,
mesa.pdf (cartel con QR, solo si hay "url") y alergenos.pdf (hoja que firma el cliente).
"""
import argparse, base64, html, json, pathlib, shutil, subprocess, sys, tempfile

AQUI = pathlib.Path(__file__).parent
IDIOMAS = {"es": "Español", "en": "English", "fr": "Français", "de": "Deutsch", "it": "Italiano"}
# Los 14 del anexo II del Reglamento (UE) 1169/2011, en su orden.
ALERGENOS = {
 "gluten": ("Gluten", "Gluten", "Gluten", "Gluten", "Glutine"),
 "crustaceos": ("Crustáceos", "Crustaceans", "Crustacés", "Krebstiere", "Crostacei"),
 "huevo": ("Huevo", "Egg", "Œuf", "Ei", "Uova"),
 "pescado": ("Pescado", "Fish", "Poisson", "Fisch", "Pesce"),
 "cacahuete": ("Cacahuete", "Peanut", "Arachide", "Erdnuss", "Arachidi"),
 "soja": ("Soja", "Soya", "Soja", "Soja", "Soia"),
 "leche": ("Leche", "Milk", "Lait", "Milch", "Latte"),
 "frutos": ("Frutos de cáscara", "Tree nuts", "Fruits à coque", "Schalenfrüchte", "Frutta a guscio"),
 "apio": ("Apio", "Celery", "Céleri", "Sellerie", "Sedano"),
 "mostaza": ("Mostaza", "Mustard", "Moutarde", "Senf", "Senape"),
 "sesamo": ("Sésamo", "Sesame", "Sésame", "Sesam", "Sesamo"),
 "sulfitos": ("Sulfitos", "Sulphites", "Sulfites", "Sulfite", "Solfiti"),
 "altramuces": ("Altramuces", "Lupin", "Lupin", "Lupinen", "Lupini"),
 "moluscos": ("Moluscos", "Molluscs", "Mollusques", "Weichtiere", "Molluschi"),
}
TXT = {
 "filtro": ("¿Qué no puedes comer?", "What can’t you eat?", "Que ne pouvez-vous pas manger ?", "Was dürfen Sie nicht essen?", "Cosa non puoi mangiare?"),
 "contiene": ("Contiene", "Contains", "Contient", "Enthält", "Contiene"),
 "sin": ("Sin alérgenos declarados", "No declared allergens", "Aucun allergène déclaré", "Keine deklarierten Allergene", "Nessun allergene dichiarato"),
 "veg": ("Vegetariano", "Vegetarian", "Végétarien", "Vegetarisch", "Vegetariano"),
 "quedan": ("platos sin lo que has marcado", "dishes without what you selected", "plats sans ce que vous avez coché", "Gerichte ohne Ihre Auswahl", "piatti senza ciò che hai selezionato"),
 "borrar": ("Borrar", "Clear", "Effacer", "Löschen", "Cancella"),
 "aviso": ("Si tienes alergia, avisa siempre al personal antes de pedir: puede haber trazas.", "If you have an allergy, always tell the staff before ordering: traces may be present.", "En cas d’allergie, prévenez toujours le personnel avant de commander : des traces sont possibles.", "Bei Allergien bitte vor der Bestellung immer das Personal informieren: Spuren sind möglich.", "In caso di allergia avvisa sempre il personale prima di ordinare: possono esserci tracce."),
 "iva": ("Precios en euros, IVA incluido", "Prices in euros, VAT included", "Prix en euros, TVA comprise", "Preise in Euro inkl. MwSt.", "Prezzi in euro, IVA inclusa"),
 "ejemplo": ("Carta de muestra: el local y los platos son inventados.", "Sample menu: the restaurant and dishes are fictional.", "Carte d’exemple : l’établissement et les plats sont fictifs.", "Musterkarte: Lokal und Gerichte sind erfunden.", "Menu di esempio: il locale e i piatti sono inventati."),
}
e = html.escape


def validar(c):
    fallos = []
    for s in c["secciones"]:
        for p in s["platos"]:
            nom = p["n"].get("es", "?")
            if "a" not in p:
                fallos.append(f"{nom}: falta la lista de alérgenos (\"a\": [] si no lleva)")
            fallos += [f"{nom}: alérgeno desconocido «{a}»" for a in p.get("a", []) if a not in ALERGENOS]
            fallos += [f"{nom}: falta traducción {k}/{l}" for k in ("n", "d") if k in p for l in IDIOMAS if not p[k].get(l)]
        fallos += [f"Sección sin título en {l}" for l in IDIOMAS if not s["t"].get(l)]
    return fallos


def fuentes():
    out = []
    for fam, peso, f in (("Alegreya Sans", 400, "alegreya-sans-latin-400-normal"), ("Alegreya Sans", 700, "alegreya-sans-latin-700-normal"),
                         ("Alegreya Sans", 800, "alegreya-sans-latin-800-normal"), ("Alegreya", 800, "alegreya-latin-800-normal")):
        b = base64.b64encode((AQUI / "fuentes" / f"{f}.woff2").read_bytes()).decode()
        out.append(f"@font-face{{font-family:'{fam}';font-weight:{peso};font-display:swap;src:url(data:font/woff2;base64,{b}) format('woff2')}}")
    return "".join(out)


def azulejo(color, acento):
    """Baldosa geométrica repetible (SVG propio)."""
    s = (f"<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><rect width='96' height='96' fill='{color}'/>"
         "<g fill='#fff'><path d='M48 6C58 24 72 38 90 48 72 58 58 72 48 90 38 72 24 58 6 48 24 38 38 24 48 6Z'/>"
         "<path d='M0 0h20A20 20 0 0 1 0 20ZM96 0v20A20 20 0 0 1 76 0ZM0 96V76a20 20 0 0 1 20 20ZM96 96H76a20 20 0 0 1 20-20Z'/></g>"
         f"<path d='M48 24c5 10 14 19 24 24-10 5-19 14-24 24-5-10-14-19-24-24 10-5 19-14 24-24Z' fill='{color}'/><circle cx='48' cy='48' r='9' fill='{acento}'/></svg>")
    return "data:image/svg+xml;base64," + base64.b64encode(s.encode()).decode()


def web(c):
    datos = {"c": {k: c[k] for k in ("nombre", "lema", "direccion", "telefono", "secciones")}, "l": IDIOMAS,
             "a": {k: dict(zip(IDIOMAS, v)) for k, v in ALERGENOS.items()}, "t": {k: dict(zip(IDIOMAS, v)) for k, v in TXT.items()},
             "ej": bool(c.get("ejemplo"))}
    js = json.dumps(datos, ensure_ascii=False).replace("<", "\\u003c")
    return (AQUI / "plantilla.html").read_text().replace("/*FUENTES*/", fuentes()).replace("__COLOR__", c["color"]).replace("__ACENTO__", c["acento"]) \
        .replace("__AZULEJO__", azulejo(c["color"], c["acento"])).replace("__TITULO__", e(c["nombre"])).replace("__DATOS__", js)


def base_print(c, css, cuerpo, pagina="A4"):
    return f"""<!doctype html><html lang=es><meta charset=utf-8><style>{fuentes()}@page{{size:{pagina};margin:0}}*{{box-sizing:border-box}}
body{{margin:0;font:400 12.5pt/1.35 'Alegreya Sans';color:#17181c;font-variant-numeric:lining-nums;-webkit-print-color-adjust:exact}}h1,h2{{font-family:Alegreya;font-weight:800;line-height:1;margin:0}}
.az{{background:url({azulejo(c['color'], c['acento'])}) 0 0/16mm;height:32mm}}{css}</style>{cuerpo}</html>"""


def papel(c):
    nums = {k: i + 1 for i, k in enumerate(ALERGENOS)}
    sec = ""
    for s in c["secciones"]:
        filas = "".join(f"<div class=p><div class=l><b>{e(p['n']['es'])}</b><i></i><b>{e(p['p'])} €</b></div><div class=d>{e(p['n']['en'])}. {e(p.get('d', {}).get('es', ''))}"
                        + (f" <sup>{', '.join(str(nums[a]) for a in sorted(p['a'], key=nums.get))}</sup>" if p["a"] else "") + "</div></div>" for p in s["platos"])
        sec += f"<section><h2>{e(s['t']['es'])} <small>{e(s['t']['en'])}</small></h2>{filas}</section>"
    pie = " · ".join(f"<b>{i}</b> {e(ALERGENOS[k][0])}" for k, i in nums.items())
    css = f"""main{{padding:10mm 18mm 0}}h1{{font-size:38pt;color:{c['color']}}}h2{{font-size:20pt;color:{c['acento']};margin:7mm 0 2.5mm}}h2 small{{font:400 13pt 'Alegreya Sans';color:#555}}
.p{{margin-bottom:2.6mm;break-inside:avoid}}.l{{display:flex;gap:2mm;font-size:14pt}}.l i{{flex:1;border-bottom:1.2px dotted #888;margin-bottom:1.6mm}}.d{{color:#444}}sup{{color:{c['color']};font-weight:700;font-size:9pt}}
footer{{font-size:9.5pt;line-height:1.4;margin-top:7mm;border-top:1px solid #999;padding-top:3mm}}"""
    ej = f" {e(TXT['ejemplo'][0])}" if c.get("ejemplo") else ""
    return base_print(c, css, f"<div class=az></div><main><h1>{e(c['nombre'])}</h1><div>{e(c['lema']['es'])}</div>{sec}<footer>{pie}<br>{e(TXT['aviso'][0])} {e(TXT['iva'][0])}.{ej}</footer></main>")


def matriz(c):
    cab = "".join(f"<th><span>{e(v[0])}</span></th>" for v in ALERGENOS.values())
    filas = ""
    for s in c["secciones"]:
        filas += f"<tr class=s><td colspan=15>{e(s['t']['es'])}</td></tr>" + "".join(
            f"<tr><td>{e(p['n']['es'])}</td>" + "".join(f"<td class={'x' if a in p['a'] else 'o'}>{'X' if a in p['a'] else ''}</td>" for a in ALERGENOS) + "</tr>" for p in s["platos"])
    css = f"""main{{padding:9mm 14mm 0}}p{{margin:2mm 0;font-size:11pt}}h1{{font-size:24pt;color:{c['color']};margin-bottom:2mm}}table{{border-collapse:collapse;width:100%;font-size:11pt;margin:3mm 0}}td,th{{border:1px solid #bbb;padding:.9mm 2mm}}
th{{height:29mm;vertical-align:bottom;width:11mm;padding:1mm}}th span{{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;white-space:nowrap}}th:first-child{{width:auto}}.x{{background:{c['color']};color:#fff;font-weight:800;text-align:center}}.s td{{font-weight:800;background:#eee}}
.f{{display:grid;grid-template-columns:2fr 1fr 2fr;gap:10mm;margin-top:13mm}}.f div{{border-top:1px solid #000;padding-top:1mm}}"""
    ej = f"<p>{e(TXT['ejemplo'][0])}</p>" if c.get("ejemplo") else ""
    return base_print(c, css, f"""<main><h1>Alérgenos: {e(c['nombre'])}</h1><div>Los 14 alérgenos del anexo II del Reglamento (UE) 1169/2011. Una X significa que el plato lo contiene.</div>
<table><tr><th></th>{cab}</tr>{filas}</table>{ej}<p>El responsable del establecimiento ha revisado esta tabla con sus recetas y las fichas de sus proveedores, y confirma que es correcta. Si cambia una receta o un proveedor, debe actualizarse.</p>
<div class=f><div>Nombre y DNI</div><div>Fecha</div><div>Firma y sello</div></div></main>""", "A4 landscape")


def mesa(c):
    import segno
    qr = segno.make(c["url"], error="m").svg_inline(scale=1, omitsize=True, border=2)
    css = f"""body{{height:148mm;display:flex;flex-direction:column;text-align:center;overflow:hidden}}h1{{font-size:27pt;color:{c['color']};margin:7mm 6mm 1mm}}.q{{width:62mm;margin:3mm auto}}.q svg{{width:100%;display:block}}
b{{font-size:17pt;color:{c['acento']}}}p{{margin:1mm 6mm;font-size:11pt}}"""
    return base_print(c, css, f"<div class=az></div><h1>{e(c['nombre'])}</h1><p><b>Carta · Menu · Carte · Karte</b></p><div class=q>{qr}</div><p>{' · '.join(IDIOMAS.values())}</p>", "105mm 148mm")


def pdf(trabajos):
    chrome = next((x for x in ("/opt/pw-browsers/chromium", *map(shutil.which, ("chromium", "google-chrome", "chrome"))) if x and pathlib.Path(x).is_file()), None)
    if not chrome: sys.exit("Hace falta Chrome o Chromium para los PDF")
    with tempfile.TemporaryDirectory() as d:
        for ruta, h in trabajos:
            f = pathlib.Path(d) / "p.html"; f.write_text(h)
            subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={ruta}", f.as_uri()], check=True, capture_output=True, timeout=90)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("id"); a = ap.parse_args()
    c = json.loads((AQUI / "clientes" / f"{a.id}.json").read_text())
    f = validar(c)
    if f: sys.exit("No se genera nada hasta corregir:\n- " + "\n- ".join(f))
    out = AQUI / "salida" / a.id; out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(web(c))
    t = [(out / "carta-a4.pdf", papel(c)), (out / "alergenos.pdf", matriz(c))]
    if c.get("url"): t.append((out / "mesa.pdf", mesa(c)))
    pdf(t); print("Listo:", *sorted(x.name for x in out.iterdir()))
