# Diseño: Detener una respuesta

<!-- "Hallazgo N" remite a la auditoría de la spec (`.sdd/auditoria-spec-010-ronda1.md`). El usuario tomó los 7. -->

## Enfoque

- **Detener es un final más**, como terminar o fallar: una fase nueva, `stopped`, en el mismo reducer. Todo lo que ya depende de "está en curso" (la caja, el historial, el cursor, el estado) se libera solo.
- **La petición se cancela con un `AbortController`**, uno por pregunta. Cancelar no alcanza para aislar una pregunta de la siguiente: lo que una pregunta detenida todavía tenga pendiente no puede tocar nada.
- **El texto que queda es el que se veía.** Solo la pantalla sabe cuánto se reveló, así que la acción `stop` lo recibe.
- **Si `done` ya llegó, no hay nada que cortar:** `stop` completa la respuesta en el acto.

**Alternativas descartadas:**
- Tratarlo como una falla con un `kind` nuevo: arrastra la tarjeta de error, su `role="alert"` y "Reintentar", que aquí no van.
- Solo dejar de leer, sin cancelar: la petición seguiría abierta y el modelo, escribiendo para nadie.

## Componentes afectados

```
src/
├── lib/
│   ├── ask/state.ts                    fase stopped y acción stop [T1]
│   ├── ask/client.ts                   streamAsk acepta una señal [T1]
│   └── i18n/dictionaries/{es,en}.ts    ask.stop, ask.stopped [T2]
└── components/ask/
    ├── use-ask.ts                      stop [T2]
    ├── composer.tsx                    "Detener" [T2], doble clic y Enter apretado [T4]
    ├── stopped-note.tsx                (nuevo) la marca [T2]
    └── ask-panel.tsx                   une todo [T2], final y foco [T3], Escape [T4]
```

Sin dependencias nuevas y sin cambios en el backend.

## Contratos

### `src/lib/ask/state.ts` (T1)

```ts
export type AskPhase = /* las de hoy */ | "stopped";
export type AskAction = /* las de hoy */ | { type: "stop"; text: string; now: number };
```

`text` es lo que se veía en pantalla al detener. **Si el componente de Markdown todavía no cargó, es `""`** (hallazgo 2): `useReveal` ya cuenta palabras, pero el visitante no ve ninguna. Si se pasaran, aparecerían con sus fuentes al terminar la carga. Lo decide `AskPanel`, que ya sabe si Markdown está listo (T2).

| Estado al llegar `stop` | Resultado |
| --- | --- |
| No está en curso (`isBusy` es `false`) | El mismo objeto de estado |
| En curso, sin `done` | `phase: "stopped"`, `text: action.text`, `finishedAt: action.now`. Lo demás, igual |
| En curso, con `done` recibido | Lo mismo que daría `revealed` con ese `now`: `complete` o `not_found`, con el texto entero. `action.text` se ignora |

- **`AskState` no suma campos:** `state.test.ts` compara el estado entero.
- `isBusy` es `false` en `stopped`. `sources`, `delta`, `done`, `revealed`, `fail` y `saved` no cambian un estado `stopped`.
- **`visibleText` en `stopped` devuelve `state.text` tal cual.** La retención de la 005 no se aplica: si se veía "No" de una respuesta que seguía "No hace falta…", ese "No" también es el comienzo de la frase de "no encontrado", y borrarlo rompería CA-3. Lo retenido nunca llega en `action.text`, porque no se veía.
- **`shownSources` en `stopped`** devuelve las fuentes si `text` no está vacío, y `[]` si lo está.

### `src/lib/ask/client.ts` (T1)

```ts
export function streamAsk(question: string, signal?: AbortSignal): AsyncGenerator<AskStreamEvent>;
```

- La señal se pasa a `fetch` en `init.signal`.
- **Con la señal cancelada, el generador termina sin lanzar y sin entregar más eventos**, sea cual sea el punto: antes de la respuesta, leyendo el cuerpo de un error HTTP o entre dos eventos. Un evento que ya estaba en el buffer al cancelar tampoco se entrega.
- Sin señal, o con una que no se cancela, nada cambia. `AskFailureKind` no suma valores.

### `useAsk` (T2)

Devuelve también `stop: (shownText: string) => void`.

- **Se puede detener en cualquier momento en curso**, también mientras `submitExample` espera el archivo de ejemplos. En ese caso, cuando el archivo llega no se muestra la respuesta guardada ni se llama a `/ask`, tampoco si el archivo no trae respuesta para ese ejemplo (hallazgo 1).
- **Después de detener se puede preguntar enseguida**, sin esperar a que la petición anterior termine de cerrarse. Puede no cerrarse nunca: el `streamAsk` falso de `ask-panel.test.tsx` queda esperando.
- **`stop` suelta siempre el bloqueo de envíos, también con `done` recibido** (hallazgo 4). Hoy, después de `done` solo lo suelta `markRevealed`, y si `stop` ya completó la respuesta, `AskPanel` no lo llama: la caja se vería habilitada y no enviaría nada.
- **Nada de una pregunta detenida toca lo que sigue:** ni el estado, ni `contentLang`, ni `waitingExamples`, ni el historial, ni el bloqueo de envíos (`inFlightRef`). Hoy el `finally` de `runStream` y el `.then` de `submitExample` lo sueltan sin mirar de qué pregunta son. `useAsk` lo asegura por su cuenta, sin confiar en que `streamAsk` respete la señal (hallazgo 5).
- No se cancela al desmontar ni al ocultarse la página: lo decidió la 003 y sigue así.

### `Composer` (T2, T4)

```ts
texts: Pick<Dictionary["ask"], "label" | "placeholder" | "submit" | "stop">;
/** Con valor, "Detener" ocupa el lugar de "Preguntar". */
onStop?: () => void;
```

- `busy` sigue bloqueando la caja. Con la cuenta del límite, `busy` es `true` y no hay `onStop`: se ve "Preguntar" deshabilitado, como hoy.
- "Detener" es `type="button"` y siempre está habilitado.
- **Los dos botones ocupan el mismo ancho en cada idioma**, para que la caja no cambie de tamaño al alternarlos.
- **Doble clic (T4):** el segundo clic de un doble clic (`event.detail > 1`) no detiene ni envía.
- **Enter apretado (T4):** una repetición (`event.repeat`) no envía desde la caja ni detiene desde el botón. Hace falta en la caja porque al detener recibe el foco con la pregunta adentro.

### Al detener (T2, T3)

- **La marca** (T2) es un componente nuevo, `StoppedNote`, con `SwapText`. Va donde va `saved-note`, debajo del texto, y sin texto queda sola debajo de la pregunta. Las props las decide el implementador.
- La región `role="status"` dice `ask.stopped` (T2).
- No hay `search-time`, porque `retrievalMs` solo llega con `done`.
- **La pregunta vuelve a la caja** (T3), seleccionada entera y con el foco. Una respuesta que falla también la repone, pero sin seleccionarla, y eso no cambia.
- **Con `done` recibido** (T3), el resto del texto aparece de una vez, sin seguir revelándose, y el final es el de siempre: fuentes, métrica, aviso, caja vacía y con el foco.
- Las citas y las fuentes (T3) funcionan como en una falla con texto: sin atenuar las no citadas.

### Foco y Escape (T2, T4)

- **Al enviar** (T2), desde la caja, un ejemplo o "Reintentar", el foco queda en el contenedor de la caja, como ya pasa con los ejemplos: un Tab llega a "Detener".
- **Escape** (T4) detiene con el foco en cualquier parte de la página, si hay una respuesta en curso y el panel del historial está cerrado. Una repetición no cuenta.
- **El mismo Escape nunca hace las dos cosas.** El que cierra el panel no detiene; con el panel ya cerrado, el siguiente sí.

### Diccionarios (T2)

| Clave | `es` | `en` |
| --- | --- | --- |
| `ask.stop` | `Detener` | `Stop` |
| `ask.stopped` | `Respuesta detenida` | `Answer stopped` |

## Dirección visual

Sigue `DESIGN.md`, que suma la sección "Detener (desde la 010)". "Detener" es el botón `outline`, del alto de la caja. La marca usa los valores de la métrica: grafito, 0.875rem/1.4, sin ícono.

## Seguridad

El texto detenido se muestra por el mismo camino que cualquier respuesta: `react-markdown` sin HTML crudo y links por `safeUrl`. Sin secretos ni variables nuevas.

## Pruebas

**Reglas generales:**
- Los e2e van en `e2e/stop.spec.ts` (nuevo), con `reducedMotion: "reduce"` salvo donde la tabla diga "con movimiento".
- `/ask` se simula con `streamAskByHand` o `mockAsk`, `/health` con `holdHealth`, y `/examples/<lang>.json` con `mockExamples` o `holdExamples`. Los textos son los del diccionario, exactos.
- **`/health` responde bien con `mockHealth(page)` en todos los tests**, salvo el caso de "Preparando el buscador…", que usa `holdHealth` sin liberar. Si no responde, a los 2 s "Buscando en la documentación…" pasa a "Preparando el buscador…" y el test se vuelve inestable (hallazgo 7).

**`holdMarkdown` pasa a `e2e/support/ask.ts` (T2, lo mueve el tester).** Hoy está copiado en `ask-sources.spec.ts` y `search-time.spec.ts`; los dos pasan a importarlo, sin otro cambio.

**`streamAskByHand` crece (T2, lo escribe el tester).** Lo de hoy no cambia: sin índice, actúa sobre la última petición. Suma:
- `pushTo(index, chunk)` y `failAt(index)`: sobre la petición número `index`, desde 0. No fallan si ese stream ya se cerró.
- `aborted(index)`: si la señal que recibió `fetch` está cancelada.
- El `fetch` falso **no** corta el stream al cancelar. Es a propósito: así un evento puede llegar tarde.

**Un test actual cambia (T2):** en `ask-composer.spec.ts`, CA-3 espera "Preguntar" deshabilitado durante la respuesta. Pasa a esperar que no esté y que se vea "Detener". `composer.test.tsx` suma `stop` a sus textos. `ask-panel.test.tsx` pasa sin tocarlo.

### Cómo se encuentra cada elemento

| Elemento | Cómo se encuentra |
| --- | --- |
| Detener | `getByRole("button", { name: "Detener", exact: true })` (`"Stop"`) |
| Preguntar | `getByRole("button", { name: "Preguntar", exact: true })` (`"Ask"`) |
| Marca | `getByTestId("stopped-note")` |
| Anuncio | `getByRole("status")` que contiene el texto de la marca |
| Caja | `getByRole("textbox", { name: "Tu pregunta" })` (`"Your question"`) |
| Lo demás | `getByTestId`: `"answer"`, `"ask-status"`, `"sources"`, `"search-time"`, `"ask-error"`, `"saved-note"`. Historial, como en la 009 |

### Unitarias (Vitest)

| Archivo | Qué prueba |
| --- | --- |
| `src/lib/ask/state.test.ts` (T1) | Las tres filas de la tabla de `stop`, desde `searching`, `generating` y `writing`; con `done`, el resultado es igual al de `revealed`, en `complete` y en `not_found`. Un `stopped` no cambia con ninguna acción posterior salvo `submit`, que limpia todo. `visibleText` con `text: "No"` da `"No"`. `shownSources` con texto, sin texto y sin `sources` |
| `src/lib/ask/client.test.ts` (T1) | `fetch` recibe la señal. Termina sin lanzar al cancelar: con `fetch` pendiente que rechaza con `AbortError`, con un 503 cuyo cuerpo no terminó de llegar, y entre dos eventos. Con tres eventos en el mismo pedazo y la señal cancelada tras el primero, entrega solo el primero |
| `src/components/ask/use-ask.test.tsx` (T2, nuevo) | `renderHook` con un `streamAsk` falso que **ignora la señal** y que el test maneja a mano, y `loadSavedExamples` simulado. **Eventos tardíos (hallazgo 5):** se envía A, llega texto, `stop("…")` y se envía B. Después A entrega `sources`, un delta y `done`; en otro caso, lanza un `AskFailure`. El estado de B no cambia, `onHistorySaved` no se llama y A no está en `localStorage`. Con B en curso, otro `submit` no llama a `streamAsk`, o sea que A no soltó el bloqueo de B. B termina bien. **Con `done` (hallazgo 4):** A recibe texto y `done`, y `stop` la deja en `complete` sin llamar a `markRevealed`. El `submit` siguiente sí llama a `streamAsk` |

### E2E (Playwright)

| Test (tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (T2), en los dos idiomas | `streamAskByHand`; se envía con Enter | "Detener" a la vista y sin "Preguntar". Un Tab lo enfoca. Vuelve "Preguntar" tras `done`, y en otro caso tras un evento `error` |
| CA-2, sin texto (T2) | Cuatro casos: con `holdHealth` y "Preparando el buscador…"; buscando; con `sources`; con `sources` y el delta `"No enc"`, que está retenido | Tras "Detener": el título con la pregunta, `stopped-note`, `answer` vacío y ni `ask-status` ni `sources` |
| CA-2, Markdown sin cargar (T2, hallazgo 2) | `holdMarkdown` y la primera respuesta de la página: `sampleSources` y `citedDeltas` sin `done`. Con `held()` mayor que 0, "Detener". Después, `release()` y se espera a que termine la carga | Antes y después de cargar: `answer` vacío, sin `sources`, y la marca |
| CA-2, ejemplo (T2, hallazgo 1) | `holdExamples`, en un caso con respuestas guardadas y en otro con `NO_ANSWERS`. Clic en un ejemplo, "Detener" y `release()`. Se espera a que la página haya recibido el archivo, y 300 ms más | En los dos: ningún POST ni `saved-note`, y la marca sigue |
| CA-3 (T2), con movimiento | `clock.install`, `sources`, `pauseAt`, `longDeltas` sin `done` y `runFor` corto, hasta que haya texto parcial. "Detener" y `clock.resume()` | `innerText` de `answer` igual antes y después, también 500 ms más tarde. `aria-busy="false"` y la marca |
| CA-8 (T2) | `seedHistory` con una entrada de la misma pregunta. `sources`, un delta y "Detener". Después, `pushTo(0, …)` con otro delta y `done` | `aborted(0)` es `true`. Sin `ask-error`, `search-time` ni "Respuesta completa" (`watchForText`). El texto no cambia y `storedHistory` queda igual |
| CA-9, otra pregunta (T2) | Se detiene con texto y se envía otra. Con la segunda en curso, `pushTo(0, …)` con un texto distinguible y `done`; en otro caso, `failAt(0)` | El texto viejo nunca se ve (`watchForText`, instalado tras enviar la segunda). La segunda sigue en curso y termina con su texto y su entrada en el historial |
| CA-9, tras un ejemplo (T2) | `holdExamples`, en un caso con respuestas y en otro con `NO_ANSWERS`. Ejemplo, "Detener", otra pregunta y `release()`, con la misma espera | La segunda sigue en "Buscando en la documentación…", sin `saved-note`, y termina bien. Un solo POST, el de la segunda |
| CA-12 (T2), en los dos idiomas | 360×640, antes de enviar y en curso | "Detener" dentro de la pantalla y con 36px de alto o más. Sin scroll horizontal. El ancho de la caja no cambia (±1px) |
| CA-4 (T3) | `sampleSources` y `citedDeltas` sin `done`, y "Detener" | Las 4 fuentes, ninguna con "no citada". La cita 1 es un botón y un clic lleva a su fuente |
| CA-5 (T3), con movimiento | Como CA-3, pero con `done`. "Detener" con el reloj todavía en pausa | En pausa ya se ve `"Final"`. Tras `clock.resume()`: `sources`, `search-time` y "Respuesta completa"; sin `stopped-note`; la caja vacía y con el foco, y una entrada en el historial. **La pregunta siguiente hace otro POST** y termina bien (hallazgo 4) |
| CA-5, antes de la primera palabra (T3, hallazgo 6), con movimiento | Una primera respuesta completa, para que Markdown ya esté cargado. En la segunda, `sources`, `pauseAt`, y `longDeltas` con `done` sin avanzar el reloj. Con `answer` vacío, "Detener" | Lo mismo que en la fila anterior: nunca aparece la marca |
| CA-7 (T3), en los dos idiomas | Se detiene sin texto, y en otro caso con texto | La caja habilitada, con el foco y la pregunta seleccionada entera (`selectionStart` y `selectionEnd`). Escribir la reemplaza. En otro caso, Enter hace un segundo POST igual |
| CA-7 y CA-9, historial (T3) | `seedHistory` con 2. Se detiene, se abre el panel y se elige una entrada. Después, `pushTo(0, …)` | Las entradas están habilitadas. Se ve la elegida, sin `stopped-note` y sin el texto tardío. La pregunta sigue en la caja |
| CA-11 (T3), en los dos sentidos | Se detiene con texto y se cambia de idioma | El anuncio, antes. Después, `stopped-note` en el idioma nuevo; la pregunta, el texto y la caja, iguales |
| CA-6 (T4), en los dos idiomas | Escape buscando, y en otro caso con texto y el foco en el botón de tema | Igual que con el botón: marca, `aborted(0)` y la caja con la pregunta |
| CA-6, con el panel (T4) | Respuesta en curso y panel abierto. Escape apretado (`keyboard.down` tres veces y `up`). Después llega un delta, y otro Escape | Tras el primero, el panel se cierra, no hay marca y el delta se ve. Tras el segundo, se detiene |
| CA-6, sin nada en curso (T4) | Escape en la portada y con una respuesta completa | Nada cambia |
| CA-10, enviar (T4) | Ventana de 1024×768 (hallazgo 3): desde 1280px la caja se corre al enviar desde la portada, y el segundo clic caería fuera del botón. Clic en "Preguntar", **se espera a ver "Detener"**, se comprueba con `elementFromPoint` que está en ese mismo punto, y va el segundo clic ahí, con `mouse.down({ clickCount: 2 })` y `mouse.up({ clickCount: 2 })`. Aparte, Enter apretado en la caja | Un solo POST, sin marca y en curso. Un `dblclick()` no sirve: puede terminar antes de que aparezca "Detener" |
| CA-10, detener (T4) | Lo mismo sobre "Detener", también a 1024×768: se espera a ver "Preguntar" y se comprueba que está en ese punto. Aparte, Enter apretado con el foco en "Detener" | La marca, y un solo POST en total |

## Riesgos

- **El Escape que cierra el panel también podría detener:** el panel puede quedar cerrado para React antes de que el mismo evento llegue a la página → lo cubre el test con el panel, con teclas reales.
- **`stop` llega mientras `done` está en camino** → decide el reducer con su estado actual, no la pantalla, así que nunca queda marcada como detenida una respuesta guardada.
- **En algunos celulares el doble toque podría no informar `detail: 2`** → en ese caso se detiene o se reenvía, como pasaría sin esta regla. Se acepta.
- **En el celular, devolver el foco a la caja puede abrir el teclado** sobre lo que se leía. Es lo que eligió el usuario.
- **El texto puede quedar cortado a mitad de una tabla o un bloque de código** → se ve igual que durante el streaming, que ya pasa por esos estados.
- **Entre T2 y T4** faltan la pregunta en la caja, el final inmediato con `done` y Escape. Solo pasa en la rama.
