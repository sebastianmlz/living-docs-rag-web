# Diseño: Historial de respuestas

<!-- "Hallazgo N" remite a la auditoría de la spec (`.sdd/auditoria-spec-009-ronda1.md`). El usuario tomó los 8; del 1, solo limitar CA-11 a guardados consecutivos. -->

## Enfoque

- **El historial vive en `localStorage`**, en una sola clave, como una lista ordenada de la más reciente a la más vieja. Todo lo que decide algo (qué es la misma pregunta, el tope de 20, qué está dañado) son funciones puras.
- **`localStorage` es la única verdad.** Cada cambio lee lo guardado en ese momento, lo modifica y lo escribe. Así una pestaña conserva lo que la otra guardó antes, y no hace falta sincronizarlas en vivo: el panel lee al abrirse. No cubre dos escrituras en el mismo instante (hallazgo 1, ver Riesgos).
- **Una entrada se muestra con la acción `saved` de la 007**, la misma de los ejemplos guardados: la pantalla, las citas y las fuentes ya funcionan.
- **El botón está en el encabezado y la conversación, en `AskPanel`**, que son hermanos. Los une un `HistoryProvider` en el layout, igual que el idioma.
- **El panel es el `Sheet` de shadcn**, que sobre Base UI ya resuelve el foco atrapado, Escape y el clic afuera.

**Alternativas descartadas:**
- IndexedDB: es asíncrona y está pensada para mucho más que 20 textos.
- Subir `useAsk` al layout: cambia toda la conversación de lugar para que la use un solo botón.
- Guardar el estado completo de la respuesta: ataría lo guardado a campos internos que cambian en cada feature.

## Componentes afectados

```
src/
├── app/[lang]/layout.tsx                    HistoryProvider, dentro de LanguageProvider [T3]
├── lib/
│   ├── ask/history.ts                       (nuevo) funciones puras [T1]
│   ├── ask/history-storage.ts               (nuevo) leer y escribir [T1]
│   ├── ask/saved-date.ts                    suma localDate [T1]
│   ├── ask/capture-examples.ts              usa localDate [T1]
│   ├── ask/state.ts                         la acción saved pide solo lo que usa [T4]
│   └── i18n/dictionaries/{es,en}.ts         history [T3, T4, T5, T6]
└── components/
    ├── ui/sheet.tsx                         (nuevo) shadcn [T3]
    ├── history/history-provider.tsx         (nuevo) [T3, T4, T5, T6]
    ├── history/history-panel.tsx            (nuevo) botón y panel [T3, T4, T5, T6]
    ├── layout/site-header.tsx               el botón y el espacio entre controles [T3]
    └── ask/use-ask.ts, ask-panel.tsx        guardar [T2]; lugar del compacto [T3]; abrir [T4]; en curso [T5]
```

Sin dependencias nuevas: `@base-ui/react` y `lucide-react` ya están.

## Contratos

### `src/lib/ask/history.ts` (T1)

```ts
export const HISTORY_KEY = "history";
export const HISTORY_LIMIT = 20;

export type HistoryEntry = {
  question: string;      // como se envió; no vacía ni solo espacios
  savedAt: string;       // "AAAA-MM-DD", fecha local
  text: string;          // no vacío ni solo espacios
  sources: AskSource[];
};

export function questionKey(question: string): string;
export function parseHistory(raw: string | null): HistoryEntry[];
export function addEntry(entries: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[];
export function removeEntry(entries: readonly HistoryEntry[], question: string): HistoryEntry[];
```

- **En `localStorage`** va el JSON de `HistoryEntry[]`, sin nada alrededor. El formato es contrato: los e2e lo escriben y lo leen.
- **`questionKey`:** sin espacios en los extremos, cada tramo de espacios o saltos de línea como un solo espacio, y en minúsculas. Los acentos y los signos sí distinguen.
- **`parseHistory`** nunca lanza. `null`, un JSON inválido o algo que no es una lista dan `[]`. Una entrada que no cumple el esquema se descarta y las demás quedan, en su orden. Se valida con zod, y las fuentes con `sourcesSchema` de `events.ts`. Después de descartar las dañadas, si dos entradas tienen la misma `questionKey` queda la primera, y la lista se corta en `HISTORY_LIMIT` (hallazgo 7). Lo que devuelve cumple siempre las mismas reglas que lo que escribe `addEntry`.
- **`addEntry`** quita la entrada con la misma `questionKey`, pone la nueva primera y corta en `HISTORY_LIMIT`.
- **`removeEntry`** quita por `questionKey`. Si no está, la lista queda igual.

### `src/lib/ask/history-storage.ts` (T1)

```ts
export function readHistory(): HistoryEntry[];
export function saveToHistory(entry: HistoryEntry): HistoryEntry[] | null;
export function removeFromHistory(question: string): HistoryEntry[] | null;
export function clearHistory(): HistoryEntry[] | null;
```

- `saveToHistory` y `removeFromHistory` **leen lo guardado en ese momento**, aplican el cambio y lo escriben con `setItem`. `clearHistory` borra la clave con `removeItem`, sin leer.
- Las tres devuelven cómo quedó la lista, o **`null` si el cambio no se pudo hacer**. Con `null` lo guardado no cambió, y quien llama deja la lista que ya mostraba.
- **Una lectura que falla no es una lista vacía** (hallazgo 3). Si `getItem` lanza, `saveToHistory` y `removeFromHistory` no escriben nada y devuelven `null`: escribir pisaría todo el historial. `readHistory` sí da `[]`, porque solo muestra.
- **Un contenido dañado sí se reemplaza:** se pudo leer y no sirve. El siguiente guardado escribe solo las entradas válidas y la nueva.
- **Ninguna lanza**, tampoco si el solo acceso a `window.localStorage` lanza.

### `localDate` (`src/lib/ask/saved-date.ts`, T1)

```ts
export function localDate(date: Date): string;   // "AAAA-MM-DD" en la zona del visitante
```

Ya existe como `formatLocalDate`, privada, en `capture-examples.ts`. Se muda acá para no repetirla: importarla desde allá traería el procesador de Markdown a la portada.

### Guardar (T2)

- Se guarda **apenas llega `done`**, sin esperar a que el texto termine de revelarse. La respuesta ya gastó cuota: si el visitante cierra la página en ese momento, no se pierde.
- No se guarda si es un "no encontrado" (`isNotFound`, en `no-answer.ts`), si el texto está vacío o en blanco, o si el stream falló.
- Un ejemplo que fue a la API se guarda como cualquier pregunta. Uno con respuesta guardada, no.

### `HistoryProvider` y el panel (T3 a T6)

```tsx
// src/components/history/history-provider.tsx
export function HistoryProvider(props: { children: ReactNode }): ReactNode;
export function useHistory(): HistoryValue | null;   // null sin provider

// src/components/history/history-panel.tsx
export function HistoryPanel(): ReactNode;           // el botón "Historial" y su panel
```

- `AskPanel` le dice al provider si hay una respuesta en curso y cómo mostrar una entrada. La forma de `HistoryValue` la decide el implementador: ningún test la toca.
- **`AskPanel` tiene que seguir funcionando sin el provider:** `ask-panel.test.tsx` lo monta solo. Sus props no cambian.
- **Nada se lee al cargar la página**, solo al abrir el panel. El HTML del servidor y el del navegador son iguales.
- El panel muestra las entradas guardadas y, si una se guarda con el panel abierto, la suma en el momento.

**`Sheet`:** se agrega con `pnpm dlx shadcn@latest add sheet`. **Si la CLI ofrece sobrescribir `button.tsx`, la respuesta es no:** tiene cambios propios. El botón de cerrar que trae dice "Close" fijo en inglés: va con `showCloseButton={false}` y uno propio con `SheetClose`.

### Abrir una entrada (T4)

1. Se cierra el panel.
2. **Cuando terminó de cerrarse**, se muestra la entrada. Antes no, por dos razones: la transición de la conversación se pinta por encima del panel, y mientras está abierto los lectores de pantalla no oyen el anuncio de la página.

- **El estado pasa por `submit` y `saved`**, como un ejemplo. `saved` pasa a pedir solo lo que usa: `Pick<SavedAnswer, "text" | "sources" | "savedAt">`.
- **`AskState` no suma campos:** `state.test.ts` compara el estado entero. Si hace falta saber que la respuesta vino del historial, va fuera del reducer, como `contentLang`.
- **Lo escrito en la caja queda.** Hoy `Composer` se vacía cada vez que cambia `clearId`, que es `state.id`: abrir una entrada también lo cambia y no tiene que vaciarla.
- **El foco queda en "Historial"** y no pasa a la caja, a diferencia de un ejemplo. El visitante va a leer, y en el celular enfocar la caja puede abrir el teclado sobre la respuesta. La página no lo mueve después por su cuenta: si el visitante cambia de idioma, queda en el botón de idioma elegido, como en la 008 (hallazgo 6).
- La pregunta y la respuesta van sin `lang`: su idioma no se conoce.
- La respuesta se ve entera de una vez, con `saved-note`, sin `search-time` y sin "Respuesta completa", como un ejemplo guardado.
- La región `role="status"` anuncia la nota y la pregunta, para distinguir dos entradas del mismo día (T7).
- Con la tarjeta del límite en pantalla, la caja se libera sola: el bloqueo sale de `state.error`, que `submit` limpia.

### Con una respuesta en curso (T5)

- "En curso" es `isBusy(state)`. Las entradas quedan con `disabled` y aparece `history.busy`. Borrar sigue disponible. Sin entradas, la línea no aparece: no hay ninguna que abrir.
- **"Respuesta completa" no sale con el panel abierto** (T7): taparía la lista, y que las entradas se habiliten ya lo dice.
- **Entre `done` y el final del revelado** (hallazgo 5) la respuesta ya está guardada, así que aparece primera en la lista, pero sigue en curso: todas las entradas, también la nueva, siguen deshabilitadas.
- Cuando el texto terminó de revelarse, o al fallar, se habilitan y la línea se va, sin cerrar el panel.
- **El foco no sale del panel.** Hoy `AskPanel` enfoca la caja cuando una respuesta termina o falla, y cuando vence el límite. Con el panel abierto no lo hace, y al cerrarlo el foco va a "Historial", como siempre.

### Borrar (T6)

- **Una:** sin confirmación. El foco pasa al botón de borrar de la entrada que ocupa su lugar; si era la última de la lista, al de la anterior; si no queda ninguna, a "Cerrar historial".
- **Todas:** "Borrar todo" se reemplaza, en el mismo lugar, por la pregunta, "Sí, borrar" y "Cancelar", con el foco en "Cancelar". Cancelar devuelve el foco a "Borrar todo". Confirmar vacía la lista y lleva el foco a "Cerrar historial".
- **Si el borrado falla** (devuelve `null`, hallazgo 4), la lista queda igual y no se muestra un error. Al borrar una, el foco queda en su botón de borrar. Al borrar todas, la confirmación se cierra y el foco vuelve a "Borrar todo".
- Cerrar el panel descarta la confirmación pendiente. Sin entradas no hay "Borrar todo".
- Borrar no toca la conversación en pantalla.

### Diccionarios

Clave nueva en la raíz: `history`.

| Clave (tarea) | `es` | `en` |
| --- | --- | --- |
| `title` (T3) | `Historial` | `History` |
| `close` (T3) | `Cerrar historial` | `Close history` |
| `empty` (T3) | `Tus respuestas van a aparecer aquí, para leerlas de nuevo sin volver a preguntar.` | `Your answers will appear here, so you can read them again without asking twice.` |
| `note` (T3) | `Se guarda solo en este navegador.` | `Saved only in this browser.` |
| `busy` (T5) | `Podrás abrir una cuando termine la respuesta en curso.` | `You can open one when the current answer finishes.` |
| `remove` (T6) | `Borrar: {question}` | `Delete: {question}` |
| `clear` (T6) | `Borrar todo` | `Delete all` |
| `clearConfirm` (T6) | `¿Borrar todo el historial?` | `Delete the whole history?` |
| `clearYes` (T6) | `Sí, borrar` | `Yes, delete` |
| `cancel` (T6) | `Cancelar` | `Cancel` |

`title` es el nombre del botón y el título del panel. Ninguno lleva `SwapText`: el selector de idioma no se puede tocar con el panel abierto, así que nadie los ve cambiar.

## Dirección visual

Sigue `DESIGN.md`, que ya tiene la sección "Historial (desde la 009)", el punto de movimiento y el cambio del encabezado compacto en el celular.

**El encabezado en el celular.** El compacto reserva hoy `8.5rem` para los controles. Debajo de 640px, los controles pasan a tener 4px entre sí y el compacto les deja su ancho nuevo, unos `10.25rem`; desde 640px, unos `11.5rem`. El título puede ocupar hasta tres líneas debajo de 640px, que entran en los 76px de la fila. Los valores finales los ajusta el implementador; lo que se prueba es que nada se encime.

Íconos de `lucide-react`: `History` en el botón, `Trash2` en borrar y `X` en cerrar.

## Seguridad

- **Lo guardado es entrada no confiable:** lo puede haber editado el visitante o una extensión. Se valida con zod al leer y se muestra por el mismo camino que una respuesta: `react-markdown` sin HTML crudo, y links por `safeUrl`. Sin atajos.
- **Privacidad:** las preguntas quedan en el navegador hasta que se borren. El panel lo dice, y hay cómo borrarlas. Nada se envía a ningún lado.
- Sin secretos ni variables nuevas.

## Pruebas

**Reglas generales:**
- `test.use({ reducedMotion: "reduce" })`, salvo donde la tabla diga "con movimiento".
- `/ask`, `/health` y `/examples/<lang>.json` se simulan con los helpers de `e2e/support/`. Los textos son los del diccionario, exactos.
- Los e2e nuevos van en `e2e/history.spec.ts`, en los dos idiomas donde la tabla lo diga.

**Helper nuevo, `e2e/support/history.ts` (lo escribe el tester en T2, y suma lo que falte en T3):**
- `sampleEntry(n)`: una entrada válida y distinguible: pregunta, texto y fecha propios, con `sampleSources` y una cita `[1]`.
- `seedHistory(page, entries)`: escribe `HISTORY_KEY` antes de que cargue la página, **una sola vez por pestaña** (con una marca en `sessionStorage`). `addInitScript` corre también al recargar, y volvería a escribir lo borrado.
- `storedHistory(page)`: lo que hay en `localStorage`, ya leído como JSON.

### Cómo se encuentra cada elemento

| Elemento | Cómo se encuentra |
| --- | --- |
| Botón del encabezado | `getByRole("banner").getByRole("button", { name: "Historial" })` (`"History"`) |
| Panel | `getByRole("dialog", { name: "Historial" })` |
| Cerrar | `panel.getByRole("button", { name: "Cerrar historial" })` (`"Close history"`) |
| Entrada | `panel.getByTestId("history-entry")`, un `<li>` por entrada |
| Abrir una entrada (T4) | `entrada.getByRole("button", { name: "<pregunta>", exact: true })`. El nombre es solo la pregunta, entera aunque se vea cortada |
| Fecha | `entrada.getByTestId("history-date")`, con el texto de `formatSavedDate` |
| Panel vacío, aviso, en curso | `panel.getByTestId("history-empty")`, `"history-note"`, `"history-busy"` |
| Borrar una | `entrada.getByRole("button", { name: "Borrar: <pregunta>" })` (`"Delete: …"`) |
| Borrar todo | `panel.getByRole("button", { name: "Borrar todo" })`; la confirmación, `panel.getByTestId("history-confirm")`, con los botones `"Sí, borrar"` y `"Cancelar"` |
| Clic afuera | `page.mouse.click(10, 300)` |
| Caja, respuesta, fuentes, marca | Como en la 008: `getByRole("textbox", …)`, `getByTestId("answer")`, `"sources"`, `"saved-note"`, `"search-time"`, `"ask-error"` |

Con el panel abierto, lo de afuera está oculto para `getByRole`: para mirar la caja, primero se cierra.

### Unitarias (Vitest)

| Archivo (tarea) | Qué prueba |
| --- | --- |
| `src/lib/ask/history.test.ts` (T1, nuevo) | `questionKey`: mayúsculas, extremos, espacios dobles y saltos de línea dan lo mismo; un acento o un `?` distinto, no. `parseHistory`: `null`, `"{"`, `"{}"` y `"3"` dan `[]`; una entrada sin `text`, con `text` vacío, con `question` vacía o de solo espacios, con `savedAt` mal escrito o con una fuente rota se descarta y las otras quedan en orden. Con dos entradas de la misma `questionKey` queda la primera, y si la primera está dañada, la segunda. Con 25 válidas quedan las 20 primeras. `addEntry`: primera, reemplaza a la misma pregunta con el texto nuevo, y con 20 sale la última. `removeEntry`: quita la indicada, y con una que no está no cambia nada. Ninguna modifica la lista recibida |
| `src/lib/ask/history-storage.test.ts` (T1, nuevo) | Guardar, leer, quitar y vaciar. Una entrada escrita directo en `localStorage` entre dos guardados se conserva (CA-11). Con `setItem` que lanza, `saveToHistory` y `removeFromHistory` dan `null`, y con `removeItem` que lanza, `clearHistory` también; lo guardado no cambia. Con **solo `getItem`** que lanza, `readHistory` da `[]`, `saveToHistory` y `removeFromHistory` dan `null` sin llamar a `setItem`, y al restaurarlo siguen todas las entradas. Con `"{"` guardado, `saveToHistory` deja solo la entrada nueva. Con `window.localStorage` que lanza al accederlo, ninguna lanza |
| `src/lib/ask/saved-date.test.ts` (T1) | `localDate` usa la fecha local, no la UTC, y completa con ceros |
| `src/lib/ask/state.test.ts` (T4) | `saved` sin `done` da el mismo estado que hoy |

`ask-panel.test.tsx` y `capture-examples.test.ts` tienen que seguir pasando sin tocarlos.

### E2E (Playwright)

| Test (tarea) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1, se guarda (T2), en los dos idiomas | `timezoneId: "America/La_Paz"`, `clock.install` en `2026-12-20T02:00:00Z`, `mockAsk` con `answerBody(sampleSources, citedDeltas)` | `storedHistory` tiene una entrada con la pregunta, el texto completo, las 4 fuentes y `savedAt: "2026-12-19"`. Sigue tras `reload()` |
| CA-1, apenas llega `done` (T2), con movimiento | `streamAskByHand` con `sources`. Se pausa el reloj de Playwright, que detiene el revelado, y llegan `longDeltas` y `done` | La entrada está guardada con `answer` todavía en `aria-busy="true"` |
| CA-1, "Reintentar" y ejemplo (T2) | 503 y después una respuesta buena. Aparte, `mockExamples(page, lang)`, que por defecto no trae respuestas (`NO_ANSWERS`), y clic en un ejemplo | Una entrada en cada caso |
| CA-1, lo que no se guarda (T2) | Un 503; `"Texto parcial"` y un evento `error`; `NO_ANSWER`; `DONE_NO_LLM`; un ejemplo guardado | `storedHistory` sigue vacío en los cinco |
| CA-2 y CA-3 (T2) | `seedHistory` con 20. Se pregunta la tercera con otras mayúsculas y espacios dobles. Después, una pregunta nueva | Siguen siendo 20, con la repetida primera y su texto nuevo. Tras la nueva, 20, y falta la más vieja |
| CA-4, portada y conversación (T3), en los dos idiomas | `seedHistory` con 3. Se abre en la portada, y otra vez con una respuesta en pantalla | Las entradas en orden, con su pregunta y su fecha en el formato del idioma, y `history-note` |
| CA-4, vacío y cierre (T3) | Sin historial. Se abre y se cierra con el botón, con Escape y con un clic afuera | `history-empty` con su texto y ninguna entrada. Las tres veces el panel desaparece y "Historial" tiene el foco |
| CA-4, encabezado en el celular (`ask-layout.spec.ts`, T3), en los dos idiomas | 360×640 y 390×844, con una respuesta en pantalla | El título compacto termina antes del grupo de idioma. Ningún control se superpone con otro, y todos miden al menos 36×36. El título queda dentro del alto del encabezado, y la página no tiene scroll horizontal |
| CA-10, navegador bloqueado (T3) | Un `addInitScript` hace lanzar a `getItem`, `setItem` y `removeItem` | Sin errores en la página (`pageerror`). La pregunta se responde igual, y el panel muestra `history-empty` antes y después |
| CA-10, guardado dañado (T3) | `HISTORY_KEY` con `"{"`. Aparte, con una entrada buena entre dos dañadas. Se abre el panel **antes** de preguntar, se cierra, se pregunta y se vuelve a abrir | Antes: `history-empty`, y en el segundo caso, solo la buena. Después: la respuesta nueva, y en el segundo caso, la nueva y la buena, en ese orden. Sin `pageerror` |
| CA-11 (T3) | Dos páginas del mismo `context`, cada una con su `mockAsk`. Las dos cargan antes de preguntar. Se pregunta en una y, cuando su entrada ya está guardada, en la otra | Al abrir el panel en cada una están las dos entradas |
| CA-12, el panel (T3) | `seedHistory` con una pregunta en español. Se abre en español, se cierra, se cambia a inglés y se abre | Título, aviso y fecha en inglés. La pregunta, igual |
| CA-5 (T4), en los dos idiomas, con movimiento | `holdHealth` sin liberar, `mockAsk` y `seedHistory` con 3. Se elige la segunda, con el puntero y con Enter | El panel se cierra. La pregunta como `heading` de nivel 2, el texto, la cita 1 como botón, las 4 fuentes y `saved-note` con la fecha. Ningún POST. "Historial" tiene el foco. Nunca se vieron `search-time` ni "Respuesta completa". El orden guardado no cambió |
| CA-5, desde otra respuesta (T4) | Una respuesta en pantalla y se elige una entrada. Después se envía otra pregunta | Se ve la entrada y no la anterior. La pregunta siguiente hace un POST y se ve normal, sin `saved-note` |
| CA-12, una entrada en pantalla (T4), en los dos sentidos | Se elige una entrada y se cambia de idioma | La pregunta, el texto y los títulos de las fuentes, iguales. `saved-note` exacto en el idioma nuevo, con su fecha. Ningún POST. El foco queda en el botón de idioma elegido |
| CA-6 (T4) | Un borrador en la portada. Aparte, tras un 503, la pregunta repuesta y editada | Tras elegir una entrada, la caja tiene el mismo texto |
| CA-8 (T4) | Un 429 con `Retry-After: 18750`, como en `ask-rate-limit.spec.ts` | Tras elegir una entrada no hay `ask-error` y la caja está habilitada. Al preguntar, la tarjeta vuelve con su cuenta y la caja se bloquea |
| CA-7, termina (T5) | `seedHistory` con 2 y `streamAskByHand` con `sources` y un `delta`. Se abre el panel y después llega `done` | Antes: las 2 entradas deshabilitadas y `history-busy`. Después: 3 entradas habilitadas, la nueva primera, y sin `history-busy`. El foco sigue dentro del panel y, al cerrarlo, va a "Historial" |
| CA-7, mientras se revela (T5), con movimiento | `seedHistory` con 2 y `streamAskByHand` con `sources`. Con el panel ya abierto del todo se pausa el reloj de Playwright, y llegan `longDeltas` y `done`. Después, `clock.resume()` | Con el reloj pausado: 3 entradas, la nueva primera, las 3 deshabilitadas y `history-busy` a la vista. Al terminar el revelado: las 3 habilitadas, sin `history-busy`, y el foco dentro del panel |
| CA-7, falla (T5) | Igual, con un evento `error` | Las 2 se habilitan, sin ninguna nueva. El foco, igual que arriba |
| CA-9, una (T6) | `seedHistory` con 3 y la segunda en pantalla. Se borran la segunda, la última y la que queda | Cada una desaparece en el acto y el foco va donde dice "Borrar". La respuesta en pantalla sigue. Tras `reload()`, el panel está vacío |
| CA-9, todas (T6), en los dos idiomas | `seedHistory` con 3. "Borrar todo" y "Cancelar"; "Borrar todo" y Escape; "Borrar todo" y "Sí, borrar" | Con Cancelar y con Escape siguen las 3, y al reabrir no hay confirmación pendiente. Al confirmar, `history-empty`, sin "Borrar todo", y sigue vacío tras `reload()`. El foco, como dice "Borrar" |
| CA-10, falla al borrar (T6) | `seedHistory` con 3 y el panel abierto. Desde la página, `setItem` y `removeItem` pasan a lanzar. Se borra una, y después "Borrar todo" y "Sí, borrar" | Las dos veces siguen las 3, también tras `reload()`, sin `pageerror`. Tras la primera, el foco está en el botón de borrar de esa entrada. Tras la segunda no hay `history-confirm` y el foco está en "Borrar todo" |

## Riesgos

- **Dos pestañas que guardan en el mismo instante** pueden perder una de las dos respuestas (hallazgo 1). Se acepta: CA-11 cubre guardados consecutivos, y evitarlo pide bloqueos entre pestañas para un caso muy raro.
- **Si el navegador no deja borrar,** el visitante ve que la lista sigue igual, sin una explicación. Se acepta: es muy raro, y CA-10 pide no mostrar un error.
- **El ancho del título en el celular no está medido:** en español, a 360px, puede necesitar tres líneas → `DESIGN.md` ya las permite, y hay un test a 360 y a 390.
- **Bloquear el scroll con el panel abierto** puede mover la página o soltar la caja fija del pie → el evaluador lo mira al abrir y cerrar con una respuesta larga.
- **El botón de cerrar del `Sheet` y su velo difuminado** vienen de fábrica y no siguen `DESIGN.md` → T3 los cambia.
- **Safari puede borrar `localStorage`** tras varios días sin visitar el sitio. Se acepta: es una comodidad, no un archivo.
- **Entre T3 y T6** el panel muestra entradas que todavía no se pueden abrir ni borrar. Solo pasa en la rama.
- **Una entrada puede quedar vieja** si cambia la documentación. La fecha lo avisa, y preguntar de nuevo la reemplaza.
