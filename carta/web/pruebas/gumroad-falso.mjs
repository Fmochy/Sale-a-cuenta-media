// Imita la comprobación de claves de Gumroad para probar en local. No se despliega.
import http from "node:http";
const base = { "AAAAAAAA-AAAAAAAA-AAAAAAAA-AAAAAAAA": {}, "BBBBBBBB-BBBBBBBB-BBBBBBBB-BBBBBBBB": {}, "DEDEDEDE-DEDEDEDE-DEDEDEDE-DEDEDEDE": { refunded: true } };
http.createServer((q, r) => {
  let t = ""; q.on("data", x => t += x).on("end", () => {
    const f = new URLSearchParams(t), k = f.get("license_key");
    if (k?.startsWith("CAIDA")) { r.writeHead(500); return r.end("<html>"); }
    const ok = q.method === "POST" && q.url === "/v2/licenses/verify" && f.get("product_id") === "prod" && Object.hasOwn(base, k);
    r.writeHead(ok ? 200 : 404, { "content-type": "application/json" }); r.end(JSON.stringify(ok ? { success: true, uses: 0, purchase: { refunded: false, disputed: false, ...base[k] } } : { success: false, message: "That license does not exist for the provided product." }));
  });
}).listen(9999, () => console.log("Gumroad falso en 9999"));
