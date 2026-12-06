// Baja openapi.json de la API y lo guarda en openapi/. Los tipos se generan desde esa copia
// (`pnpm openapi:types`), así el CI no depende de que Render esté despierto.
//
// Uso: pnpm openapi:pull                      → API de producción
//      API_URL=http://127.0.0.1:8000 pnpm openapi:pull → backend local
import { writeFile } from "node:fs/promises";

const base = process.env.API_URL ?? "https://living-docs-rag-api.onrender.com";

// Render free se duerme: el primer pedido puede tardar cerca de un minuto en despertarlo.
const res = await fetch(`${base}/openapi.json`, { signal: AbortSignal.timeout(90_000) });
if (!res.ok) {
  throw new Error(`GET ${base}/openapi.json respondió ${res.status}`);
}

const spec = await res.json();
await writeFile(
  new URL("../openapi/openapi.json", import.meta.url),
  `${JSON.stringify(spec, null, 2)}\n`,
);
console.log(`openapi/openapi.json actualizado desde ${base} (versión ${spec.info?.version})`);
