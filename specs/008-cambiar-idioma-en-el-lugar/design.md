# Diseño: Cambiar de idioma en el lugar

<!-- "Hallazgo N" remite a la auditoría de la spec (`.sdd/auditoria-spec-008-ronda1.md`). El usuario tomó 1, 2, 3, 4, 7, 8, 9 y 10, y descartó el 5 y el 6. -->

## Enfoque

- **El idioma pasa a ser estado del navegador.** Un `LanguageProvider` en el layout guarda el idioma actual, y los componentes toman de ahí sus textos. Al cambiarlo, React actualiza los textos y nada se desmonta: por eso la conversación, el stream y el borrador siguen ahí.
- **La primera carga la resuelve `proxy.ts`.** `/es` y `/en` siguen siendo dos páginas estáticas, pero internas: el proxy sirve una de ellas bajo `/` con un *rewrite*, según la cookie o `Accept-Language`. El HTML ya llega en el idioma correcto, sin parpadeo y sin renderizar en cada visita.
- **Los dos diccionarios van al navegador.** Son unos pocos KB de texto, y así el cambio no espera a la red ni puede fallar.
- **La animación es CSS sobre palabras**, con el mismo `word-in` de las respuestas. No usa View Transitions: congelan la pantalla mientras capturan, y el stream sigue escribiendo.

**Alternativas descartadas:**
- Leer la cookie en el layout (`cookies()`): obliga a renderizar en cada visita.
- Elegir el idioma con un script antes de pintar, como el tema: habría que mandar los textos de los dos idiomas en el HTML.
- Mantener `/es` y `/en` y subir el estado de la conversación a un store: la página se seguiría desmontando, con sus animaciones, el foco y el borrador.

## Componentes afectados

```
src/
├── proxy.ts                                 rewrite de "/" y redirect de "/es" y "/en" [T2]
├── app/
│   ├── globals.css                          sale la cascada por bloques [T1]; el borrado [T5]
│   └── [lang]/{layout,page}.tsx             LanguageProvider y HomeContent [T1]
├── lib/
│   ├── motion.ts                            (nuevo) prefersReducedMotion [T5]
│   └── i18n/
│       ├── locales.ts                       LANG_COOKIE_MAX_AGE [T1]
│       └── word-delays.ts                   (nuevo) wordDelays [T5]
└── components/
    ├── i18n/
    │   ├── language-provider.tsx            (nuevo) [T1]; cookie al montar [T2]; borrado y demoras [T5]; switching [T6]
    │   ├── language-switcher.tsx            de links a botones [T1]
    │   ├── swap-text.tsx                    (nuevo) [T5]
    │   └── lang-swap.tsx                    se borra [T1]
    ├── home/home-content.tsx                (nuevo) une AskPanel con el idioma [T1, T6]
    ├── home/welcome.tsx                     [T1, T5]
    ├── layout/{site-header,site-footer}.tsx [T1, T5]
    └── ask/
        ├── ask-panel.tsx                    cierra el aviso al cambiar [T3]; motion.ts [T5]; aplaza el aviso [T6]
        ├── answer.tsx, markdown-components.tsx   el código no se vuelve a montar [T3]
        ├── example-questions.tsx, wake-notice.tsx, composer.tsx          [T5]
        └── compact-header.tsx, source-list.tsx, error-card.tsx, rate-limit-countdown.tsx,
            not-found-card.tsx, search-time.tsx, saved-note.tsx           [T6]
```

Sin dependencias nuevas.

## Contratos

### `src/proxy.ts` (T2)

El `matcher` no cambia. Según `pathname`, en este orden:

| `pathname` | Respuesta |
| --- | --- |
| `/` | Rewrite a `/<idioma>`, con `pickLocale` (que no cambia). La URL sigue siendo `/` |
| exactamente `/es` o `/en` | Redirect 307 a `/`, con la misma query string y la cookie `lang` con ese idioma |
| `/es/…` o `/en/…` | `NextResponse.next()`: Next responde el 404, como hoy |
| cualquier otro | Rewrite a `/_not-found`, como hoy |

- La cookie es la misma que escribe el selector: `path=/`, un año, `samesite=lax`.
- Es 307 y no 308: el navegador guarda un 308 y no volvería a pasar por el proxy, que es quien fija la cookie.
- **Verificado en el código de `next@16.5`:** en el navegador, el router toma la URL de `location` y no de la ruta interna (`create-initial-router-state.js`), así que `/` no se reescribe a `/es` al hidratar.

### `LanguageProvider` y `useLanguage` (T1)

```tsx
// src/components/i18n/language-provider.tsx
export function LanguageProvider(props: { initialLocale: Locale; children: ReactNode }): ReactNode;
export function useLanguage(): {
  lang: Locale;
  dict: Dictionary;
  selectLanguage: (locale: Locale) => void;
};
```

- **`selectLanguage`** guarda la cookie y cambia el idioma. Con el idioma actual, solo guarda la cookie: así queda elegido, y nada más cambia.
- **Al cambiar** actualiza también `<html lang>`, `document.title` y `<meta name="description">`. No toca la clase `dark` de `<html>`.
- El cambio es una actualización normal de React, no una navegación ni un `startTransition`.
- **Al montar (T2)**, si la cookie tiene un idioma válido distinto de `initialLocale`, pasa a ese idioma, sin animación. Cubre la vuelta con el botón Atrás, cuando el navegador usa el HTML guardado de antes del cambio. No puede ir en T1: mientras `/es` sea una URL visible, la cookie le ganaría a la ruta.

### Componentes que cambian en T1

- **`LanguageSwitcher`**, sin props: un `role="group"` con el nombre `header.languageNav` y dos `<button type="button">`. Cada uno tiene el texto `ES` o `EN`, `aria-label` `Español` o `English`, `lang` y `aria-pressed`. El aspecto es el de hoy.
- **`SiteHeader`, `SiteFooter`, `Welcome` y `CompactHeader`** dejan de recibir `lang` y `dict`: usan `useLanguage`.
- **`HomeContent`**, sin props: renderiza `AskPanel` con los textos del idioma actual. **Las props de `AskPanel` no cambian** (T6 suma una opcional).
- **`ExampleQuestions`:** la `key` de cada pregunta pasa a ser su posición. Con el texto como `key`, al cambiar de idioma los botones se vuelven a montar y T5 no los animaría.
- `LangSwap`, el tipo `lang-switch` y su CSS se borran.

### La conversación al cambiar de idioma (T3)

- **El aviso "Respuesta completa" a la vista se cierra** y no vuelve a salir. Si la respuesta termina después del cambio, sale en el idioma nuevo.
- **Los bloques de código no se vuelven a montar.** Antes, `createMarkdownComponents` creaba un `pre` nuevo cada vez que cambiaban `copyCode` o `copied`, y React remontaba cada `CodeBlock`. Ahora los componentes son siempre los mismos (`markdownComponents`) y los textos les llegan por un contexto (`MarkdownCopyTextsProvider`). `createMarkdownComponents` se borró en T8.
- **El resto ya funciona** al tomar los textos del idioma actual: el estado, las tarjetas, la cuenta del límite, la métrica y la nota del ejemplo. En `useAsk` no hay nada que cambiar: una espera en curso conserva la promesa del idioma en que se hizo clic, y el efecto carga el archivo del idioma nuevo.
- **El foco no se mueve** al cambiar de idioma.

### La reescritura (T5 y T6)

**Secuencia**, con movimiento:
1. Al elegir el idioma se guarda la cookie y `<html>` recibe `data-lang-leaving`. Los textos marcados se desvanecen en `--duration-fast` (120 ms).
2. A los 120 ms cambia el idioma y se quita `data-lang-leaving`. Cada texto marcado muestra sus palabras nuevas con `word-in` (`--duration-base`, 240 ms), una después de otra.
3. El espacio del texto nuevo se ocupa desde el paso 2: lo que está debajo se acomoda una sola vez.

Elegir otro idioma durante el paso 1 reemplaza el destino. Si el destino es el idioma que ya estaba, se quita `data-lang-leaving` y no cambia nada más. Con movimiento reducido, o sin `matchMedia`, se cambia en el acto, sin `data-lang-leaving` ni palabras.

```ts
// src/lib/i18n/word-delays.ts
export function wordDelays(count: number): number[];   // ms de demora de cada palabra

// src/lib/motion.ts — sale de wake-notice.tsx, que pasa a importarla, igual que ask-panel.tsx
export function prefersReducedMotion(): boolean;

// src/components/i18n/swap-text.tsx
export function SwapText(props: { text: string }): ReactNode;
```

**`wordDelays`:** 30 ms entre palabras. Si así la última pasara de 500 ms, el paso se achica para que la última empiece justo a los 500. Peor caso: 120 + 500 + 240 = 860 ms.

| `count` | Resultado |
| --- | --- |
| 0 | `[]` |
| 1 | `[0]` |
| 3 | `[0, 30, 60]` |
| 51 | 51 valores, de 0 a 500, de 10 en 10 |

**`SwapText`:**
- Es un `<span data-lang-text>` con el texto. **Sin un cambio de idioma, el texto va directo, sin `.word`.**
- Después de un cambio, cada palabra va en un `<span class="word">`, con los espacios como texto entre ellas. El `textContent` es siempre igual a `text`.
- Las palabras son `inline`, no `inline-block`: así los lectores de pantalla leen la frase seguida. Quedan en el DOM al terminar; volver a texto directo repetiría el anuncio de una tarjeta con `role="alert"`.
- **Solo anima el cambio de idioma.** Si `text` cambia por otra razón, o el componente se monta después del cambio, va directo.
- Sin `LanguageProvider` muestra el texto directo: el test de `AskPanel` lo monta sin él.

**El orden es uno solo para toda la página:** las demoras de `wordDelays` se reparten entre todas las palabras dibujadas (las que no están en `display: none`, aunque queden fuera de la pantalla), en el orden del DOM. Por eso las asigna el provider y no cada texto.

**El aviso final espera al idioma nuevo (T6, hallazgo 3).** Si la respuesta termina durante los 120 ms del borrado, el aviso saldría en el idioma que se está yendo y el propio cambio lo cerraría.

```tsx
// useLanguage suma:
switching: boolean;            // true desde que se elige el idioma hasta que cambia o se cancela; con movimiento reducido, nunca
// AskPanel suma una prop opcional, que le pasa HomeContent:
switchingLanguage?: boolean;   // por defecto, false
```

- Con `switchingLanguage` en `true`, `AskPanel` no muestra "Respuesta completa". Cuando vuelve a `false`, lo muestra una vez, en el idioma que quedó: el nuevo o, si se canceló, el de antes.
- El cambio cierra solo un aviso que ya estaba a la vista, nunca el que estaba aplazado.
- Los segundos del aviso son los de la respuesta: la espera no los cambia.

**Qué lleva `SwapText`:**
- **T5:** título y bajada de la bienvenida, etiqueta y preguntas de ejemplo, aviso de carga, botón "Preguntar" y pie.
- **T6:** título del encabezado compacto, "Fuentes", tarjeta de error con "Reintentar", "no encontrado", métrica, nota del ejemplo y la frase visible de la cuenta del límite. En la cuenta, los números que ruedan no se vuelven a montar: solo se reescribe el texto que los rodea.

**Qué no lo lleva:**
- **El estado en curso** (`AiStatus`): ya reemplaza su texto con una animación propia de medio segundo. Su brillo pinta el texto con un degradado recortado, y partirlo en palabras lo puede romper.
- El texto de ayuda de la caja, los nombres accesibles, las regiones `role="status"` y `ES`/`EN`.

## Dirección visual

Sigue `DESIGN.md`, con el punto "Cambio de idioma" ya actualizado: la cascada por bloques se reemplaza por el borrado y la reescritura por palabras, con el mismo fundido que una respuesta. El selector se ve igual que hoy. No hay colores, tamaños ni componentes nuevos.

## Seguridad

- **La cookie `lang`** no es sensible y la escribe también el navegador, así que no es `httpOnly`. Quien la lee (el proxy y el provider) la valida con `hasLocale`.
- **El redirect** va siempre a `/` del mismo origen. La query string se conserva, pero nunca decide el destino.
- Los textos siguen saliendo solo de los diccionarios, como texto de React. El Markdown de la respuesta no cambia.
- Sin secretos ni variables nuevas.

## Pruebas

**Reglas generales:**
- `test.use({ reducedMotion: "reduce" })`, salvo donde la tabla diga "con movimiento".
- `/ask`, `/health` y `/examples/<lang>.json` se simulan con los helpers de `e2e/support/`. Los textos son los del diccionario, exactos.
- **Los `goto("/es")` y `goto("/en")` de los demás tests se quedan:** desde T2 pasan por el redirect y terminan en `/` en ese idioma.
- "Cambiar de idioma" es un clic en el botón del otro idioma y esperar el `lang` nuevo en `<html>`. Con movimiento y el reloj de Playwright instalado, entre el clic y la espera va `clock.runFor(200)`: el cambio depende de un temporizador de 120 ms (hallazgo 4).
- **Lo que entrega el servidor se prueba con `javaScriptEnabled: false`** (hallazgo 7): con JavaScript, el provider corrige el idioma al montar y taparía un HTML equivocado.

**Helper (T3, hallazgo 8):** `streamAskByHand`, en `e2e/support/ask.ts`, suma `count(): Promise<number>`, con los `POST /ask` que recibió. Lo demás del helper no cambia.

### Cómo se encuentra cada elemento

| Elemento | Cómo se encuentra |
| --- | --- |
| Selector | `getByRole("group", { name: "Idioma" })` (en inglés, `"Language"`) |
| Botón de idioma | `selector.getByRole("button", { name: "Español" })` o `"English"`; el actual, con `pressed: true` |
| Idioma del documento | `page.locator("html")` con `toHaveAttribute("lang", …)` |
| Texto que se reescribe | `[data-lang-text]`; sus palabras, `[data-lang-text] .word` |
| Borrado en curso | `html[data-lang-leaving]` |
| Encabezado compacto | `getByRole("heading", { level: 1, name: "Búsqueda en la documentación de FastAPI" })` (`"FastAPI docs search"`) |
| Caja y botón | `getByRole("textbox", { name: "Tu pregunta" })` (`"Your question"`), `getByRole("button", { name: "Preguntar" })` (`"Ask"`) |
| Respuesta, estado, fuentes | `getByTestId("answer")`, `"ask-status"`, `"sources"`, `"source-<id>"` |
| Cita | `getByRole("button", { name: "Fuente 1: Optional parameters" })` (`"Source 1: Optional parameters"`) |
| Código | `getByTestId("code-block")`; copiar, `getByRole("button", { name: "Copiar código" })` (`"Copy code"`) |
| Error y "no encontrado" | `getByTestId("ask-error")`, `getByTestId("ask-not-found")` |
| Cuenta del límite | `getByTestId("rate-limit-countdown")`; `"rate-limit-hours"` y `"rate-limit-minutes"`, con `data-value` |
| Métrica, nota y aviso de carga | `getByTestId("search-time")`, `"saved-note"`, `"wake-notice"` |
| Aviso final | `getByText(/^Respuesta completa en/)` (`/^Answer complete in/`) |

### Unitarias (Vitest)

| Archivo (tarea) | Qué prueba |
| --- | --- |
| `src/components/i18n/language-provider.test.tsx` (T1, nuevo) | Con `initialLocale="es"`, un componente de prueba ve `dict` en español. `selectLanguage("en")` cambia `lang` y `dict`, `<html lang>`, `document.title`, la descripción y la cookie. `selectLanguage` con el idioma actual guarda la cookie y no cambia lo demás |
| `src/components/i18n/language-provider.test.tsx` (T5) | Con `matchMedia` sin movimiento reducido y reloj falso: al elegir hay `data-lang-leaving` y `dict` sigue igual; a los 120 ms cambia y el atributo se va. Elegir `en` y `es` antes de los 120 ms no cambia nada. Con movimiento reducido cambia en el acto |
| `src/components/i18n/language-provider.test.tsx` (T6) | `switching` es `true` durante el borrado y `false` al cambiar o al cancelar. Con movimiento reducido nunca es `true` |
| `src/lib/i18n/word-delays.test.ts` (T5, nuevo) | Cada fila de la tabla |
| `src/components/i18n/swap-text.test.tsx` (T5, nuevo) | Sin `.word` al montar, sin provider, si `text` cambia sin cambio de idioma y si se monta después del cambio. Con el cambio: una `.word` por palabra y `textContent` idéntico al texto |

`ask-panel.test.tsx` y `markdown-components.test.tsx` tienen que seguir pasando sin tocarlos.

### E2E (Playwright)

| Test (archivo, tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-2 (`language-switcher.spec.ts`, T1), en los dos sentidos | `goto("/es")`, una marca en `window`, y se anotan la URL y `history.length` | Tras cambiar: `lang`, título, descripción, h1, bajada, ejemplos, caja y pie en el otro idioma. La marca sigue, y la URL y `history.length` son iguales. El botón elegido tiene el foco y `pressed: true`. Un clic en el actual no cambia nada |
| CA-11 (`wake.spec.ts`, T1) | El test "al cambiar de idioma durante la carga…" de hoy, con el selector nuevo | Lo mismo que hoy, sin filtrar por visible: ya no hay páginas ocultas |
| CA-11, aviso resuelto (`wake.spec.ts`, T1), con movimiento | Reemplaza a "al volver a una página oculta el aviso ya resuelto no reaparece" (hallazgo 2). `holdHealth`, aviso a la vista, cambio a inglés, `release("ok")`, y vuelta al español con `recordNotice` grabando | El aviso se ve en inglés y se va al responder `/health`. Al volver al español no reaparece en ninguna muestra |
| CA-9, cargando (`examples.spec.ts`, T1) | Reemplaza a "si se cambia de idioma mientras llega el archivo…". `holdExamples` en español, clic en un ejemplo, cambio a inglés y `release` | `ask-status` pasa a `"Searching the docs…"`. Al liberar, la pregunta y la respuesta en español, `saved-note` en inglés, la caja habilitada y ningún POST |
| CA-1 (`locale-routing.spec.ts`, T2) | `javaScriptEnabled: false`, con `locale` `es-ES`, `en-US` y `pt-BR`; `goto("/")` | La ruta es `/`. `lang`, título, descripción y h1 en español para `es-ES`, y en inglés para los otros |
| CA-3 (`language-switcher.spec.ts`, T2) | `locale: "es-ES"`, `goto("/")`, cambio a inglés | Tras `reload()`, y tras otro `goto("/")`, sigue en inglés y en `/`. También al ir a otra página del mismo sitio (`/fr`) y volver con `goBack()` |
| CA-3, desde el servidor (`locale-routing.spec.ts`, T2), en los dos sentidos | `javaScriptEnabled: false`, navegador `es-ES` con la cookie `lang=en` puesta con `context.addCookies`, y al revés; `goto("/")` | La ruta es `/`. `lang`, título y h1 en el idioma de la cookie |
| CA-4 (`locale-routing.spec.ts`, T2), en los dos sentidos | `javaScriptEnabled: false`, navegador y cookie en inglés; `goto("/es?x=1")`. Y al revés | La URL termina en `/?x=1`, con `lang`, título y h1 en el idioma del link. Otro `goto("/")` sigue en ese idioma |
| CA-4, 404 (`locale-routing.spec.ts`, T2) | `goto` a `/fr`, `/fr/foo` y `/es/otra-cosa` | Estado 404, la misma URL y el h1 "Página no encontrada" |
| CA-5 (`language-in-place.spec.ts`, T3) | `mockAsk` con `answerBody(sampleSources, citedDeltas)`. Antes de cambiar se marca el nodo de `code-block` con una propiedad | El texto de `answer`, la pregunta y los títulos y rutas de las fuentes, iguales. Encabezado compacto, "Sources", la cita, `"not cited"` (descripción accesible de la fuente 4), "Copy code" y `search-time` en inglés. El `code-block` conserva su marca. Un solo POST |
| CA-5, aviso (`language-in-place.spec.ts`, T3) | Respuesta recién terminada, con el aviso a la vista | El aviso en español desaparece antes de 1,5 s (solo, dura 3 s), y `watchForText` nunca ve `"Answer complete"` |
| CA-6, un cambio (`language-in-place.spec.ts`, T3), en los dos sentidos | `streamAskByHand`: `sources`, esperar a que el estado muestre al menos 1 s, y cambiar. Después dos `delta` y `done` | El estado en el idioma nuevo (`"Generating the answer…"`), con los segundos iguales o mayores. Los dos `delta` en orden. El aviso final en el idioma nuevo, y `watchForText` nunca lo ve en el anterior. `count()` es 1 |
| CA-6, ida y vuelta (`language-in-place.spec.ts`, T3) | Igual, con un cambio antes del primer `delta` y otro antes del segundo | Los dos `delta` en orden, el aviso final en el idioma inicial y `count()` igual a 1 |
| CA-6, termina durante el borrado (`language-in-place.spec.ts`, T6), con movimiento | `streamAskByHand` con `sources` y un `delta` ya revelado. Con el reloj pausado, clic en el otro idioma y `done`; se espera a que `answer` tenga `aria-busy="false"` con `data-lang-leaving` todavía puesto. Después avanza el reloj | Durante el borrado no hay aviso en ningún idioma. Tras el cambio sale en el idioma nuevo, y `watchForText` nunca lo ve en el anterior |
| CA-6, borrado cancelado (`language-in-place.spec.ts`, T6), con movimiento | Igual, pero antes de avanzar el reloj se vuelve a elegir el idioma inicial | El aviso sale una vez, en el idioma inicial, y nunca en el otro |
| CA-7, error (`language-in-place.spec.ts`, T4) | Un error 503, y después una respuesta buena | La tarjeta en inglés. "Retry" envía un segundo POST con la misma pregunta |
| CA-7, límite (`language-in-place.spec.ts`, T4) | Como en `ask-rate-limit.spec.ts`: UTC, `clock.install` a las 09:00 y un 429 con `Retry-After: 18750`. `runFor(60_000)`, cambio a inglés y otro `runFor(60_000)` | Antes del cambio, `5 h 11 min`. Justo después, `"It resets at 14:12 (in 5 h 11 min)."`: no volvió a 12. Al final, `5 h 10 min` y la misma hora, 14:12: sigue avanzando (hallazgo 10) |
| CA-7, "no encontrado" (`language-in-place.spec.ts`, T4) | `NO_ANSWER` con `sampleSources` | El bloque en inglés, con la cuenta de 4 secciones |
| CA-8 (`language-in-place.spec.ts`, T4) | Texto en la caja, en la portada y tras una falla (la pregunta repuesta y editada) | El texto sigue. Cambian el nombre de la caja, el texto de ayuda y el botón. Ningún POST nuevo |
| CA-9, en pantalla (`language-in-place.spec.ts`, T4), en los dos sentidos | `mockExamples` con respuestas en los dos idiomas | Pregunta y respuesta iguales, `saved-note` exacto en el otro idioma y ningún POST |
| CA-10 (`language-in-place.spec.ts`, T4) | Igual, desde la portada | Tras cambiar, un clic en un ejemplo en inglés muestra su respuesta guardada. Ningún POST |
| CA-12, portada (`language-switcher.spec.ts`, T5), con movimiento | `mockHealth`, `goto("/es")`, cambio a inglés, y después de vuelta a español | Antes no hay `[data-lang-text] .word`. Tras cada cambio, todas tienen `animation-name: word-in`, y sus `animation-delay`, en el orden del DOM, son los de `wordDelays(<total de palabras>)`, importada de `src/lib/i18n/word-delays.ts`, con 1 ms de tolerancia (hallazgo 9). El h1 y los ejemplos tienen el nombre accesible entero, y la bajada sale como un solo texto en `toMatchAriaSnapshot` |
| CA-12, movimiento reducido (`language-switcher.spec.ts`, T5) | Igual | Ni `data-lang-leaving` (con un `MutationObserver` puesto antes del clic) ni `[data-lang-text] .word` |
| CA-12, conversación (`language-in-place.spec.ts`, T6), con movimiento | Como CA-5. Se espera a que `answer` y las fuentes no tengan animaciones CSS en curso, y se cambia | `.word` en el encabezado compacto, "Sources" y `search-time`, con las demoras de `wordDelays` para el total de `[data-lang-text] .word`. Ninguna animación CSS nueva en `answer` ni en las `source-<id>`. Lo mismo para la tarjeta de error, el "no encontrado" y `saved-note` |
| CA-12, límite (`language-in-place.spec.ts`, T6), con movimiento | El mismo 429 de CA-7. Se marca el nodo de `rate-limit-minutes`, clic en el otro idioma y `runFor(200)` antes de esperar el `lang` nuevo. Quedan 5 h 12 min 30 s, así que no se cruza el minuto | La marca sigue, con `data-value` `12`, y el texto que lo rodea tiene `.word` |

### Tests de antes que cambian

- **T1:** `home.spec.ts` (el selector), `theme.spec.ts` (CA-9: el selector, y sin comprobar la URL `/en`) y `ask-layout.spec.ts` (el encabezado compacto en celular, hallazgo 1) buscan el grupo, con su nombre accesible, y los botones en vez de la navegación y los links. Con `wake.spec.ts`, `examples.spec.ts` y `language-switcher.spec.ts`, de la tabla, son todos los que usan el selector.
- **T2:** en `locale-routing.spec.ts`, los de CA-1 y CA-2 de la 002 se reemplazan por los de arriba. `playwright.config.ts` espera `BASE_URL` en vez de `/es`, que ahora redirige.

## Riesgos

- **Que el rewrite se comporte distinto en Vercel** que en `pnpm start` → los e2e corren sobre `pnpm start`. Antes de mergear, el usuario lo comprueba en la preview (al final de `tasks.md`); los agentes no pueden abrirla.
- **Entre T1 y T2 la URL no acompaña al idioma:** en `/es`, cambiar a inglés y recargar vuelve al español. Solo pasa en la rama.
- **T4 no agrega código:** sus tests deberían pasar apenas se escriben. Si alguno falla, hay un error de T1 o T3 y la tarea pasa a tener implementador. El evaluador comprueba que cada test fallaría con el código roto.
- **Sin cookies,** el cambio funciona pero no se recuerda, y un link a `/en` muestra el idioma del navegador. No hay bucle: `/` nunca redirige. Se acepta (hallazgo 6, descartado).
- **Un ejemplo sin respuesta guardada válida** va a la API, como en CA-9 de la 007: esta feature no lo cambia (hallazgo 5, descartado).
- **Entre T5 y T6 el aviso final puede perderse** si la respuesta termina justo durante el borrado. Solo pasa en la rama.
- **El test de `goBack()` puede pasar sin el arreglo** si el navegador vuelve a pedir la página. Si pasa, el tester lo dice en `motivo`, y la sincronización con la cookie se revisa a mano.
- **Una frase más larga en el otro idioma puede sumar una línea** y mover lo de abajo, una sola vez, en el momento del cambio. Se acepta.
