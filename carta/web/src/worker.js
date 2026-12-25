import { limpiar, pagina } from "../publico/comun.js";
import muestra from "./muestra.json";
import { inicio, platos, alergenos, legal, noEsta } from "./paginas.js";

const SEGURO = { "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
const html = (h, status = 200, extra = {}) => new Response(h, { status, headers: { "content-type": "text/html; charset=utf-8", ...SEGURO, ...extra } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SEGURO } });
class Aviso extends Error { constructor(m, status) { super(m); this.status = status; } }

/** Solo se vende cuando están el producto y los datos legales del vendedor. */
export const enVenta = env => ["GUMROAD_URL", "GUMROAD_PRODUCT_ID", "TITULAR", "NIF", "DIRECCION", "EMAIL"].every(k => env[k]);

async function huella(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

async function comprobar(licencia, env) {
  if (!enVenta(env)) throw new Aviso("La venta todavía no está abierta.", 503);
  if (typeof licencia !== "string" || !/^[A-Za-z0-9-]{16,64}$/.test(licencia.trim())) throw new Aviso("Esa clave no tiene el formato correcto. Cópiala entera del correo de compra.", 400);
  let r, d;
  try {
    r = await fetch((env.GUMROAD_API || "https://api.gumroad.com") + "/v2/licenses/verify", {
      method: "POST", body: new URLSearchParams({ product_id: env.GUMROAD_PRODUCT_ID, license_key: licencia.trim(), increment_uses_count: "false" }),
    });
    d = await r.json();
  } catch { throw new Aviso("No hemos podido comprobar la clave ahora mismo. Tu carta sigue guardada en este navegador: prueba en unos minutos.", 502); }
  if (r.status >= 500) throw new Aviso("No hemos podido comprobar la clave ahora mismo. Prueba en unos minutos.", 502);
  if (!d?.success) throw new Aviso("No encontramos esa clave. Cópiala entera del correo de compra.", 403);
  const c = d.purchase ?? {};
  if (c.refunded || c.chargebacked || (c.disputed && !c.dispute_won)) throw new Aviso("Esa compra está devuelta o en disputa, así que la clave ya no sirve.", 403);
  return "lic:" + await huella(licencia.trim().toUpperCase());
}

async function cuerpo(req) {
  const t = await req.text();
  if (t.length > 400_000) throw new Aviso("La carta es demasiado grande.", 413);
  try { return JSON.parse(t); } catch { throw new Aviso("Petición no válida.", 400); }
}

async function nuevoId(nombre, env) {
  const base = nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "carta";
  for (;;) {
    const id = `${base}-${[...crypto.getRandomValues(new Uint8Array(5))].map(x => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("")}`;
    if (!await env.CARTAS.get("carta:" + id)) return id;
  }
}

async function publicar(req, env, origen) {
  const { licencia, carta } = await cuerpo(req);
  const v = limpiar(carta);
  if (v.fallos.length) return json({ error: "Falta algo por completar.", fallos: v.fallos }, 422);
  const lic = await comprobar(licencia, env);
  let id = await env.CARTAS.get(lic);
  const nueva = !id;
  id ??= await nuevoId(v.carta.nombre, env);
  await env.CARTAS.put("carta:" + id, JSON.stringify(v.carta));
  if (nueva) await env.CARTAS.put(lic, id);
  return json({ url: `${origen}/c/${id}`, nueva });
}

async function cargar(req, env, origen) {
  const lic = await comprobar((await cuerpo(req)).licencia, env);
  const id = await env.CARTAS.get(lic);
  const carta = id && await env.CARTAS.get("carta:" + id, "json");
  if (!carta) throw new Aviso("La clave es buena, pero aún no has publicado ninguna carta con ella.", 404);
  return json({ url: `${origen}/c/${id}`, carta });
}

async function verCarta(id, env, url) {
  const ejemplo = id === "muestra";
  const c = ejemplo ? muestra : /^[a-z0-9-]{3,40}$/.test(id) ? await env.CARTAS.get("carta:" + id, "json") : null;
  if (!c) return html(noEsta(), 404);
  const p = await (await env.ASSETS.fetch(new URL("/plantilla.txt", url))).text();
  return html(pagina(p, c, { ejemplo }), 200, {
    "cache-control": "public, max-age=30",
    "content-security-policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; font-src 'self'; img-src data:; base-uri 'none'; form-action 'none'",
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), ruta = url.pathname.replace(/(.)\/$/, "$1"), origen = url.origin;
    try {
      if (ruta.startsWith("/api/")) {
        if (ruta === "/api/estado") return json({ enVenta: enVenta(env), comprar: enVenta(env) ? env.GUMROAD_URL : null });
        if (req.method !== "POST") throw new Aviso("Método no permitido.", 405);
        if (ruta === "/api/publicar") return await publicar(req, env, origen);
        if (ruta === "/api/cargar") return await cargar(req, env, origen);
        throw new Aviso("No existe.", 404);
      }
      if (ruta.startsWith("/c/")) return await verCarta(ruta.slice(3), env, url);
      if (ruta === "/") return html(inicio(origen, enVenta(env)));
      if (ruta === "/platos-traducidos") return html(platos(origen));
      if (ruta === "/alergenos-restaurante") return html(alergenos(origen));
      if (ruta === "/aviso-legal") return html(legal(origen, env));
      if (ruta === "/robots.txt") return new Response(`User-agent: *\nDisallow: /api/\nSitemap: ${origen}/sitemap.xml\n`);
      if (ruta === "/sitemap.xml") return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/crear", "/platos-traducidos", "/alergenos-restaurante"].map(r => `<url><loc>${origen}${r}</loc></url>`).join("")}</urlset>`, { headers: { "content-type": "application/xml" } });
      return html(noEsta(), 404);
    } catch (e) {
      if (e instanceof Aviso) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Ha fallado algo por nuestra parte. Prueba otra vez en unos minutos." }, 500);
    }
  },
};
