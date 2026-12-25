// Recorrido completo contra un servidor local (ver README). BASE y CAPTURAS son opcionales.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire("/")("playwright");
const B = process.env.BASE || "http://localhost:8787", CAP = process.env.CAPTURAS;
if (CAP) mkdirSync(CAP, { recursive: true });
let mal = 0; const ok = (n, v, x = "") => { if (!v) mal++; console.log(v ? "PASA " : "FALLA", n, v ? "" : x); };
const api = async (r, o) => { const x = await fetch(B + r, { method: "POST", body: JSON.stringify(o) }); return { s: x.status, ...(await x.json()) }; };
const A = "AAAAAAAA-AAAAAAAA-AAAAAAAA-AAAAAAAA", B2 = "BBBBBBBB-BBBBBBBB-BBBBBBBB-BBBBBBBB", D = "DEDEDEDE-DEDEDEDE-DEDEDEDE-DEDEDEDE";
const carta = (n = "Bar <script>alert(1)</script>", a = ["leche"]) => ({ nombre: n, lema: { es: "$& __DATOS__" }, tema: "x\"}", secciones: [{ t: { es: "Tapas" }, platos: [{ n: { es: "</script><img src=x onerror=alert(1)>" }, p: "3", a }] }] });

ok("sin clave no publica", (await api("/api/publicar", { carta: carta() })).s === 400);
ok("clave inventada no publica", (await api("/api/publicar", { licencia: "CCCCCCCC-CCCCCCCC-CCCCCCCC-CCCCCCCC", carta: carta() })).s === 403);
ok("clave devuelta no publica", (await api("/api/publicar", { licencia: D, carta: carta() })).s === 403);
ok("Gumroad caído se explica", (await api("/api/publicar", { licencia: "CAIDA-AAAAAAAA-AAAAAAAA", carta: carta() })).s === 502);
ok("alérgenos sin revisar no se publican", (await api("/api/publicar", { licencia: A, carta: carta("X", null) })).s === 422);
const r1 = await api("/api/publicar", { licencia: B2, carta: carta() }), r2 = await api("/api/publicar", { licencia: B2, carta: carta() });
ok("una clave, una sola dirección", r1.url && r1.url === r2.url, JSON.stringify([r1, r2]));

const nav = await chromium.launch(), ctx = await nav.newContext({ viewport: { width: 390, height: 844 } });
const errores = []; ctx.on("page", p => { p.on("pageerror", e => errores.push(e.message)); p.on("console", m => m.type() === "error" && errores.push(m.text())); p.on("dialog", d => { if (d.type() === "alert") errores.push("XSS"); d.accept(); }); });
await ctx.addInitScript(() => { window.print = () => { window.__impreso = true; }; });
const p = await ctx.newPage();
await p.goto(r1.url); ok("el texto hostil sale como texto", (await p.locator("article strong").innerText()).includes("<img") && await p.locator("article img").count() === 0);

await p.goto(B + "/crear");
await p.fill("#pegar", "PARA PICAR\nCroquetas de jamón ........ 9,50 €\nPatatas bravas 6.00\nPlato del abuelo 12\nBarril 2 personas 14/20\nPOSTRES\nTarta de queso 5,50€");
await p.click("#importar");
const leido = await p.evaluate(() => [...document.querySelectorAll("[data-plato]")].map(x => [...x.querySelectorAll(".l input")].map(i => i.value).join("|")));
ok("importa platos y precios", JSON.stringify(leido) === JSON.stringify(["Croquetas de jamón|9,50", "Patatas bravas|6,00", "Plato del abuelo|12", "Barril 2 personas|14/20", "Tarta de queso|5,50"]), JSON.stringify(leido));
ok("traduce lo conocido", await p.inputValue('[data-r="secciones.0.platos.0.n.en"]') === "Ham croquettes" && await p.inputValue('[data-r="secciones.0.platos.2.n.en"]') === "");
await p.fill('[data-r="nombre"]', "Bar La Prueba"); await p.fill("#licencia", A);
await p.click("#publica"); ok("el editor frena si faltan alérgenos", (await p.locator("#resultado").innerText()).includes("marca sus alérgenos"));
const pl = p.locator("[data-plato]"), marca = (i, t) => pl.nth(i).locator(".chips button", { hasText: t }).first().click();
for (const t of ["Gluten", "Huevo", "Leche"]) await marca(0, t);
await marca(1, "Mostaza"); await marca(1, "Mostaza");
ok("desmarcar el último alérgeno vuelve a sin revisar", await pl.nth(1).evaluate(e => e.classList.contains("pend")));
await marca(1, "No lleva"); await marca(2, "Apio"); await marca(3, "No lleva"); await marca(4, "Leche");
await p.click("#publica"); await p.waitForSelector(".qr svg");
const url = await p.locator("#resultado a").innerText(); console.log("      ", url);
if (CAP) { await p.screenshot({ path: CAP + "/crear-movil.png", fullPage: true }); await p.locator(".qr").screenshot({ path: CAP + "/qr.png" }); }
ok("editor sin desbordes a 390", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
for (const [sel, n] of [["[data-imp=papel]", "papel"], ["[data-imp=matriz]", "matriz"], ["#imp-mesa", "mesa"]]) {
  const [w] = await Promise.all([ctx.waitForEvent("page"), p.click(sel)]);
  await w.waitForFunction(() => window.__impreso, null, { timeout: 8000 }).then(() => ok("imprime " + n, true), () => ok("imprime " + n, false, "no llamó a print"));
  if (CAP) await w.pdf({ path: `${CAP}/${n}.pdf`, preferCSSPageSize: true, printBackground: true });
  await w.close();
}
await p.fill('[data-r="secciones.0.platos.0.p"]', "10,50"); await p.click("#publica"); await p.waitForFunction(() => document.querySelector("#resultado").innerText.includes("Cambios publicados"));
ok("el cambio conserva el QR", await p.locator("#resultado a").innerText() === url);
await p.reload(); ok("el borrador sobrevive a recargar", await p.inputValue('[data-r="nombre"]') === "Bar La Prueba");

const otro = await nav.newContext(); const q = await otro.newPage(); q.on("dialog", d => d.accept());
await q.goto(B + "/crear"); await q.fill("#licencia", A); await q.click("#carga"); await q.waitForSelector(".qr svg");
ok("otro aparato recupera la carta", await q.inputValue('[data-r="secciones.0.platos.0.p"]') === "10,50");

const v = await ctx.newPage(); await v.goto(url); await v.click("[data-l=de]"); await v.click("[data-a=leche]");
ok("carta pública: alemán y filtro", (await v.locator("article").first().innerText()).includes("Schinkenkroketten") && await v.locator("article.no").count() === 2 && (await v.locator("article").first().innerText()).includes("10,50"));
if (CAP) await v.screenshot({ path: CAP + "/publica.png" });
for (const [r, n] of [["/", "inicio"], ["/platos-traducidos", "platos"], ["/alergenos-restaurante", "alergenos"], ["/aviso-legal", "legal"]]) for (const w of [390, 1280]) {
  await v.setViewportSize({ width: w, height: 900 }); await v.goto(B + r, { waitUntil: "networkidle" });
  ok(`${n} sin desbordes a ${w}`, await v.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (CAP) await v.screenshot({ path: `${CAP}/${n}-${w}.png` });
}
await p.setViewportSize({ width: 1280, height: 900 }); await p.goto(B + "/crear", { waitUntil: "networkidle" }); await p.waitForTimeout(700); if (CAP) await p.screenshot({ path: CAP + "/crear-1280.png" });
ok("sin errores de consola", !errores.length, errores.join(" | "));
await nav.close(); console.log(mal ? `${mal} fallos` : "Todo pasa"); process.exit(mal ? 1 : 0);
