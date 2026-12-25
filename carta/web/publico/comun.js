// Lo usan el navegador (editor) y el servidor (worker): una sola definición de carta válida.
export const MARCA = "Carta en Cinco";
export const IDIOMAS = {"es": "Español", "en": "English", "fr": "Français", "de": "Deutsch", "it": "Italiano"};
// Los 14 del anexo II del Reglamento (UE) 1169/2011, en su orden.
export const ALERGENOS = {
  gluten: {"es": "Gluten", "en": "Gluten", "fr": "Gluten", "de": "Gluten", "it": "Glutine"},
  crustaceos: {"es": "Crustáceos", "en": "Crustaceans", "fr": "Crustacés", "de": "Krebstiere", "it": "Crostacei"},
  huevo: {"es": "Huevo", "en": "Egg", "fr": "Œuf", "de": "Ei", "it": "Uova"},
  pescado: {"es": "Pescado", "en": "Fish", "fr": "Poisson", "de": "Fisch", "it": "Pesce"},
  cacahuete: {"es": "Cacahuete", "en": "Peanut", "fr": "Arachide", "de": "Erdnuss", "it": "Arachidi"},
  soja: {"es": "Soja", "en": "Soya", "fr": "Soja", "de": "Soja", "it": "Soia"},
  leche: {"es": "Leche", "en": "Milk", "fr": "Lait", "de": "Milch", "it": "Latte"},
  frutos: {"es": "Frutos de cáscara", "en": "Tree nuts", "fr": "Fruits à coque", "de": "Schalenfrüchte", "it": "Frutta a guscio"},
  apio: {"es": "Apio", "en": "Celery", "fr": "Céleri", "de": "Sellerie", "it": "Sedano"},
  mostaza: {"es": "Mostaza", "en": "Mustard", "fr": "Moutarde", "de": "Senf", "it": "Senape"},
  sesamo: {"es": "Sésamo", "en": "Sesame", "fr": "Sésame", "de": "Sesam", "it": "Sesamo"},
  sulfitos: {"es": "Sulfitos", "en": "Sulphites", "fr": "Sulfites", "de": "Sulfite", "it": "Solfiti"},
  altramuces: {"es": "Altramuces", "en": "Lupin", "fr": "Lupin", "de": "Lupinen", "it": "Lupini"},
  moluscos: {"es": "Moluscos", "en": "Molluscs", "fr": "Mollusques", "de": "Weichtiere", "it": "Molluschi"},
};
export const TXT = {
  filtro: {"es": "¿Qué no puedes comer?", "en": "What can’t you eat?", "fr": "Que ne pouvez-vous pas manger ?", "de": "Was dürfen Sie nicht essen?", "it": "Cosa non puoi mangiare?"},
  contiene: {"es": "Contiene", "en": "Contains", "fr": "Contient", "de": "Enthält", "it": "Contiene"},
  sin: {"es": "Sin alérgenos declarados", "en": "No declared allergens", "fr": "Aucun allergène déclaré", "de": "Keine deklarierten Allergene", "it": "Nessun allergene dichiarato"},
  veg: {"es": "Vegetariano", "en": "Vegetarian", "fr": "Végétarien", "de": "Vegetarisch", "it": "Vegetariano"},
  quedan: {"es": "platos sin lo que has marcado", "en": "dishes without what you selected", "fr": "plats sans ce que vous avez coché", "de": "Gerichte ohne Ihre Auswahl", "it": "piatti senza ciò che hai selezionato"},
  borrar: {"es": "Borrar", "en": "Clear", "fr": "Effacer", "de": "Löschen", "it": "Cancella"},
  aviso: {"es": "Si tienes alergia, avisa siempre al personal antes de pedir: puede haber trazas.", "en": "If you have an allergy, always tell the staff before ordering: traces may be present.", "fr": "En cas d’allergie, prévenez toujours le personnel avant de commander : des traces sont possibles.", "de": "Bei Allergien bitte vor der Bestellung immer das Personal informieren: Spuren sind möglich.", "it": "In caso di allergia avvisa sempre il personale prima di ordinare: possono esserci tracce."},
  iva: {"es": "Precios en euros, IVA incluido", "en": "Prices in euros, VAT included", "fr": "Prix en euros, TVA comprise", "de": "Preise in Euro inkl. MwSt.", "it": "Prezzi in euro, IVA inclusa"},
  ejemplo: {"es": "Carta de muestra: el local y los platos son inventados.", "en": "Sample menu: the restaurant and dishes are fictional.", "fr": "Carte d’exemple : l’établissement et les plats sont fictifs.", "de": "Musterkarte: Lokal und Gerichte sind erfunden.", "it": "Menu di esempio: il locale e i piatti sono inventati."},
};
export const COLORES = { azul: ["#123f9c", "#d8321f"], verde: ["#14573a", "#b4451a"], granate: ["#7a1430", "#a85a00"], negro: ["#22252d", "#b3200f"], teja: ["#8f3a14", "#1d5c63"] };

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const texto = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const cinco = (o, max) => Object.fromEntries(Object.keys(IDIOMAS).map(l => [l, texto(o?.[l], max)]));

/** Deja solo los campos conocidos y dice qué falta. Nunca da por revisado un plato que nadie ha revisado. */
export function limpiar(d) {
  const fallos = [];
  const c = {
    nombre: texto(d?.nombre, 60), lema: cinco(d?.lema, 120), direccion: texto(d?.direccion, 120), telefono: texto(d?.telefono, 30),
    tema: Object.hasOwn(COLORES, d?.tema) ? d.tema : "azul", secciones: [],
  };
  if (!c.nombre) fallos.push("Falta el nombre del local.");
  for (const s of Array.isArray(d?.secciones) ? d.secciones.slice(0, 40) : []) {
    const t = cinco(s?.t, 60), platos = [];
    for (const p of Array.isArray(s?.platos) ? s.platos.slice(0, 200) : []) {
      const n = cinco(p?.n, 100), desc = cinco(p?.d, 240), precio = texto(p?.p, 20);
      if (!n.es && !precio && !desc.es) continue;
      if (!n.es) fallos.push(`Hay un plato sin nombre en «${t.es || "sección sin título"}».`);
      if (!precio) fallos.push(`${n.es || "Plato sin nombre"}: falta el precio.`);
      if (!Array.isArray(p?.a)) fallos.push(`${n.es || "Plato sin nombre"}: marca sus alérgenos o «No lleva ninguno».`);
      platos.push({ n, d: desc, p: precio, v: !!p?.v, a: Array.isArray(p?.a) ? Object.keys(ALERGENOS).filter(a => p.a.includes(a)) : null });
    }
    if (!platos.length) continue;
    if (!t.es) fallos.push("Hay una sección sin título.");
    c.secciones.push({ t, platos });
  }
  const total = c.secciones.reduce((n, s) => n + s.platos.length, 0);
  if (!total) fallos.push("Añade al menos un plato.");
  if (total > 200) fallos.push("El máximo es de 200 platos.");
  return { carta: c, fallos };
}

export function azulejo(color, acento) {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><rect width='96' height='96' fill='${color}'/><g fill='#fff'><path d='M48 6C58 24 72 38 90 48 72 58 58 72 48 90 38 72 24 58 6 48 24 38 38 24 48 6Z'/><path d='M0 0h20A20 20 0 0 1 0 20ZM96 0v20A20 20 0 0 1 76 0ZM0 96V76a20 20 0 0 1 20 20ZM96 96H76a20 20 0 0 1 20-20Z'/></g><path d='M48 24c5 10 14 19 24 24-10 5-19 14-24 24-5-10-14-19-24-24 10-5 19-14 24-24Z' fill='${color}'/><circle cx='48' cy='48' r='9' fill='${acento}'/></svg>`;
  return "data:image/svg+xml;base64," + btoa(s);
}

/** Rellena plantilla.txt. Lo que no está traducido se enseña en español. */
export function pagina(plantilla, c, { ejemplo = false, origen = "" } = {}) {
  const [color, acento] = COLORES[c.tema] ?? COLORES.azul;
  const con = o => Object.fromEntries(Object.keys(IDIOMAS).map(l => [l, o?.[l] || o?.es || ""]));
  const datos = {
    c: { nombre: c.nombre, lema: con(c.lema), direccion: c.direccion, telefono: c.telefono,
      secciones: c.secciones.map(s => ({ t: con(s.t), platos: s.platos.map(p => ({ n: con(p.n), d: p.d?.es ? con(p.d) : null, p: p.p, v: !!p.v, a: p.a ?? [], pend: !Array.isArray(p.a) })) })) },
    l: IDIOMAS, a: ALERGENOS, t: TXT, ej: ejemplo,
  };
  const pon = { __COLOR__: color, __ACENTO__: acento, __AZULEJO__: azulejo(color, acento), __TITULO__: esc(c.nombre), __ORIGEN__: esc(origen), __MARCA__: MARCA,
    __DATOS__: JSON.stringify(datos).replace(/</g, "\\u003c") };
  return plantilla.replace(/__(COLOR|ACENTO|AZULEJO|TITULO|ORIGEN|MARCA|DATOS)__/g, k => pon[k]);
}
