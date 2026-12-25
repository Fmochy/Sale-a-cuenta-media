# Carta en Cinco

Web de autoservicio: el bar pega su carta, marca los alérgenos, compra una clave en Gumroad y publica con QR.
Funciona en Cloudflare Workers, con las cartas guardadas en Workers KV.

- `src/worker.js`: rutas, comprobación de la clave con Gumroad, guardado y lectura de cartas.
- `src/paginas.js`: portada, platos traducidos, guía de alérgenos y aviso legal. El precio visible está aquí (`PRECIO`) y en `publico/crear.js`; el que se cobra es el de Gumroad.
- `publico/comun.js`: qué es una carta válida. Lo usan el editor y el servidor.
- `publico/plantilla.txt`: la carta que ve el cliente. `publico/imprimir.js`: A4, tabla de alérgenos y cartel de mesa.

## Puesta en marcha

1. Gumroad: producto de 39 € con la opción de generar una clave de licencia por venta.
2. Cloudflare: Workers, importar este repositorio, directorio raíz `carta/web`, nombre `carta-en-cinco`, orden de despliegue `npx wrangler deploy`. El almacén KV se crea solo.
3. Variables del Worker en el panel de Cloudflare: `GUMROAD_URL`, `GUMROAD_PRODUCT_ID`, `TITULAR`, `NIF`, `DIRECCION`, `EMAIL`. No van en el repositorio, que es público. Mientras falte alguna, la venta sigue cerrada.
4. Comprobar con una compra de prueba del propio vendedor que la clave publica una carta.

## Probar en local

    npm install
    node pruebas/gumroad-falso.mjs &
    npx wrangler dev --var GUMROAD_API:http://127.0.0.1:9999 GUMROAD_URL:https://ejemplo.test GUMROAD_PRODUCT_ID:prod TITULAR:Prueba NIF:0 DIRECCION:Calle EMAIL:a@example.com
    npm test

## Límites conocidos

- Los dos años en línea se prometen en la web, pero no hay caducidad automática.
- Una devolución impide volver a publicar con esa clave, pero no retira la carta ya publicada.
- KV puede tardar cerca de un minuto en enseñar un cambio.
