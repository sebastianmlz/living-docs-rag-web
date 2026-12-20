# Diseño: Copiar y compartir una respuesta

<!-- "Hallazgo N" remite a la auditoría de la spec (`.sdd/auditoria-spec-011-ronda1.md`). El usuario tomó los 8, con ajustes en el 1 y el 3. -->

## Enfoque

- **Dos módulos puros** arman lo que se copia y leen el link. La interfaz solo los usa, y casi todos los casos raros se prueban sin navegador.
- **La pregunta viaja en el fragmento (`#q=`)**, que el navegador no manda al servidor.
- **El link escribe en la caja y nada más.** No toca `useAsk`: no envía, no cambia el estado de la respuesta ni busca ejemplos.

**Alternativas descartadas:**
- `?q=`: llega al servidor y a sus registros.
- Recargar la página al pegar un link en una pestaña abierta: cortaría una respuesta en curso, que ya gastó una pregunta del día.
- Avisar con el toast: lo usa "Respuesta completa en X s", y podrían coincidir.

## Componentes afectados

```
src/
├── lib/
│   ├── ask/answer-markdown.ts          (nuevo) la respuesta en Markdown [T1]
│   ├── ask/share-link.ts               (nuevo) armar y leer el link [T1]
│   └── i18n/dictionaries/{es,en}.ts    textos de los botones [T2]
└── components/ask/
    ├── copy-actions.tsx                (nuevo) los dos botones [T2]
    ├── use-shared-question.ts          (nuevo) lee el link y limpia la barra [T3]
    ├── composer.tsx                    acepta la pregunta del link [T3]
    └── ask-panel.tsx                   une todo [T2, T3]
```

Sin dependencias nuevas y sin cambios en el backend.

## Contratos

### `src/lib/ask/answer-markdown.ts` (T1)

```ts
export function answerMarkdown(input: {
  question: string;
  text: string;
  sources: readonly AskSource[];
  /** Ids citados en el texto; `null` si no se pudieron calcular. */
  cited: ReadonlySet<number> | null;
  sourcesTitle: string;
}): string;
```

Para dos fuentes citadas (1 y 5), devuelve exactamente esto, sin salto de línea al final:

```markdown
## ¿Cómo declaro un parámetro de query opcional?

Puedes declararlo con `None` [1][5].

### Fuentes

- [1] [Query Parameters › Optional parameters](https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters)
- [5] [Query Parameters and String Validations](https://fastapi.tiangolo.com/tutorial/query-params-str-validations/)
```

- **Pregunta:** en una sola línea. Sus saltos y espacios seguidos pasan a ser un espacio, o el título se cortaría.
- **Caracteres de Markdown en la pregunta (hallazgo 3):** van con una barra invertida delante, siempre, estos: `` \ ` * _ [ ] < # ~ & ``. Así, `¿Qué hace __init__?` se copia como `## ¿Qué hace \_\_init\_\_?` y al mostrarse se lee igual que en la página, donde la pregunta es texto plano. Los demás caracteres no se tocan, salvo en una dirección.
- **Direcciones en la pregunta (T4):** también llevan barra invertida los dos puntos de `http://` y `https://` y el punto de `www.`, en mayúsculas o minúsculas: `https\://example.com/a\_b`, `www\.example.com/a\_b`. Sin eso, GFM arma el link antes de quitar las barras, y salen en el texto y en el destino.
- **Texto (hallazgo 2):** tal como llegó, sin las líneas vacías del principio ni los espacios y saltos del final. La sangría de la primera línea con texto se conserva: con cuatro espacios es un bloque de código.
- **Bloque de código sin cerrar (T4):** si el texto termina dentro de un bloque abierto con `` ``` `` o `~~~` y hay sección de fuentes, se cierra en una línea nueva antes de la sección, con el mismo carácter, el mismo largo y la misma sangría que la apertura. La sangría importa: dentro de una lista, un cierre en la columna 0 abriría otro bloque. Sin sección de fuentes, el texto no se toca.
- **Fuentes:** solo las de `cited`, en el orden recibido. Si no queda ninguna, no hay sección. Con `cited` en `null` van todas: es la excepción que aprobó el usuario en CA-3 (hallazgo 1).
- **Ruta de cada fuente:** la de `splitSection`, completa y unida con ` › `. No se escapa: son títulos de la documentación, que ya vienen en Markdown (traen `` `Query` `` entre comillas invertidas).
- **Link:** pasa por `safeUrl`. Si no es `http(s)`, la línea queda `- [5] Ruta`, sin link. La URL tampoco se escapa: siempre es de la documentación de FastAPI.

### `src/lib/ask/share-link.ts` (T1)

```ts
export function shareUrl(origin: string, question: string): string;
export function isShareHash(hash: string): boolean;
export function sharedQuestion(hash: string): string | null;
```

| Función | Regla |
| --- | --- |
| `shareUrl` | `<origin>/#q=<pregunta>`, con `encodeURIComponent` y además `!`, `'`, `(`, `)` y `*` codificados: muchos chats dejan afuera del link un `)` o un `!` final |
| `isShareHash` | `true` si empieza con `#q=`, aunque lo que sigue esté vacío o dañado. Otros fragmentos (`#user-content-fn-1`, de las notas al pie) dan `false` |
| `sharedQuestion` | La pregunta, pasada por `normalizeQuestion`, o `null` si el fragmento no es un link, no se puede decodificar o no cumple `canSubmit`. No lanza. Un `+` es un `+`, no un espacio |

### Los botones (T2)

- **Aparecen** con `phase === "complete"`, cuando el texto ya se ve (`answerVisible`) y las citas ya se calcularon (`citedReady`). **No sirve reutilizar `showSources`** (hallazgo 4): exige que haya fuentes, y una respuesta completa sin fuentes también lleva los botones.
- **Van** debajo de la métrica o de "Respuesta guardada el…", antes de las fuentes en el DOM.
- **`navigator.clipboard.writeText` se llama en el mismo clic, sin esperar nada antes:** Safari no deja copiar si hubo una espera en el medio.
- **Cualquier falla cuenta como "No se pudo copiar":** que `navigator.clipboard` no exista, que rechace, o un error al armar el texto.
- **Cada botón lleva su propio resultado.** Dura 2 s desde la última copia de ese botón, y su nombre accesible es siempre el texto que se ve.
- **El ancho no cambia** entre sus tres textos, en cada idioma. `composer.tsx` ya resuelve lo mismo con "Preguntar" y "Detener".
- **Anuncio:** cada botón tiene su propia región `role="status"`, solo para lector de pantalla, que está montada y vacía desde antes del clic. No se usa la región de `AskPanel`: al vaciarse, volvería a anunciar "Respuesta guardada el…".
- **Cada copia se anuncia (hallazgo 7):** si la región ya dice "Copiado" y se copia otra vez, queda vacía un momento y vuelve a decirlo en menos de 200 ms. Repetir el mismo texto sin vaciarla no se oye. El texto visible del botón no parpadea: sigue en "Copiado".
- **`origin`** es `window.location.origin`. El link no lleva `/es` ni `/en`: esas rutas cambian la cookie de idioma de quien las abre.

| Clave | `es` | `en` |
| --- | --- | --- |
| `ask.copyAnswer` | `Copiar respuesta` | `Copy answer` |
| `ask.copyLink` | `Copiar enlace` | `Copy link` |
| `ask.copied` (ya existe) | `Copiado` | `Copied` |
| `ask.copyFailed` | `No se pudo copiar` | `Couldn't copy` |

### Abrir un link (T3)

El link se lee al cargar y en cada `hashchange`. Un fragmento que no es un link no se toca.

| Estado | Caja | Foco |
| --- | --- | --- |
| Nada en curso | La pregunta reemplaza lo que hubiera, también lo que el visitante escribió antes de que cargara React, o la pregunta que volvió tras una falla | En la caja, con el cursor al final |
| Panel del historial abierto | Igual | No se mueve |
| Límite diario, con la cuenta en pantalla | Igual, aunque siga deshabilitada | Cuando termine la cuenta, como hoy |
| Respuesta en curso | No cambia, tampoco al terminar | No se mueve |
| Link dañado | No cambia | No se mueve |

- **La respuesta en pantalla no cambia** en ningún caso.
- **Las props nuevas de `Composer` son opcionales**, para que `composer.test.tsx` pase sin tocarlo.
- **La barra se limpia siempre que había un link**, con `history.replaceState(null, "", …)` y sin sumar una entrada al historial del navegador.
- **Al cargar, se limpia recién cuando el router de Next está listo.** Next reemplaza `history.replaceState` en un efecto propio, que corre después que los de sus hijos, y guarda la dirección aparte, con el fragmento incluido. Si se limpia antes, Next no se entera y vuelve a poner la pregunta en su próxima actualización. Por lo mismo no se le pasa `history.state`: con esos datos, Next ignora el cambio.

## Dirección visual

Sigue `DESIGN.md`, que suma la sección "Copiar y compartir (desde la 011)": dos botones `ghost` en grafito, sin ícono, en una fila debajo de la métrica.

## Seguridad

- **El link lo escribe cualquiera.** Su pregunta solo llega al `value` de un `textarea`, nunca a HTML, y no se envía sola.
- **Lo que se copia es texto plano** (`writeText`), sin HTML. Los links de las fuentes pasan por `safeUrl`.
- Sin secretos ni variables nuevas.

## Pruebas

**Reglas generales:**
- Los e2e van en `e2e/copy.spec.ts` (T2) y `e2e/share-link.spec.ts` (T3), nuevos, con `mockHealth(page)` y `reducedMotion: "reduce"`, salvo donde la tabla diga "con movimiento". Los dos son chicos a propósito: los casos raros van en Vitest.
- Salvo donde diga "en los dos idiomas", alcanza con español.
- `/ask` se simula con `mockAsk` o `streamAskByHand`, `/examples/<lang>.json` con `mockExamples` y el historial con `seedHistory`.
- **El portapapeles se simula** con `e2e/support/clipboard.ts` (nuevo, T2, lo escribe el tester), porque el real lo comparten todos los workers. `stubClipboard(page, mode)` se llama antes de `goto` y reemplaza `navigator.clipboard`. `mode` es `"ok"` (por defecto), `"reject"` (`writeText` rechaza) o `"missing"` (`navigator.clipboard` es `undefined`). Devuelve `texts()`, con todo lo copiado.
- **Los links se abren con `page.goto("/#q=…")`, sin `/es`.** El idioma lo fija `test.use({ locale: "es-ES" })` o `"en-US"`. Con la app ya abierta, ese `goto` no recarga: es lo mismo que pegar el link en la barra.
- No cambia ningún test actual.

### Cómo se encuentra cada elemento

| Elemento | Cómo se encuentra |
| --- | --- |
| Los dos botones | `getByTestId("copy-answer")` y `getByTestId("copy-link")`, porque su nombre cambia al copiar |
| Su texto | `toHaveAccessibleName(…)`, no `toHaveText`: el botón puede llevar textos ocultos que reservan el ancho |
| Anuncio | `getByRole("status").filter({ hasText: "Copiado" })` |
| Caja | `getByRole("textbox", { name: "Tu pregunta" })` (`"Your question"`) |
| Lo demás | `getByTestId`: `"answer"`, `"sources"`, `"examples"`, `"saved-note"`, `"stopped-note"`, `"ask-error"`, `"ask-not-found"` |

### Unitarias (Vitest, T1)

| Archivo | Qué prueba |
| --- | --- |
| `src/lib/ask/answer-markdown.test.ts` | El ejemplo del contrato, entero. Las no citadas no salen y los números no cambian. `cited` vacío, `cited` en `null` y `sources` vacío. Pregunta con saltos de línea. `¿Qué hace __init__?` da el título del contrato, y una pregunta con los diez caracteres que se escapan, leída con `remark-parse` (ya instalado), da un título cuyo texto es la pregunta original. Texto con líneas vacías al principio y saltos al final. Texto que empieza con cuatro espacios de sangría, solo y después de una línea vacía: los conserva. Sección con una ruta de tres tramos y con `` `Query` ``. Url `javascript:` sin link. **T4:** una pregunta con `https://example.com/a_b` y otra con `www.example.com/a_b`, leídas con `remark-parse` y `remark-gfm`, dan un título con el texto original y un link a la dirección original. Un texto que cita una fuente y termina con un bloque sin cerrar (`` ```python ``, `~~~`, cuatro comillas con `` ``` `` adentro, y uno con dos espacios de sangría dentro de una lista), leído igual, da el título "Fuentes" y su link fuera del código. Un bloque bien cerrado no cambia, y uno sin cerrar sin fuentes citadas tampoco |
| `src/lib/ask/share-link.test.ts` | Ida y vuelta con `"¿Qué hace Depends(x)?\n100% & #1 + 'a'"`. El link no tiene `(`, `)`, `'`, `!` ni `*` sin codificar. `isShareHash` con `#q=`, `#q=%`, `""`, `#q` y `#user-content-fn-1`. `sharedQuestion` da `null` con `#q=`, `#q=%E0%A4%A`, 2 caracteres y 1001, y la pregunta con 3 y con 1000. `a+b+c` queda igual |

### E2E (Playwright)

| Test (tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1, cuándo están (T2) | `streamAskByHand`: portada, en curso con texto, y tras `done`. Aparte: detenida con texto, falla con texto y "no encontrado" | Los botones están solo tras `done` |
| CA-1, `done` sin terminar de escribirse (T2, hallazgo 5), con movimiento | `reducedMotion: "no-preference"`, `streamAskByHand` y el reloj en pausa, como en el test de `e2e/stop.spec.ts` "con `done` recibido y la respuesta a medio escribir". `sampleSources`, `longDeltas` y `done`, y `runFor` corto hasta que haya texto parcial | Sin `"Final"` en `answer`, no está ninguno de los dos botones. Tras `clock.resume()`, cuando se ve `"Final"`, aparecen los dos |
| CA-1 y CA-2, guardadas (T2) | Un ejemplo con respuesta guardada, y una entrada de `seedHistory` | Los dos botones, y "Copiar respuesta" copia la pregunta y el texto de esa respuesta |
| CA-2 (T2), en los dos idiomas | `sampleSources` y `citedDeltas` | `texts()` es exactamente el Markdown esperado: fuentes 1, 2 y 3, sin la 4, y el título en el idioma de la interfaz |
| CA-3 (T2) | `sampleSources` y un texto sin citas. Aparte, `sources: []` con `llm_called: true` (hallazgo 4) | En los dos están ambos botones, y lo copiado es solo la pregunta y el texto |
| CA-4 (T2) | Una pregunta con `¿`, `(` y `)` | Es `shareUrl(origin, pregunta)`, empieza con `<origin>/#q=` y no lleva el idioma |
| CA-5, sale bien (T2), en los dos idiomas | `clock.install` antes de `goto`. Con la respuesta completa, `pauseAt` y clic en cada botón | Ese botón dice "Copiado", y el otro no cambia. Un solo anuncio, en una región que ya estaba montada. El foco sigue en el botón y su ancho no cambia (±1px). Sigue igual a los 1,5 s y vuelve a los 2,5 s |
| CA-5, dos copias seguidas (T2, hallazgo 7) | Igual, con el reloj en pausa. Un clic en "Copiar respuesta", `runFor(1000)` y otro clic en el mismo botón | 1,5 s después del segundo clic sigue "Copiado", y a los 2,5 s vuelve a su texto. `texts()` tiene dos copias. La región pasó dos veces de vacía a "Copiado", contado con un `MutationObserver` instalado antes del primer clic |
| CA-5, falla (T2) | `"reject"` y `"missing"` | Lo mismo, con "No se pudo copiar" |
| CA-10 (T2), en los dos idiomas | 360×640 | Los dos botones enteros dentro de la pantalla y con 36px de alto o más. Sin scroll horizontal. **T4:** con "Respuesta completa" a la vista y cada botón llevado al centro de la pantalla, nada lo tapa (`elementFromPoint` arriba, al medio y abajo, como en `e2e/examples.spec.ts`) |
| CA-6 (T3), en los dos idiomas | La misma pregunta en español, con un salto de línea, en las dos interfaces | La portada en el idioma del contexto. La caja con la pregunta exacta, el foco y el cursor al final (`selectionStart` y `selectionEnd`). Cero POST. Enter hace uno, con esa pregunta |
| CA-6, ejemplo (T3) | `mockExamples` con respuestas, y el link de la primera pregunta | La caja con la pregunta, la portada con sus ejemplos, sin `answer` ni `saved-note` y sin POST. Después, Enter: un solo POST, con esa pregunta, y la respuesta termina sin `saved-note` (hallazgo 8) |
| CA-7 (T3) | `#q=%`, `#q=ab` y 1001 caracteres, cada uno en una página nueva | La portada, la caja vacía, sin `ask-error`, y la barra en `/` |
| CA-8, respuesta en pantalla (T3) | Una respuesta completa con un borrador en la caja, y aparte una que falló. Después, `goto` con el link | La caja tiene solo la pregunta del link, con el foco. `answer` y el título no cambian. Un solo POST en total |
| CA-8, en curso (T3) | `streamAskByHand` con un delta, `goto` con el link, y después el resto y `done` | La respuesta sigue y termina bien, con un solo POST. La caja está vacía antes y después. La barra queda en `/` |
| CA-8, link dañado (T3, hallazgo 6) | La app abierta, un borrador en la caja y `goto("/#q=%")` | El borrador queda igual, sin `ask-error`, y la barra en `/` |
| CA-8, historial abierto (T4) | Una respuesta completa, el panel "Historial" abierto y `goto` con el link | El panel sigue abierto y el foco sigue dentro de él. Al cerrarlo, la caja tiene la pregunta del link |
| CA-8, límite diario (T4) | `clock.install`, un 429 con `Retry-After: 90` como en `e2e/ask-rate-limit.spec.ts`, y `goto` con el link durante la cuenta | La caja tiene la pregunta del link, sigue deshabilitada y sin foco. Al terminar la cuenta queda habilitada, con esa pregunta y con el foco. Un solo POST en total |
| CA-9 (T3) | Se abre un link, se borra la caja y se abre el mismo link | La barra queda en `/` las dos veces, y la segunda vuelve a escribir la pregunta |
| CA-9, el router de Next (T3) | Se abre un link y, con la barra limpia, `window.next.router.refresh()` | 1 s después, la barra sigue en `/` |

## Riesgos

- **Next vuelve a poner la pregunta en la barra** → se limpia con el router listo, y lo cubre el último test de CA-9.
- **`window.next.router` es interno de Next** → solo lo usa ese test. Si Next lo cambia, falla el test y no la app.
- **Una pregunta con código se ve con barras invertidas si se pega donde no hay Markdown** → se acepta: lo que se copia es Markdown.
- **Al recargar, el navegador puede restaurar lo que había en la caja** → ya pasa hoy y no se cambia: la barra queda limpia igual.
- **Algunos chats cortan los links muy largos** → el link queda dañado o con la pregunta incompleta. Se acepta: nada se envía solo.
- **En el celular, el foco puede no abrir el teclado** → la pregunta se ve en la caja igual.
- **Entre T2 y T3** el link se puede copiar, pero al abrirlo no escribe nada. Solo pasa en la rama.
