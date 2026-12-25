import { ALERGENOS, COLORES, IDIOMAS, TXT, azulejo, esc as e } from "./comun.js";

const tema = c => COLORES[c.tema] ?? COLORES.azul, euro = p => e(p) + (/\d$/.test(p) ? " €" : "");
const base = (c, css, cuerpo, hoja, origen) => `<!doctype html><html lang="es"><meta charset="utf-8"><title>${e(c.nombre)}</title><link rel="stylesheet" href="${origen}/fuentes.css"><style>@page{size:${hoja};margin:0}*{box-sizing:border-box}
body{margin:0;font:400 12.5pt/1.35 'Alegreya Sans',sans-serif;color:#17181c;font-variant-numeric:lining-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}h1,h2{font-family:Alegreya,serif;font-weight:800;line-height:1;margin:0}
.az{background:url(${azulejo(...tema(c))}) 0 0/16mm;height:32mm}${css}</style><body>${cuerpo}</body></html>`;

export function papel(c, origen) {
  const nums = Object.fromEntries(Object.keys(ALERGENOS).map((k, i) => [k, i + 1])), [col, ac] = tema(c);
  const linea = p => [p.n.en !== p.n.es && p.n.en, p.d.es].filter(Boolean).map(e).join(". ");
  const sec = c.secciones.map(s => `<section><h2>${e(s.t.es)} <small>${s.t.en !== s.t.es ? e(s.t.en) : ""}</small></h2>${s.platos.map(p => `<div class="p"><div class="l"><b>${e(p.n.es)}</b><i></i><b>${euro(p.p)}</b></div><div class="d">${linea(p)}${p.a.length ? ` <sup>${p.a.map(a => nums[a]).join(", ")}</sup>` : ""}</div></div>`).join("")}</section>`).join("");
  return base(c, `@page{margin:12mm 0}@page:first{margin-top:0}main{padding:10mm 18mm 0}h1{font-size:38pt;color:${col}}h2{font-size:20pt;color:${ac};margin:7mm 0 2.5mm;break-after:avoid}h2 small{font:400 13pt 'Alegreya Sans';color:#555}.p{margin-bottom:2.6mm;break-inside:avoid}.l{display:flex;gap:2mm;font-size:14pt}.l i{flex:1;border-bottom:1.2px dotted #888;margin-bottom:1.6mm}.l b:last-child{white-space:nowrap}.d{color:#444}sup{color:${col};font-weight:700;font-size:9pt}footer{font-size:9.5pt;margin-top:7mm;border-top:1px solid #999;padding-top:3mm;break-inside:avoid}`,
    `<div class="az"></div><main><h1>${e(c.nombre)}</h1><div>${e(c.lema.es)}</div>${sec}<footer>${Object.entries(nums).map(([k, i]) => `<b>${i}</b> ${ALERGENOS[k].es}`).join(" · ")}<br>${TXT.aviso.es} ${TXT.iva.es}.</footer></main>`, "A4", origen);
}

export function matriz(c, origen) {
  const [col] = tema(c), A = Object.keys(ALERGENOS);
  return base(c, `@page{margin:9mm 0}main{padding:0 14mm}p{margin:2mm 0;font-size:11pt}h1{font-size:24pt;color:${col};margin-bottom:2mm}table{border-collapse:collapse;width:100%;font-size:11pt;margin:3mm 0}thead{display:table-header-group}tr{break-inside:avoid}td,th{border:1px solid #bbb;padding:.9mm 2mm}th{height:29mm;vertical-align:bottom;width:11mm;padding:1mm}th span{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;white-space:nowrap}th:first-child{width:auto}.x{background:${col};color:#fff;font-weight:800;text-align:center}.s td{font-weight:800;background:#eee}.fin{break-inside:avoid}.f{display:grid;grid-template-columns:2fr 1fr 2fr;gap:10mm;margin-top:13mm}.f div{border-top:1px solid #000;padding-top:1mm}`,
    `<main><h1>Alérgenos: ${e(c.nombre)}</h1><div>Los 14 alérgenos del anexo II del Reglamento (UE) 1169/2011. Una X significa que el plato lo contiene.</div><table><thead><tr><th></th>${A.map(a => `<th><span>${ALERGENOS[a].es}</span></th>`).join("")}</tr></thead><tbody>${c.secciones.map(s => `<tr class="s"><td colspan="15">${e(s.t.es)}</td></tr>${s.platos.map(p => `<tr><td>${e(p.n.es)}</td>${A.map(a => p.a.includes(a) ? '<td class="x">X</td>' : "<td></td>").join("")}</tr>`).join("")}`).join("")}</tbody></table><div class="fin"><p>El responsable del establecimiento ha revisado esta tabla con sus recetas y las fichas de sus proveedores, y confirma que es correcta. Si cambia una receta o un proveedor, debe actualizarse.</p><div class="f"><div>Nombre y DNI</div><div>Fecha</div><div>Firma y sello</div></div></div></main>`, "A4 landscape", origen);
}

export function mesa(c, svg, origen) {
  const [col, ac] = tema(c);
  return base(c, `body{width:105mm;height:147mm;text-align:center;overflow:hidden}h1{font-size:27pt;color:${col};margin:7mm 6mm 1mm}.q{width:62mm;margin:3mm auto}.q svg{width:100%;height:auto;display:block}b{font-size:17pt;color:${ac}}p{margin:1mm 6mm;font-size:11pt}`,
    `<div class="az"></div><h1>${e(c.nombre)}</h1><p><b>Carta · Menu · Carte · Karte</b></p><div class="q">${svg}</div><p>${Object.values(IDIOMAS).join(" · ")}</p>`, "105mm 148mm", origen);
}
