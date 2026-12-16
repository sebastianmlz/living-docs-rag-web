# Diseño: Estados de la respuesta

<!-- La spec pasó por una auditoría (ronda 1). "Hallazgo N" remite a ese informe; el usuario tomó 1-5, 9, 10 y 11. -->

## Enfoque

- **El "no encontrado" es una fase del estado, no un texto.** Al llegar `done`, el reducer decide si la respuesta es un "no encontrado": `llm_called: false`, o el texto completo es la frase (`isNoAnswer`). Al terminar de mostrarse, pasa a la fase nueva `not_found` en vez de `complete`. La interfaz dibuja un bloque propio y nunca el texto del backend.
- **El texto que se muestra es una función pura del estado** (`visibleText`). Mientras el texto recibido pueda ser el comienzo de la frase (`couldBeNoAnswer`), devuelve `""`. Apenas se aparta, devuelve el texto completo. `useReveal` recibe ese texto, no `state.text`. El estado "Generando respuesta…" sigue a la vista mientras el texto visible esté vacío.
- **Cada falla se clasifica una sola vez**, al atraparla en `useAsk` (`classifyFailure`), en uno de cinco tipos: `rate_limited`, `quota_exhausted`, `unavailable`, `network` o `generic`. El reducer guarda ese tipo, y para `rate_limited` también la hora absoluta de renovación (`retryAt`). La tarjeta solo elige los textos del diccionario según el tipo: nunca usa el `message` del backend.
- **La cuenta regresiva se calcula contra `retryAt`**, no restando segundos. Si la pestaña estuvo dormida, al volver marca lo correcto. Un solo hook (`useCountdown`) en `AskPanel` da el tiempo que falta: con él la tarjeta muestra la cuenta y la caja queda bloqueada.
- **Error y "no encontrado" son la misma pieza:** `Alert` de shadcn, con dos variantes.

**Alternativas descartadas:**
- Detectar el "no encontrado" en el componente comparando el texto en cada render: mezcla lógica con la vista y no se puede probar con Vitest. Va en el reducer y en funciones puras.
- Ocultar las fuentes en un "no encontrado" del LLM: desaparecerían de golpe después de verse mientras se generaba la respuesta (decisión del usuario, Q5). Se quedan como "Secciones revisadas".
- Un reloj `HH:MM:SS` que avance cada segundo: para esperas de horas es ruido (decisión del usuario, Q7).
- `Empty` de shadcn para el "no encontrado": es un estado vacío centrado con un ícono grande, el look genérico que `DESIGN.md` evita.

**Código modular (como en la 003 y la 004):** un archivo por trabajo, ninguno de más de ~120 líneas, y los textos solo en los diccionarios. `AskPanel` ya es largo: lo nuevo va en funciones puras, en `NotFoundCard`, `ErrorCard`, `RateLimitCountdown` y `useCountdown`. En `AskPanel` solo se cambian unas líneas.

## Componentes afectados

```
src/
├── lib/
│   ├── ask/
│   │   ├── no-answer.ts                    NO_ANSWER, isNoAnswer, couldBeNoAnswer (+ test) [T1]
│   │   ├── state.ts                        fase not_found, notFound, error, visibleText (+ test) [T1, T3]
│   │   ├── client.ts                       parseRetryAfter, AskFailure.retryAfter (+ test) [T3]
│   │   ├── failure.ts                      AskError, classifyFailure (+ test) [T3]
│   │   └── countdown.ts                    remainingParts, formatClock, describeRemaining (+ test) [T3]
│   └── i18n/dictionaries/{es,en}.ts        ask.notFound [T2], ask.failures y ask.retry [T4], ask.rateLimit [T5]
└── components/
    ├── ui/alert.tsx                        shadcn, con variantes destructive y neutral [T2]
    ├── ui/animated-counter.tsx             RareUI [T5]
    └── ask/
        ├── use-ask.ts                      done con llmCalled [T1]; fail con classifyFailure [T3]
        ├── not-found-card.tsx              (nuevo) bloque "no encontrado" [T2]
        ├── source-list.tsx                 prop `title` [T2]
        ├── error-card.tsx                  sobre Alert, textos por tipo, Reintentar [T4]; cuenta [T5]
        ├── composer.tsx                    prop `clearId` [T4]
        ├── use-countdown.ts                (nuevo, cliente) tiempo que falta hasta retryAt [T5]
        ├── rate-limit-countdown.tsx        (nuevo, cliente) la línea de la cuenta [T5]
        └── ask-panel.tsx                   visibleText, estado, bloques, Reintentar, bloqueo [T2, T4, T5]
```

**Dependencias:**
- `pnpm dlx shadcn@latest add alert` (T2). Crea `src/components/ui/alert.tsx` con `Alert`, `AlertTitle`, `AlertDescription` y `AlertAction`. `Alert` trae `role="alert"`, y una prop `role` pasada después lo reemplaza.
- `pnpm dlx shadcn@latest add swamimalode07/rare-ui/animated-counter` (T5). Usa `motion`, que ya está instalado. Lleva arriba el comentario de copyright y licencia de RareUI, como `ai-status`, `code-block` y `toast`. El link a rareui.com ya está en el README.

## Contratos

### Lo que manda la API (sacado de Engram y de `living-docs-rag-api`)

El implementador no tiene Engram: esto es lo que necesita del backend, además de lo que ya está en los `design.md` de la 003 y la 004.

- **La frase de "no encontrado"** (`NO_ANSWER` en `src/ldr/generate/prompts.py`) es exactamente: `No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.`
- **Sin resultados de búsqueda**, el stream es `sources` con `[]`, **un solo** `delta` con la frase y `done` con `{ "retrieval_ms": n, "llm_called": false }`. No se llama al LLM.
- **Con resultados**, el prompt le pide al LLM responder *exactamente* la frase si las fuentes no alcanzan. Llega en uno o más `delta`, con `sources` no vacío y `done` con `llm_called: true`. A veces el LLM la envuelve en comillas o negrita, porque el prompt se la muestra entre comillas. Otras veces la traduce al inglés o la mezcla con una respuesta parcial. Esos dos últimos casos no se detectan (fuera de alcance).
- **Errores antes del stream** (cuerpo `{ "detail": { "code", "message" } }`; `message` viene siempre en español y no se muestra):
  - 429 `rate_limited`, con el header `Retry-After` en segundos enteros hasta la medianoche del Pacífico (hasta ~86 400). La API lo expone por CORS (`expose_headers=["Retry-After"]`), así que `fetch` lo puede leer;
  - 503 `quota_exhausted`: la cuota diaria de Gemini, compartida por todos los visitantes;
  - 503 `unavailable`: la búsqueda o el modelo no responden;
  - 503 `not_configured`: el servidor no tiene modelo;
  - 400 `rerank_disabled`, 413 o 411 `body_too_large`, y 422 con `detail` como lista (pregunta inválida): tarjeta genérica.
- **Errores durante el stream:** el evento `error` con `{ "code": "unavailable" | "quota_exhausted", "message" }`, después de `sources` y quizá de algunos `delta`.

### `src/lib/ask/no-answer.ts` (pura, T1)

```ts
export const NO_ANSWER =
  "No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.";
const QUOTES = "\"'“”«»";
```

Las dos funciones usan **la misma normalización** (hallazgo 2 de la auditoría), así que todo lo que acepta `isNoAnswer` queda retenido mientras llega:

- **`core(text)`** (interna): quita todos los `*`, `_` y backticks (los dos últimos desde la T7, #35), cambia cada tramo de espacios en blanco (`\s+`) por un espacio, y quita al principio y al final todos los caracteres de `QUOTES`, los espacios y los `.`. El `classify` de los evals del backend quita lo mismo desde sebastianmlz/living-docs-rag#17 (antes no quitaba `_`).
- **`PHRASE`** (interna) es `NO_ANSWER` sin su punto final.
- **`isNoAnswer(text: string): boolean`:** `core(text) === PHRASE`. Distingue mayúsculas.
- **`couldBeNoAnswer(text: string): boolean`:** `PHRASE.startsWith(core(text))`. Con `""` o solo espacios, `**`, `__`, backticks y comillas da `true`.
- **La regla que garantiza CA-3:** para todo texto `v` con `isNoAnswer(v)`, cada prefijo `v.slice(0, i)` (con `0 ≤ i ≤ v.length`) cumple `couldBeNoAnswer`. Un test lo comprueba con cada variante aceptada de la tabla.
- **Ejemplos:**

  | Texto | `isNoAnswer` | `couldBeNoAnswer` |
  | --- | --- | --- |
  | la frase | `true` | `true` |
  | `"<frase>"`, `“<frase>”`, `**<frase>**`, `  <frase>\n` | `true` | `true` |
  | `_<frase>_`, `__<frase>__`, `` `<frase>` `` (desde la T7) | `true` | `true` |
  | `"<frase>".` (el punto después de la comilla) y `**"<frase>"**` | `true` | `true` |
  | la frase sin el punto final | `true` | `true` |
  | `""`, `"No"`, `"No."`, `"**No enc"`, `"\"No encontré esto"` | `false` | `true` |
  | `"No,"`, `"Para declararlo"`, `"No. FastAPI"` | `false` | `false` |
  | la frase + `" Sin embargo, Depends [1] sirve."` | `false` | `false` |
  | `"I couldn't find this in the FastAPI docs."` | `false` | `false` |

  `"No."` queda retenido hasta el próximo `delta`, que lo aparta de la frase. Es una demora de un instante y se acepta.

### `src/lib/ask/state.ts` (T1 y T3)

```ts
export type AskPhase = "idle" | "searching" | "generating" | "writing" | "complete" | "not_found" | "failed";

export type AskState = {
  // …lo de la 003 y la 004…
  notFound: boolean;          // T1: lo decide `done`
  error: AskError | null;     // T3: lo pone `fail`
};

export type AskAction =
  | { type: "submit"; question: string; now: number }
  | { type: "sources"; sources: AskSource[] }
  | { type: "delta"; text: string }
  | { type: "done"; llmCalled: boolean }               // T1: antes `{ type: "done" }`
  | { type: "revealed"; now: number }
  | { type: "fail"; now: number; error: AskError };    // T3: antes sin `error`
```

- **Estado inicial y `submit`:** `notFound: false` y `error: null`.
- **`done` (T1):** si está ocupado, guarda `doneReceived: true` y `notFound: !action.llmCalled || isNoAnswer(state.text)`.
- **`revealed` (T1):** con las mismas condiciones de hoy, pasa a `notFound ? "not_found" : "complete"` y guarda `finishedAt`.
- **`isBusy`** no cambia: `not_found` no está ocupado.
- **`fail` (T3):** como hoy, y además guarda `error`.
- **`visibleText(state: AskState): string` (T1):**
  1. si `state.notFound`, devuelve `""`;
  2. si `state.doneReceived`, devuelve `state.text`;
  3. si no, devuelve `couldBeNoAnswer(state.text) ? "" : state.text`.

  Así, con una falla a mitad de la frase, lo retenido no aparece (`fail` no pone `doneReceived`). Es la excepción que CA-10 nombra: queda arriba de la tarjeta el texto que ya estaba a la vista, no lo retenido (hallazgo 1).
- **`useAsk` (T1):** despacha `{ type: "done", llmCalled: event.data.llm_called }`.

### `src/lib/ask/client.ts` (T3)

- **`parseRetryAfter(value: string | null): number | null`** (exportada): devuelve `Number(value)` si `value` cumple `/^\d+$/`. Si no, devuelve `null`. Ejemplos: `"60"` da 60 y `"0"` da 0. `null`, `""`, `"abc"`, `"-5"`, `"1.5"` y una fecha HTTP dan `null`.
- **`AskFailure`** suma `retryAfter?: number` en sus opciones y como campo de solo lectura.
- **Una lectura que falla a mitad del stream** (`readNext`) pasa a lanzar `AskFailure({ kind: "incomplete", cause })`, no `network` (hallazgo 4). La respuesta ya llegó, así que la pregunta sí llegó al servidor, y la tarjeta de "no se pudo conectar" mentiría. `network` queda solo para el `fetch` que rechaza y para la falta de URL de la API.
- **Ante un HTTP no 2xx**, `streamAsk` lanza `AskFailure({ kind: "http", status, code, retryAfter })`, con `retryAfter = parseRetryAfter(response.headers.get("Retry-After")) ?? undefined`.

### `src/lib/ask/failure.ts` (pura, T3)

```ts
export type AskErrorKind = "rate_limited" | "quota_exhausted" | "unavailable" | "network" | "generic";
export type AskError = { kind: AskErrorKind; retryAt: number | null };

export function classifyFailure(error: unknown, now: number): AskError;
```

Importa `AskFailure` de `client.ts`, y `client.ts` no importa nada de acá: no hay ciclo. Reglas, en orden:

1. si no es un `AskFailure`, da `generic`;
2. `kind === "network"` da `network`;
3. `code === "rate_limited"` o `status === 429` da `rate_limited`, con `retryAt = now + retryAfter * 1000` si `retryAfter` existe, o `null` si no;
4. `code === "quota_exhausted"` (HTTP o evento `error`) da `quota_exhausted`;
5. `code === "unavailable"` o `"not_configured"` da `unavailable`;
6. todo lo demás da `generic` (`invalid_event`, `incomplete`, otro HTTP, `code` desconocido o ausente).

`retryAt` es `null` en todos los tipos menos `rate_limited`. `useAsk` despacha `{ type: "fail", now, error: classifyFailure(err, now) }`.

### `src/lib/ask/countdown.ts` (pura, T3)

```ts
export type Remaining =
  | { kind: "expired" }
  | { kind: "lessThanMinute" }
  | { kind: "time"; hours: number; minutes: number };

export function remainingParts(ms: number): Remaining;
export function formatClock(date: Date): string;
export function describeRemaining(r: Remaining, texts: RateLimitTexts): string;
```

- **`remainingParts`:**
  - `ms <= 0` da `expired`;
  - `ms < 60_000` da `lessThanMinute`;
  - si no, con `total = Math.floor(ms / 60_000)`, da `time` con `hours = Math.floor(total / 60)` y `minutes = total % 60`.
  - Ejemplos: `59_999` da `lessThanMinute`, `60_000` da `0 h 1 min`, `3_600_000` da `1 h 0 min` y `18_750_000` da `5 h 12 min`.
- **`formatClock(date)`:** la hora local en `HH:MM` de 24 h, con ceros a la izquierda (`getHours`, `getMinutes` y `padStart`). Es igual en los dos idiomas.
- **`describeRemaining`:** `lessThanMinute` da `texts.lessThanMinute`. `time` con `hours === 0` da `fill(texts.minutes, { minutes })`, con `minutes === 0` da `fill(texts.hours, { hours })`, y si no, `fill(texts.hoursMinutes, { hours, minutes })`. `expired` da `texts.expired`.
- `RateLimitTexts` es `Dictionary["ask"]["rateLimit"]`. Hasta T5 esa clave no existe, así que en T3 el tipo se declara en `countdown.ts` con las mismas claves, y T5 lo cambia por el del diccionario.

### `useCountdown` (cliente, T5)

- **`useCountdown(retryAt: number | null): number | null`:** con `null` devuelve `null`. Si no, devuelve `retryAt - Date.now()`, recalculado con un `setInterval` de 1000 ms mientras sea mayor que 0. Al llegar a 0 o menos, para el intervalo. La vista cambia solo cuando cambia el minuto, porque usa `remainingParts`.

### `AskPanel`

- **T2, texto visible y estado:**
  - `const visible = visibleText(state)` y `useReveal(visible, { instant: state.phase === "failed" })`.
  - **Cuando se libera lo retenido** (hallazgo 3), `visible` pasa de `""` al texto entero, y `useReveal` lo muestra desde el principio con su ritmo de siempre, que se acelera porque hay texto acumulado. Es lo que pide CA-3: "empieza a mostrarse desde el principio, como cualquier respuesta". `use-reveal.ts` no cambia.
  - El estado se muestra con `busy && visible === ""`, con `phase={state.phase === "searching" ? "searching" : "generating"}`.
  - El cursor no hace falta tocarlo: con `answer` vacío, el CSS de la 003 no lo dibuja.
- **T2, fase `not_found`:**
  - en el lugar de la tarjeta de error va `<NotFoundCard reviewed={sources.length} texts={texts.notFound} />`;
  - el efecto que devuelve el foco a la caja también corre con `not_found`, y el aviso de "Respuesta completa" sigue saliendo solo con `complete`;
  - `restore` de `Composer` también se pasa con `not_found`;
  - `SourceList` recibe `title={state.phase === "not_found" ? texts.notFound.sourcesTitle : texts.sourcesTitle}`. `cited` ya es `null` fuera de `complete`, así que nada se atenúa.
- **T4, tarjetas y Reintentar:**
  - `<ErrorCard error={state.error} texts={texts} onRetry={() => submit(state.question)} />` cuando la fase es `failed`;
  - `Composer` recibe `clearId={state.id}`.
- **T5, bloqueo:**
  - `const remaining = useCountdown(state.phase === "failed" ? state.error?.retryAt ?? null : null)`;
  - `locked = remaining !== null && remaining > 0`;
  - `Composer` recibe `busy={busy || locked}`, y `ErrorCard` recibe `remaining`.

### `NotFoundCard` (T2; el anuncio cambió en la T10)

Desde la T10 (#38), el bloque no lleva `role="status"` propio. El anuncio sale de una sola región `role="status"`, oculta, que `AskPanel` monta vacía desde el principio y conserva en cada envío: ahí se escriben "Buscando…", "Generando…" y, al terminar, el título y la explicación del "no encontrado". Así los lectores de pantalla lo anuncian una sola vez.

```tsx
<Alert variant="neutral" data-testid="ask-not-found">
  <SearchX aria-hidden="true" />       {/* lucide-react */}
  <AlertTitle>{texts.title}</AlertTitle>
  <AlertDescription>
    <p>{body}</p>
    <p>{hint}</p>
  </AlertDescription>
</Alert>
```

- Con `reviewed === 0`: `body = texts.body` y `hint = texts.hint`.
- Con `reviewed === 1`: `body = texts.bodyReviewedOne`. Con más: `fill(texts.bodyReviewedOther, { count: reviewed })`. En los dos casos, `hint = texts.hintReviewed`.

### `ErrorCard` (T4 y T5)

```tsx
<Alert variant="destructive" data-testid="ask-error" data-kind={error.kind}>   {/* role="alert" de Alert */}
  <CircleAlert aria-hidden="true" />
  <AlertTitle>{f.title}</AlertTitle>
  <AlertDescription>
    <p>{f.body}</p>
    {/* rate_limited con retryAt (T5): <RateLimitCountdown …/>; si no: */}
    <p>{f.hint}</p>
  </AlertDescription>
  {retryable && <Button variant="outline" size="lg" onClick={onRetry}>{texts.retry}</Button>}   {/* lg = h-9, 36px (hallazgo 11) */}
</Alert>
```

- `f = texts.failures[error.kind]`. Si `error` es `null` (no pasa, pero el tipo lo permite), se usa `generic`.
- **`retryable`** es `unavailable`, `network` y `generic`. No lo son `rate_limited` ni `quota_exhausted`.
- El botón va en el flujo, debajo del texto y alineado con él: no en `AlertAction`, que lo pondría arriba a la derecha, encima del texto en móvil.
- **`rate_limited` (T5):**
  - con `retryAt` y `remaining !== null`, en el lugar de `f.hint` va `<RateLimitCountdown retryAt remaining texts={texts.rateLimit} />`;
  - sin `retryAt`, va `f.hint` ("Vuelve más tarde.") y la caja queda habilitada (CA-5).

### `RateLimitCountdown` (cliente, T5)

```tsx
<p>
  <span data-testid="rate-limit-countdown" className="sr-only" aria-live="off">{texto}</span>
  <span data-testid="rate-limit-visible" aria-hidden="true">
    {la misma frase; cada número va en
     <span data-testid="rate-limit-hours" data-value={hours}><AnimatedCounter value={hours} separator="" /></span> y
     <span data-testid="rate-limit-minutes" data-value={minutes}><AnimatedCounter value={minutes} separator="" /></span>}
  </span>
</p>
```

- `r = remainingParts(remaining)`.
- **El texto** es `texts.expired` si `r.kind === "expired"`. Si no, es `fill(texts.resetsAt, { time: formatClock(new Date(retryAt)), remaining: describeRemaining(r, texts) })`.
- **La parte visible** arma la misma frase partiendo los templates por sus `{marcadores}`. `{hours}` y `{minutes}` van como `AnimatedCounter`, cada uno dentro de su `span` con `data-testid` y `data-value` (el número que recibe el contador), y el resto como texto. Con `hours === 0` no está `rate-limit-hours`, y con `minutes === 0` no está `rate-limit-minutes`, igual que en la frase. Con `lessThanMinute` y `expired` no hay contadores. Los `data-value` le permiten al test comprobar la parte visible sin leer las ruedas del odómetro (hallazgo 9).
- **Por qué dos partes:** el odómetro dibuja ruedas de dígitos, y su texto no se lee bien. El lector de pantalla lee la frase de la `span` oculta, y la `span` visible queda fuera del árbol accesible.
- **`aria-live="off"`:** la tarjeta es `role="alert"`, y sin esto el lector anunciaría la cuenta cada minuto.
- **Movimiento reducido:** si el `animated-counter` instalado no respeta `prefers-reduced-motion`, se le pasa `duration={0}` cuando está activo. El implementador lo revisa en el archivo que baja el CLI.

### `Composer` (T4)

- **Prop nueva `clearId?: number`.** Igual que `restore`, se ajusta durante el render. Si `clearId` cambió desde la última vez, vacía la caja.
- `AskPanel` le pasa `state.id`: cada envío, también el de "Reintentar", vacía la caja. `restore` sigue reponiendo la pregunta cuando la respuesta falla, porque su `id` no cambia en ese momento.

### `SourceList` (T2)

`texts` deja `sourcesTitle` y recibe la prop `title: string`, que va en el `h3`.

### `ui/alert.tsx` (T2, shadcn adaptado)

- **Variantes:**
  - `destructive`: `border-l-destructive`, ícono en `text-destructive`;
  - `neutral` (nueva): `border-l-muted-foreground`, ícono en `text-muted-foreground`.
- **Base común:** `rounded-lg border-0 border-l-[3px] bg-muted px-4 py-3.5 text-foreground`. Sin sombra.
- El título va en 1rem/600 y la descripción en 1rem/1.6, con la sugerencia en `text-sm text-muted-foreground`, como la tarjeta de hoy.
- Si el archivo trae estilos en clases `cn-alert-*` de `globals.css`, se ajustan en el componente con clases de Tailwind y no se toca su CSS global.
- `default` queda como viene, aunque no se use.

### Diccionarios

Se agregan a `ask` en `es.ts` y `en.ts`, y se completan con `fill`. **T4 quita `errorTitle`, `errorBody` y `errorHint`**: pasan a `failures.generic`, con los mismos textos.

| Clave | `es` | `en` |
| --- | --- | --- |
| `notFound.title` (T2) | `No encontré esto en la documentación` | `I couldn't find this in the docs` |
| `notFound.body` | `La búsqueda no trajo ninguna sección de la documentación de FastAPI relacionada con tu pregunta.` | `The search didn't return any section of the FastAPI docs related to your question.` |
| `notFound.bodyReviewedOne` | `Revisé 1 sección de la documentación, pero no responde tu pregunta.` | `I reviewed 1 section of the docs, but it doesn't answer your question.` |
| `notFound.bodyReviewedOther` | `Revisé {count} secciones de la documentación, pero ninguna responde tu pregunta.` | `I reviewed {count} sections of the docs, but none of them answers your question.` |
| `notFound.hint` | `Prueba reformulando la pregunta con términos más específicos.` | `Try rephrasing the question with more specific terms.` |
| `notFound.hintReviewed` | `Prueba reformulando la pregunta con términos más específicos, o lee las secciones revisadas.` | `Try rephrasing the question with more specific terms, or read the reviewed sections.` |
| `notFound.sourcesTitle` | `Secciones revisadas` | `Reviewed sections` |
| `retry` (T4) | `Reintentar` | `Retry` |
| `failures.rate_limited.{title,body,hint}` | `Llegaste al límite de preguntas de hoy` / `Esta demo tiene un límite diario de preguntas por visitante.` / `Vuelve más tarde.` | `You've reached today's question limit` / `This demo has a daily question limit per visitor.` / `Come back later.` |
| `failures.quota_exhausted.{…}` | `La demo agotó sus preguntas de hoy` / `El modelo que responde tiene un límite diario compartido por todos los visitantes, y ya se alcanzó.` / `Vuelve mañana.` | `The demo has used up today's questions` / `The model behind the answers has a daily limit shared by all visitors, and it has been reached.` / `Come back tomorrow.` |
| `failures.unavailable.{…}` | `El modelo no está disponible ahora` / `El servidor respondió, pero no pudo generar la respuesta.` / `Intenta de nuevo en un momento.` | `The model isn't available right now` / `The server responded, but couldn't generate the answer.` / `Try again in a moment.` |
| `failures.network.{…}` | `No se pudo conectar con el servidor` / `La pregunta no llegó al servidor: puede ser tu conexión, o que el servidor esté arrancando.` / `Intenta de nuevo en un momento.` | `Couldn't connect to the server` / `The question didn't reach the server: it may be your connection, or the server may be starting up.` / `Try again in a moment.` |
| `failures.generic.{…}` | los de hoy: `No se pudo completar la respuesta` / `Algo falló al consultar la documentación: puede ser la conexión o el servidor.` / `Intenta de nuevo en un momento.` | los de hoy: `The answer couldn't be completed` / `Something went wrong while querying the docs: it may be the connection or the server.` / `Try again in a moment.` |
| `rateLimit.resetsAt` (T5) | `Se renueva a las {time} (en {remaining}).` | `It resets at {time} (in {remaining}).` |
| `rateLimit.hoursMinutes` | `{hours} h {minutes} min` | `{hours} h {minutes} min` |
| `rateLimit.hours` | `{hours} h` | `{hours} h` |
| `rateLimit.minutes` | `{minutes} min` | `{minutes} min` |
| `rateLimit.lessThanMinute` | `menos de 1 min` | `less than 1 min` |
| `rateLimit.expired` | `Ya puedes preguntar de nuevo.` | `You can ask again now.` |

Las claves de `failures` son los mismos nombres que `AskErrorKind`, para indexar con `texts.failures[error.kind]`.

## Dirección visual

Sigue `DESIGN.md`. Esta feature le agrega la sección "Estados de la respuesta (desde la 005)", una fila en Movimiento y `animated-counter` en piezas externas, ya escritas ahí. En resumen:

- **Una sola pieza para los dos bloques:** `Alert` de shadcn sobre la superficie, borde izquierdo de 3px, radio de 6px y sin sombra. El error lleva borde e ícono de alerta en `--destructive`. El "no encontrado" lleva borde e ícono de búsqueda (`SearchX`) en grafito: no es una falla, y no se pinta de rojo.
- **"Reintentar":** botón `outline` de shadcn, chico (alto de 36px), con borde de regla y texto en tinta. Va debajo de la sugerencia, alineado con el texto. No es teal: el teal queda para "Preguntar", la acción principal.
- **La cuenta del 429:** una línea en tinta, en el lugar de la sugerencia. Las horas y los minutos ruedan como un odómetro al cambiar, con cifras tabulares, para que el ancho no salte.
- **"Secciones revisadas":** la misma lista de fuentes, con otro título. Sin atenuar.
- **Movimiento:** el odómetro rueda en `--duration-base` cuando cambia el minuto. Con movimiento reducido, el número cambia sin rodar.

**Revisado contra lo genérico:**
- No hay ilustración ni ícono grande centrado en el "no encontrado": es un bloque de texto en la columna, como una nota del manual.
- No hay rojo en lo que no es una falla.
- La cuenta no es un reloj digital grande ni una barra de progreso: es una frase con la hora a la que vuelve.

## Seguridad

- **El `message` del backend nunca se muestra** (CA-10): los textos salen del diccionario según el `code`. El backend ya evita poner detalles internos ahí, pero así tampoco llega texto en español a `/en`.
- **`Retry-After`** solo se acepta como entero de segundos (`/^\d+$/`). Cualquier otro valor no muestra cuenta y no bloquea la caja. Un valor enorme solo bloquea la caja de esta pestaña: recargar la página la libera.
- **La frase del backend** se compara con funciones puras, sin `RegExp` armada desde el texto recibido.
- **Variables:** no hay variables nuevas ni secretos.

## Pruebas

**Reglas generales (como en la 004):**
- Todos los e2e de esta feature usan `test.use({ reducedMotion: "reduce" })`, salvo el de CA-3 con movimiento normal, que va en su propio `test.describe`. Los de la cuenta con otra zona horaria también van en su propio `test.describe`. `/health` no se simula.
- La API se simula con `mockAsk`, `fulfillSse`, `sse`, `answerBody` y `streamAskByHand` de `e2e/support/ask.ts`. Todas las rutas son `POST ${API_URL}/ask`.
- **Un 429 simulado lleva `"Access-Control-Expose-Headers": "Retry-After"`** además de `"Access-Control-Allow-Origin": "*"`. Sin ese header, el navegador no deja que `fetch` lea `Retry-After`, igual que con la API real.
- **Los textos de los tests son los del diccionario, exactos.**

**Lo que se suma a `e2e/support/ask.ts`** (lo escribe el tester en T2):

```ts
export const NO_ANSWER = "No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.";
export const DONE_NO_LLM = { retrieval_ms: 40, llm_called: false };

// answerBody suma un 4.º parámetro opcional: el `done` que se manda (por defecto, DONE).
export function answerBody(sources: unknown[], deltas: string[], withDone = true, done: unknown = DONE): string;

// Respuesta HTTP de error con { detail: { code, message: "mensaje-interno-api" } }, CORS y headers extra.
export function fulfillError(route: Route, status: number, code: string, headers?: Record<string, string>): Promise<void>;
```

**Lo que se suma a `streamAskByHand`** (lo escribe el tester en T4): además de `push` y `close`, devuelve `fail()`, que llama a `controller.error(new TypeError("network error"))` sobre el stream simulado. Sirve para cortar el stream a mitad de camino (hallazgo 4).

### Unitarias (Vitest)

| Archivo (tarea) | Qué prueba |
| --- | --- |
| `src/lib/ask/no-answer.test.ts` (T1) | Cada fila de la tabla de ejemplos de `no-answer.ts`, para las dos funciones. **Prefijos (hallazgo 2):** para cada variante de la tabla con `isNoAnswer` en `true`, todos sus prefijos, de 0 caracteres al largo completo, dan `couldBeNoAnswer` en `true` |
| `src/lib/ask/state.test.ts` (T1) | **Lo existente (hallazgo 5):** el objeto `initial` (línea 8) y los dos `toEqual` de estado completo (líneas 42 y 172) suman `notFound: false`; las llamadas a `done` pasan a `{ type: "done", llmCalled: true }`. Nuevas: `done` con `llmCalled: false` y después `revealed` da `not_found`; `done` con `llmCalled: true` y el texto igual a la frase da `not_found`; con otro texto da `complete`; `isBusy` es `false` en `not_found`; `submit` vuelve `notFound` a `false`. `visibleText`: `""` con `notFound`; `""` con `"No enc"` sin `done`; el texto con `"Para"` sin `done`; el texto con `"No enc"` y `doneReceived`; `""` en `failed` con `"No enc"` |
| `src/lib/ask/state.test.ts` (T3) | **Lo existente (hallazgo 5):** `initial` y los dos `toEqual` de estado completo suman `error: null`; las llamadas a `fail` suman `error: { kind: "generic", retryAt: null }`. Nuevas: `fail` guarda `error`; `submit` lo vuelve a `null`; el estado inicial tiene `error: null` |
| `src/lib/ask/client.test.ts` (T3) | `parseRetryAfter` con los ejemplos del contrato. Un 429 con `Retry-After: 60` lanza `AskFailure` con `status: 429`, `code: "rate_limited"` y `retryAfter: 60`; sin el header, `retryAfter` es `undefined`. **Cambia (hallazgo 4):** el test "una lectura que falla a mitad de camino" pasa a esperar `kind: "incomplete"`; "un fetch que rechaza" y "sin URL de la API" siguen en `network` |
| `src/lib/ask/failure.test.ts` (T3) | Cada regla de `classifyFailure`, con `now = 1_000_000`: un `Error` común da `generic`; `network`; 429 con `retryAfter: 60` da `retryAt: 1_060_000`; 429 sin `retryAfter` da `retryAt: null`; `quota_exhausted` por HTTP y por `api_error`; `unavailable` y `not_configured`; 422 sin `code`, `invalid_event`, `incomplete` y `code: "otro"` dan `generic` |
| `src/lib/ask/countdown.test.ts` (T3) | `remainingParts` con `0`, `-5`, `59_999`, `60_000`, `3_600_000`, `3_660_000` y `18_750_000`. `formatClock(new Date(2026, 11, 15, 3, 5))` da `"03:05"` y `formatClock(new Date(2026, 11, 15, 14, 12))` da `"14:12"`. `describeRemaining` con un objeto de textos local, con los valores de `es` de la tabla de diccionarios (`ask.rateLimit` recién existe en T5): `5 h 12 min`, `12 min`, `1 h` y `menos de 1 min` |

### E2E (Playwright)

**Cómo se encuentra cada elemento:**

| Elemento | Cómo se encuentra |
| --- | --- |
| Bloque "no encontrado" | `page.getByTestId("ask-not-found")` (sin `role` propio desde la T10) |
| Tarjeta de error | `page.getByTestId("ask-error")`, con `role="alert"` y `data-kind` (`rate_limited`, `quota_exhausted`, `unavailable`, `network` o `generic`) |
| Reintentar | `card.getByRole("button", { name: "Reintentar" })` (en `/en`: `"Retry"`) |
| Texto de la cuenta | `page.getByTestId("rate-limit-countdown")`, con `toHaveText` exacto |
| Parte visible de la cuenta | `page.getByTestId("rate-limit-visible")`, con `toBeVisible()` y `toContainText` sobre el texto fijo |
| Números del odómetro | `page.getByTestId("rate-limit-hours")` y `page.getByTestId("rate-limit-minutes")`, con `toHaveAttribute("data-value", "<n>")` |
| Título de la lista | `page.getByTestId("sources").getByRole("heading", { level: 3, name: "Secciones revisadas" })` (en `/en`: `"Reviewed sections"`) |
| Estado | `page.getByTestId("ask-status")`, con `toContainText("Generando respuesta…")` o `"Buscando en la documentación…"` |
| Respuesta, caja, botón, fuentes | Como en la 003 y la 004: `getByTestId("answer")`, `getByRole("textbox", { name: "Tu pregunta" })`, `getByRole("button", { name: "Preguntar" })`, `getByTestId("sources")` y `getByTestId("source-<id>")` |
| Aviso final | `page.getByText(/^Respuesta completa en \d+ s$/)` (en `/en`: `/^Answer complete in \d+ s$/`) |

**Qué hace cada test:**

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`ask-not-found.spec.ts`, T2), en `/es` y `/en` | `answerBody([], [NO_ANSWER], true, DONE_NO_LLM)` | `ask-not-found` visible, con el título, `notFound.body` y `notFound.hint`. `sources` y `ask-error` con `toHaveCount(0)`. La página no contiene `"que tengo indexada"`. El aviso final tiene `toHaveCount(0)`. La caja tiene la pregunta, está habilitada y tiene el foco |
| CA-2 (`ask-not-found.spec.ts`, T2), en `/es` y `/en` | `answerBody(sampleSources, [NO_ANSWER])` | `ask-not-found` con `"Revisé 4 secciones de la documentación, pero ninguna responde tu pregunta."` (en `/en`, la de `bodyReviewedOther`) y `notFound.hintReviewed`. `sources` visible, con el título "Secciones revisadas" y 4 `listitem`. `sources.locator("[data-cited]")` tiene `toHaveCount(0)`, y el link de `source-4` tiene `toHaveAccessibleDescription("")`. Sin aviso final. La caja tiene la pregunta y el foco |
| CA-2, variantes de la frase (`ask-not-found.spec.ts`, T2) | Con `sampleSources`, tres casos: `["\"**" + NO_ANSWER + "**\""]`; `["  " + NO_ANSWER.slice(0, -1) + "\n"]`; y la frase partida en tres `delta` | En los tres, `ask-not-found` visible y la página sin `"que tengo indexada"` |
| CA-2, una sola fuente (`ask-not-found.spec.ts`, T2) | `answerBody(sampleSources.slice(0, 1), [NO_ANSWER])` | `ask-not-found` con `"Revisé 1 sección de la documentación, pero no responde tu pregunta."` |
| CA-3, retención (`ask-not-found.spec.ts`, T2) | `streamAskByHand`. Se manda `sse([["sources", sampleSources]])`, después `sse([["delta", { text: "No encontré esto" }]])` | `answer` con `toHaveText("")` y `ask-status` con "Generando respuesta…". Después, `sse([["delta", { text: NO_ANSWER.slice("No encontré esto".length) }]])`: lo mismo, y la página sin `"que tengo indexada"`. Después, `sse([["done", DONE]])`: `ask-not-found` visible y `ask-status` con `toHaveCount(0)` |
| CA-3, respuesta normal que empieza igual (`ask-not-found.spec.ts`, T2) | `streamAskByHand`: `sources`, después `delta` `"No"` | `answer` con `toHaveText("")` y `ask-status` visible. Después, `delta` `", usa Depends [1]."`: `answer` contiene `"No, usa Depends"` y `ask-status` tiene `toHaveCount(0)`. Con `done`: el aviso final visible y `ask-not-found` con `toHaveCount(0)` |
| CA-3, con movimiento normal (`ask-not-found.spec.ts`, T2) | En un `test.describe` con `test.use({ reducedMotion: "no-preference" })` (hallazgo 3). `streamAskByHand`: `sources`, después `delta` `"No"` | `answer` con `toHaveText("")`. Después, `delta` `", usa Depends para inyectar dependencias."`: `answer` termina conteniendo `"No, usa Depends para inyectar dependencias."` (con el `timeout` por defecto, mientras el revelado avanza) y `ask-status` tiene `toHaveCount(0)` |
| CA-3, frase más respuesta (`ask-not-found.spec.ts`, T2) | `answerBody(sampleSources, [NO_ANSWER, " Sin embargo, Depends [1] sirve."])` | `ask-not-found` con `toHaveCount(0)` y `answer` contiene `"Sin embargo"` |
| CA-4, cuenta (`ask-rate-limit.spec.ts`, T5), en `/es` y `/en` | `test.use({ timezoneId: "UTC" })`. Antes de `goto`: `page.clock.install({ time: new Date("2026-12-15T09:00:00Z") })`. 429 `rate_limited` con `Retry-After: 18750` | `ask-error` con `data-kind="rate_limited"`, el título y el body. `rate-limit-countdown` con el texto exacto `"Se renueva a las 14:12 (en 5 h 12 min)."` (en `/en`: `"It resets at 14:12 (in 5 h 12 min)."`). Caja y botón deshabilitados, y la caja tiene la pregunta. Sin botón "Reintentar". **Parte visible (hallazgo 9):** `rate-limit-visible` visible, contiene `"Se renueva a las 14:12"` (en `/en`: `"It resets at 14:12"`), `rate-limit-hours` con `data-value="5"` y `rate-limit-minutes` con `data-value="12"`. Después de `page.clock.runFor(60_000)`: `"… (en 5 h 11 min)."` y `rate-limit-minutes` con `data-value="11"` |
| CA-4, hora local (`ask-rate-limit.spec.ts`, T5), en `/es` | Igual que el anterior, pero con `test.use({ timezoneId: "America/La_Paz" })` (UTC−4) (hallazgo 10) | `rate-limit-countdown` con `"Se renueva a las 10:12 (en 5 h 12 min)."` y `rate-limit-visible` contiene `"Se renueva a las 10:12"` |
| CA-4 y CA-5, hasta cero (`ask-rate-limit.spec.ts`, T5) | Igual que el primero, con `Retry-After: 90` | `"Se renueva a las 09:01 (en 1 min)."`, con `rate-limit-minutes` en `data-value="1"` y `rate-limit-hours` con `toHaveCount(0)`. `runFor(31_000)`: `"Se renueva a las 09:01 (en menos de 1 min)."`, `rate-limit-visible` contiene `"menos de 1 min"` y `rate-limit-minutes` tiene `toHaveCount(0)`. `runFor(60_000)`: `"Ya puedes preguntar de nuevo."`, `rate-limit-visible` contiene ese mismo texto, caja y botón habilitados, y la caja tiene la pregunta |
| CA-5, sin `Retry-After` válido (`ask-rate-limit.spec.ts`, T5) | 429 `rate_limited` sin el header, y otro con `Retry-After: abc` | `ask-error` con `data-kind="rate_limited"` y `"Vuelve más tarde."`. `rate-limit-countdown` con `toHaveCount(0)`. La caja está habilitada |
| CA-6 (`ask-errors.spec.ts`, T4), en `/es` y `/en` | `fulfillError(route, 503, "quota_exhausted")`, y en `/es` también `sse([sources, delta "Texto parcial", ["error", { code: "quota_exhausted", message: "mensaje-interno-api" }]])` | `data-kind="quota_exhausted"`, título, body y `"Vuelve mañana."`. Sin "Reintentar". La caja está habilitada. Con el texto parcial, `answer` lo contiene y queda arriba de la tarjeta |
| CA-7 (`ask-errors.spec.ts`, T4) | `fulfillError` 503 `unavailable` (en `/es` y `/en`), 503 `not_configured`, y el evento `error` con `unavailable` después de `"Texto parcial"` | `data-kind="unavailable"`, título, body, hint y el botón "Reintentar" |
| CA-8 (`ask-errors.spec.ts`, T4) | `route.abort()` (en `/es` y `/en`) | `data-kind="network"`, sus textos y "Reintentar" |
| CA-8, genérica (`ask-errors.spec.ts`, T4) | 422 con `detail: []`; `fulfillError(route, 500, "otro_codigo")`; un evento conocido con JSON inválido; un stream sin `done` | `data-kind="generic"`, los textos genéricos de la 003 y "Reintentar" |
| CA-8, stream cortado (`ask-errors.spec.ts`, T4) | `streamAskByHand`: `sse([sources, ["delta", { text: "Texto parcial" }]])`, y después `fail()` (hallazgo 4) | `data-kind="generic"`, no `network`. `answer` contiene `"Texto parcial"` y queda arriba de la tarjeta |
| CA-9 (`ask-errors.spec.ts`, T4) | Primer POST: `sse([sources, delta "Texto parcial", error unavailable])`. Segundo: espera un `deferred` y después responde `happyBody` | Clic en "Reintentar". Mientras espera: `requests` tiene 2 cuerpos iguales a `{ question: "¿Qué es Depends?" }`, `ask-error` con `toHaveCount(0)`, `answer` sin `"Texto parcial"`, `ask-status` con "Buscando en la documentación…", y la caja vacía y deshabilitada. Al resolver: `answer` contiene `"Pydantic"` |
| CA-10 (`ask-errors.spec.ts`, T4) | En todos los tests de error de arriba | La tarjeta no contiene `"mensaje-interno-api"`, no sale el aviso final, y el texto parcial, si lo hay, queda arriba de la tarjeta |

**Tests de antes que cambian:**
- `e2e/ask-errors.spec.ts` (T4): la tabla `failures` de la 003 se reescribe con los tipos de arriba. El test "tras una falla se puede preguntar de nuevo" sigue igual, y "un evento de nombre desconocido" también.
- `e2e/ask-sources.spec.ts`, CA-2 de la 004: sigue pasando sin cambios (`sources` con `toHaveCount(0)`).
- `src/lib/ask/state.test.ts`: el estado `initial`, los dos `toEqual` de estado completo, y las llamadas a `done` (T1) y a `fail` (T3), como dice la tabla.
- `src/lib/ask/client.test.ts` (T3): la lectura que falla a mitad de camino pasa de `network` a `incomplete`.

## Riesgos

- **La frase está copiada del backend.** Si el backend la cambia, el "no encontrado" del LLM deja de detectarse y se ve como respuesta normal (el de `llm_called: false` sigue funcionando). Se acepta: es una constante con un comentario que apunta a `prompts.py`.
- **Retener el texto** demora el comienzo de una respuesta que empieza igual que la frase (`"No encontré…"` o `"No."`), hasta que se aparta. En la práctica son unas pocas palabras. Si la respuesta falla en ese momento, lo retenido no aparece arriba de la tarjeta (la excepción de CA-10).
- **El reloj falso de Playwright** (`page.clock`) controla `setTimeout`, `setInterval` y `Date`. Se instala antes de `goto` y no se pausa, así que la página carga normal. Los textos esperados toleran unos 25 s entre la instalación y la respuesta 429 (`Retry-After: 18750` deja 30 s de margen dentro del minuto). Si un test resulta inestable, el tester lo ajusta con `pauseAt` después de que aparece la tarjeta.
- **`animated-counter` puede no respetar `prefers-reduced-motion`:** el implementador lo revisa en el archivo y, si hace falta, le pasa `duration={0}` (ver `RateLimitCountdown`).
- **El `alert.tsx` de base-nova** delega estilos en clases `cn-alert-*`. Si esas clases pisan el borde izquierdo o el fondo, se ajustan con clases en el componente, no en el CSS global.
- **Recargar la página libera la caja durante el límite.** Está fuera de alcance: la próxima pregunta vuelve a dar 429 y a mostrar la cuenta.
- **`useCountdown` corre un intervalo de 1 s** mientras dura la cuenta, hasta ~24 h. Es barato y se limpia al desmontar o al cambiar de pregunta.
