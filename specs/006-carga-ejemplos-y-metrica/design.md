# Diseño: Carga, ejemplos y métrica

<!-- La spec pasó por dos rondas de auditoría. "Hallazgo N" remite a la ronda 1 (`.sdd/auditoria-spec-006-ronda1.md`; el usuario tomó 1, 2, 3, 4 y 7) y "hallazgo R2-N" a la ronda 2 (`.sdd/auditoria-spec-006-ronda2.md`; tomó 1, 3 y 4). -->

## Enfoque

- **Un solo `GET /health` por carga de página, compartido.** Hoy lo pide `ApiVersion` (el pie, en el layout) y nadie más. Ahora también lo necesita `AskPanel` (la página), y los dos están en árboles distintos. El pedido y su estado pasan a un store de módulo (`createHealthStore`), del lado del cliente, que los dos leen con `useHealth`. El primero que monta lo arranca, y los siguientes reciben el mismo estado. Al cambiar de idioma (navegación del cliente) no se vuelve a pedir.
- **La carga es un estado del store, no un cálculo de la vista:** `pending` → (2 s sin respuesta) → `waking` → `ready` o `unavailable`. Así el umbral de 2 s se prueba con Vitest y relojes falsos, y la vista solo pregunta `kind === "waking"`.
- **El estado de la respuesta sale de una función pura** (`statusPhase`), que suma la fase `waking` a las de hoy. Hoy ese cálculo está en línea en `AskPanel`.
- **Los ejemplos viven en `AskPanel`**, no en `Welcome`: un clic llama a `submit`, que es del cliente. `Welcome` sigue siendo de servidor.
- **La métrica guarda `retrieval_ms` en el estado** al llegar `done`, y se formatea con una función pura, con `Intl.NumberFormat` del idioma de la página. Para eso, `AskPanel` recibe `lang`.

**Alternativas descartadas:**
- Un contexto de React con el estado de `/health` en el layout: obliga a envolver el layout en un proveedor de cliente para un dato que un store de módulo ya comparte.
- Dos pedidos a `/health` (uno del pie y otro de la carga): duplica el pedido que despierta al servidor, y los dos estados podrían no coincidir.
- Una barra que se llena según el tiempo: inventa un progreso que no se conoce (decisión del usuario, Q8).

**Código modular, como en la 005:** un archivo por trabajo, ninguno de más de ~120 líneas, y los textos solo en los diccionarios. A `AskPanel` se le agregan unas pocas líneas; lo nuevo va en `health-status.ts`, `status.ts`, `search-time.ts`, `WakeNotice`, `ExampleQuestions` y `SearchTime`.

## Componentes afectados

```
src/
├── app/[lang]/page.tsx                      le pasa `lang` a AskPanel [T4]
├── app/globals.css                          keyframes de la barra de carga [T2]
├── lib/
│   ├── api/health-status.ts                 (nuevo) createHealthStore, HealthStatus, WAKE_DELAY_MS (+ test) [T1]
│   ├── ask/status.ts                        (nuevo) statusPhase (+ test) [T2]
│   ├── ask/search-time.ts                   (nuevo) formatSearchSeconds (+ test) [T4]
│   ├── ask/state.ts                         retrievalMs en el estado y en `done` (+ test) [T4]
│   └── i18n/dictionaries/{es,en}.ts         ask.waking y ask.wakingHint [T2], ask.examples [T3], ask.searchTime [T4]
└── components/
    ├── health/use-health.ts                 (nuevo, cliente) el store único y el hook [T1]
    ├── api-version.tsx                      lee useHealth en vez de pedir /health [T1]
    └── ask/
        ├── ask-status.tsx                   fase `waking` [T2]
        ├── wake-notice.tsx                  (nuevo) aviso de carga con barra [T2]
        ├── example-questions.tsx            (nuevo) etiqueta y tres botones [T3]
        ├── search-time.tsx                  (nuevo) la línea de la métrica [T4]
        ├── use-ask.ts                       `done` con retrievalMs [T4]
        └── ask-panel.tsx                    useHealth, statusPhase, WakeNotice [T2]; ExampleQuestions [T3]; SearchTime y prop `lang` [T4]
```

No hay dependencias nuevas. La barra es un elemento decorativo con CSS, no el `Progress` de shadcn: no lleva valor ni rol, porque el anuncio sale de la región `role="status"` de `AskPanel` (ver `WakeNotice`).

## Contratos

### Lo que manda la API (sacado de Engram y de `living-docs-rag-api`)

El implementador no tiene Engram: esto es lo que necesita del backend.

- **El servidor duerme.** La API está en el plan gratis de Render, que apaga el servicio cuando pasa un rato sin tráfico. El primer pedido lo despierta y tarda bastante más que lo normal. No está medido cuánto tarda, ni si durante el arranque Render retiene el pedido o responde con un error enseguida (ver Riesgos).
- **`GET /health`** responde `{ "status": "ok", "version": "<sha del commit>" }` en ~0,4 s con el servidor despierto. No toca la base, a propósito: el backend la deja para despertar al servidor. El tipo sale de `paths["/health"]["get"]` en `schema.d.ts`, y `fetchApiVersion` (`src/lib/api/health.ts`, de la 001) ya la pide y devuelve los 7 primeros caracteres de `version`, o `null` ante cualquier falla. No cambia.
- **El evento `done` de `/ask`** siempre trae `retrieval_ms` (entero, milisegundos de la búsqueda). Con LLM trae además `first_token_ms`, `total_ms`, `input_tokens`, `output_tokens` y `model`, que esta feature no usa. Sin LLM trae solo `retrieval_ms` y `llm_called: false`. El esquema zod de `events.ts` ya lo valida como `number`.
- **El backend responde en el idioma de la pregunta.** Los ejemplos de `/en` reciben la respuesta en inglés.

### `src/lib/api/health-status.ts` (pura, T1)

```ts
export const WAKE_DELAY_MS = 2000;

export type HealthStatus =
  | { kind: "pending" }                    // pidió /health y lleva menos de WAKE_DELAY_MS
  | { kind: "waking" }                     // lleva WAKE_DELAY_MS o más sin respuesta
  | { kind: "ready"; version: string }     // respondió con versión
  | { kind: "unavailable" };               // respondió mal, o no se pudo pedir

export type HealthStore = {
  getSnapshot(): HealthStatus;
  subscribe(listener: () => void): () => void;
  start(): void;
};

export function createHealthStore(
  load: () => Promise<string | null>,
  delayMs?: number,                        // por defecto WAKE_DELAY_MS
): HealthStore;
```

- **Estado inicial:** `pending`.
- **`start()`:** la primera vez llama a `load` y programa un temporizador de `delayMs`. Las siguientes no hacen nada: `load` se llama una sola vez por store.
- **El temporizador:** si al cumplirse el estado sigue `pending`, pasa a `waking`.
- **Cuando `load` resuelve:** con un string pasa a `ready` con esa versión. Con `null` o si rechaza, pasa a `unavailable`. En los dos casos cancela el temporizador, así que una respuesta antes de `delayMs` nunca pasa por `waking`.
- **`getSnapshot()`** devuelve el mismo objeto mientras el estado no cambie (lo exige `useSyncExternalStore`). Cada cambio avisa a todos los `listener` suscritos.

### `useHealth` (cliente, T1)

`src/components/health/use-health.ts` crea **un solo** store a nivel de módulo, con `createHealthStore(() => fetchApiVersion())`, y exporta:

```ts
export function useHealth(): HealthStatus;
```

- En el servidor y en la hidratación devuelve `{ kind: "pending" }`, para que no haya diferencias de hidratación.
- El primer componente que lo usa arranca el pedido al montar. Los demás reciben el mismo estado y no lo repiten, aunque se monten después (por ejemplo, la página nueva al cambiar de idioma).
- Cómo se suscribe al store lo decide el implementador.

### `ApiVersion` (T1)

Deja de pedir `/health` por su cuenta y lee `useHealth()`. Se ve igual que hoy: nada con `pending` y `waking`, `API: <versión>` con `ready`, y `API: <unavailableLabel>` con `unavailable`. Los tests de `e2e/api-version.spec.ts` siguen pasando sin cambios.

### `src/lib/ask/status.ts` (pura, T2)

```ts
export type StatusPhase = "waking" | "searching" | "generating";

export function statusPhase(state: AskState, visible: string, waking: boolean): StatusPhase | null;
```

1. si `!isBusy(state)` o `visible !== ""`, devuelve `null`;
2. si `state.phase === "searching"`, devuelve `waking ? "waking" : "searching"`;
3. si no, devuelve `"generating"`.

`AskPanel` la llama con `waking = health.kind === "waking"`, en lugar del cálculo en línea de hoy. El anuncio de la región `role="status"` sigue siendo `texts[fase]`.

**Cualquier evento de la respuesta gana a la carga (hallazgos 2 y R2-1):** `waking` solo importa en `searching`, es decir, antes del primer evento del stream. Si llega `sources` con `/health` todavía sin responder, el buscador ya despertó, y la fase pasa a `generating` como hoy. Lo mismo con un `delta` sin `sources` antes (el reducer lo acepta y pasa a `writing`): el estado sigue las reglas de hoy, "Generando respuesta…" mientras el texto visible esté vacío, y nada cuando hay texto. En los dos casos el store sigue en `waking`, porque el pie sigue esperando su respuesta.

### `AskStatus` (T2)

`AskStatusPhase` pasa a ser `StatusPhase`. La fase `waking` muestra `texts.waking` con el ícono `thinking` de `AiStatus`, y los segundos desde el envío, como las otras.

### `WakeNotice` (T2)

- **Lo que miran los tests:** un elemento `data-testid="wake-notice"` cuyo texto es exactamente `` `${texts.waking} ${texts.wakingHint}` ``, con un solo espacio entre las dos claves, y dentro de él la barra, con `data-testid="wake-bar"`.
- `AskPanel` lo dibuja **encima de la caja**, solo con `isIdle && health.kind === "waking"`. Al enviar una pregunta deja de estar en la portada y se va (CA-4).
- **Sin `role` propio:** como el "no encontrado" desde la T10 de la 005, el anuncio sale de la región `role="status"` que `AskPanel` ya tiene montada desde la portada. En la portada, con `waking`, esa región dice `${texts.waking} ${texts.wakingHint}`. Así se anuncia una vez, sin depender de que la región aparezca junto con el texto.
- **La barra** es decorativa (`aria-hidden`). Cómo se arma (un elemento con un pseudo-elemento, dos `div`) lo decide el implementador. Lo que se ve está en Dirección visual.

### `ExampleQuestions` (T3)

- **Props:** `texts: Dictionary["ask"]["examples"]` y `onPick: (question: string) => void`.
- **Lo que miran los tests:** un contenedor `data-testid="examples"` con la etiqueta visible (`texts.label`) y una lista cuyo nombre accesible es esa etiqueta. En la lista, un botón por pregunta, con la pregunta como nombre, en el orden del diccionario. Cómo se ve está en Dirección visual.
- **Preguntas largas (hallazgo 3):** cada botón muestra la pregunta en 1rem, alineada a la izquierda, partida en las líneas que haga falta, con 36px de alto como mínimo. Con 320px de ancho, ninguna se sale de la pantalla. El `Button` de hoy trae `whitespace-nowrap`, 32px de alto fijo y 0.875rem: en este uso eso se sobrescribe, sin cambiar `button.tsx`, que usan los demás botones.
- `AskPanel` lo dibuja **solo con `isIdle`**, debajo de `welcome` y fuera de su `ViewTransition` (`ask-brand`), para que no entre en el paso de la bienvenida al encabezado compacto. Con la primera pregunta desaparece sin animación propia.
- **`onPick`** envía la pregunta como cualquier envío: la caja se vacía, y al terminar el foco vuelve a ella. Mientras corre la respuesta, el foco no queda en `body` aunque el botón desaparezca, igual que con "Reintentar".

### `src/lib/ask/state.ts` y `useAsk` (T4)

```ts
export type AskState = {
  // …lo de la 003 a la 005…
  retrievalMs: number | null;
};

export type AskAction =
  // …
  | { type: "done"; llmCalled: boolean; retrievalMs: number };   // antes sin retrievalMs
```

- **Estado inicial y `submit`:** `retrievalMs: null`.
- **`done`:** si está ocupado, además de lo de hoy guarda `retrievalMs: action.retrievalMs`.
- **`useAsk`** despacha `{ type: "done", llmCalled: event.data.llm_called, retrievalMs: event.data.retrieval_ms }`.

### `src/lib/ask/search-time.ts` (pura, T4)

```ts
export function formatSearchSeconds(ms: number, lang: Locale): string;
```

- Devuelve los segundos redondeados a un decimal, siempre con el decimal, con el separador del idioma, y como mínimo 0,1. La tabla es el contrato:

  | `ms` | `es` | `en` |
  | --- | --- | --- |
  | 712 | `0,7` | `0.7` |
  | 750 | `0,8` | `0.8` |
  | 1000 | `1,0` | `1.0` |
  | 1500 | `1,5` | `1.5` |
  | 12345 | `12,3` | `12.3` |
  | 40 | `0,1` | `0.1` |
  | 0 | `0,1` | `0.1` |

### `SearchTime` y `AskPanel` (T4)

- **Lo que miran los tests:** un elemento `data-testid="search-time"` con el texto `fill(texts.searchTime, { seconds: formatSearchSeconds(retrievalMs, lang) })`.
- **Prop nueva de `AskPanel`: `lang: Locale`**, que `page.tsx` le pasa.
- `AskPanel` lo dibuja con `(state.phase === "complete" || state.phase === "not_found") && state.retrievalMs !== null`. Va en la columna de la respuesta, debajo de `Answer` y de `NotFoundCard`. No se dibuja mientras se escribe la respuesta (las fases ocupadas) ni en `failed`.

### Diccionarios

| Clave (tarea) | `es` | `en` |
| --- | --- | --- |
| `ask.waking` (T2) | `Preparando el buscador…` | `Getting the search ready…` |
| `ask.wakingHint` (T2) | `La primera pregunta del día puede tardar hasta un minuto.` | `The first question of the day can take up to a minute.` |
| `ask.examples.label` (T3) | `Pregunta con un clic:` | `Ask with one click:` |
| `ask.examples.questions` (T3) | `["¿Cómo declaro un parámetro de query opcional?", "¿Cómo comparto lógica entre endpoints con Depends?", "¿Cómo lanzo varios workers de Uvicorn?"]` | `["How do I declare an optional query parameter?", "How do I share logic between endpoints with Depends?", "How do I run multiple Uvicorn workers?"]` |
| `ask.searchTime` (T4) | `Búsqueda: {seconds} s` | `Search: {seconds} s` |

`questions` es un array en ese orden. `WidenStrings` conserva los arrays como tuplas de `string`.

## Dirección visual

Sigue `DESIGN.md`. Esta feature le agrega la sección "Portada: carga y ejemplos (desde la 006)", la métrica en "Pregunta y respuesta", una fila en Movimiento y una excepción al principio 4, ya escritas ahí. En resumen:

- **Los ejemplos:** debajo de la bajada, con 2rem de aire arriba. La etiqueta va en grafito a 0.875rem/1.4. Cada pregunta es un botón `link` de shadcn en su propia línea: texto en teal a 1rem, alineado a la izquierda, sin subrayado hasta el hover, con 36px de alto como mínimo y el anillo de foco de siempre. Es una lista de preguntas, no chips ni tarjetas, y sin flechas.
- **El aviso de carga:** encima de la caja, alineado con ella. Una línea en grafito a 0.875rem/1.4, y debajo una pista de 2px de alto y de todo el ancho, en el color de la regla, por la que cruza sin fin un tramo de un tercio del ancho en grafito, cada 1,4 s, con `ease-in-out`. Sin teal: no es algo que se pueda tocar. Entra con un fundido de `--duration-base` y se va con uno de `--duration-fast`. Con movimiento reducido, el tramo queda quieto al principio de la pista, y no hay fundidos.
- **La métrica:** una línea en grafito a 0.875rem/1.4, 1rem debajo de la respuesta o del bloque "no encontrado", con cifras tabulares.

**Revisado contra lo genérico:**
- La carga no es un spinner centrado ni un esqueleto de la página: es una línea de texto con una pista fina, como la de un navegador.
- Los ejemplos no son una grilla de tarjetas con íconos ("✨ Prueba esto"): son preguntas en el tono de la bienvenida.
- La métrica no es un panel de estadísticas: es una nota al pie de la respuesta.

## Seguridad

- **Sin entradas nuevas del visitante:** los ejemplos son constantes del diccionario, y pasan por el mismo `submit` que la caja.
- **`retrieval_ms`** ya lo valida zod como `number`. El JSON no puede traer `NaN` ni `Infinity`, y un valor negativo da `0,1 s` por el `Math.max`.
- **`version`** se sigue mostrando como texto, cortada a 7 caracteres, como en la 001.
- **Variables:** no hay variables nuevas ni secretos.

## Pruebas

**Reglas generales:**
- Todos los e2e de esta feature usan `test.use({ reducedMotion: "reduce" })`.
- **`/health` se simula siempre en los tests nuevos**, con los helpers de `e2e/support/health.ts`.
- **Los tests de antes que esperan "Buscando en la documentación…"** (`ask-flow.spec.ts`, `ask-errors.spec.ts` y `ask-not-found.spec.ts`) suman `mockHealth(page)` en un `test.beforeEach`, en T2 (hallazgo 4). Sin eso, su `/health` depende de que el DNS de `api.e2e.test` falle antes de los 2 s; si tarda más, verían "Preparando el buscador…" sin que haya una regresión. Los demás tests de antes no lo simulan: no miran el estado de la respuesta.
- **Con dos páginas en el DOM** (después de cambiar de idioma, Cache Components deja la anterior oculta), los `getByTestId` se filtran con `.filter({ visible: true })`: a diferencia de `getByRole`, no excluyen lo oculto.
- `/ask` se simula con los helpers de `e2e/support/ask.ts`, como en la 005.
- **Los textos de los tests son los del diccionario, exactos.**

**`e2e/support/health.ts` (nuevo, lo escribe el tester en T2):**

```ts
export const HEALTH_VERSION = "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b";
export type HealthReply = "ok" | "503" | "abort" | "invalid";   // invalid: 200 con text/plain "ok"

// Responde `GET ${API_URL}/health` enseguida. Devuelve cuántos GET llegaron.
export async function mockHealth(page: Page, reply?: HealthReply): Promise<{ count: () => number }>;

// Sostiene `GET ${API_URL}/health` hasta que el test llame a `release`.
export async function holdHealth(page: Page): Promise<{
  count: () => number;
  requested: Promise<void>;                        // se cumple cuando llega el primer GET
  release: (reply?: HealthReply) => Promise<void>;  // por defecto "ok"
}>;
```

Todas las respuestas llevan `"Access-Control-Allow-Origin": "*"`.

**El reloj en los tests de carga ("reloj pausado" en la tabla) (hallazgo R2-4):** antes de `goto`, `await page.clock.install({ time: T0 })` y `await page.clock.pauseAt(T0 + 1_000)`, con `T0` una fecha fija. Así el tiempo de la página no avanza mientras navega, hidrata o se envía una pregunta, y solo corre con `runFor`. El test espera `requested` (el temporizador de 2 s arranca junto con el pedido), comprueba el estado inicial, y recién después avanza el reloj. La documentación de Playwright advierte que una página puede trabarse si necesita temporizadores para cargar con el reloj pausado (ver Riesgos).

### Unitarias (Vitest)

| Archivo (tarea) | Qué prueba |
| --- | --- |
| `src/lib/api/health-status.test.ts` (T1) | Con `vi.useFakeTimers()` y un `load` que el test resuelve a mano: el estado inicial es `pending`; dos `start()` llaman a `load` una sola vez; a los 1999 ms sigue `pending` y a los 2000 ms pasa a `waking`; con `"6e6ba69"` pasa a `ready` con esa versión; con `null` y con un `load` que rechaza pasa a `unavailable`; una respuesta a los 500 ms da `ready` y sigue `ready` después de los 2000 ms; cada cambio avisa al `listener`, y no lo hace después de desuscribirse; `getSnapshot()` devuelve el mismo objeto dos veces seguidas sin un cambio en el medio |
| `src/lib/ask/status.test.ts` (T2) | `statusPhase`: `null` en `idle`, `complete`, `not_found` y `failed`; `null` en `writing` con texto visible; `searching` con `waking: false`; `waking` en `searching` con `waking: true`; `generating` en `generating` con `waking: true` y con `false`; `generating` en `writing` con `visible === ""`, con `waking: true` y con `false`; `null` en `writing` con texto visible y `waking: true` (hallazgo R2-1) |
| `src/lib/ask/search-time.test.ts` (T4) | Cada fila de la tabla de `formatSearchSeconds`, en `es` y en `en` |
| `src/lib/ask/state.test.ts` (T4) | **Lo existente:** el estado `initial` y los `toEqual` de estado completo suman `retrievalMs: null`, y las llamadas a `done` suman `retrievalMs`. Nuevas: `done` guarda `retrievalMs`; `submit` lo vuelve a `null`; `done` fuera de una fase ocupada no lo cambia |
| `src/components/ask/ask-panel.test.tsx` (T2) | **Lo existente (hallazgo R2-3):** suma `vi.mock("@/components/health/use-health", () => ({ useHealth: () => ({ kind: "unavailable" }) }))`, para que montar `AskPanel` nunca pida `/health`, aunque el entorno tenga `NEXT_PUBLIC_API_URL`. Nada más cambia |
| `src/components/ask/ask-panel.test.tsx` (T4) | **Lo existente:** el `render` suma `lang="es"`. Nada más cambia |

### E2E (Playwright)

**Cómo se encuentra cada elemento:**

| Elemento | Cómo se encuentra |
| --- | --- |
| Aviso de carga | `page.getByTestId("wake-notice")`, con `toHaveText` exacto: `"Preparando el buscador… La primera pregunta del día puede tardar hasta un minuto."` (en `/en`: `"Getting the search ready… The first question of the day can take up to a minute."`) |
| Barra de carga | `page.getByTestId("wake-notice").getByTestId("wake-bar")`, con `toBeVisible()` |
| Estado de la respuesta | `page.getByTestId("ask-status")`, con `toContainText("Preparando el buscador…")` o `"Buscando en la documentación…"` |
| Versión del pie | `page.getByRole("contentinfo").getByTestId("api-version")`, como en la 001 |
| Ejemplos | `page.getByTestId("examples")`. La etiqueta: `examples.getByText("Pregunta con un clic:")`. Los botones: `examples.getByRole("button")`, con `toHaveText([...])` en el orden del diccionario. Uno: `page.getByRole("button", { name: "<pregunta>" })` |
| Lista de ejemplos | `page.getByRole("list", { name: "Pregunta con un clic:" })` (en `/en`: `"Ask with one click:"`) |
| Métrica | `page.getByTestId("search-time")`, con `toHaveText` exacto |
| Caja, botón, pregunta, respuesta, bloques | Como en la 003 a la 005: `getByRole("textbox", { name: "Tu pregunta" })`, `getByRole("button", { name: "Preguntar" })`, `getByRole("heading", { level: 2, name: "<pregunta>" })`, `getByTestId("answer")`, `getByTestId("ask-not-found")`, `getByTestId("ask-error")` |
| Bienvenida | `page.getByRole("heading", { level: 1, name: "¿Qué quieres saber de FastAPI?" })` |

**Qué hace cada test:**

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`wake.spec.ts`, T2), en `/es` y `/en` | `holdHealth`, reloj pausado y `goto`. `await requested` | `wake-notice` con `toHaveCount(0)`. Después de `runFor(1_900)`: sigue con `toHaveCount(0)`. Después de `runFor(100)`: `wake-notice` con el texto exacto, `wake-bar` visible y la caja habilitada. `count()` es 1. Los ejemplos todavía no existen en T2: los prueba T3 (hallazgo 1) |
| CA-1, un solo pedido (`wake.spec.ts`, T2) | `holdHealth`, reloj pausado, `goto` en `/es`, `await requested`, `runFor(2_000)`, `release("ok")` | `api-version` con `"API: 6e6ba69"` y `count()` sigue en 1 |
| CA-1, cambio de idioma durante la carga (`wake.spec.ts`, T2) (hallazgo 7) | `holdHealth`, reloj pausado, `goto` en `/es`, `await requested`, `runFor(2_000)` con el aviso en español visible. `page.clock.resume()`: desde acá el tiempo ya no cambia nada, y así la navegación no depende del reloj. Clic en `getByRole("navigation", { name: "Idioma" }).getByRole("link", { name: "English" })` | `wake-notice` (filtrado por visible) con el texto exacto en inglés, y `count()` sigue en 1. `release("ok")`: el aviso visible desaparece, `api-version` con `"API: 6e6ba69"`, y `count()` sigue en 1 |
| CA-2 (`wake.spec.ts`, T2) | `mockHealth(page, "ok")`, reloj pausado, `goto` | Cuando `api-version` dice `"API: 6e6ba69"`, `watchForText(page, "Preparando el buscador")`, `runFor(3_000)`: `wake-notice` con `toHaveCount(0)` y `seen()` en `false` |
| CA-3 (`wake.spec.ts`, T2), una vez por respuesta | `holdHealth`, reloj pausado, `goto` en `/es`, `await requested`, `runFor(2_000)` con el aviso visible, y `release(reply)` con `"ok"`, `"503"`, `"abort"` e `"invalid"` | `wake-notice` con `toHaveCount(0)`. `api-version` con `"API: 6e6ba69"` en `"ok"` y `"API: no disponible"` en los otros tres |
| CA-4, después de los 2 s (`wake.spec.ts`, T2), en `/es` y `/en` | `holdHealth` y `mockAsk` que espera un `deferred`. Reloj pausado, `goto`, `await requested`, `runFor(2_000)` con el aviso visible. Se escribe una pregunta y se envía | `wake-notice` con `toHaveCount(0)`. `ask-status` con `"Preparando el buscador…"` (en `/en`: `"Getting the search ready…"`). `release("ok")`: `ask-status` con `"Buscando en la documentación…"` (en `/en`: `"Searching the docs…"`). Al resolver el `deferred` con `happyBody`, `answer` contiene `"Pydantic"` |
| CA-4, las fuentes llegan antes que `/health` (`wake.spec.ts`, T2) (hallazgo 2) | `holdHealth` y `streamAskByHand`. Reloj pausado, `goto` en `/es`, `await requested`, `runFor(2_000)`, y se envía una pregunta. Con `ask-status` en `"Preparando el buscador…"`, se manda `sse([["sources", sampleSources]])` sin liberar `/health` | `ask-status` con `"Generando respuesta…"`, y `count()` sigue en 1 |
| CA-4, un `delta` sin fuentes antes que `/health` (`wake.spec.ts`, T2) (hallazgo R2-1) | Igual que el anterior, pero se manda `sse([["delta", { text: "Usa Depends para eso." }]])`, sin `sources` antes, sin liberar `/health` | `answer` contiene `"Usa Depends para eso."`, `ask-status` tiene `toHaveCount(0)`, y la página no muestra `"Preparando el buscador…"` |
| CA-4, antes de los 2 s (`wake.spec.ts`, T2) | `holdHealth` y `mockAsk` con un `deferred`. Reloj pausado, `goto` en `/es`, `await requested`, y se envía una pregunta | `ask-status` con `"Buscando en la documentación…"`. Después de `runFor(2_000)`: `"Preparando el buscador…"`, y `wake-notice` con `toHaveCount(0)` |
| CA-5 (`examples.spec.ts`, T3), en `/es` y `/en` | `mockHealth(page)`, `goto` | La etiqueta visible, la lista con su nombre, y `examples.getByRole("button")` con `toHaveText` de las tres preguntas del idioma, en orden |
| CA-5, a 320px (`examples.spec.ts`, T3) (hallazgo 3) | `page.setViewportSize({ width: 320, height: 640 })`, `mockHealth(page)`, `goto` en `/es` | Cada botón de `examples` tiene un `boundingBox()` con `x >= 0`, `x + width <= 320` y `height >= 36`. `document.documentElement.scrollWidth` es como mucho 320 |
| CA-1 y CA-5, ejemplos durante la carga (`examples.spec.ts`, T3) (hallazgo 1) | `holdHealth`, reloj pausado, `goto` en `/es`, `await requested`, `runFor(2_000)` | `wake-notice` visible, y los tres botones de `examples` habilitados |
| CA-6, clic (`examples.spec.ts`, T3), en `/es` y `/en` | `mockHealth(page)` y `mockAsk(page, (r) => fulfillSse(r, happyBody))`. Clic en el segundo ejemplo | `requests` igual a `[{ question: "<el segundo ejemplo del idioma>" }]`. El `heading` de nivel 2 con esa pregunta, la caja vacía, `examples` y el `heading` de nivel 1 con `toHaveCount(0)`. `answer` contiene `"Pydantic"` |
| CA-6, teclado (`examples.spec.ts`, T3) | Igual, en `/es`. `focus()` en el primer ejemplo y `page.keyboard.press("Enter")` | Un solo POST, con la primera pregunta |
| CA-6, con texto en la caja (`examples.spec.ts`, T3) | Igual, en `/es`. Se escribe `"borrador"` en la caja y se hace clic en el tercer ejemplo | `requests` igual a `[{ question: "¿Cómo lanzo varios workers de Uvicorn?" }]`, y la caja vacía |
| CA-7, completa (`search-time.spec.ts`, T4), en `/es` y `/en` | `mockHealth`. `answerBody(sampleSources, ["Usa Depends [1]."], true, { ...DONE, retrieval_ms: 712 })` | `search-time` con `"Búsqueda: 0,7 s"` (en `/en`: `"Search: 0.7 s"`) |
| CA-7, "no encontrado" sin LLM (`search-time.spec.ts`, T4) | `answerBody([], [NO_ANSWER], true, { retrieval_ms: 1500, llm_called: false })` | `ask-not-found` visible y `search-time` con `"Búsqueda: 1,5 s"` |
| CA-7, "no encontrado" del LLM (`search-time.spec.ts`, T4) | `answerBody(sampleSources, [NO_ANSWER], true, { ...DONE, retrieval_ms: 40 })` | `ask-not-found` visible y `search-time` con `"Búsqueda: 0,1 s"` |
| CA-7, mientras se escribe (`search-time.spec.ts`, T4) | `streamAskByHand`. Se manda `sources` y un `delta` `"Usa Depends [1]."` | `answer` contiene `"Usa Depends"` y `search-time` tiene `toHaveCount(0)`. Después, `done` con `retrieval_ms: 712`: `search-time` con `"Búsqueda: 0,7 s"` |
| CA-7, con error (`search-time.spec.ts`, T4) | `fulfillError(route, 503, "unavailable")`, y aparte `sse([sources, delta "Texto parcial", ["error", { code: "unavailable", message: "x" }]])` | `ask-error` visible y `search-time` con `toHaveCount(0)` |

**Tests de antes que cambian:**
- `src/lib/ask/state.test.ts` (T4): `retrievalMs` en el estado y en `done`, como dice la tabla.
- `src/components/ask/ask-panel.test.tsx`: el mock de `useHealth` (T2, hallazgo R2-3) y `lang="es"` en el `render` (T4).
- `e2e/api-version.spec.ts`: sigue pasando sin cambios después de T1.
- `e2e/ask-flow.spec.ts`, `e2e/ask-errors.spec.ts` y `e2e/ask-not-found.spec.ts` (T2): solo suman `mockHealth(page)` en un `test.beforeEach` (hallazgo 4). Sus aserciones no cambian.

## Riesgos

- **No está verificado qué hace Render mientras arranca** (Q4). Si retiene el pedido, todo pasa como dice esta spec. Si responde con un error enseguida, el aviso se va antes de tiempo y el pie dice "no disponible" con el servidor arrancando. El usuario lo prueba con el servidor dormido después del merge; si pasa, se decide en un issue (por ejemplo, reintentar `/health`).
- **"Hasta un minuto" no está medido:** es un texto del diccionario y se ajusta después de medir.
- **El umbral de 2 s se cuenta desde que el cliente hidrata**, no desde que el navegador pidió la página. En una conexión lenta el aviso sale un poco más tarde. Se acepta: lo que importa es no mostrarlo con el servidor despierto.
- **Los e2e de antes que no miran el estado de la respuesta** siguen sin simular `/health`, y dependen de que el DNS de `api.e2e.test` falle rápido. Si tarda más de 2 s, en esos tests puede aparecer el aviso, pero no cambia nada de lo que comprueban. Los que esperan "Buscando en la documentación…" ya lo simulan desde T2 (hallazgo 4).
- **El store es de módulo:** en Vitest, un test que importe `use-health.ts` comparte el store con los demás del mismo archivo, y si el entorno define `NEXT_PUBLIC_API_URL`, haría un pedido real. Por eso `ask-panel.test.tsx` simula `useHealth` (hallazgo R2-3), y los tests del store usan `createHealthStore`, nunca el de módulo.
- **El reloj pausado antes de navegar** (hallazgo R2-4): Playwright advierte que una página puede trabarse si necesita temporizadores para cargar. La hidratación de React no los usa (su planificador va por `MessageChannel`, que el reloj no toca), así que no se espera. Si `requested` no llega con el reloj pausado, el tester avanza el reloj de a 50 ms hasta que llegue, y recién ahí cuenta los 2 s: el temporizador arranca con el pedido, así que el tiempo anterior no cuenta. Si tampoco así funciona, es una spec que no alcanza, y el orquestador se detiene.
- **El fundido de salida del aviso** necesita que el elemento siga en pantalla mientras se desvanece. Si complica `AskPanel`, el implementador puede usar el `ViewTransition` que ya usa el panel. Lo juzga el evaluador en la revisión visual.
