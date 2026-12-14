# Diseño: Fuentes y citas

<!-- La spec pasó por dos auditorías. "Hallazgo N" sin más es de la 1.ª; los de la 2.ª dicen "de la 2.ª auditoría". -->

## Enfoque

- **Las fuentes viven en el estado de la pregunta.** El reducer de la 003 guarda la lista del evento `sources`. Así aparece apenas llega, se conserva si la respuesta falla y se borra al enviar otra pregunta, sin lógica aparte.
- **Las citas se convierten en el árbol del markdown, no en el texto.** Un plugin de rehype, `rehypeCitations`, recorre los nodos de texto y cambia cada `[n]` válido por un elemento `<sup>`. Ese elemento lleva el número de la fuente y el número de aparición de la cita en la respuesta (0, 1, 2…). El componente `sup` de `markdownComponents` lo dibuja como una cita. Como trabaja sobre el árbol, nunca entra en código ni en el texto de un link. El plugin corre antes de `rehypeWordFade`, que no parte esas citas.
- **Qué fuentes cita una respuesta se calcula con ese mismo árbol.** `citedIds` arma el markdown con el mismo plugin y junta las citas que salen. Así cuenta exactamente las que se ven, sin reglas aparte sobre el texto.
- **Cada aparición de una cita es única.** Señalar una cita marca solo esa aparición y su fuente. Señalar una fuente de la lista marca todas sus citas (decisión del usuario sobre el hallazgo 6 del auditor).
- **El vínculo entre citas y fuentes es un contexto de React** (`CitationsProvider`) dentro del bloque de cada pregunta, con `key={state.id}`. Guarda:
  - las fuentes por número;
  - qué señala el puntero y qué tiene el foco, por separado;
  - qué fuente está marcada por un clic;
  - el elemento de cada fuente, para bajar hasta él.

  Cambiar de pregunta lo desmonta y lo limpia.
- **Nada de `id` ni de `#ancla` en el DOM** para unir una cita con su fuente. Con Cache Components, la página del otro idioma queda oculta en el DOM con los mismos `id`. Se usan referencias guardadas en el contexto.
- **Lógica pura con tests:**
  - `src/lib/ask/citations.ts`: partir la sección, validar la URL y encontrar citas en un texto;
  - `src/lib/ask/marking.ts`: qué se marca;
  - `src/lib/markdown/cited-ids.ts`: qué fuentes cita una respuesta.

**Alternativas descartadas:**
- Reemplazar `[n]` en el string antes del markdown, por ejemplo con un link `[n](#fuente-n)`: tocaría también el código y dependería de `id` en el DOM.
- Buscar las citas en el texto con expresiones regulares para saber cuáles se citaron: no sabe de links ni de código indentado, y cuenta citas que no se ven (hallazgo 1).
- Dejar la lista con `position: absolute`: no reserva altura y, con una respuesta corta, se encima con el pie (hallazgo 2). Se usa una grilla.
- `Popover` en vez de `Tooltip`: el tooltip alcanza para un nombre, y la doc se abre desde la lista.

**Código modular (como en la 003):** un archivo por trabajo, ninguno de más de ~120 líneas, y los textos solo en los diccionarios. `AskPanel` ya es largo: lo nuevo va en `SourceList`, `Citation`, `CitationsProvider` y `useCitedIds`, y en `AskPanel` solo se agregan unas líneas.

## Componentes afectados

```
src/
├── app/globals.css                         fundido de la lista de fuentes (+ movimiento reducido)
├── lib/
│   ├── ask/
│   │   ├── citations.ts                    splitSection, safeUrl, CITATION_GROUP, splitCitations (+ test)
│   │   ├── marking.ts                      MarkTarget, sameTarget, isCitationMarked, isSourceMarked (+ test)
│   │   └── state.ts                        `sources` en el estado (+ test)
│   ├── markdown/
│   │   ├── rehype-citations.ts             [n] → <sup data-citation data-citation-key> (+ test)
│   │   ├── rehype-word-fade.ts             no entra en <sup data-citation> (+ test)
│   │   └── cited-ids.ts                    citedIds con el mismo árbol (+ test)
│   └── i18n/dictionaries/{es,en}.ts        ask.sourcesTitle, ask.citationLabel, ask.uncited
└── components/
    ├── ui/tooltip.tsx                      shadcn, adaptado a la paleta
    └── ask/
        ├── use-ask.ts                      despacha `sources` con la lista
        ├── ask-panel.tsx                   grilla, CitationsProvider, altura de la caja, fuentes
        ├── ask-panel.test.tsx              (nuevo) fuentes visibles antes del texto
        ├── answer.tsx                      recibe `sources`, arma los plugins
        ├── markdown-components.tsx         componente `sup`
        ├── citations-context.tsx           (cliente) CitationsProvider y useCitations
        ├── citation.tsx                    (cliente) la cita: botón, marcado, clic, tooltip
        ├── source-list.tsx                 (cliente) la sección "Fuentes"
        └── use-cited-ids.ts                (cliente) carga cited-ids.ts al completarse
```

**Dependencias:**
- `pnpm dlx shadcn@latest add tooltip`. Usa `@base-ui/react`, que ya está instalado.
- `pnpm add unified remark-parse remark-rehype` (T6). Ya están en el árbol porque `react-markdown` las usa, y así pasan a ser dependencias directas para `cited-ids.ts`. `remark-gfm` ya es directa.
- No se agrega nada de RareUI.

## Contratos

### Lo que manda la API (sacado de Engram y de `living-docs-rag-api`)

El implementador no tiene Engram: esto es lo que necesita del backend, además de lo que ya está en `specs/003-preguntar/design.md`.

- **El evento `sources`** es el primero del stream. Llega antes de cualquier `delta`.
- **Su contenido** es `[{ "id": 1, "section": "...", "url": "...", "path": "..." }, ...]`:
  - el esquema zod ya está en `src/lib/ask/events.ts`, y el tipo de cada fuente es `AskSource`;
  - los `id` van de 1 en adelante, en orden;
  - por defecto llegan 5 fuentes (`k = 5`).
- **`section`** es la ruta de títulos de la documentación, con los tramos unidos exactamente por `" > "` (por ejemplo `"Query Parameters > Optional parameters"`). Si el fragmento no tiene títulos, es el título de la página: un solo tramo. Un título puede traer `>` adentro (`"Response -> Model"`).
- **`url`** apunta a la página de la documentación oficial, con el ancla de la sección si la hay (`https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters`). `path` es el archivo de origen (`tutorial/query-params.md`) y no se muestra.
- **Sin fuentes**, `sources` llega como `[]` y la respuesta es la frase fija de "no encontrado".
- **Las citas:** el prompt del backend le pide al LLM citar cada afirmación como `[1]` o `[2][3]`, con el `id` de la fuente. A veces escribe `[1, 2]`, y puede equivocarse con un número que no existe.

### `src/lib/ask/citations.ts` (pura)

- **`splitSection(section: string, fallback: string): { title: string; trail: string }`:**
  - parte `section` solo por el separador exacto `" > "` (espacio, `>` y espacio), le quita los espacios a cada tramo y descarta los vacíos;
  - `title` es el último tramo, o `fallback` si no queda ninguno (el que llama pasa `path`);
  - `trail` son los tramos anteriores unidos por `" › "` (U+203A con un espacio a cada lado), o `""`.
  - Ejemplos:
    - `"Query Parameters > Optional parameters"` da `{ title: "Optional parameters", trail: "Query Parameters" }`;
    - `"A > B > C"` da `{ title: "C", trail: "A › B" }`;
    - `"Features"` da `{ title: "Features", trail: "" }`;
    - `"Tutorial > Response -> Model"` da `{ title: "Response -> Model", trail: "Tutorial" }`;
    - `"a>b"` da `{ title: "a>b", trail: "" }`.
- **`safeUrl(url: string): string | null`:** devuelve `url` si `new URL(url)` funciona y su protocolo es `http:` o `https:`. Si no, devuelve `null`.
- **`CITATION_GROUP`:** `/\[(\d+(?:\s*,\s*\d+)*)\]/g`. Es un grupo de números entre corchetes, separados por coma con espacios opcionales.
- **`splitCitations(value: string, ids: ReadonlySet<number>): CitationPart[]`:**
  - `CitationPart` es `{ type: "text"; value: string } | { type: "cite"; id: number }`.
  - Cada grupo cuyos números están **todos** en `ids` se cambia por una parte `cite` por número, en orden. Si alguno no está, el grupo entero queda como texto.
  - Los textos vecinos se juntan en una sola parte, y nunca hay partes de texto vacías.
  - Ejemplo, con `ids = {1, 2}`:
    - `"a [1][2] b [7]"` da `[text "a ", cite 1, cite 2, text " b [7]"]`;
    - `"[1, 2]."` da `[cite 1, cite 2, text "."]`;
    - `"[1-3]"` y `"[1, 7]"` quedan como texto.

### `src/lib/ask/state.ts`

- **`AskState` suma `sources: AskSource[] | null`.** El estado inicial y `submit` lo ponen en `null`.
- **La acción pasa a ser `{ type: "sources"; sources: AskSource[] }`:**
  - si la fase es `searching`, pasa a `generating` y guarda `sources`;
  - si no, no cambia nada, como en la 003.
- **`fail` conserva `sources`**, igual que `text`. `delta`, `done` y `revealed` no las tocan.
- **`useAsk`** despacha `{ type: "sources", sources: event.data }`.

### `src/lib/markdown/rehype-citations.ts` (pura, un plugin de rehype)

- **`rehypeCitations(options: { ids: ReadonlySet<number> })`.** Se usa como `[rehypeCitations, { ids }]`.
- **Recorre el árbol hast en orden de documento:**
  - no entra en `pre`, `code` ni `a`;
  - en cada elemento, primero junta los nodos `text` que estén seguidos (así `[`, `1` y `]` sueltos se leen como `[1]`);
  - después cambia cada nodo `text` por lo que devuelve `splitCitations`. El texto queda como `text`, y cada cita pasa a ser `{ type: "element", tagName: "sup", properties: { dataCitation: String(id), dataCitationKey: String(n) }, children: [{ type: "text", value: String(id) }] }`.
- **`n` es el número de aparición:** un contador que arranca en 0 en cada ejecución y suma 1 por cada cita, en orden de documento. Como el texto solo crece por el final, durante el streaming una cita conserva su número.
- **Con `ids` vacío** no cambia nada.

### `src/lib/markdown/rehype-word-fade.ts`

Suma a lo que no recorre los elementos con `properties.dataCitation`. La cita entera se funde como una palabra (ver `Citation`).

### `src/lib/markdown/cited-ids.ts` (pura, T6)

- **`citedIds(markdown: string, ids: ReadonlySet<number>): Set<number>`.** Arma el mismo árbol que `react-markdown`:

  ```ts
  unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeCitations, { ids })
  ```

  `allowDangerousHtml: true` es lo mismo que pasa `react-markdown` (`node_modules/react-markdown/lib/index.js`). No hace que se muestre HTML: sin `rehype-raw`, esos nodos quedan aparte y el plugin no los recorre.
- **Junta las citas:** hace `runSync(parse(markdown))`, recorre el resultado y suma `Number(properties.dataCitation)` de cada `sup` que lo tenga.
- **Es lo que se ve:** no cuenta una cita dentro de código (cercado, indentado o en línea) ni dentro del texto de un link.

### `useCitedIds` (cliente, T6)

- **`useCitedIds(text: string, ids: number[], enabled: boolean): ReadonlySet<number> | null`.**
- Mientras `enabled` sea `false`, devuelve `null`.
- Con `enabled` en `true`, carga `@/lib/markdown/cited-ids` con `import()` dinámico y devuelve `citedIds(text, new Set(ids))` cuando termina. Hasta entonces, `null`.
- **El import es dinámico** para no sumar `unified` y `remark` a la hidratación de la portada, igual que se hizo con el markdown en la 003.

### `Answer` y `markdownComponents`

- **`Answer`** suma la prop `sources: AskSource[]` y se la pasa a `MarkdownAnswer`.
- **`MarkdownAnswer`** arma los plugins con `useMemo`, que depende de los `id` unidos con una coma: `rehypePlugins = [[rehypeCitations, { ids: new Set(ids) }], rehypeWordFade]`.
- **`createMarkdownComponents`** suma `sup`:
  - si `node?.properties?.dataCitation` es un string, devuelve `<Citation id={Number(dataCitation)} occurrence={Number(dataCitationKey)} />`;
  - si no, un `<sup>` normal con sus `children`.

### `src/lib/ask/marking.ts` (pura, T4)

```ts
type MarkTarget =
  | { kind: "citation"; id: number; occurrence: number }
  | { kind: "source"; id: number };
```

- **`sameTarget(a, b)`:** mismo `kind`, mismo `id` y, si son citas, misma `occurrence`.
- **`isCitationMarked(target: MarkTarget | null, id: number, occurrence: number)`** es `true` si:
  - `target` es esa misma cita (`kind: "citation"`, mismo `id` y misma `occurrence`); o
  - `target` es la fuente `id` (`kind: "source"`).

  Las otras apariciones de la misma fuente **no** se marcan cuando se señala una cita.
- **`isSourceMarked(target: MarkTarget | null, flashed: number | null, id: number)`** es `true` si `target?.id === id` (sea cita o fuente) o si `flashed === id`.

### `citations-context.tsx` (cliente)

```ts
type CitationsValue = {
  sourceById: ReadonlyMap<number, AskSource>;
  citationLabel: string;                  // texts.citationLabel, con {id} y {title}
  // Desde T4:
  target: MarkTarget | null;              // pointed ?? focused
  flashed: number | null;                 // fuente marcada por un clic, durante 2 s
  point(t: MarkTarget): void;             // pointed = t
  unpoint(t: MarkTarget): void;           // si sameTarget(pointed, t), pointed = null
  focus(t: MarkTarget): void;             // focused = t
  blur(t: MarkTarget): void;              // si sameTarget(focused, t), focused = null
  jumpTo(id: number): void;               // baja hasta la fuente y la marca 2 s
  registerSource(id: number, el: HTMLElement | null): void;
};
```

- **`<CitationsProvider sources texts onJump>`** envuelve el bloque de la pregunta en `AskPanel`, dentro del `ViewTransition` que tiene `key={state.id}`. `useCitations()` lo lee. `onJump` (T4) es una función de `AskPanel` que `jumpTo` llama antes de bajar.
- **Puntero y foco se guardan por separado** (`pointed` y `focused`). **Manda el puntero:** `target = pointed ?? focused`. Así, si el foco está en una cita y el puntero pasa por otra, se marca la del puntero, y al irse el puntero vuelve la marca de la enfocada.
- **El foco solo cuenta si es foco visible:** en `onFocus`, si `event.currentTarget.matches(":focus-visible")`, llama a `focus`; en `onBlur`, siempre a `blur`. Así el foco que deja un clic con el mouse no deja la marca pegada.
- **`jumpTo(id)`:**
  1. Llama a `onJump()`, que cierra el aviso de respuesta completa si está a la vista (hallazgo 4 de la 2.ª auditoría). Así no tapa la fuente en móvil, donde ocupa la franja justo arriba de la caja.
  2. Toma el elemento registrado de esa fuente y llama a `scrollIntoView({ block: "nearest", behavior })`, con `behavior` en `"auto"` si hay movimiento reducido y `"smooth"` si no. Si la fuente está dentro de la lista con desplazamiento propio (pantalla ancha), `scrollIntoView` también mueve esa lista.
  3. Pone `flashed = id`, y a los 2000 ms lo vuelve a `null`. Un clic nuevo, en esa cita o en otra, reemplaza `flashed` y reinicia la cuenta. Al desmontar, se limpia el temporizador.

### `Citation` (cliente)

```tsx
<sup className="…">
  <button
    type="button"
    data-testid="citation"
    data-source-id={id}
    data-occurrence={occurrence}
    data-marked={marked ? "true" : undefined}
    aria-label={fill(citationLabel, { id, title })}
    className="word group inline-flex h-9 min-w-9 items-start justify-center align-middle …"
  >
    <span className="…pastilla…">{id}</span>
  </button>
</sup>
```

- `title` sale de `splitSection(source.section, source.path)`.
- **Área para tocarla (hallazgo 4 de la 1.ª auditoría y 2 de la 2.ª):**
  - el propio `<button>` mide 36×36px como mínimo (`h-9 min-w-9`, en `rem`: no depende del tamaño de letra). Es una caja real, no un pseudo-elemento;
  - como es una caja en línea de 36px de alto, **la línea que tiene una cita crece hasta 36px**. Así, dos citas en líneas seguidas, una justo arriba de la otra, quedan en cajas de línea distintas y no se pisan;
  - dos citas seguidas (`[1][2]`) quedan una al lado de la otra sin márgenes negativos, así que tampoco se pisan en horizontal;
  - el `<sup>` no sube el texto ni achica la letra (`align-baseline text-[length:inherit]`): lo que se ve en superíndice es la pastilla, arriba dentro del botón (`items-start`), con 0.75em de letra;
  - el marcado se dibuja con `group-data-[marked=true]:` sobre la pastilla.
- **`marked`** es `isCitationMarked(target, id, occurrence)`.
- **Eventos (T4)**, con `t = { kind: "citation", id, occurrence }`:
  - `onPointerEnter` llama a `point(t)` y `onPointerLeave` a `unpoint(t)`;
  - el foco, como dice el contexto;
  - `onClick` llama a `jumpTo(id)`. El clic no navega ni abre nada.
- **Tooltip (T5):**
  - el `<button>` pasa a ser el `TooltipTrigger` de shadcn, que en Base UI ya es un botón: las mismas props y eventos van en él;
  - el contenido es `<TooltipContent data-testid="citation-tooltip" side="top">`, con el título en una línea y la ruta en otra, si hay ruta;
  - el bloque de la pregunta va dentro de un `<TooltipProvider delay={300}>`;
  - Base UI abre el tooltip con el puntero y con el foco de teclado (no con el foco de un clic), y no lo muestra en pantallas táctiles. Tampoco le pone `role="tooltip"`: por eso el nombre accesible va en el `aria-label` del botón.

### `SourceList` (cliente)

**Props:**
- `sources: AskSource[]`, con al menos una fuente: `AskPanel` no lo monta si no hay fuentes;
- `texts`: `sourcesTitle` y `uncited`;
- `cited: ReadonlySet<number> | null`: es `null` salvo con la respuesta completa y ya calculada (T6).

```tsx
<aside data-testid="sources" aria-labelledby={headingId} className="sources-in …">
  <div className="xl:sticky xl:top-6 xl:flex xl:max-h-[min(calc(100svh-3rem),max(20rem,calc(100svh-13rem)))] xl:flex-col">
    <h3 id={headingId}>{texts.sourcesTitle}</h3>
    <ol data-testid="sources-list" className="xl:min-h-0 xl:overflow-y-auto …">
      <li
        data-testid={`source-${id}`}
        data-marked={marked ? "true" : undefined}
        data-cited={cited ? String(cited.has(id)) : undefined}
        ref={(el) => registerSource(id, el)}
        onPointerEnter={() => point({ kind: "source", id })}
        onPointerLeave={() => unpoint({ kind: "source", id })}
        className="scroll-mt-6 scroll-mb-[calc(var(--composer-space,8rem)+1rem)] …"
      >
        <span>{id}</span>
        <div>
          {href
            ? <a href={href} target="_blank" rel="noopener noreferrer" aria-describedby={uncited ? descId : undefined}>{title}</a>
            : <span aria-describedby={uncited ? descId : undefined}>{title}</span>}
          {trail && <p data-testid="source-trail">{trail}</p>}
          {uncited && <span id={descId} hidden>{texts.uncited}</span>}
        </div>
      </li>
    </ol>
  </div>
</aside>
```

- `href` es `safeUrl(source.url)`, y `title` y `trail` salen de `splitSection(source.section, source.path)`.
- `uncited` es `cited !== null && !cited.has(id)`. `descId` sale de `useId()` por entrada.
- **"No citada" es la descripción accesible del link** (hallazgo 9): el lector de pantalla la lee al llegar con `Tab`. El `<span>` va con `hidden`: `aria-describedby` lo lee igual, y así no se anuncia dos veces al recorrer la página.
- `marked` es `isSourceMarked(target, flashed, id)`.
- **El foco del link** llama a `focus` y `blur` con `{ kind: "source", id }`, con la misma regla de foco visible (T4).
- **Alto máximo en pantalla ancha (hallazgo 3 de la 2.ª auditoría):**
  - el contenedor fijo mide como mucho `100svh − 13rem`, pero nunca menos de 20rem ni más que `100svh − 3rem`. No descuenta `--composer-space`: desde 1280px la caja y las fuentes van en columnas distintas, y descontarla dejaba la sección casi sin altura en pantallas bajas (hallazgo 1 de la auditoría de la rama, arreglado en T7);
  - si la lista no entra, el `ol` se desplaza por dentro y el título queda fijo arriba;
  - así, al llegar al final de la página, el contenedor fijo cabe entre el borde de arriba de la pantalla y el final de la fila, y el título y la primera fuente siguen a la vista;
  - debajo de 1280px no hay alto máximo: la lista va en el flujo.
- **Margen al bajar hasta la fuente (hallazgo 3 de la 1.ª auditoría):** el `li` reserva abajo la altura real de la caja más 1rem, con la variable `--composer-space` que pone `AskPanel`. Así no queda tapada por la caja fija, aunque haya crecido hasta 6 líneas.
- **El número** usa la misma pastilla que la cita: es lo que une las dos a la vista.
- **Por tarea:** el alto máximo y el desplazamiento propio son de T2; `data-marked`, `ref`, los eventos y el `scroll-mb` son de T4; `data-cited` y la descripción, de T6.

### `AskPanel`

- **Dentro del bloque de la pregunta (`key={state.id}`):** `CitationsProvider` con `sources={state.sources ?? []}`, y desde T5 también el `TooltipProvider`.
- **`<Answer … sources={state.sources ?? []} />`.**
- **La envoltura de la respuesta pasa a ser una grilla (T2, hallazgo 2):**

  ```tsx
  <div className="flex flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_0px]">
    <div className="flex min-w-0 flex-col">
      <Answer … />
      {state.phase === "failed" && <ErrorCard … />}
    </div>
    {state.sources && state.sources.length > 0 && (
      <SourceList sources={state.sources} texts={texts} cited={cited} />
    )}
  </div>
  ```

- **`cited` (T6):** `useCitedIds(state.text, ids, state.phase === "complete")`. En T2 no se pasa.
- **Altura de la caja (T2):** el efecto que ya mide la caja para el aviso (`updateOffset`) también guarda en un estado `Math.round(rect.height + gapBelow)`. El `div` raíz lo expone como `style={{ "--composer-space": `${px}px` }}`. La usa el margen al bajar hasta una fuente (T4). El alto máximo de la lista ya no la usa (T7).
- **Cerrar el aviso al saltar (T4):** `AskPanel` le pasa a `CitationsProvider` un `onJump` que, si `lastToastIdRef.current` no es `null`, hace `loadToast().then(({ toast }) => toast.dismiss(id))` y lo vuelve a `null`. Es lo mismo que ya hace al enviar otra pregunta.
- **Las fuentes se muestran en cualquier fase** apenas existen: mientras dice "Generando respuesta…", escribiendo, completa o con falla.

### Ubicación de `SourceList`

Es un solo elemento: lo que cambia entre anchos es el CSS, no el DOM.

- **Debajo de 1280px:** la grilla es una columna (`flex-col`). La lista va después de la respuesta y de la tarjeta de error, con `mt-8 border-t border-border pt-6`.
- **Desde 1280px (`xl:`):**
  - la grilla tiene dos columnas: la respuesta ocupa todo el ancho de 68ch, y la segunda columna mide 0px;
  - la lista va en la segunda columna, en la misma fila (`xl:col-start-2 xl:row-start-1`), con `xl:ml-8 xl:w-64 xl:mt-0 xl:border-0 xl:pt-0`. Desborda su columna de 0px hacia el margen derecho, así que la respuesta sigue centrada;
  - **la fila mide lo que mida lo más alto, la respuesta o la lista,** así que una lista larga empuja la caja y el pie en vez de encimarse con ellos;
  - el `aside` se estira a toda la fila (`align-self: stretch`, lo de siempre en una grilla) y el `div` de adentro es `xl:sticky xl:top-6`: sigue a la vista mientras se baja por una respuesta larga. Su alto máximo y el desplazamiento propio del `ol` están en `SourceList`;
  - 2rem + 16rem = 18rem, lo que `DESIGN.md` reserva para el margen. A 1280px, con la columna de 68ch centrada, sobra ~1rem.

### Diccionarios

Se agregan a `ask` en `es.ts` y `en.ts`, y se completan con `fill`.

| Clave | `es` | `en` |
| --- | --- | --- |
| `ask.sourcesTitle` | `Fuentes` | `Sources` |
| `ask.citationLabel` | `Fuente {id}: {title}` | `Source {id}: {title}` |
| `ask.uncited` | `no citada` | `not cited` |

### CSS (`globals.css`)

- **`.sources-in`:** `animation: word-in var(--duration-base) var(--ease-out) both`. Reusa el `@keyframes word-in` de la 003.
- **Con `prefers-reduced-motion: reduce`:** `.sources-in` va sin animación. Las transiciones de color de la cita y de la fuente llevan `motion-reduce:transition-none`.

## Dirección visual

Sigue `DESIGN.md`. Esta feature le agrega la sección "Fuentes y citas (desde la 004)" y una fila en Movimiento, ya escritas ahí. En resumen:

- **Fuentes como notas al margen,** no tarjetas:
  - título "Fuentes" en 1rem/600;
  - cada entrada es una fila con el número (pastilla), el título como link teal subrayado y debajo la ruta, en grafito a 0.875rem;
  - entre entradas, 0.75rem;
  - sin bordes por entrada, sin íconos de "link externo" y sin flechas.
- **La cita:**
  - pastilla en superíndice: 0.75em, peso 600, cifras tabulares (`tabular-nums`), alto y ancho mínimo de 1.4em;
  - fondo de superficie (`bg-muted`), número teal y radio de 4px;
  - la pastilla va arriba y centrada en un botón invisible de 36×36px. Por eso, entre dos citas seguidas o entre una palabra y su cita, queda un poco más de aire que un espacio. Además, una línea con cita queda unos 10px más alta que las demás (36px contra 25.6px). Las dos cosas se aceptan, porque cada cita tiene que poder tocarse sola;
  - el foco es el anillo teal de siempre, alrededor de la pastilla.
- **El marcador:** `bg-highlight` con texto en tinta, en la pastilla de la cita señalada y en la entrada de su fuente (con 0.25rem de padding y radio de 4px). Es su único uso en todo el sitio.
- **No citada (al completarse):** la pastilla pierde el relleno y queda con borde de regla y número en grafito, y el título va en grafito, todavía subrayado porque sigue siendo un link. Todo pasa AA.
- **Tooltip:** superficie `--popover`, borde de regla, radio de 6px y sin sombra. El título va en 0.875rem/600 y la ruta en 0.875rem grafito, con 18rem de ancho máximo.
- **Movimiento:**
  - la lista entra con un fundido de `--duration-base`;
  - el marcador aparece y se va en `--duration-fast`;
  - el clic en una cita baja suave hasta la fuente.

  Con movimiento reducido, todo es instantáneo.

**Revisado contra lo genérico:**
- Se evitaron las tarjetas de fuentes con favicon y la grilla de "fuentes" de los buscadores con IA.
- No hay número en círculo teal sólido, que competiría con el botón.
- Tampoco hay un panel lateral con borde y sombra: es una columna de notas que comparte el papel con el texto.

## Seguridad

- **URLs de las fuentes:** solo se usan como `href` si son `http:` o `https:` (`safeUrl`). Si no, el título se muestra como texto. Los links llevan `target="_blank"` y `rel="noopener noreferrer"`.
- **Textos de las fuentes:** `section` y `path` se muestran como texto de React (escapado), también en el `aria-label` y en el tooltip. No hay `dangerouslySetInnerHTML`.
- **Citas:** el plugin solo crea `<sup>` con un número validado contra las fuentes. El resto del markdown sigue como en la 003: sin `rehype-raw`.
- **`cited-ids.ts`** solo lee el árbol para contar citas: no renderiza nada.
- **Variables:** no hay variables nuevas ni secretos.

## Pruebas

**Limitación de Playwright (igual que en la 003):** `route.fulfill` entrega el cuerpo entero de una vez. Que las fuentes aparezcan *antes* que el texto (CA-1) se prueba de dos formas:
- `state.test.ts`: `sources` se guarda en `generating`;
- `ask-panel.test.tsx`: un test de componente con el stream detenido justo después de `sources` (hallazgo 7).

### Unitarias y de componente (Vitest, jsdom)

| Archivo | Qué prueba |
| --- | --- |
| `src/lib/ask/citations.test.ts` (T1) | `splitSection`: los cinco ejemplos del contrato, tramos con espacios de más y `""` (da el `fallback`). `safeUrl`: `https://…` y `http://…` pasan; `javascript:alert(1)`, `data:…`, `""` y `"no es url"` dan `null`. `splitCitations`: los ejemplos del contrato, `[1,2]` sin espacio, un texto sin citas (una sola parte) y `ids` vacío (todo texto) |
| `src/lib/ask/state.test.ts` (T1) | Las llamadas existentes pasan a `{ type: "sources", sources: [...] }`. Nuevas: `sources` en `searching` guarda la lista y pasa a `generating` (**CA-1**); fuera de `searching` no cambia nada; `submit` la vuelve a `null` (**CA-8**); `fail` la conserva (**CA-8**); el estado inicial tiene `sources: null` |
| `src/components/ask/ask-panel.test.tsx` (T2) | **CA-1, con el stream detenido después de `sources`.** Usa `vi.mock("@/lib/ask/client")`, con un `streamAsk` que entrega `{ type: "sources", data: <las 4 fuentes de sampleSources> }` y después espera una promesa que nunca se resuelve. Usa también `vi.mock("next/dynamic", () => ({ default: () => () => null }))`: el estado, el aviso y el markdown no se dibujan. Con `vi.stubGlobal` simula `ResizeObserver` (`observe`, `unobserve` y `disconnect` vacíos), `matchMedia` y `scrollTo`. `matchMedia` devuelve `{ matches: false, media, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false }`, porque `use-reveal.ts` se suscribe con `addEventListener` y se desuscribe con `removeEventListener` (hallazgo 1 de la 2.ª auditoría). En `afterEach`: `cleanup()`, `vi.unstubAllGlobals()` y `vi.restoreAllMocks()`, para que los globales no pasen a otros archivos. Renderiza `<AskPanel texts={getDictionary("es").ask} welcome={<p>w</p>} compactHeader={<p>c</p>} />` con `@testing-library/react`. Escribe con `fireEvent.change` en el textbox "Tu pregunta" y hace `fireEvent.click` en "Preguntar". Espera `findByTestId("sources")` con 4 `listitem`, y `getByTestId("answer").textContent` es `""`. Sin `user-event` ni `jest-dom`, que no están instalados |
| `src/lib/markdown/rehype-citations.test.ts` (T3) | Con `ids = {1,2}`: un `<p>` con `"a [1][2] b"` da texto, dos `sup` con `dataCitation` `"1"` y `"2"` y `dataCitationKey` `"0"` y `"1"`, y texto. En dos párrafos, `"[1]"` y `"[1]"`, las claves son `"0"` y `"1"`. Tres nodos de texto seguidos `"x ["`, `"1"` y `"]"` dan una cita. No toca `pre`, `code` ni `a`. `[7]` queda como texto, y con `ids` vacío el árbol no cambia |
| `src/lib/markdown/rehype-word-fade.test.ts` (T3) | Suma: un `sup` con `dataCitation` queda igual (sin `span.word` adentro) |
| `src/lib/ask/marking.test.ts` (T4) | Con dos citas de la fuente 1 (apariciones 0 y 3): señalar la aparición 0 la marca a ella y no a la 3. Señalar la fuente 1 marca las dos. `isSourceMarked` vale `true` con una cita o con la fuente del mismo `id`, o con `flashed`, y `false` con `null`. `sameTarget` distingue apariciones |
| `src/lib/markdown/cited-ids.test.ts` (T6) | Con `ids = {1,2,3,4}`: `"[1] y [2][3]"` da `{1,2,3}`; `"[1, 2]"` da `{1,2}`. No cuentan: `` `[4]` ``; un bloque cercado con `[4]`; un bloque indentado con 4 espacios con `[4]` (después de una línea en blanco); `[4](https://x)`; `[ver [1]](https://example.com)` (da un conjunto vacío); `[9]` |

### E2E (Playwright)

**Reglas generales:**
- Todos los archivos de esta feature usan `test.use({ reducedMotion: "reduce" })`, como en la 003. `/health` no se simula.
- La API se simula con `mockAsk` y `fulfillSse` de `e2e/support/ask.ts`.
- **Antes de medir o desplazar (hallazgo 8 de la 2.ª auditoría):** `aria-busy="false"` puede llegar antes de que cargue el markdown, que se importa aparte. Con `longDeltas`, el test espera primero `expect(answer).toContainText("Final")`; con una respuesta corta, su última palabra (`"Corta"`, `"Texto"`). "Final" solo aparece en el último párrafo, y sirve antes y después de T3, que cambia `[2]` por una cita.
- **Después de bajar con `window.scrollTo`,** el test comprueba que hubo desplazamiento de verdad: `expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)`.

**Lo que se suma a `e2e/support/ask.ts`** (lo escribe el tester en T2):

```ts
export const DONE = { retrieval_ms: 40, llm_called: true, model: "m", first_token_ms: 300, total_ms: 900, input_tokens: 10, output_tokens: 5 };

export const sampleSources = [
  { id: 1, section: "Query Parameters > Optional parameters", url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters", path: "tutorial/query-params.md" },
  { id: 2, section: "Tutorial - User Guide > Dependencies > First Steps", url: "https://fastapi.tiangolo.com/tutorial/dependencies/#first-steps", path: "tutorial/dependencies/index.md" },
  { id: 3, section: "Features", url: "https://fastapi.tiangolo.com/features/", path: "features.md" },
  { id: 4, section: "Deployment > Docker", url: "https://fastapi.tiangolo.com/deployment/docker/", path: "deployment/docker.md" },
];

// 5 fuentes con rutas y títulos largos: una lista alta para una respuesta corta.
export const longSources = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1,
  section: `Tutorial - User Guide > Path Operation Configuration > Response description and deprecation of path operations in the generated OpenAPI schema, part ${i + 1}`,
  url: `https://fastapi.tiangolo.com/tutorial/path-operation-configuration/#part-${i + 1}`,
  path: "tutorial/path-operation-configuration.md",
}));

// Apariciones: 0 → fuente 1, 1 → 2, 2 → 3, 3 → 1, 4 → 2. Nunca cita la 4.
// Tiene una cita partida entre dos deltas y casos que quedan como texto.
export const citedDeltas = [
  "Usa `None` como valor por defecto [",
  "1]. Las dependencias se declaran con `Depends` [2][3], y se combinan [1, 2].\n\n",
  "Sin fuente: [7], [1-3] y `[2]`.\n\n```python\nitems = [1]\n```",
];

// Una respuesta larga: una cita al principio y otra al final.
export const longDeltas = [
  "Primero [1].\n\n",
  ...Array.from({ length: 60 }, () => "Párrafo de relleno para alargar la respuesta.\n\n"),
  "Final [2].",
];

// sources + deltas + done (sin done si withDone es false).
export function answerBody(sources: unknown[], deltas: string[], withDone = true): string;
```

`happyBody` no cambia. Su fuente única (`"Depends"`) sirve de caso sin ruta.

**Cómo se encuentra cada elemento:**

| Elemento | Cómo se encuentra |
| --- | --- |
| Sección de fuentes | `page.getByTestId("sources")` |
| Su título | `sources.getByRole("heading", { level: 3, name: "Fuentes" })` (en `/en`: `"Sources"`) |
| Entradas | `sources.getByRole("listitem")`; cada una, `page.getByTestId("source-<id>")` |
| Lista con desplazamiento propio | `page.getByTestId("sources-list")` (el `ol`) |
| Link de una fuente | `page.getByTestId("source-1").getByRole("link", { name: "Optional parameters" })` |
| Ruta de una fuente | `page.getByTestId("source-1").getByTestId("source-trail")` |
| Citas | `answer.getByTestId("citation")`, en orden de aparición; cada una con `data-source-id` y `data-occurrence` |
| Una cita por nombre | `answer.getByRole("button", { name: "Fuente 1: Optional parameters" })` (en `/en`: `"Source 1: Optional parameters"`) |
| Marcado | `data-marked="true"` en la cita o en el `source-<id>`; sin marcar, sin el atributo (`not.toHaveAttribute("data-marked")`) |
| Citada o no | `data-cited="true"` o `"false"` en `source-<id>`, solo con la respuesta completa; antes, o si falla, sin el atributo |
| "No citada" | `toHaveAccessibleDescription("no citada")` en el link de la fuente (en `/en`: `"not cited"`) |
| Tooltip | `page.getByTestId("citation-tooltip")`, que está en un portal fuera de `answer` |
| Pie | `page.getByRole("contentinfo")` |
| Respuesta, caja, error | Como en la 003: `getByTestId("answer")`, `getByRole("textbox", { name: "Tu pregunta" })`, `getByTestId("ask-error")` |

**Qué hace cada test** (todas las rutas simuladas son `POST ${API_URL}/ask`):

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`ask-sources.spec.ts`, T2), en `/es` y `/en` | `answerBody(sampleSources, ["Texto [1]."])` | `sources` visible, con el título del diccionario y 4 `listitem`, en orden `source-1` a `source-4`. En `source-1`: el link "Optional parameters" con `href` igual a su `url`, `target="_blank"` y `rel="noopener noreferrer"`, y `source-trail` con "Query Parameters". En `source-2`: `source-trail` con "Tutorial - User Guide › Dependencies". En `source-3`: el link "Features" y `source-trail` con `toHaveCount(0)` |
| CA-1, caso sin ruta (`ask-sources.spec.ts`, T2) | `happyBody` | `source-1` con el link "Depends" y sin `source-trail` |
| CA-2 (`ask-sources.spec.ts`, T2) | `answerBody([], ["No encontré esto en la documentación de FastAPI que tengo indexada."])`, con `done` `{ retrieval_ms: 40, llm_called: false }` | Cuando `answer` tiene `aria-busy="false"`, `sources` tiene `toHaveCount(0)` |
| CA-3, pantalla ancha (`ask-sources.spec.ts`, T2) | Viewport de 1360×768, `answerBody(sampleSources, longDeltas)` | Con `answer` conteniendo `"Final"`: el `x` de `sources` es mayor o igual al borde derecho de `answer`, y su borde derecho es menor o igual al ancho del viewport. Después de `window.scrollTo(0, document.body.scrollHeight)` y de comprobar `scrollY > 0`, el título "Fuentes" y `source-1` siguen `toBeInViewport()` (hallazgo 8 de la 1.ª auditoría: no alcanza con el `aside`) |
| CA-3, lista y respuesta largas (`ask-sources.spec.ts`, T2) | 1360×768, `answerBody(longSources, longDeltas)` | Con `answer` conteniendo `"Final"`, se baja al final y se comprueba `scrollY > 0`. El título "Fuentes" y `source-1` siguen `toBeInViewport()` (hallazgo 3 de la 2.ª auditoría). Después, `sources-list.evaluate((el) => { el.scrollTop = el.scrollHeight })`: `source-5` queda `toBeInViewport()` y el título sigue a la vista |
| CA-3, lista alta con respuesta corta (`ask-sources.spec.ts`, T2) | 1360×768, `answerBody(longSources, ["Corta [1]."])` | Con `answer` conteniendo `"Corta"`, se baja al final: el borde de abajo de `sources` es menor o igual al `y` del pie (`contentinfo`) |
| CA-3, pantalla chica (`ask-sources.spec.ts`, T2) | Viewport de 1024×768, `answerBody(sampleSources, ["Texto [1]."])` | El `y` de `sources` es mayor o igual al borde de abajo de `answer`, y su `x` está a 2px o menos del de `answer`. Con la página bajada al final, el `y` de la caja es mayor o igual al borde de abajo de `sources` |
| CA-8 (`ask-sources.spec.ts`, T2) | Primer POST: `answerBody(sampleSources, ["Texto parcial [1]"], false)`. Segundo: espera un `deferred` y después responde `answerBody([{ id: 1, section: "Security > OAuth2", url: "https://fastapi.tiangolo.com/tutorial/security/", path: "tutorial/security/index.md" }], ["Ok [1]."])` | Tras el primero: `ask-error` visible y `sources` con 4 `listitem`. Se envía otra pregunta: mientras espera, `sources` tiene `toHaveCount(0)`. Al resolver: 1 `listitem` con el link "OAuth2" |
| CA-4 (`ask-citations.spec.ts`, T3), en `/es` | 1360×768, `answerBody(sampleSources, citedDeltas)` | Hay 5 `citation`, con `data-source-id` en orden `1, 2, 3, 1, 2`, `data-occurrence` de `0` a `4` y textos `"1"`, `"2"`, `"3"`, `"1"`, `"2"`. Hay 2 botones con el nombre "Fuente 1: Optional parameters". El primer `p` de `answer` no contiene `"["`. `answer` contiene `"[7]"` y `"[1-3]"`. `answer.locator("code", { hasText: "[2]" })` está visible. `code-block` contiene `"items = [1]"` |
| CA-4, área de cada cita (`ask-citations.spec.ts`, T3) | 390×844, `answerBody(sampleSources, citedDeltas)` | Las apariciones 1 y 2 (`[2][3]`) miden cada una 36px o más de ancho y de alto (`boundingBox`), y el borde derecho de la 1 es menor o igual al `x` de la 2 (con 0.5px de tolerancia) |
| CA-4, citas en líneas seguidas (`ask-citations.spec.ts`, T3) | 390×844, `answerBody(sampleSources, ["[1]  \n[2]  \n[3]"])` (dos espacios y salto: un `<br>`, así cada cita empieza una línea) | Las 3 citas miden 36px o más de alto, y el borde de abajo de cada una es menor o igual al `y` de la siguiente (con 0.5px de tolerancia), aunque estén una justo arriba de la otra (hallazgo 2 de la 2.ª auditoría) |
| CA-4 en `/en` (`ask-citations.spec.ts`, T3) | Igual que el primero | 2 botones con el nombre "Source 1: Optional parameters" |
| CA-5, marcado (`ask-citations.spec.ts`, T4) | 1360×768, `answerBody(sampleSources, citedDeltas)` | **Una cita sola (hallazgo 6):** `hover` en la aparición 0: ella y `source-1` con `data-marked="true"`; la aparición 3 (también de la fuente 1) y `source-2`, sin marcar. `page.mouse.move(0, 0)`: todo se desmarca. **Desde la lista:** `hover` en `source-2`: las apariciones 1 y 4 marcadas, y la 0 sin marcar. `hover` en `source-1`: las apariciones 0 y 3 marcadas. **Teclado:** clic en el `h2` de la pregunta y `Tab`: la aparición 0 tiene el foco y queda marcada, igual que `source-1`, y la 3 no. Otro `Tab`: pasa a la aparición 1, que se marca, y la 0 se desmarca. **Puntero sobre foco (hallazgo 5):** con el foco en la aparición 1, `hover` en la 2: la 2 y `source-3` marcadas, y la 1 y `source-2` sin marcar. `page.mouse.move(0, 0)`: vuelven a marcarse la 1 y `source-2`. **Foco en la lista:** clic en el título "Fuentes" y `Tab`: foco en el link de `source-1`, con `source-1` y las apariciones 0 y 3 marcadas |
| CA-6, salto (`ask-citations.spec.ts`, T4) | 390×844, `answerBody(sampleSources, longDeltas)` | Con `answer` conteniendo `"Final"`, primero se comprueba que el aviso `/^Respuesta completa en \d+ s$/` está visible (dura 3 s: va antes que todo lo demás). Después se llena la caja con `"1\n2\n3\n4\n5\n6\n7\n8"` (crece hasta 6 líneas, sin enviar), `window.scrollTo(0, 0)` y clic en la primera cita. El aviso pasa a oculto (hallazgo 4 de la 2.ª auditoría). `source-1` queda `toBeInViewport()`, con su borde de abajo menor o igual al `y` de la caja (hallazgo 3 de la 1.ª), y con `data-marked="true"`. `page.mouse.move(0, 0)` y, 1000 ms después, sigue marcada. Después pierde la marca (`not.toHaveAttribute("data-marked")` con `timeout: 3000`). La URL no cambió y `context.pages()` tiene 1 página |
| CA-6, citas seguidas (`ask-citations.spec.ts`, T4) | 390×844, `answerBody(sampleSources, citedDeltas)` | `page.mouse.click` en el centro de la aparición 1 (`[2]` de `[2][3]`): `source-2` marcada y `source-3` no. `page.mouse.click` en el centro de la aparición 2: `source-3` marcada y `source-2` no (hallazgo 4) |
| CA-5, tooltip (`ask-citations.spec.ts`, T5) | 1360×768, `answerBody(sampleSources, citedDeltas)`, en `/es` | `hover` en la aparición 0: `citation-tooltip` visible, con "Optional parameters" y "Query Parameters". `page.mouse.move(0, 0)`: `citation-tooltip` oculto. Clic en el `h2` y `Tab`: `citation-tooltip` visible otra vez. `hover` en la aparición 2 (fuente 3): tooltip con "Features" |
| CA-7 (`ask-sources.spec.ts`, T6), en `/es` y `/en` | `answerBody(sampleSources, citedDeltas)` | Con `aria-busy="false"`: `source-1` a `source-3` con `data-cited="true"` y su link con `toHaveAccessibleDescription("")`; `source-4` con `data-cited="false"` y su link con `toHaveAccessibleDescription("no citada")` (en `/en`: `"not cited"`) |
| CA-7, cita dentro de un link (`ask-sources.spec.ts`, T6) | `answerBody(sampleSources.slice(0, 2), ["Ver [la guía [2]](https://fastapi.tiangolo.com/) y [1]."])` | `answer` tiene 1 `citation`. `source-1` con `data-cited="true"` y `source-2` con `data-cited="false"` (hallazgo 1) |
| CA-7, si falla (`ask-sources.spec.ts`, T6) | `answerBody(sampleSources, citedDeltas, false)` | `ask-error` visible y `sources.locator("[data-cited]")` con `toHaveCount(0)` |

**Los textos de los tests son los del diccionario, exactos.**

**Tests de la 003 que cambian con T3:** `e2e/ask-flow.spec.ts` espera `"FastAPI usa Pydantic [1]."` (líneas 77 y 103). Con la cita convertida, el texto pasa a `"FastAPI usa Pydantic 1."`: el tester de T3 actualiza esas dos líneas y agrega que hay un `citation`. Los demás e2e de la 003 tienen que seguir pasando.

## Riesgos

- **El markdown parte el texto en nodos.** `[2][3]` es sintaxis de link por referencia sin definición, y puede quedar en varios nodos `text`. Por eso el plugin junta los textos vecinos antes de buscar, y lo cubre un test unitario.
- **Durante el streaming, una cita partida** (`[` en un delta y `1]` en el siguiente) se ve como `[` un instante. Se acepta: es lo mismo que pasa con la negrita a medio llegar en la 003.
- **El número de aparición cambia si el markdown cambia de forma más arriba.** Por ejemplo, si un bloque de código a medio llegar se cierra y deja de contener una `[n]` de texto. Una marca puesta en ese instante puede saltar de cita. Es poco probable y dura un render; se acepta.
- **Las líneas con cita quedan más altas** (36px contra 25.6px): el párrafo pierde un poco de regularidad. Es el precio de que cada cita tenga su área de 36×36px sin pisarse con otra en vertical. El evaluador revisa que no se vea desprolijo.
- **El alto máximo de la lista en pantalla ancha usa una estimación del pie (~4.5rem).** Si el pie crece, por ejemplo con dos líneas, el contenedor fijo podría quedar unos px por encima del borde de la pantalla al final de la página. Lo cubre el test de lista y respuesta largas a 1360×768; si falla por eso, el implementador ajusta los 9rem y lo dice en `motivo`.
- **Cerrar el aviso al saltar** también lo cierra en pantalla ancha, donde no tapaba nada. Se acepta: es más simple, y el aviso ya cumplió su función.
- **`citedIds` arma el árbol una vez más** al completarse cada respuesta (unos ms con respuestas de este tamaño). Se carga con `import()` solo en ese momento.
- **La grilla con una columna de 0px:** la lista desborda su columna a propósito. Si algún contenedor tuviera `overflow: hidden`, la cortaría. Hoy ninguno lo tiene; si el implementador lo encuentra, lo dice en `motivo` en vez de mover la lista.
- **El tooltip de shadcn puede venir invertido** (fondo de tinta): se adapta en `ui/tooltip.tsx` a `--popover`. Si trae flecha, va con los mismos colores o se quita.
- **El test de componente simula `next/dynamic`.** Si `AskPanel` cambia cómo carga sus piezas, hay que ajustar el mock. Lo que verifica es que `SourceList` no depende del markdown ni del primer `delta`.
- **El foco visible depende del navegador.** Chromium y Base UI marcan `:focus-visible` con `Tab`, que es lo que usan los tests. En Safari, Base UI tiene su propia regla, y el evaluador lo revisa a mano si puede.
