# Diseño: Fuentes al final y ejemplos instantáneos

<!-- "Hallazgo N" remite a la auditoría de la spec (`.sdd/auditoria-spec-007-ronda1.md`). El usuario tomó del 1 al 6 y descartó el 7 y el 8. -->

## Enfoque

- **Qué fuentes se ven lo decide una función pura** (`shownSources`), a partir del estado. El reducer sigue guardando `sources` apenas llegan: hacen falta para reconocer las citas mientras se escribe.
- **Los ejemplos guardados son archivos estáticos** (`public/examples/{es,en}.json`), que la página pide a su propio dominio (Vercel), no a Render. Por eso salen aunque la API esté dormida.
- **Los archivos nacen con las preguntas y `answer: null`.** Un ejemplo sin respuesta va a la API, como hoy. Así toda la feature se construye, se prueba y se mergea sin gastar cuota, y las respuestas se agregan después con el script, sin tocar código.
- **Una respuesta guardada entra por el mismo estado que una en vivo** (`submit` y enseguida `saved`), así que la pantalla, las citas y las fuentes son las mismas.
- **El script usa los módulos de la app, no copias** (hallazgos 1, 2 y 5): pregunta con `streamAsk`, que ya valida cada evento, y decide qué guardar con la misma función que usa la página. Así no puede guardar algo que después falle en el CI. Para eso es TypeScript y corre con `tsx`, que entiende el alias `@/` y los imports sin extensión; Node solo, no.

**Alternativas descartadas:**
- Importar los JSON en el bundle: los tests dependerían del contenido real, y la portada cargaría las respuestas aunque nadie las pida.
- Simular el streaming de un ejemplo: finge una espera que no existe.
- Generar los ejemplos en el build: cada deploy gastaría 6 de las 20 respuestas diarias.

## Componentes afectados

```
public/examples/{es,en}.json                 (nuevos) preguntas y respuestas guardadas [T5]
scripts/pull-examples.ts                     (nuevo) la CLI: archivos, argumentos y mensajes [T7]
src/
├── app/globals.css                          entrada en cascada [T3]
├── lib/
│   ├── api/health.ts, health-status.ts      sin versión [T1]
│   ├── ask/events.ts                        exporta los esquemas de `sources` y `done` [T5]
│   ├── ask/state.ts                         shownSources [T2, T4]; acción `saved` y `savedAt` [T6]
│   ├── ask/saved-examples.ts                (nuevo) parseSavedExamples [T5]; loadSavedExamples [T6]
│   ├── ask/saved-answer-check.ts            (nuevo) savedAnswerProblem, para la página, el test y el script [T5]
│   ├── ask/capture-examples.ts              (nuevo) la lógica del script, sin red ni disco propios [T7]
│   ├── ask/saved-date.ts                    (nuevo) formatSavedDate [T6]
│   └── i18n/dictionaries/{es,en}.ts         sin footer.apiUnavailable [T1]; sin notFound.hintReviewed ni sourcesTitle [T4]; ask.savedAnswer [T6]
└── components/
    ├── api-version.tsx                      se borra [T1]
    ├── layout/site-footer.tsx               solo la aclaración [T1]
    ├── health/use-health.ts                 [T1]
    └── ask/
        ├── ask-panel.tsx                    [T2, T3, T4, T6]
        ├── citation.tsx, citations-context.tsx   citas inactivas [T2]
        ├── source-list.tsx, use-cited-ids.ts     cascada [T3]
        ├── not-found-card.tsx               [T4]
        ├── saved-note.tsx                   (nuevo) la marca del ejemplo [T6]
        └── use-ask.ts                       enviar un ejemplo [T6]
```

Una dependencia nueva, solo de desarrollo: `tsx` (T7), con `pnpm add -D tsx`. Trae `esbuild`, que tiene un script de instalación: en `pnpm-workspace.yaml` va en `allowBuilds` como `false`, igual que los otros dos. No llega al navegador.

## Contratos

### Lo que necesitas saber del backend

- **Orden de `/ask`:** `sources`, varios `delta` y `done`. `done` puede llegar cuando al texto todavía le falta revelarse: `useReveal` lo muestra a su ritmo, y la fase pasa a `complete` recién cuando lo alcanzó.
- **Límites:** 20 respuestas por día y 5 por minuto del modelo, para todo el proyecto. Además, por defecto, 5 preguntas por día por visitante (`ask_daily_limit`): la sexta da 429. Los errores 503 y los timeouts también gastan cuota: por eso el script no reintenta.
- **"No encontrado":** la frase fija `NO_ANSWER`, en español también para preguntas en inglés. La reconoce `isNoAnswer` (`src/lib/ask/no-answer.ts`).
- **Ningún agente corre `pnpm examples:pull` contra producción.** Para probar la CLI, usa un servidor falso local con `API_URL` y otra carpeta con `EXAMPLES_DIR`.

### `/health` sin versión (T1)

```ts
// src/lib/api/health.ts (reemplaza a fetchApiVersion)
export async function checkHealth(): Promise<boolean>;   // true si respondió 2xx; false ante cualquier falla. No lee el cuerpo

// src/lib/api/health-status.ts
export type HealthStatus = { kind: "pending" } | { kind: "waking" } | { kind: "ready" } | { kind: "unavailable" };
export function createHealthStore(load: () => Promise<boolean>, delayMs?: number): HealthStore;
```

`true` da `ready`; `false` o un rechazo dan `unavailable`. Lo demás del store no cambia.

### `shownSources` (pura, `src/lib/ask/state.ts`, T2 y T4)

```ts
export function shownSources(state: AskState): AskSource[];
```

| Estado | Devuelve |
| --- | --- |
| `complete` | `state.sources`, o `[]` si es `null` |
| `failed` con `visibleText(state) !== ""` | lo mismo |
| `failed` sin texto visible | `[]` |
| `idle`, `searching`, `generating`, `writing` (también con `doneReceived`) | `[]` |
| `not_found` | hasta T4, `state.sources`; desde T4, `[]` |

`AskPanel` muestra la lista solo si `shownSources` no está vacía **y el texto ya está en pantalla**: si el Markdown todavía carga, espera, como la métrica de la 006.

### Citas inactivas (T2)

- La cita está **activa** solo cuando la lista de fuentes está en pantalla.
- Inactiva: conserva `data-testid="citation"`, `data-source-id`, `data-occurrence`, el número y el mismo tamaño. No tiene rol de botón, no se enfoca, no marca y no abre el tooltip.
- Al activarse, su caja no cambia de posición ni de tamaño, y no repite el fundido de las palabras (`.word`): montar un elemento nuevo lo repetiría.
- El `ResizeObserver` de `CitationsProvider` existía para los deltas que llegaban después de un clic. Ese caso ya no existe: se quita.

### Entrada en cascada (`SourceList`, T3)

- **La animación va en el elemento `source-<id>`:** fundido de `--duration-base`, con `animation-delay` de `índice × 120ms` (0, 120, 240…). El título y la regla de arriba entran con la primera.
- Las fuentes están en el DOM desde el principio: la cascada es solo visual.
- **La lista espera a saber qué fuentes están citadas** (`useCitedIds`), para que ninguna cambie de color después de entrar. Con una falla no se calcula y no se espera. Si el cálculo no se puede cargar, las fuentes aparecen igual, sin atenuar.
- Con movimiento reducido, `animation-name` es `none`.

### "No encontrado" (T4)

`notFoundCopy` usa siempre `texts.hint`. La cuenta de secciones sale de `state.sources`, no de `shownSources`. Se borran `notFound.hintReviewed` y `notFound.sourcesTitle` de los dos diccionarios.

### Archivos de ejemplos (T5)

```json
{
  "examples": [
    {
      "question": "¿Cómo declaro un parámetro de query opcional?",
      "answer": {
        "savedAt": "2026-12-17",
        "sources": [{ "id": 1, "section": "…", "url": "…", "path": "…" }],
        "text": "Para declararlo… [1]",
        "done": { "retrieval_ms": 712, "llm_called": true, "model": "…" }
      }
    },
    { "question": "…", "answer": null }
  ]
}
```

En T5 se crean con las tres preguntas de cada diccionario, en orden, y `answer: null` en todas.

```ts
// src/lib/ask/saved-examples.ts
export type SavedAnswer = {
  savedAt: string;                 // "AAAA-MM-DD"
  sources: AskSource[];
  text: string;                    // no vacío
  done: /* el tipo de los datos de `done` */;
};
export type SavedExample = { question: string; answer: SavedAnswer | null };

export function parseSavedExamples(data: unknown): SavedExample[];                              // T5. Lanza si no cumple el formato
export function loadSavedExamples(lang: Locale): Promise<ReadonlyMap<string, SavedAnswer>>;     // T6. Solo las respuestas que se pueden mostrar; nunca rechaza

// src/lib/ask/saved-answer-check.ts (T5)
export type SavedAnswerProblem = "not_found" | "no_citations";
export function savedAnswerProblem(answer: Pick<SavedAnswer, "text" | "sources" | "done">): SavedAnswerProblem | null;
```

- `sources` y `done` se validan con los esquemas de `events.ts`, que ahora se exportan: no se escriben de nuevo.
- **`savedAnswerProblem` es la única regla de qué respuesta sirve** (hallazgos 1 y 4). `"not_found"`: `llm_called: false`, o `isNoAnswer(text)`. `"no_citations"`: `citedIds` no encuentra ninguna cita a sus fuentes. Al usar `citedIds`, un `[1]` dentro de código o de un link no cuenta, igual que en pantalla. La usan el test de los archivos (T5), la página (T6) y el script (T7).
- **`loadSavedExamples`** pide `/examples/<lang>.json`. Ante una falla de red, HTTP, JSON o formato devuelve un mapa vacío. Una respuesta con un problema queda afuera ella sola, y las demás siguen.
- `saved-answer-check.ts` trae el procesador de Markdown: `loadSavedExamples` lo importa en diferido, para no sumarlo a la carga inicial de la portada. Si ese import falla, también da un mapa vacío.

### El script (T7)

```ts
// src/lib/ask/capture-examples.ts
export type CaptureResult = {
  saved: string[];                                                  // preguntas
  skipped: string[];
  rejected: { question: string; reason: SavedAnswerProblem }[];
  stopped: { question: string; error: unknown } | null;
};

export function captureExamples(options: {
  examples: readonly SavedExample[];
  ask: (question: string) => AsyncIterable<AskStreamEvent>;         // en la CLI, streamAsk
  wait: (ms: number) => Promise<void>;
  save: (index: number, answer: SavedAnswer) => Promise<void>;
  now: () => Date;                                                  // al llegar cada respuesta; savedAt es su fecha local
}): Promise<CaptureResult>;
```

- **`skipped`:** los que ya tienen respuesta. No se piden ni suman espera.
- **`wait(15_000)`** entre dos pedidos; nunca antes del primero ni después del último.
- **`save`** se llama, y se espera, apenas llega cada respuesta válida. `text` es la unión de los `delta`.
- **`rejected`**, y sigue con el próximo: lo que diga `savedAnswerProblem`.
- **`stopped`**, y no pide nada más: `ask` lanzó, o terminó sin `sources` o sin `done`. `streamAsk` ya lanza `AskFailure` ante una falla de red o HTTP, un evento `error`, un evento con JSON inválido o que no cumple su esquema, y un stream cortado (hallazgo 2).

**La CLI** (`pnpm examples:pull`, que corre `tsx scripts/pull-examples.ts`):
- Recorre `es` y después `en` como una sola lista, para que la espera también valga entre los dos.
- `API_URL` como en `pull-openapi.mjs` (por defecto, producción). `streamAsk` lee la URL de `NEXT_PUBLIC_API_URL` en cada llamada: la CLI se la asigna a su propio proceso. `EXAMPLES_DIR`, por defecto `public/examples`.
- Lee los archivos con `parseSavedExamples`.
- `--reset` pone `answer: null` en todos antes de empezar. Si la corrida se corta, la siguiente va **sin** `--reset`, para pedir solo lo que falta.
- Al final dice cuántas guardó, cuáles faltan y por qué. Sale con código 1 si falta alguna. Con un 429, aclara que se sigue al día siguiente.

### Estado y envío de un ejemplo (T6)

```ts
// AskState suma:
savedAt: string | null;            // null en el inicial y en submit
// AskAction suma:
| { type: "saved"; answer: SavedAnswer; now: number }
```

- **`saved`** solo vale en `searching`; en otra fase devuelve el mismo estado. Pasa directo a `complete`, con `text`, `sources` y `savedAt` de la respuesta, `doneReceived: true` y `finishedAt: now`. `retrievalMs` sigue en `null`.
- **La página pide los ejemplos de su idioma después de hidratar**, sin esperar el clic.
- **Clic con la respuesta ya cargada:** la pantalla pasa de la portada a la respuesta sin mostrar "Buscando en la documentación…".
- **Clic con el archivo cargando:** el estado dice "Buscando en la documentación…" hasta que llega, **también si `/health` lleva más de 2 s sin responder** (hallazgo 3): todavía no se sabe si hará falta el buscador. Después sale la guardada. Si no hay, se hace el `POST /ask`, y desde ahí vale la regla de la 006: con `/health` pendiente, el estado pasa a "Preparando el buscador…".
- **El envío queda libre al mostrar una guardada** (hallazgo 6): `useAsk` bloquea los envíos con `inFlightRef` hasta `revealed` o una falla, y `saved` no pasa por ninguno de los dos. Mientras se espera el archivo sigue bloqueado, como en cualquier envío.
- El texto guardado se muestra entero de una vez, también sin movimiento reducido.
- La caja (`Composer`) y "Reintentar" van siempre a la API.

### `SavedNote` y `formatSavedDate` (T6)

```ts
// src/lib/ask/saved-date.ts
export function formatSavedDate(savedAt: string, lang: Locale): string;
```

| `savedAt` | `es` | `en` |
| --- | --- | --- |
| `2026-12-17` | `17 de diciembre de 2026` | `December 17, 2026` |
| `2027-01-01` | `1 de enero de 2027` | `January 1, 2027` |

La fecha no cambia con la zona horaria del visitante.

- `data-testid="saved-note"`, con el texto `fill(texts.savedAnswer, { date })`. Va en el lugar de `SearchTime` y con su misma condición: el texto ya está en pantalla.
- La región `role="status"` de `AskPanel` dice el mismo texto, porque acá no sale el aviso que anuncia el final de una respuesta.

### Diccionarios

| Clave (tarea) | `es` | `en` |
| --- | --- | --- |
| `ask.savedAnswer` (T6) | `Respuesta guardada el {date}` | `Saved answer from {date}` |

Se borran `footer.apiUnavailable` (T1), y `ask.notFound.hintReviewed` y `ask.notFound.sourcesTitle` (T4).

## Dirección visual

Sigue `DESIGN.md`, que ya tiene los cambios de esta feature:
- **Pie:** solo la aclaración, alineada a la izquierda con el nombre del sitio.
- **Fuentes:** entran al terminar la respuesta, de a una, como una enumeración. Es la única cascada además de la del idioma, y responde a una acción: la pregunta.
- **Cita inactiva:** la misma pastilla, con el número en grafito en vez de teal, porque el teal marca lo que se puede tocar. Al activarse pasa a teal en `--duration-fast`.
- **Marca del ejemplo:** la misma línea que la métrica (grafito, 0.875rem/1.4, 1rem más abajo). Sin ícono ni etiqueta.

## Seguridad

- **El texto guardado también viene de un LLM:** pasa por el mismo `react-markdown`, sin HTML crudo, y sus links por `safeUrl`.
- El script no usa claves: llama a la API pública. No lee `.env*`.
- Sin variables ni secretos nuevos.

## Pruebas

**Reglas generales:**
- `test.use({ reducedMotion: "reduce" })`, salvo donde la tabla diga "con movimiento".
- `/ask` y `/health` se simulan con los helpers de `e2e/support/`. Los textos son los del diccionario, exactos.
- **Desde T6, todo test que haga clic en un ejemplo simula `/examples/<lang>.json`.** Ninguno depende del contenido de `public/examples/`: cuando se guarden las respuestas reales, no puede romperse nada.
- **"Desde el primer momento"** en la tabla: un `MutationObserver` instalado antes de preguntar anota cómo estaba la página cuando el elemento apareció por primera vez. Mirar solo el final no alcanza.

**Helper nuevo, `e2e/support/examples.ts` (lo escribe el tester en T6):** `mockExamples(page, lang, answers)`, que responde `**/examples/${lang}.json` con las tres preguntas de ese idioma y las respuestas dadas (o `null`), y variantes para sostener la respuesta, fallar con 404 y devolver un JSON inválido.

### Cómo se encuentra cada elemento

| Elemento | Cómo se encuentra |
| --- | --- |
| Pie | `page.getByRole("contentinfo")`; la aclaración, `getByTestId("disclaimer")` |
| Lista de fuentes y fuente | `getByTestId("sources")`, `getByTestId("source-<id>")` |
| Cita | `getByTestId("answer").getByTestId("citation")`. Activa: `getByRole("button", { name: "Fuente 1: Optional parameters" })` (en `/en`, `"Source 1: Optional parameters"`) |
| "No encontrado", error, métrica | `getByTestId("ask-not-found")`, `getByTestId("ask-error")`, `getByTestId("search-time")` |
| Marca del ejemplo | `getByTestId("saved-note")`, con `toHaveText` exacto |
| Ejemplos | `getByRole("button", { name: "<pregunta>" })` |
| Estado de la respuesta | `getByTestId("ask-status")` |

### Unitarias (Vitest)

| Archivo (tarea) | Qué prueba |
| --- | --- |
| `src/lib/api/health-status.test.ts` (T1) | Lo mismo que hoy, con `load` que da `true` o `false` y `ready` sin versión |
| `src/lib/ask/state.test.ts` (T2, T4) | Cada fila de la tabla de `shownSources`. La de `not_found`, recién en T4 |
| `src/components/ask/ask-panel.test.tsx` (T2) | El test de hoy se invierte: con `sources` recibido y sin texto, la región de estado dice "Generando respuesta…" y no hay `sources` |
| `src/lib/ask/saved-examples.test.ts` (T5) | `parseSavedExamples` acepta respuestas y `null`, y lanza con un campo faltante, `savedAt` mal escrito o `text` vacío. **Los dos archivos reales** cumplen CA-11 (con `savedAnswerProblem`); las respuestas `null` se aceptan |
| `src/lib/ask/saved-answer-check.test.ts` (T5) | Con las fuentes 1 y 2: `null` con `[1]` y con `[1, 2]`. `"not_found"` con la frase y con `llm_called: false`. `"no_citations"` sin citas, con `[9]`, con `[1, 9]` (un grupo con un número que no existe queda como texto, como en la 004), y con `[1]` solo dentro de código en línea, de un bloque de código o del texto de un link |
| `src/lib/ask/saved-examples.test.ts` (T6) | `loadSavedExamples` con `fetch` simulado: omite los `null`; devuelve un mapa vacío con 404, red caída, JSON roto y formato inválido. Con una respuesta que es la frase, otra sin citas y una buena, devuelve solo la buena |
| `src/lib/ask/capture-examples.test.ts` (T7) | Con un `ask` falso: saltea los que tienen respuesta; espera 15 000 ms solo entre pedidos; guarda cada una antes de pedir la siguiente; rechaza un "no encontrado" y un texto con `[1]` solo en código, y sigue; se detiene si `ask` lanza, o si termina sin `sources` o sin `done`, sin más pedidos. Con `streamAsk` y `fetch` simulado: un `delta` que no cumple su esquema y un evento `error` la detienen, con un solo pedido |
| `src/lib/ask/state.test.ts` (T6) | `savedAt: null` en el estado inicial y en los `toEqual` completos. `saved` en `searching` da el estado descrito, y en otra fase no cambia nada; `submit` limpia `savedAt` |
| `src/lib/ask/saved-date.test.ts` (T6) | Cada fila de la tabla de `formatSavedDate` |

### E2E (Playwright)

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`home.spec.ts`, T1), en los dos idiomas | `mockHealth` con `"ok"` y con `"503"` | El pie tiene como texto solo la aclaración, sin `"API:"`, y un solo GET |
| CA-2 (`ask-sources.spec.ts`, T2), con movimiento | `streamAskByHand`: `sources` y un `delta`. Después, un `delta` largo que termina en `"Final [2]."` y `done` | Con el primer `delta` a la vista, `sources` tiene `toHaveCount(0)`. Desde el primer momento en que hay `sources`, `answer` ya contenía `"Final"` y tenía `aria-busy="false"` |
| CA-2, Markdown cargando (`ask-sources.spec.ts`, T2) | Como el test de la métrica en `search-time.spec.ts` (`holdMarkdown`) | No hay `sources` hasta que `answer` tiene su texto |
| CA-4 (`ask-citations.spec.ts`, T2) | `streamAskByHand`, 1360×768: `sources` y `"Usa Depends [1]."`, sin `done` | La cita se ve con `"1"` y no existe el botón `"Fuente 1: …"`. Con hover y clic no hay `citation-tooltip` ni `data-marked`, y con Tab no recibe el foco. Después de `done`, existe el botón, y la posición y el tamaño de la cita son los mismos (1 px de tolerancia) |
| CA-5 con texto (`ask-sources.spec.ts`, T2) | `"Texto parcial [1]"` y un evento `error` | Las 4 fuentes, ninguna con `data-cited`, y el botón de la cita existe |
| CA-5 sin texto (`ask-errors.spec.ts`, T2) | Los tests de "texto retenido" de hoy, y `sources` seguido de `error` | `ask-error` visible y `sources` con `toHaveCount(0)` |
| CA-3, cascada (`ask-sources.spec.ts`, T3), con movimiento | `answerBody(sampleSources, citedDeltas)` | `animation-delay` de `source-1` a `source-4`: `0s`, `0.12s`, `0.24s`, `0.36s`, con `animation-duration` `0.24s`. Desde el primer momento, `source-4` tiene `data-cited="false"` y las otras, `"true"` |
| CA-3, movimiento reducido (`ask-sources.spec.ts`, T3) | Igual | `animation-name` es `none` en las cuatro |
| CA-6 (`ask-not-found.spec.ts`, T4), en los dos idiomas | `streamAskByHand` con `sampleSources`, la frase y `done` | El bloque con la cuenta de 4 secciones y `hint`. Nunca hubo `sources` en la página |
| CA-7 y CA-8 (`examples.spec.ts`, T6), en los dos idiomas, con movimiento | `holdHealth` sin liberar, `mockAsk` y `mockExamples` con una respuesta larga que termina en `"Final [2]."` | Clic en el segundo ejemplo. La pregunta como `heading` de nivel 2. Desde el primer momento en que `answer` tiene texto, contiene `"Final"`. Las fuentes, y `saved-note` con el texto exacto. La caja vacía y con el foco. `requests` igual a `[]`. Nunca se vieron `"Respuesta completa"` ni `search-time` |
| CA-7, teclado (`examples.spec.ts`, T6) | Igual, con Enter en el primer ejemplo | La respuesta guardada y ningún POST |
| CA-8, anuncio (`examples.spec.ts`, T6) | Igual | Una región `role="status"` con el texto de la marca |
| CA-7, la pregunta siguiente (`examples.spec.ts`, T6) | Una respuesta guardada en pantalla. Se escribe y envía otra pregunta | Un solo POST, con esa pregunta. Su respuesta en pantalla, con `search-time` y sin `saved-note` |
| CA-9, sin guardada (`examples.spec.ts`, T6) | Los tests de CA-6 de la 006, con `mockExamples` en `null`. Y con 404, con JSON inválido, y con una guardada que es la frase de "no encontrado" | Un solo POST con esa pregunta, `search-time` visible y `saved-note` con `toHaveCount(0)` |
| CA-9, cargando (`examples.spec.ts`, T6), en los dos idiomas | `holdHealth` sin liberar, reloj pausado como en `wake.spec.ts`, y el archivo sostenido. `runFor(2_000)` con `wake-notice` visible, `clock.resume()` y clic | `ask-status` con `"Buscando en la documentación…"` (en `/en`, `"Searching the docs…"`), sin `"Preparando el buscador…"` (`"Getting the search ready…"`), y ningún POST. Al liberar el archivo, la respuesta guardada. Con el archivo en `null`: un solo POST, y el estado pasa a `"Preparando el buscador…"` |
| CA-9, escrita a mano (`examples.spec.ts`, T6) | `mockExamples` con respuestas. Se escribe y envía la primera pregunta de ejemplo | Un solo POST, sin `saved-note` |

### Tests de antes que cambian

- **T1:** se borra `e2e/api-version.spec.ts`. `home.spec.ts`, `wake.spec.ts` y `examples.spec.ts` usaban `api-version` para saber que `/health` ya respondió. Donde hay aviso, alcanza con que desaparezca. Donde no lo hay (CA-2 de la 006, con el reloj pausado, y los ejemplos a 360×640), hace falta esperar la respuesta y que la página la haya procesado, antes de avanzar el reloj. Cómo, lo decide el tester en `e2e/support/health.ts`, sin agregar nada a la app solo para eso.
- **T2:** en `ask-citations.spec.ts` se borra "un clic antes de done deja la fuente a la vista…": ese caso ya no existe. En `ask-errors.spec.ts`, los de texto retenido usaban la lista como señal de que el stream se lee: pasa a ser `ask-status` con "Generando respuesta…" / "Generating the answer…". Los que miden posiciones en `ask-sources.spec.ts` esperan primero a que la lista esté visible.
- **T4:** en `ask-not-found.spec.ts`, los que esperaban "Secciones revisadas" o la sugerencia larga.

## Riesgos

- **Los archivos empiezan sin respuestas:** hasta correr el script, los ejemplos siguen yendo a la API. Es a propósito; lo corre el usuario cuando haya cupo.
- **Tope de 5 por visitante:** seis respuestas no entran en un día desde la misma red. El script retoma donde quedó.
- **Los ejemplos envejecen** si cambia la documentación: la fecha a la vista lo hace evidente, y regenerarlos es un comando.
- **`tsx` no está probado en este repo.** Su documentación confirma que resuelve los `paths` de `tsconfig.json`. Que `esbuild` funcione sin su script de instalación hay que comprobarlo en T7, corriendo la CLI contra un servidor falso; si no funciona, pasa a `true` en `allowBuilds`.
- **Si el archivo de ejemplos nunca termina de cargar,** el clic espera sin límite (hallazgo 7, descartado): es un archivo chico del mismo dominio que la página, y si ese dominio no responde, la página tampoco habría cargado.
- **La CLI no tiene un test propio** (hallazgo 8, descartado): `--reset`, la escritura de los archivos y la reanudación los comprueba el evaluador a mano en T7, con un servidor falso y `EXAMPLES_DIR`. La lógica que protege la cuota sí tiene tests.
- **Debajo de 1280px las fuentes aparecen debajo del texto** al terminar, y la página crece: no mueve lo que ya se estaba leyendo.
- **Al volver a una página oculta por Cache Components,** el navegador puede repetir la cascada. Pasa hoy con el fundido de la lista, y se acepta.
