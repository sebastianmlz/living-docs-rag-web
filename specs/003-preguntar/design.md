# Diseño: Preguntar y leer la respuesta

## Enfoque

- **Un solo componente de cliente orquesta la página:** `AskPanel`. Recibe del servidor los textos y dos "ranuras" ya renderizadas: la bienvenida y el encabezado compacto. Así `Welcome` y `CompactHeader` siguen siendo Server Components.
- **El estado vive en un reducer puro** (`src/lib/ask/state.ts`) con tests unitarios. La red, el ritmo de escritura y el tiempo van en hooks chicos.
- **El stream se lee con `fetch` y `EventSourceParserStream`** de `eventsource-parser/stream`. Cada evento se valida con zod en un único archivo de eventos, como pide `AGENTS.md`.
- **"Terminado" quiere decir terminado de mostrar.** La respuesta está completa cuando llegó `done` *y* el texto revelado alcanzó al recibido. Recién ahí salen el aviso, se va el cursor y se habilita la caja.
- **Las animaciones usan lo que ya hay:**
  - el paso de bienvenida a encabezado es un `<ViewTransition>` compartido de React, como en la 002;
  - las palabras aparecen con un fundido de CSS;
  - el estado, el código y el aviso salen de RareUI.

**Alternativas descartadas:**
- `useChat` o el AI SDK: no hablan el protocolo de eventos de esta API, y suman mucho para un solo endpoint.
- `rehype-highlight`: `CodeBlock` de RareUI da encabezado, copiar y tema desde un acento. `AGENTS.md` ya lo dice.
- `WebSearchAnswer` de RareUI para el palabra a palabra: escribe un contenido fijo por caracteres, no un markdown que va creciendo.
- Un servidor SSE local para los e2e: suma infraestructura de pruebas. Lo que `page.route` no puede simular (ver Pruebas) se cubre con tests unitarios.

**Código modular (lo pidió el usuario):**
- Un archivo por trabajo y ninguno de más de ~120 líneas.
- La lógica pura va en `src/lib/` con tests.
- Los textos viven solo en los diccionarios.

## Componentes afectados

```
src/
├── app/
│   ├── [lang]/page.tsx              <main> con <AskPanel>, la bienvenida y el encabezado compacto como ranuras
│   └── globals.css                  fundido de palabras, cursor, CSS de las transiciones de la pregunta
├── lib/
│   ├── ask/
│   │   ├── question.ts              MIN_QUESTION, MAX_QUESTION, normalizeQuestion, canSubmit (+ test)
│   │   ├── events.ts                esquemas zod de los 4 eventos, parseAskEvent (+ test)
│   │   ├── client.ts                streamAsk, AskFailure (+ client.test.ts)
│   │   ├── state.ts                 askReducer, isBusy (+ test)
│   │   └── reveal.ts                nextShown (+ test)
│   ├── markdown/
│   │   ├── rehype-word-fade.ts      envuelve palabras en <span class="word"> (+ test)
│   │   └── code.ts                  languageOf, codeText (+ test)
│   └── i18n/
│       ├── format.ts                fill(template, vars) (+ test)
│       └── dictionaries/{es,en}.ts  claves nuevas: ask.*, compact.*
├── components/
│   ├── ui/
│   │   ├── textarea.tsx             shadcn
│   │   ├── ai-status.tsx            RareUI, adaptado a la paleta
│   │   ├── code-block.tsx           RareUI, con etiquetas de copiar por prop
│   │   └── toast.tsx                RareUI (Sonner), adaptado a la paleta
│   └── ask/
│       ├── ask-panel.tsx            (cliente) arma la vista según la fase
│       ├── use-ask.ts               reducer + streamAsk + startTransition
│       ├── use-reveal.ts            ritmo de escritura
│       ├── use-elapsed.ts           segundos desde el envío
│       ├── composer.tsx             caja + botón, Enter y Shift+Enter
│       ├── compact-header.tsx       (server) logo + h1 compacto
│       ├── ask-status.tsx           AiStatus + role="status"
│       ├── answer.tsx               markdown, aria-busy, cursor
│       ├── markdown-components.tsx  a, img, pre, code, table, h1–h6
│       └── error-card.tsx           tarjeta genérica
README.md                            sección Credits con el link a RareUI
```

**Dependencias:**
- `pnpm add remark-gfm` y `pnpm remove rehype-highlight`.
- Las piezas de RareUI se agregan con `pnpm dlx shadcn@latest add swamimalode07/rare-ui/<pieza>`: `ai-status`, `code-block` y `toast`. El CLI suma `motion`, `prism-react-renderer` y `sonner`.
- La caja usa `pnpm dlx shadcn@latest add textarea`.

## Contratos

### Lo que manda la API (sacado de Engram y de `living-docs-rag-api`)

El implementador no tiene Engram: esto es todo lo que necesita del backend.

- **`POST ${NEXT_PUBLIC_API_URL}/ask`**, con `Content-Type: application/json` y cuerpo `{"question": "<3 a 1000 caracteres>"}`. No se mandan `mode`, `k` ni `rerank`: valen los valores por defecto del backend.
- **La búsqueda ocurre *antes* de abrir el stream.** Por eso hay dos clases de error:
  - **Antes del stream, por HTTP:** 429 `rate_limited` (con `Retry-After`), 503 `quota_exhausted`, `unavailable` o `not_configured`, 422 (pregunta inválida) y 413/411 `body_too_large`. El cuerpo es `{"detail": {"code": "...", "message": "..."}}`, salvo el 422, que trae `{"detail": [ ... ]}`. El `message` está siempre en español: **la interfaz no lo muestra**, arma sus propios textos.
  - **Durante el stream:** un evento `error` con `{code, message}`, y `code` es `quota_exhausted` o `unavailable`.
- **Respuesta 200 (`text/event-stream`), en este orden:**
  1. `sources`: `[{ "id": 1, "section": "...", "url": "https://...", "path": "..." }, ...]`. Puede venir vacío. La 003 no lo muestra.
  2. `delta`: `{ "text": "..." }`, cero o más veces.
  3. `done` o `error`.
- **`done` trae:**
  - siempre `retrieval_ms` (número) y `llm_called` (booleano);
  - cuando `llm_called` es `true`, además `model`, `first_token_ms` (número o `null`), `total_ms`, `input_tokens` y `output_tokens` (número o `null`).
- **Sin fuentes** llega un solo `delta` con una frase fija en español ("No encontré esto en la documentación de FastAPI…") y `done` con `llm_called: false`. En la 003 se ve como una respuesta normal.
- **El texto trae citas `[1]`, `[2][3]`,** que en la 003 se ven como texto plano. Responde en el idioma de la pregunta.
- **`sse-starlette` manda comentarios `: ping`** cada tanto. El parser los ignora solo.
- **CORS:** la API expone `Retry-After` y acepta `Content-Type`.

### `src/lib/ask/question.ts` (pura)

- `MIN_QUESTION = 3` y `MAX_QUESTION = 1000`.
- `normalizeQuestion(raw)` devuelve `raw.trim()`.
- `canSubmit(raw)` es `true` si `normalizeQuestion(raw).length` está entre 3 y 1000.

### `src/lib/ask/events.ts` (el único archivo con tipos a mano)

Esquemas zod no estrictos: aceptan claves de más, para que un campo nuevo del backend no rompa nada.

```ts
const sourcesSchema = z.array(z.object({ id: z.number().int(), section: z.string(), url: z.string(), path: z.string() }));
const deltaSchema = z.object({ text: z.string() });
const doneSchema = z.object({
  retrieval_ms: z.number(), llm_called: z.boolean(),
  model: z.string().optional(), first_token_ms: z.number().nullable().optional(), total_ms: z.number().optional(),
  input_tokens: z.number().nullable().optional(), output_tokens: z.number().nullable().optional(),
});
const errorSchema = z.object({ code: z.string(), message: z.string() });
```

- `type AskEvent` es la unión discriminada por `type`: `sources`, `delta`, `done` y `error`, cada una con su `data`.
- **`parseAskEvent({ event, data }): AskEvent | null`:**
  - Devuelve `null` si `event` no es uno de los 4 nombres. Eso incluye `undefined`, es decir, un mensaje sin línea `event:`.
  - Si el nombre es conocido pero `data` no es JSON o no pasa su esquema, lanza `AskFailure({ kind: "invalid_event" })`.

### `src/lib/ask/client.ts`

- **`class AskFailure extends Error`**, con `kind: "network" | "http" | "invalid_event" | "api_error" | "incomplete"`, más `status?: number` y `code?: string`. La 005 usa `kind`, `status` y `code` para elegir la tarjeta; la 003 los ignora.
- **`async function* streamAsk(question: string): AsyncGenerator<Extract<AskEvent, { type: "sources" | "delta" | "done" }>>`:**
  1. La URL base sale de `process.env.NEXT_PUBLIC_API_URL`, sin `/` al final, como en `health.ts`. Si no hay URL, lanza `network`.
  2. Hace `fetch(\`${base}/ask\`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) })`. Si `fetch` rechaza, lanza `network`.
  3. Si `!res.ok`, lanza `http` con `status`. Si el cuerpo es JSON con `detail.code` string, lo copia en `code`; si no, deja `code` sin definir.
  4. Si no hay `res.body`, lanza `incomplete`.
  5. Lee `res.body.pipeThrough(new TextDecoderStream()).pipeThrough(new EventSourceParserStream())`. Para cada mensaje llama a `parseAskEvent`:
     - `null`: lo saltea;
     - `error`: lanza `api_error` con su `code`;
     - `sources` o `delta`: lo entrega (`yield`);
     - `done`: lo entrega y termina, sin leer más.
  6. Si el stream termina sin `done`, lanza `incomplete`. Si la lectura falla a mitad de camino, lanza `network`.
- No usa `AbortController`. Si la página se oculta (cambio de idioma con Cache Components), la petición termina igual, y el estado queda guardado para cuando se vuelva.

### `src/lib/ask/state.ts` (pura)

```ts
type AskPhase = "idle" | "searching" | "generating" | "writing" | "complete" | "failed";
type AskState = { phase: AskPhase; id: number; question: string; text: string; doneReceived: boolean; startedAt: number; finishedAt: number | null };
```

**Estado inicial:** `{ phase: "idle", id: 0, question: "", text: "", doneReceived: false, startedAt: 0, finishedAt: null }`.

| Acción | Efecto |
| --- | --- |
| `{ type: "submit", question, now }` | `phase: "searching"`, `id + 1`, `question`, `text: ""`, `doneReceived: false`, `startedAt: now`, `finishedAt: null` |
| `{ type: "sources" }` | Si la fase es `searching`, pasa a `generating`; si no, no cambia |
| `{ type: "delta", text }` | Si la fase es `searching`, `generating` o `writing`, pasa a `writing` y agrega `text` al final; si no, no cambia |
| `{ type: "done" }` | `doneReceived: true`, sin cambiar la fase |
| `{ type: "revealed", now }` | Si `doneReceived` y la fase es `searching`, `generating` o `writing`, pasa a `complete` con `finishedAt: now`; si no, no cambia |
| `{ type: "fail", now }` | Si la fase es `searching`, `generating` o `writing`, pasa a `failed` con `finishedAt: now` y conserva `text`; si no, no cambia |

- `isBusy(state)` es `true` en `searching`, `generating` y `writing`.
- `completedSeconds(state)` vale `Math.max(1, Math.round((finishedAt - startedAt) / 1000))`.

### `src/lib/ask/reveal.ts` (pura)

**`nextShown(text: string, shown: number): number`** devuelve hasta qué carácter mostrar en el próximo paso:
- Si `shown >= text.length`, devuelve `text.length`.
- Si no, sea `pending = text.slice(shown)` y `words` la cantidad de palabras en `pending` (secuencias sin espacios). Avanza `step = Math.max(1, Math.ceil(words / 10))` palabras completas, y cada palabra incluye los espacios que tiene antes. Devuelve la posición del final de la última palabra avanzada.
- Si `pending` son solo espacios, devuelve `text.length`.
- Ejemplos:
  - `nextShown("hola mundo", 0)` es `4`, y `nextShown("hola mundo", 4)` es `10`;
  - con 30 palabras pendientes avanza 3.

### Hooks

**`useElapsed(startedAt, active)`** devuelve los segundos enteros desde `startedAt`, con `Math.floor`. Se actualiza cada 1 s con `setInterval` mientras `active` sea `true`.

**`useReveal(text, { instant })`** devuelve `{ shown: string, caughtUp: boolean }`:
- Mientras `shown.length < text.length`, cada 40 ms aplica `nextShown`.
- **Muestra todo de una** si `instant` es `true`, si `matchMedia("(prefers-reduced-motion: reduce)")` se cumple o si `document.visibilityState === "hidden"`.
- **Al cambiar a una pregunta nueva** (`text` vuelve a `""`), arranca de cero.

**`useAsk()`** devuelve `{ state, submit }`. `submit(question)`:
1. Dentro de `startTransition(() => { addTransitionType("ask-submit"); dispatch({ type: "submit", question, now: Date.now() }) })`.
2. Fuera de la transición recorre `streamAsk(question)` y despacha `sources`, `delta` y `done`. Ante cualquier error despacha `fail` con `now`.

### Vista: `AskPanel` (cliente)

**Props:**
- `texts`: el objeto `dict.ask`, solo strings.
- `welcome: ReactNode`: es `<Welcome dict={dict} />`.
- `compactHeader: ReactNode`: es `<CompactHeader dict={dict} />`.

**Arma, de arriba hacia abajo:**
1. **Cabecera:**
   - `phase === "idle"`: la ranura `welcome`;
   - en cualquier otra fase: la ranura `compactHeader`.

   Las dos van dentro de `<ViewTransition name="ask-brand" share={{ "ask-submit": "ask-morph", default: "none" }} default="none">`.
2. **Bloque de la pregunta**, solo si `phase !== "idle"`, con `key={state.id}`. Va dentro de `<ViewTransition enter={{ "ask-submit": "ask-enter", default: "none" }} default="none">`. Contiene:
   - `<h2>` con `state.question`, con el estilo de título de sección de `DESIGN.md` y `whitespace-pre-wrap` (la pregunta puede tener saltos de línea);
   - `<AskStatus>` si la fase es `searching` o `generating`;
   - `<Answer>` siempre;
   - `<ErrorCard>` si la fase es `failed`, después de `<Answer>`.
3. **`<Composer>`** al pie, `sticky bottom-0`.
4. **`<Toaster position="bottom-center">`**, con `offset.bottom` igual a la altura de la caja más 12px. La altura se mide con un `ResizeObserver` sobre la caja.

**Efectos:**
- **Revelado completo:** cuando `state.doneReceived` y `useReveal(...).caughtUp`, despacha `revealed`.
- **Al pasar a `complete`** (una vez por `id`):
  - `toast.success(fill(texts.complete, { seconds: completedSeconds(state) }), { duration: 3000 })`;
  - foco en la caja.
- **Al pasar a `failed`:** foco en la caja. `useReveal` se llama con `instant: true`, así que el texto pendiente se muestra de golpe.
- **Al pasar de `idle` o `complete` o `failed` a `searching`:** `window.scrollTo({ top: 0, behavior })`, con `behavior` en `"auto"` si hay movimiento reducido y `"smooth"` si no.

### `Composer` (cliente)

- **Es un `<form>`** con el `Textarea` de shadcn y un `Button` `type="submit"`, que usa la variante por defecto (teal) con el texto `texts.submit`.
- **El `Textarea`:**
  - `aria-label={texts.label}`, `placeholder={texts.placeholder}`, `maxLength={MAX_QUESTION}` y `rows={1}`;
  - crece con `field-sizing: content`, que ya trae el de shadcn, hasta `max-h` de 6 líneas, y después hace scroll.
- **El estado del texto es local:** queda escrito después de enviar.
- **Bloqueo:**
  - `disabled={busy}` en la caja y en el botón;
  - además, el botón queda `disabled` si `!canSubmit(value)`.
- **`onKeyDown`:** con `Enter` sin `Shift` y `!event.nativeEvent.isComposing`, llama a `preventDefault()` y, si `canSubmit(value)`, envía. Con `Shift+Enter` deja el comportamiento por defecto (salto de línea).
- **`onSubmit`:** `preventDefault()` y `submit(normalizeQuestion(value))`, solo si `canSubmit` y `!busy`.
- **El foco se expone con un `ref`** para que `AskPanel` lo devuelva a la caja.

### `CompactHeader` (server)

- Una fila centrada: `<FastApiLogo label={dict.welcome.logoLabel} className="size-7" />` y `<h1>` con `compact.title`.
- El `<h1>` va en 1.25rem, peso 600 e interlineado 1.25.
- Al desaparecer la bienvenida, la página sigue teniendo un solo `<h1>`.

### `AskStatus` (cliente)

```tsx
<div data-testid="ask-status">
  <span role="status" className="sr-only">{label}</span>
  <AiStatus aria-hidden state={phase} states={states} timer={false} detail={fill(texts.elapsed, { seconds })} />
</div>
```

- `states` define dos estados:
  - `searching`: `{ label: texts.searching, icon: <AiStatusIcon state="researching" /> }`;
  - `generating`: `{ label: texts.generating, icon: <AiStatusIcon state="writing" /> }`.
- **Los segundos los cuenta `useElapsed`,** no el temporizador interno de `AiStatus`, que podría reiniciarse al cambiar de estado. Así hay un solo contador desde el envío, y el formato es nuestro.
- **El `role="status"` lleva solo la etiqueta,** sin los segundos: así el lector de pantalla no anuncia un número nuevo cada segundo.

### `Answer` (cliente)

- **Contenedor:** `<section data-testid="answer" aria-busy={busy} className="answer">`. Existe desde el envío, vacío, con `aria-busy="true"`.
- **Markdown:** `<Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeWordFade]} components={markdownComponents}>{shown}</Markdown>`.
- **Seguridad:** sin `rehype-raw` y sin `skipHtml`. `react-markdown` muestra el HTML del texto como texto. `urlTransform` queda con su valor por defecto, que limpia `javascript:` y similares.
- **Cursor:**
  - va por CSS, no por estado, en `.answer[aria-busy="true"]` y solo si ya hay texto;
  - es una barra teal de 2px × 1em al final del último bloque de texto (`::after`);
  - si el último bloque es código, va debajo del bloque;
  - parpadea con `steps(1)` cada 1 s; con movimiento reducido no parpadea.

### `markdownComponents`

- **`a`:**
  - `<a href target="_blank" rel="noopener noreferrer">`;
  - teal, con subrayado de 1px que pasa a 2px en hover.
- **`img`:** no renderiza `<img>`. Devuelve `<span className="text-muted-foreground">{alt}</span>`, y nada si no hay `alt`.
- **`pre`:**
  - toma el `<code>` hijo del nodo hast;
  - el lenguaje sale de `languageOf(className)`;
  - el texto sale de `codeText(node)`, sin el `\n` final;
  - renderiza `<CodeBlock data-testid="code-block" code language accent="#009688" mode="auto" copyLabel={texts.copyCode} copiedLabel={texts.copied} />`.
- **`code`:** solo llega el código en línea, porque `pre` ya resuelve los bloques. Es una pastilla con `bg-muted`, `font-mono`, 0.9375em, padding horizontal de 0.25em y radio de 4px.
- **`table`:** va envuelta en `<div className="overflow-x-auto">`, con bordes `border` y celdas con padding.
- **Títulos:** el nivel `n` del markdown se renderiza como `h{min(n + 2, 6)}`. Así `#` es `h3`, `##` es `h4` y `###` es `h5`, y quedan debajo del `<h2>` de la pregunta.

**`src/lib/markdown/code.ts`** (pura):
- `languageOf("language-python")` da `"python"`, y `languageOf(undefined)` da `"text"`.
- `codeText(node)` concatena el texto del nodo hast y le quita un `\n` final.

**`src/lib/markdown/rehype-word-fade.ts`** (pura, un plugin de rehype):
- Recorre el árbol y parte cada nodo `text` en palabras y espacios. Cada palabra queda en `<span class="word">`, y los espacios quedan como texto.
- No entra en `pre` ni en `code`.

### `CodeBlock` (RareUI, adaptado)

Se agrega con el CLI y se edita lo justo, conservando el comentario de licencia de arriba:
- **Props nuevas `copyLabel` y `copiedLabel`:**
  - el botón de copiar lleva `aria-label={copied ? copiedLabel : copyLabel}`;
  - el texto visible del botón, si tiene, sale de las mismas props.
- **Las demás props** (`data-testid` y otras) llegan al `div` raíz, como ya hace `React.ComponentProps<'div'>`.
- **El acento** es `#009688`, el teal de FastAPI, uno solo para los dos temas. `mode="auto"` sigue la clase `dark`.
- **Lenguajes:** si un lenguaje no está en el paquete de Prism de `prism-react-renderer` (por ejemplo, `bash` o `diff`), se ve como texto plano. Las líneas `+`/`-` de colores quedan fuera.

### `AiStatus` y `toast` (RareUI, adaptados)

Se agregan con el CLI. Los colores fijos se cambian por variables de la paleta, conservando el comentario de licencia:
- **`AiStatus`:** el shimmer pasa de `#868593` a `var(--muted-foreground)`, y el brillo, a `var(--foreground)`.
- **`toast`:**
  - el fondo usa `var(--popover)`, el borde `var(--border)` y el texto `var(--foreground)`;
  - el ícono de éxito usa `var(--primary)`;
  - radio de 6px y sin sombra decorativa: a lo sumo un borde.
- **Al agregar cualquier pieza** puede que el CLI quiera escribir `src/lib/utils.ts`, por la dependencia `utils` de RareUI. **No se usa `--overwrite`:** si igual cambia ese archivo, se restaura. El `cn` de shadcn ya existe.

### `ErrorCard` (server o cliente)

```tsx
<div data-testid="ask-error" role="alert" className="…">
  <CircleAlert aria-hidden className="text-destructive" />
  <h3>{texts.errorTitle}</h3>
  <p>{texts.errorBody}</p>
  <p>{texts.errorHint}</p>
</div>
```

- Fondo `bg-muted`, borde izquierdo de 3px en `--destructive` y radio de 6px.
- No muestra el `message` de la API ni el detalle de la falla.

### Diccionarios

Se agregan a `es.ts` y `en.ts`. Los `{seconds}` se completan con `fill`. `…` es el carácter U+2026, no tres puntos.

| Clave | `es` | `en` |
| --- | --- | --- |
| `ask.label` | `Tu pregunta` | `Your question` |
| `ask.placeholder` | `Pregunta algo sobre FastAPI…` | `Ask something about FastAPI…` |
| `ask.submit` | `Preguntar` | `Ask` |
| `ask.searching` | `Buscando en la documentación…` | `Searching the docs…` |
| `ask.generating` | `Generando respuesta…` | `Generating the answer…` |
| `ask.elapsed` | `{seconds} s` | `{seconds} s` |
| `ask.complete` | `Respuesta completa en {seconds} s` | `Answer complete in {seconds} s` |
| `ask.copyCode` | `Copiar código` | `Copy code` |
| `ask.copied` | `Copiado` | `Copied` |
| `ask.errorTitle` | `No se pudo completar la respuesta` | `The answer couldn't be completed` |
| `ask.errorBody` | `Algo falló al consultar la documentación: puede ser la conexión o el servidor.` | `Something went wrong while querying the docs: it may be the connection or the server.` |
| `ask.errorHint` | `Intenta de nuevo en un momento.` | `Try again in a moment.` |
| `compact.title` | `Búsqueda en la documentación de FastAPI` | `FastAPI docs search` |

**`fill(template, vars)`** (`src/lib/i18n/format.ts`):
- Reemplaza cada `{clave}` por `String(vars[clave])`.
- Si la clave no está en `vars`, deja `{clave}` tal cual.

### CSS (`globals.css`)

- **`.word`:** `animation: word-in var(--duration-base) var(--ease-out) both`, con `@keyframes word-in` de `opacity: 0` a `1`.
- **Cursor:** `@keyframes caret-blink` con `steps(1)`. Las reglas `::after` de la sección `Answer`.
- **Transiciones de la pregunta:**
  - `::view-transition-group(.ask-morph)` dura `--duration-reveal` con `--ease-out`;
  - `::view-transition-new(.ask-enter)` va de opacidad 0 y `translateY(8px)` a 1 y 0, en `--duration-base`, con `--ease-out` y 120ms de demora.
- **Con `prefers-reduced-motion: reduce`:**
  - `.word` y el cursor van sin animación;
  - las View Transitions ya quedan en 0s por la regla de la 002.

### `page.tsx`

```tsx
<main className="flex flex-1 flex-col px-4 sm:px-6">
  <div className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col xl:max-w-[calc(68ch+21rem)]">
    <AskPanel texts={dict.ask} welcome={<Welcome dict={dict} />} compactHeader={<CompactHeader dict={dict} />} />
  </div>
</main>
```

- El espacio de arriba de la bienvenida, `pt-[clamp(3.5rem,18svh,10.5rem)]`, pasa a `AskPanel`, que lo aplica solo en `idle`.
- Con el encabezado compacto, el espacio de arriba es de 1.5rem.
- `Welcome` no cambia.

## Dirección visual

Sigue `DESIGN.md`. Esta feature le agrega lo siguiente (ya escrito ahí, en las secciones marcadas "desde la 003"):

- **Encabezado compacto:**
  - logo de 28px y título de 1.25rem/600;
  - centrado en la columna: es la única excepción a "todo alineado a la izquierda";
  - aparece encogiendo la bienvenida.
- **Caja de pregunta:**
  - fija al pie, sobre el papel;
  - el `textarea` lleva borde de regla, radio de 6px y anillo teal con el foco;
  - el botón con texto, teal, se hunde levemente al presionar (`active:translate-y-px`).
- **Respuesta:**
  - texto en 1rem/1.6;
  - títulos de la respuesta en 1.25rem/600 (`h3`) y 1rem/600 (`h4`–`h6`);
  - listas con sangría de 1.25rem;
  - tablas con bordes de regla;
  - código en línea como pastilla sobre la superficie.
- **Código:**
  - `CodeBlock` de RareUI con el acento `#009688`;
  - los colores de sintaxis son la única excepción a "un solo acento", y solo dentro de los bloques.
- **Error:** superficie con un borde izquierdo de 3px en `--destructive`, e ícono de alerta.
- **Movimiento nuevo**, siempre como respuesta a una acción:
  - la bienvenida se encoge hasta el encabezado (450ms);
  - la pregunta entra subiendo 8px;
  - las palabras aparecen con un fundido (240ms);
  - el cursor parpadea;
  - el estado tiene shimmer;
  - el aviso trae un check animado.

  Con movimiento reducido no se anima nada.

**Revisado contra lo genérico:**
- Se evitó el círculo con flecha de ChatGPT, la caja flotante con sombra y vidrio, y los degradados en el estado.
- La caja es un borde de regla sobre el papel.
- Las piezas de RareUI se tiñen con la paleta, no con sus grises por defecto.

## Seguridad

- **XSS:** el texto del LLM pasa por `react-markdown` sin `rehype-raw`, así que el HTML se muestra como texto. No hay `dangerouslySetInnerHTML`. `urlTransform` por defecto limpia `javascript:`, `data:` y otros esquemas peligrosos.
- **Links:** `rel="noopener noreferrer"` y `target="_blank"`.
- **Imágenes:** no se cargan. Un LLM no puede hacer que el navegador pida URLs de afuera (rastreo).
- **Validación:** cada evento se valida con zod antes de usarse. Un evento inválido corta la lectura.
- **Mensajes de error:** no se muestra el `message` de la API ni detalles internos. La interfaz usa sus propios textos.
- **Variables:** no hay variables nuevas ni secretos. La pregunta va directo a la API con CORS, como `/health`.

## Pruebas

**Limitación de Playwright:** `route.fulfill` entrega el cuerpo entero de una vez, no por partes. Por eso un e2e no puede ver el estado *entre* `sources` y el primer `delta` ("Generando respuesta…"), ni el cursor a mitad de la respuesta. Esas dos cosas se prueban con tests unitarios (ver la tabla de abajo). Lo demás de CA-5 y CA-8 sí es e2e.

### Unitarias (Vitest), junto al código

| Archivo | Qué prueba |
| --- | --- |
| `src/lib/ask/question.test.ts` | `canSubmit`: `""`, `"ab"`, `"  ab  "` dan `false`; `"abc"`, `" abc "` y 1000 caracteres dan `true`; 1001 caracteres dan `false`. `normalizeQuestion` quita espacios |
| `src/lib/ask/events.test.ts` | Los 4 eventos válidos, incluido `done` con `llm_called: false` y sin métricas. Nombre desconocido o `undefined` da `null`. `delta` sin `text`, `data` que no es JSON o `sources` que no es lista lanzan `AskFailure` con `kind: "invalid_event"` |
| `src/lib/ask/client.test.ts` (`// @vitest-environment node`) | `fetch` simulado con `vi.stubGlobal`, que devuelve `new Response(stream)` con el stream partido en pedazos arbitrarios, incluso a mitad de un evento: entrega `sources`, `delta` y `done` en orden e ignora `: ping` y eventos desconocidos. Errores: `fetch` que rechaza da `network`; 503 con `{detail:{code:"unavailable"}}` da `http`, `status: 503`, `code: "unavailable"`; 422 da `http` sin `code`; evento `error` da `api_error`; stream sin `done` da `incomplete`. Además, el cuerpo enviado es `{"question": ...}` |
| `src/lib/ask/state.test.ts` | Todas las filas de la tabla del reducer. En particular, **CA-5:** `submit` lleva a `searching`, `sources` a `generating` y el primer `delta` a `writing`. **CA-8:** `done` solo no completa; `revealed` sin `done` tampoco; `done` + `revealed` completa. `fail` conserva el texto, y `submit` después de `complete` limpia todo |
| `src/lib/ask/reveal.test.ts` | Los ejemplos de `nextShown`, el avance acelerado con 30 y con 100 palabras, y los espacios pendientes |
| `src/lib/markdown/rehype-word-fade.test.ts` | Envuelve palabras de un `<p>` y deja intactos `pre` y `code` |
| `src/lib/markdown/code.test.ts` | `languageOf` y `codeText` (quita solo un `\n` final) |
| `src/lib/i18n/format.test.ts` | `fill` con una clave, con dos y con una que falta |

### E2E (Playwright)

**Reglas generales:**
- Todos los archivos de esta feature usan `test.use({ reducedMotion: "reduce" })`: el texto aparece entero al llegar, y la respuesta se completa apenas termina el cuerpo.
- `/health` no se simula: falla sola y no afecta.

**Ayudante `e2e/support/ask.ts`** (lo escribe el tester en T2):
- **`sse(events: [name: string, data: unknown][]): string`** arma el cuerpo: `event: <name>\ndata: <JSON.stringify(data)>\n\n` por evento. Si `data` ya es un string, lo usa tal cual: sirve para mandar JSON inválido.
- **`mockAsk(page, respond)`** registra `page.route(\`${API_URL}/ask\`, …)`:
  - Si `route.request().method() === "OPTIONS"`, responde 204 con `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST` y `Access-Control-Allow-Headers: Content-Type`. Si Playwright ya resuelve el preflight solo, esta rama no se usa.
  - Si no, cuenta el POST, guarda `postDataJSON()` y llama a `respond(route)`.
  - Devuelve `{ requests: unknown[] }` para revisar cuántos POST hubo y con qué cuerpo.
- **`fulfillSse(route, body)`:** `route.fulfill({ status: 200, contentType: "text/event-stream", headers: { "Access-Control-Allow-Origin": "*" }, body })`.
- **`deferred()`:** una promesa que el test resuelve a mano. Sirve para sostener la respuesta y mirar el estado "Buscando…".
- **`happyBody`:** `sources` con 1 fuente, `delta` `"FastAPI usa "`, `delta` `"Pydantic [1]."` y `done` con `{ retrieval_ms: 40, llm_called: true, model: "m", first_token_ms: 300, total_ms: 900, input_tokens: 10, output_tokens: 5 }`.

**Cómo se encuentra cada elemento:**

| Elemento | Cómo se encuentra |
| --- | --- |
| Caja | `page.getByRole("textbox", { name: "Tu pregunta" })` (en `/en`: `"Your question"`) |
| Botón | `page.getByRole("button", { name: "Preguntar" })` (en `/en`: `"Ask"`) |
| Bienvenida | `page.getByRole("heading", { level: 1, name: "¿Qué quieres saber de FastAPI?" })` |
| Encabezado compacto | `page.getByRole("heading", { level: 1, name: "Búsqueda en la documentación de FastAPI" })` (en `/en`: `"FastAPI docs search"`) y `page.getByRole("img", { name: "Logo de FastAPI" })` |
| Pregunta enviada | `page.getByRole("heading", { level: 2, name: "<pregunta sin espacios al inicio ni al final>" })` |
| Estado | `page.getByTestId("ask-status")`, que contiene la etiqueta y `/\d+ s/` |
| Respuesta | `page.getByTestId("answer")`, con `aria-busy` en `"true"` o `"false"` |
| Bloque de código | `answer.getByTestId("code-block")` |
| Botón de copiar | `answer.getByRole("button", { name: "Copiar código" })` (en `/en`: `"Copy code"`) |
| Aviso final | `page.getByText(/^Respuesta completa en \d+ s$/)` (en `/en`: `/^Answer complete in \d+ s$/`) |
| Tarjeta de error | `page.getByTestId("ask-error")`, con `role="alert"`. Se busca por `data-testid` porque el anunciador de rutas de Next también usa `role="alert"` |

**Qué hace cada test:**

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`ask-composer.spec.ts`, T2), en `/es` y `/en` | `mockAsk` que cuenta | Con `"ab"` y con `"  ab  "`, el botón está deshabilitado, y Enter deja `requests.length === 0`. Con `"abc"`, se habilita. La caja tiene `maxlength="1000"` |
| CA-2 (`ask-composer.spec.ts`, T2) | `/es`, `happyBody` | Shift+Enter: el valor tiene `\n` y no hubo POST. Enter: un POST |
| CA-3 (`ask-composer.spec.ts`, T2) | `/es`, `respond` espera un `deferred` | Se escribe `"  ¿Qué es Depends?  "` y se hace clic en el botón. `requests` tiene 1 cuerpo, igual a `{ question: "¿Qué es Depends?" }`. Mientras tanto, la caja y el botón están deshabilitados, y la caja sigue con `"  ¿Qué es Depends?  "` |
| CA-4 (`ask-flow.spec.ts`, T2), en `/es` y `/en` | `happyBody` | Antes de enviar se ve la bienvenida. Después, la bienvenida tiene `toHaveCount(0)`, se ven el encabezado compacto, el logo y el `h2` con la pregunta |
| CA-5 (`ask-flow.spec.ts`, T4), en `/es` y `/en` | `respond` espera un `deferred` | Mientras espera, `ask-status` contiene `"Buscando en la documentación…"` (o `"Searching the docs…"`) y `/\d+ s/`. Al resolver con `happyBody`, `ask-status` pasa a `toHaveCount(0)`. "Generando respuesta…" se cubre en `state.test.ts` |
| CA-8 (`ask-flow.spec.ts`, T2 y T8), en `/es` y `/en` | `respond` espera un `deferred` | Mientras espera, `answer` tiene `aria-busy="true"`. Con `happyBody`: `answer` con el texto `"FastAPI usa Pydantic [1]."` y `aria-busy="false"`; la caja y el botón habilitados y la caja `toBeFocused()`. T8 suma el aviso final con su regex |
| CA-9 (`ask-flow.spec.ts`, T2) | Primera pregunta con `happyBody` y la segunda con un `deferred` | Después de la segunda, el `h2` de la primera tiene `toHaveCount(0)`, `answer` no contiene `"Pydantic"`, y se ve el `h2` de la segunda. Desde T4, también `ask-status` |
| CA-6 (`ask-markdown.spec.ts`, T5) | `/es`, con los `delta` partidos a mitad de palabra: `"## Tí"`, `"tulo\n\n- uno\n- dos\n\n**negr"`, `"ita** y \`Depends\`\n\n\| a \| b \|\n\|---\|---\|\n\| 1 \| 2 \|\n\n[docs](https://fastapi.tiangolo.com/)\n\n![diagrama](https://example.com/x.png)\n\n<b>hola</b>"` | Dentro de `answer`: `heading` "Título" visible; 2 `listitem`; `strong` con "negrita"; `code` con "Depends"; un `table`; el link "docs" con `target="_blank"` y `rel="noopener noreferrer"`; `img` con `toHaveCount(0)` y el texto "diagrama" visible; el texto `<b>hola</b>` visible y `locator("b")` con `toHaveCount(0)` |
| CA-7 (`ask-markdown.spec.ts`, T6) | `/es`, `context.grantPermissions(["clipboard-read", "clipboard-write"])`, `delta` ``"```python\nfrom fastapi import FastAPI\napp = FastAPI()\n```"`` | `code-block` contiene `"python"` y `"app = FastAPI()"`. Clic en "Copiar código": `navigator.clipboard.readText()`, con `\r\n` pasado a `\n` (Chromium en Windows agrega el `\r`), da exactamente `"from fastapi import FastAPI\napp = FastAPI()"` |
| CA-10 (`ask-errors.spec.ts`, T3) | En `/es`, un test por caso: 503 `{detail:{code:"unavailable",message:"x"}}`; 429 con `Retry-After: 60`; 422 `{detail:[]}`; `route.abort()`; `sources`, `delta "Texto parcial"` y `error {code:"unavailable",message:"x"}`; `delta` con `data` `"{no es json"`; `sources` y `delta "Texto parcial"` sin `done`. En `/en`, solo el 503 | `ask-error` visible, con `role="alert"`, el título, la explicación y la sugerencia del diccionario; sin `"x"` (el mensaje de la API). La caja está habilitada y `toBeFocused()`. Sin aviso final. En los dos casos con "Texto parcial", `answer` lo contiene y su `boundingBox().y` es menor que el de `ask-error` |
| CA-11 (`ask-errors.spec.ts`, T3) | `/es`: `sources`, `delta "Hola "`, evento `metrics` con `{}`, `delta "mundo"` y `done` | `answer` con el texto `"Hola mundo"` y `aria-busy="false"`, y sin `ask-error` |

**Los textos de los tests son los del diccionario, exactos.**

**Al cambiar `page.tsx`, `e2e/home.spec.ts` (CA-5 de la 002) debe seguir pasando:** la bienvenida no cambia mientras no se envíe nada.

## Riesgos

- **`route.fulfill` no hace streaming.** El estado "Generando" y el cursor a mitad de la respuesta no tienen e2e; los cubren `state.test.ts` y la revisión visual del evaluador. Si hiciera falta más, se agrega un servidor SSE local en una tarea aparte.
- **Las piezas de RareUI se conocen por su documentación, no por su código.**
  - Si el botón de copiar de `CodeBlock` no es un `<button>`, o si `AiStatus` no acepta `aria-hidden` en la raíz, el implementador los adapta (editar el archivo agregado está permitido; se conserva la licencia) y lo dice en `motivo`.
  - Si el CLI pide sobrescribir `src/lib/utils.ts`, no se sobrescribe.
- **`prism-react-renderer` trae un conjunto fijo de lenguajes.** Python, JSON y YAML suelen estar. Si `bash` no está, se ve sin colores, y no se agregan lenguajes en esta feature.
- **El plugin de palabras y el markdown que cambia de forma:** cuando el markdown parcial cambia de estructura (por ejemplo, `**negr` pasa a ser negrita), React vuelve a montar esos nodos y esas palabras se funden de nuevo. Es un parpadeo mínimo y se acepta.
- **Las páginas ocultas por Cache Components** tienen el mismo `name="ask-brand"`. Si el navegador ve nombres duplicados, salta la animación, pero la vista cambia igual. Es lo mismo que pasó en la 002 con el idioma.
- **`field-sizing: content` no existe en Firefox:** ahí la caja no crece y hace scroll interno. Se acepta.
- **El navegador ralentiza `setInterval` en pestañas ocultas.** `useReveal` muestra todo de una si la página no está visible.
- **Peso:** `motion`, `prism-react-renderer` y `sonner` suman algunas decenas de KB. Se aceptan por la experiencia que dan.
