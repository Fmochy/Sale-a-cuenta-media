import { ALERGENOS, COLORES, IDIOMAS, esc, limpiar, pagina } from "./comun.js";
import { traduce } from "./glosario.js";
import { papel, matriz, mesa } from "./imprimir.js";

const $ = i => document.getElementById(i), OTROS = Object.keys(IDIOMAS).filter(l => l !== "es"), CLAVE = "carta-en-cinco";
const plato = (n = "", p = "") => ({ n: { es: n, ...traduce(n) }, d: { es: "" }, p, v: false, a: null });
const seccion = (t = "") => ({ t: { es: t, ...traduce(t) }, platos: [] });
const vacia = () => ({ nombre: "", lema: { es: "" }, direccion: "", telefono: "", tema: "azul", secciones: [] });
let c = vacia(), plantilla = "";
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (Array.isArray(g?.carta?.secciones)) { c = { ...vacia(), ...g.carta }; $("licencia").value = g.licencia ?? ""; } } catch { /* sin borrador */ }

let espera;
function cambia() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ carta: c, licencia: $("licencia").value.trim() })); }
    catch { $("guardado").textContent = "Este navegador no deja guardar el borrador: no cierres la página hasta terminar."; }
    previa();
  }, 350);
}
function previa() {
  if (!plantilla) return;
  const v = limpiar(c).carta;
  $("previa").srcdoc = pagina(plantilla, { ...v, nombre: v.nombre || "Nombre del local" }, { origen: location.origin });
}

const campo = (ruta, etiqueta, valor, extra = "") => `<label>${etiqueta}<input data-r="${ruta}" value="${esc(valor)}" ${extra}></label>`;
const cuatro = (ruta, o) => OTROS.map(l => campo(`${ruta}.${l}`, IDIOMAS[l], o?.[l] ?? "", `lang="${l}"`)).join("");

function pintaLocal() {
  $("local").innerHTML = campo("nombre", "Nombre", c.nombre, 'maxlength="60"') + campo("telefono", "Teléfono", c.telefono, 'maxlength="30" inputmode="tel"') + `<div class="todo">${campo("direccion", "Dirección", c.direccion, 'maxlength="120"')}</div><div class="todo">${campo("lema.es", "Frase corta (opcional)", c.lema.es, 'maxlength="120" placeholder="Cocina de mercado"')}<details><summary>Traducir la frase</summary><div class="dos">${cuatro("lema", c.lema)}</div></details></div>
<div class="todo"><b>Color</b><div class="color">${Object.entries(COLORES).map(([k, [x]]) => `<button data-tema="${k}" aria-label="${k}" aria-pressed="${c.tema === k}" style="background:${x}"></button>`).join("")}</div></div>`;
}
const faltan = o => OTROS.some(l => !o?.[l]);
const chips = (p, r) => `<fieldset class="chips"><legend>Alérgenos</legend>${Object.entries(ALERGENOS).map(([k, v]) => `<button type="button" data-al="${k}" data-p="${r}" aria-pressed="${!!p.a?.includes(k)}">${v.es}</button>`).join("")}<button type="button" class="nada" data-al="" data-p="${r}" aria-pressed="${p.a?.length === 0}">No lleva ninguno</button></fieldset>`;
const resumen = o => faltan(o) ? "Traducción: falta, saldrá en español" : "Traducción: lista";
function pintaSecciones() {
  $("secciones").innerHTML = c.secciones.map((s, i) => `<div class="sec"><div class="cab">${campo(`secciones.${i}.t.es`, "Sección", s.t.es, 'maxlength="60"')}<button class="quita" data-qs="${i}">Quitar</button></div>
<details><summary data-tr="secciones.${i}.t">${resumen(s.t)}</summary><div class="dos">${cuatro(`secciones.${i}.t`, s.t)}</div></details>
${s.platos.map((p, j) => { const r = `secciones.${i}.platos.${j}`; return `<div class="plato ${p.a ? "" : "pend"}" data-plato="${r}"><div class="l">${campo(r + ".n.es", "Plato", p.n.es, 'maxlength="100"')}${campo(r + ".p", "Precio €", p.p, 'maxlength="20"')}</div>${campo(r + ".d.es", "Descripción (opcional)", p.d?.es ?? "", 'maxlength="240"')}${chips(p, r)}
<details><summary data-tr="${r}.n">${resumen(p.n)}</summary><div class="dos">${cuatro(r + ".n", p.n)}</div><p style="margin:14px 0 6px"><b>Descripción traducida</b></p><div class="dos">${cuatro(r + ".d", p.d)}</div></details>
<div class="fin"><button data-veg="${r}" aria-pressed="${p.v}">${p.v ? "Vegetariano: sí" : "Vegetariano: no"}</button><button class="quita" data-qp="${i}.${j}">Quitar plato</button></div></div>`; }).join("")}
<p class="acc"><button data-mas="${i}">Añadir plato</button></p></div>`).join("");
}
const leer = r => r.split(".").reduce((o, k) => o[k], c);
function poner(r, v) { const k = r.split("."), u = k.pop(); k.reduce((o, x) => o[x] ??= {}, c)[u] = v; }

document.addEventListener("input", ev => {
  if (ev.target.id === "licencia") return cambia();
  const r = ev.target.dataset.r; if (!r) return;
  const m = r.match(/^(secciones\..+\.(?:n|t))\.(\w\w)$/);
  if (m?.[2] === "es") {
    // Cambiar el nombre español invalida la traducción anterior: se sustituye por la conocida o se vacía.
    const t = traduce(ev.target.value); poner(r, ev.target.value);
    for (const l of OTROS) { poner(`${m[1]}.${l}`, t?.[l] ?? ""); const i = document.querySelector(`[data-r="${m[1]}.${l}"]`); if (i) i.value = t?.[l] ?? ""; }
  } else poner(r, ev.target.value);
  if (m) document.querySelector(`[data-tr="${m[1]}"]`).textContent = resumen(leer(m[1]));
  cambia();
});

function importar(txt) {
  let n = 0, s = null;
  for (const cruda of txt.split(/\r?\n/)) {
    const l = cruda.replace(/\s+/g, " ").trim(); if (!l) continue;
    const m = l.match(/^(.*?\p{L}.*?)[\s.…·:-]*?\s*€?\s*(\d{1,4}(?:[.,]\d{1,2})?(?:\s*\/\s*\d{1,4}(?:[.,]\d{1,2})?)?)\s*(?:€|euros?)?$/iu);
    if (m) { if (!s) c.secciones.push(s = seccion("")); s.platos.push(plato(m[1].replace(/[\s.…·:-]+$/, ""), m[2].replace(/(\d)\.(\d{1,2})(?!\d)/g, "$1,$2"))); n++; }
    else c.secciones.push(s = seccion(l === l.toUpperCase() ? l[0] + l.slice(1).toLowerCase() : l));
  }
  return n;
}
const avisa = (el, m, mal, lista = []) => { el.innerHTML = m ? `<div class="aviso ${mal ? "mal" : ""}">${esc(m)}${lista.length ? `<ul>${lista.slice(0, 12).map(x => `<li>${esc(x)}</li>`).join("")}${lista.length > 12 ? `<li>Y ${lista.length - 12} más.</li>` : ""}</ul>` : ""}</div>` : ""; };

function imprimir(h, donde) {
  const w = window.open("", "_blank");
  if (!w) return avisa(donde, "El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta web y vuelve a pulsar.", true);
  w.document.write(h); w.document.close();
  const ya = () => w.document.fonts.ready.then(() => w.print());
  w.document.readyState === "complete" ? ya() : w.addEventListener("load", ya);
}

async function pide(ruta, datos) {
  let r; try { r = await fetch(ruta, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(datos) }); } catch { return { error: "No hay conexión. Tu carta sigue guardada en este navegador." }; }
  return r.json().catch(() => ({ error: "Ha fallado algo por nuestra parte. Prueba otra vez en unos minutos." }));
}
function publicada(url, texto) {
  const q = qrcode(0, "M"); q.addData(url); q.make(); const svg = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  $("resultado").innerHTML = `<div class="aviso"><b>${esc(texto)}</b><p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p><div class="qr">${svg}</div><p class="acc"><button id="imp-mesa">Imprimir cartel de mesa</button></p><p class="nota" style="margin-top:12px">Escanea el QR con tu móvil antes de imprimir muchos.</p></div>`;
  $("imp-mesa").onclick = () => imprimir(mesa(limpiar(c).carta, svg, location.origin), $("resultado"));
}

document.addEventListener("click", async ev => {
  const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
  if (b.id === "importar") {
    const n = importar($("pegar").value);
    if (!n) return avisa($("importado"), "No encuentro platos. Pon el precio al final de cada línea.", true);
    $("pegar").value = ""; pintaSecciones(); cambia(); avisa($("importado"), `${n} ${n === 1 ? "plato añadido" : "platos añadidos"}. Ahora marca los alérgenos de cada uno.`);
  } else if (d.tema) { c.tema = d.tema; pintaLocal(); document.querySelector(`[data-tema=${d.tema}]`).focus(); cambia(); }
  else if ("al" in d) {
    const p = leer(d.p);
    p.a = d.al ? (p.a?.includes(d.al) ? p.a.filter(x => x !== d.al) : [...(p.a ?? []), d.al]) : p.a?.length === 0 ? null : [];
    if (d.al && !p.a.length) p.a = null; // desmarcar el último no equivale a «ninguno»
    const caja = b.closest(".plato"); caja.classList.toggle("pend", !p.a);
    caja.querySelectorAll("[data-al]").forEach(x => x.setAttribute("aria-pressed", x.dataset.al ? !!p.a?.includes(x.dataset.al) : p.a?.length === 0)); cambia();
  } else if (d.veg) { const p = leer(d.veg); p.v = !p.v; b.setAttribute("aria-pressed", p.v); b.textContent = p.v ? "Vegetariano: sí" : "Vegetariano: no"; cambia(); }
  else if (d.mas) { const s = c.secciones[d.mas]; s.platos.push(plato()); pintaSecciones(); document.querySelector(`[data-r="secciones.${d.mas}.platos.${s.platos.length - 1}.n.es"]`).focus(); cambia(); }
  else if (b.id === "mas-sec") { c.secciones.push(seccion()); pintaSecciones(); document.querySelector(`[data-r="secciones.${c.secciones.length - 1}.t.es"]`).focus(); cambia(); }
  else if (d.qp) { const [i, j] = d.qp.split("."); const p = c.secciones[i].platos[j]; if (!p.n.es || confirm(`¿Quitar «${p.n.es}»?`)) { c.secciones[i].platos.splice(j, 1); pintaSecciones(); cambia(); } }
  else if (d.qs) { const s = c.secciones[d.qs]; if (!s.platos.length || confirm(`¿Quitar la sección «${s.t.es}» con sus ${s.platos.length} platos?`)) { c.secciones.splice(d.qs, 1); pintaSecciones(); cambia(); } }
  else if (d.imp) {
    const v = limpiar(c); if (v.fallos.length) return avisa($("imp-aviso"), "Antes de imprimir, completa esto:", true, v.fallos);
    avisa($("imp-aviso")); imprimir((d.imp === "papel" ? papel : matriz)(v.carta, location.origin), $("imp-aviso"));
  } else if (b.id === "publica") {
    const v = limpiar(c); if (v.fallos.length) return avisa($("resultado"), "Antes de publicar, completa esto:", true, v.fallos);
    b.disabled = true; const r = await pide("/api/publicar", { licencia: $("licencia").value.trim(), carta: v.carta }); b.disabled = false;
    if (r.error) return avisa($("resultado"), r.error, true, r.fallos); publicada(r.url, r.nueva ? "Tu carta está publicada" : "Cambios publicados. El QR es el mismo de siempre.");
  } else if (b.id === "carga") {
    if (c.secciones.length && !confirm("Se sustituirá la carta que tienes en pantalla por la publicada. ¿Seguir?")) return;
    b.disabled = true; const r = await pide("/api/cargar", { licencia: $("licencia").value.trim() }); b.disabled = false;
    if (r.error) return avisa($("resultado"), r.error, true); c = { ...vacia(), ...r.carta }; pintaLocal(); pintaSecciones(); cambia(); publicada(r.url, "Esta es tu carta publicada");
  }
});

pintaLocal(); pintaSecciones();
fetch("/plantilla.txt").then(r => r.text()).then(t => { plantilla = t; previa(); });
fetch("/api/estado").then(r => r.json()).then(e => {
  $("venta").innerHTML = e.enVenta ? `<p>39 € una vez, sin cuota mensual, más el IVA que se indica al pagar. Incluye la carta en línea durante dos años y cambios sin límite. La clave llega por correo al pagar.</p><p class="acc" style="margin-bottom:20px"><a class="boton" href="${esc(e.comprar)}" target="_blank" rel="noopener">Comprar la clave</a></p>`
    : `<div class="aviso">La venta todavía no está abierta. Mientras, puedes preparar la carta e imprimirla gratis.</div>`;
  if (!e.enVenta) $("publica").disabled = $("carga").disabled = true;
}).catch(() => {});
