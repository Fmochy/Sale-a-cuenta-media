import { ALERGENOS, IDIOMAS, MARCA, COLORES, azulejo, esc } from "../publico/comun.js";
import { FILAS } from "../publico/glosario.js";

export const PRECIO = "39 €";

function marco(titulo, desc, cuerpo, { origen, ruta, indexar = true } = {}) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">${indexar ? `<link rel="canonical" href="${origen}${ruta}"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}">` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="${azulejo(...COLORES.azul)}"><link rel="stylesheet" href="/fuentes.css"><link rel="stylesheet" href="/estilo.css"></head><body>
<header class="barra"><a class="marca" href="/">${MARCA}</a><nav><a href="/platos-traducidos">Platos traducidos</a><a href="/alergenos-restaurante">Alérgenos</a><a href="/crear">Hacer mi carta</a></nav></header>
${cuerpo}<footer class="pie"><a href="/aviso-legal">Aviso legal y privacidad</a><span>Esta web no usa cookies.</span></footer></body></html>`;
}

export const inicio = (origen, venta) => marco(`${MARCA}: carta digital con QR para bares, en cinco idiomas`, "Escribe tu carta en español y publícala con QR en cinco idiomas y con filtro de alérgenos. Pago único, sin cuota mensual. Pruébala gratis antes de pagar.", `
<div class="azulejos"></div><main class="ancho">
<section class="hero"><div><h1>La carta de tu bar, en cinco idiomas y con los alérgenos claros</h1>
<p class="entra">El cliente escanea el QR, elige idioma y marca lo que no puede comer. Tú cambias un precio cuando quieras y el QR de la mesa sigue siendo el mismo.</p>
<p class="acc"><a class="boton" href="/crear">Hacer mi carta gratis</a> <a href="/c/muestra">Abrir la carta de muestra</a></p>
<p class="nota">Se prueba entera sin registrarse. Solo se paga al publicarla: ${PRECIO} una vez, sin cuota mensual.</p></div>
<div class="movil"><iframe src="/c/muestra" title="Carta de muestra: Taberna de Muestra" loading="lazy"></iframe></div></section>
<section><h2>Cómo se hace</h2><ol class="pasos"><li><b>Pega tu carta.</b> Un plato por línea con su precio. La web separa secciones, platos y precios.</li><li><b>Marca los alérgenos.</b> Plato a plato, con tus recetas delante. Hasta que no están todos revisados no se puede publicar.</li><li><b>Publica e imprime el QR.</b> Sale un cartel de mesa listo para imprimir. Los cambios se hacen con tu clave, desde el móvil.</li></ol></section>
<section><h2>Qué es gratis y qué se paga</h2><div class="tabla"><table><tr><th></th><th>Gratis</th><th>${PRECIO}, una vez</th></tr>
<tr><td>Carta en papel A4 para imprimir</td><td>Sí</td><td>Sí</td></tr><tr><td>Tabla de los 14 alérgenos para firmar</td><td>Sí</td><td>Sí</td></tr><tr><td>Carta en internet con cinco idiomas y filtro de alérgenos</td><td>Solo vista previa</td><td>Sí, dos años en línea</td></tr><tr><td>QR y cartel de mesa</td><td>No</td><td>Sí</td></tr><tr><td>Cambios en la carta publicada</td><td>No</td><td>Sin límite</td></tr></table></div>
<p class="nota">Al precio se le suma el IVA que se indica antes de pagar. Una compra sirve para un local. ${venta ? "" : "<b>La venta aún no está abierta:</b> de momento puedes usar la parte gratuita."}</p></section>
<section><h2>Preguntas</h2>
<details><summary>¿Traduce todos los platos?</summary><p>Traduce sola los ${FILAS.length} platos y secciones más habituales de <a href="/platos-traducidos">esta lista</a>. Los que no conoce los puedes escribir tú; si los dejas en blanco, salen en español. No usa traducción automática, así que no se inventa nada.</p></details>
<details><summary>¿Quién responde de los alérgenos?</summary><p>El local. La web no sabe qué lleva tu cocina, por eso no sugiere alérgenos: los marcas tú con tus recetas y las fichas de tus proveedores.</p></details>
<details><summary>¿Y si cambio la carta?</summary><p>Entras con tu clave de compra, cambias lo que sea y publicas. El QR impreso sigue valiendo. El cambio se ve en un minuto, más o menos.</p></details>
<details><summary>¿Lleva publicidad?</summary><p>No. Solo un enlace pequeño a ${MARCA} al final de la carta.</p></details></section>
<p class="acc"><a class="boton" href="/crear">Hacer mi carta gratis</a></p></main>`, { origen, ruta: "/" });

export const platos = origen => marco(`${FILAS.length - 21} platos españoles traducidos al inglés, francés, alemán e italiano`, "Cómo se dicen en una carta croquetas, gambas al ajillo, rabo de toro y otros platos españoles en inglés, francés, alemán e italiano.", `
<main class="ancho"><h1>Platos españoles traducidos para tu carta</h1><p class="entra">Lista para copiar, en inglés, francés, alemán e italiano. Los platos sin nombre equivalente van descritos, para que el cliente sepa qué pide.</p>
<div class="tabla"><table class="platos"><thead><tr>${Object.values(IDIOMAS).map(i => `<th>${i}</th>`).join("")}</tr></thead><tbody>${FILAS.map(f => `<tr>${f.map((c, i) => `<td lang="${Object.keys(IDIOMAS)[i]}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<p class="acc"><a class="boton" href="/crear">Hacer mi carta con estas traducciones</a></p></main>`, { origen, ruta: "/platos-traducidos" });

export const alergenos = origen => marco("Alérgenos en restaurantes: los 14 obligatorios y tabla para imprimir", "Los 14 alérgenos que un bar o restaurante debe declarar, en cinco idiomas, y una tabla gratis para rellenar e imprimir.", `
<main class="ancho"><h1>Los 14 alérgenos que debe declarar un bar</h1><p class="entra">Son los del anexo II del Reglamento (UE) 1169/2011. En España, el Real Decreto 126/2015 regula cómo se informa de ellos en los alimentos sin envasar, como los que sirve un bar.</p>
<div class="tabla"><table><thead><tr>${Object.values(IDIOMAS).map(i => `<th>${i}</th>`).join("")}</tr></thead><tbody>${Object.values(ALERGENOS).map(a => `<tr>${Object.keys(IDIOMAS).map(l => `<td lang="${l}">${esc(a[l])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<h2>¿Basta con decirlo de palabra?</h2><p>Se puede informar de palabra, pero la información tiene que existir también por escrito o en formato electrónico, a mano para el personal, para el cliente que la pida y para una inspección, y hay que indicar dónde se consulta.</p>
<h2>Cómo hacer la tabla</h2><p>Repasa cada plato con su receta y con las fichas de tus proveedores, incluidos caldos, salsas, rebozados y fritos. Si cambias de proveedor o de receta, revisa la tabla.</p>
<p class="acc"><a class="boton" href="/crear">Hacer mi tabla gratis</a></p>
<p class="nota">Información general, no asesoramiento legal. Textos oficiales: <a href="https://www.boe.es/buscar/act.php?id=BOE-A-2015-2293">Real Decreto 126/2015</a> y <a href="https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32011R1169">Reglamento (UE) 1169/2011</a>.</p></main>`, { origen, ruta: "/alergenos-restaurante" });

export const legal = (origen, env) => marco(`Aviso legal y privacidad | ${MARCA}`, "Aviso legal y privacidad", `<main class="ancho"><h1>Aviso legal y privacidad</h1>
<h2>Quién está detrás</h2>${env.TITULAR && env.NIF && env.DIRECCION && env.EMAIL ? `<p>${esc(env.TITULAR)}, NIF ${esc(env.NIF)}, ${esc(env.DIRECCION)}. Contacto: <a href="mailto:${esc(env.EMAIL)}">${esc(env.EMAIL)}</a></p>` : "<p>Esta web está en pruebas y todavía no vende nada. Los datos del titular se publicarán aquí antes de abrir la venta.</p>"}
<h2>Qué se guarda</h2><p>Mientras preparas la carta, los datos se quedan en tu navegador. Al publicarla se guardan en Cloudflare los datos de la carta, que son públicos porque la carta lo es, y una huella irreversible de tu clave de compra para que solo tú puedas cambiarla. No hay cookies ni herramientas de seguimiento. Como cualquier servidor, Cloudflare trata la dirección IP de las visitas para servir la página y protegerla.</p>
<h2>Pagos</h2><p>El cobro lo hace Gumroad, que trata los datos de pago según sus propias condiciones. Esta web no ve ni guarda tu tarjeta.</p>
<h2>Tus derechos</h2><p>Puedes pedir acceso, corrección o borrado de tus datos escribiendo al contacto de arriba, y reclamar ante la Agencia Española de Protección de Datos.</p>
<h2>Qué se compra</h2><p>La publicación de la carta de un local durante dos años desde la compra, con cambios sin límite. El local es responsable del contenido de su carta, incluidos precios y alérgenos.</p></main>`, { origen, ruta: "/aviso-legal", indexar: false });

export const noEsta = () => marco(`No encontrada | ${MARCA}`, "Página no encontrada", `<main class="ancho"><h1>Aquí no hay ninguna carta</h1><p>Revisa la dirección o vuelve a escanear el QR. Si la carta se acaba de publicar, espera un minuto y recarga.</p></main>`, { indexar: false });
