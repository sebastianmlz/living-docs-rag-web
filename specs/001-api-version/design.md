# Diseño: Versión de la API en el pie

## Enfoque

Un componente cliente en el pie del layout raíz pide `GET /health` desde el navegador una sola vez, al montarse, y muestra los primeros 7 caracteres de `version` o `API: no disponible`. La petición tiene que salir del navegador por tres razones: `AGENTS.md` lo exige (CORS directo, sin route handlers), los e2e solo interceptan peticiones del navegador, y con `cacheComponents` una petición en el servidor quedaría congelada en el build.

Alternativa descartada: pedirla en un Server Component. Mostraría la versión del momento del build, no la desplegada, y `page.route` no podría simularla.

## Componentes afectados

- `src/lib/api/health.ts` (nuevo): `fetchApiVersion`, sin estado de React.
- `src/components/api-version.tsx` (nuevo): componente cliente `ApiVersion`.
- `src/app/layout.tsx`: agrega el `<footer>` con `<ApiVersion />`.
- `e2e/api-version.spec.ts` (nuevo, lo escribe el tester).

No se tocan `page.tsx`, `metadata` ni el `lang` del `<html>`.

## Contratos

### `GET /health` (lo que hay que saber del backend)

- Responde `200` con `{"status": "ok", "version": "<sha>"}`. No toca la base, así que es barata.
- En producción, `version` es el SHA **completo** (40 caracteres) del commit desplegado. En local vale `"dev"`. No es semver.
- En `openapi.json` el cuerpo está declarado como `{ [key: string]: string }`: `version` no figura como campo y no está garantizado. Por eso se valida al recibirlo.
- Render (plan gratis) puede tardar ~50 s en responder si el servidor estaba dormido. No hay timeout propio: el pie espera lo que tarde.
- La URL base es `process.env.NEXT_PUBLIC_API_URL`, sin barra final. La petición es `${NEXT_PUBLIC_API_URL}/health`.

### Tipos

- El tipo del cuerpo sale de `src/lib/api/schema.d.ts`, nunca a mano: `paths["/health"]["get"]["responses"][200]["content"]["application/json"]`.
- Como ese tipo dice que todo es `string`, el valor de `res.json()` se trata como `unknown` y se valida en tiempo de ejecución: objeto no nulo, con `version` de tipo `string` y no vacío. No se usa zod, que en este repo queda para los eventos SSE de `/ask`.

### `fetchApiVersion(signal?: AbortSignal): Promise<string | null>`

- Devuelve `version.slice(0, 7)`. Si `version` tiene 7 caracteres o menos (por ejemplo `"dev"`), queda tal cual.
- Devuelve `null`, y nunca lanza, en estos casos: respuesta no 2xx (`!res.ok`), error de red o CORS, petición abortada, cuerpo que no es JSON, o `version` ausente, vacía o que no es string.

### `ApiVersion` (`"use client"`)

Tiene tres estados:

| Estado | Qué se renderiza |
| --- | --- |
| Cargando (inicial) | `null`: no se renderiza nada, tampoco el elemento con `data-testid`. |
| Éxito | `<p data-testid="api-version">` con el punto verde y el texto `API: <versión corta>`. |
| Error | El mismo `<p data-testid="api-version">`, con el punto rojo y el texto `API: no disponible`. |

- **El `<p>`:** clases `flex items-center gap-2 text-sm text-muted-foreground`. El texto queda atenuado también en el error.
- **El punto:** un `<span aria-hidden="true">` vacío, primer hijo del `<p>`, con `size-2 shrink-0 rounded-full` más `bg-emerald-500` (éxito) o `bg-destructive` (error). No lleva texto, así el texto del `<p>` es exactamente `API: …`.
- **Sin `aria-live`.**
- **La petición:** se hace en un `useEffect` con dependencias `[]` y un `AbortController`. La limpieza llama a `abort()`. Antes de `setState`, si `signal.aborted`, no se actualiza: en desarrollo, `StrictMode` monta dos veces y la primera petición abortada no debe dejar `no disponible`.
- **Reintentos:** ninguno, ni polling. Una petición por carga de página.
- **El `setState`:** va en el `.then` de la promesa, nunca sincrónico en el cuerpo del efecto (la regla `react-hooks/set-state-in-effect` de ESLint lo marca).

### `<footer>` en `layout.tsx`

- Es hijo directo de `<body>` y va después de `{children}`. Así tiene el rol implícito `contentinfo`; no lo pongas dentro de `<main>` ni de `<section>`.
- Clases sugeridas: `border-t px-6 py-3`. Su único contenido es `<ApiVersion />`.
- El `<body>` ya es `flex flex-col min-h-full` y la página usa `flex-1`, así que el pie queda abajo sin más cambios.

## Seguridad

- La versión se muestra como texto de React (escapado), nunca como HTML.
- Se muestran 7 caracteres como máximo, así que un valor raro no rompe el diseño.
- Sin secretos: `NEXT_PUBLIC_API_URL` es pública. La petición no lleva headers propios ni credenciales: es un GET simple, sin preflight.

## Pruebas

Solo e2e (Playwright), en `e2e/api-version.spec.ts`. Sin tests unitarios en esta feature. `API_URL` se importa de `e2e/support/api.ts`. En cada test, la ruta se registra **antes** de `page.goto("/")`.

| Elemento | Cómo se encuentra |
| --- | --- |
| Pie | `page.getByRole("contentinfo")` |
| Versión de la API | `page.getByRole("contentinfo").getByTestId("api-version")` |

Aserción: `await expect(version).toHaveText("…")`, que compara el texto completo, normalizando espacios.

| Test | Ruta simulada con `page.route(`${API_URL}/health`, …)` | Respuesta | Texto esperado |
| --- | --- | --- | --- |
| CA-1 | `GET /health` | `route.fulfill({ status: 200, json: { status: "ok", version: "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b" }, headers: { "Access-Control-Allow-Origin": "*" } })` | `API: 6e6ba69` |
| CA-2 (503) | `GET /health` | `route.fulfill({ status: 503, contentType: "text/plain", body: "Service Unavailable", headers: { "Access-Control-Allow-Origin": "*" } })` | `API: no disponible` |
| CA-2 (red) | `GET /health` | `route.abort()` | `API: no disponible` |
| CA-2 (no JSON) | `GET /health` | `route.fulfill({ status: 200, contentType: "text/plain", body: "ok", headers: { "Access-Control-Allow-Origin": "*" } })` | `API: no disponible` |
| CA-2 (sin version) | `GET /health` | `route.fulfill({ status: 200, json: { status: "ok" }, headers: { "Access-Control-Allow-Origin": "*" } })` | `API: no disponible` |

- **CA-2:** es un solo test parametrizado, con un `test(...)` por fila generado desde un array.
- **El header `Access-Control-Allow-Origin`:** la página (`localhost:3100`) y la API (`api.e2e.test`) son de orígenes distintos. Playwright lo agrega solo al hacer `fulfill`, pero se pone explícito para no depender de eso.
- **Rutas sin simular:** no hay otras. Si alguna petición escapara, `api.e2e.test` no existe y fallaría sola.

## Riesgos

- **CORS en producción:** el backend permite `http://localhost:3000` por defecto, pero todavía no el dominio de Vercel (`CORS_ORIGINS` y `CORS_ORIGIN_REGEX` están pendientes en Render). Hasta configurarlo, el pie en producción va a mostrar `API: no disponible`. No afecta los tests; se resuelve en el backend, fuera de esta feature.
- **Doble petición en desarrollo** (`StrictMode`): la cubren el `AbortController` y el chequeo de `signal.aborted`. El build de producción, que es el que usan los e2e, hace una sola.
- **Que se pruebe el estado de carga por accidente:** como en ese estado no se renderiza el `data-testid`, `toHaveText` espera hasta que aparezca el resultado. No hay carrera.
