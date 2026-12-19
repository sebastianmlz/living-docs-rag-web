# Tareas: Historial de respuestas

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #78
Rama: feat/009-answer-history

- [x] T1: Las reglas del historial y su lectura y escritura.
  - Agrega las funciones puras (`history.ts`) y las que tocan `localStorage` sin lanzar nunca (`history-storage.ts`). Todavía no las usa nadie.
  - Si no se puede leer, no se escribe: guardar encima borraría todo el historial. Un cambio que no se pudo hacer devuelve `null`, para que el panel lo sepa.
  - `localDate` sale de `capture-examples.ts` a `saved-date.ts`, para usarla también al guardar una respuesta.
  - cubre: CA-2, CA-3, CA-10, CA-11
  - archivos: `src/lib/ask/history.ts` (nuevo), `src/lib/ask/history-storage.ts` (nuevo), `src/lib/ask/saved-date.ts`, `src/lib/ask/capture-examples.ts`; tests: `src/lib/ask/history.test.ts` (nuevo), `src/lib/ask/history-storage.test.ts` (nuevo), `src/lib/ask/saved-date.test.ts`
  - complejidad: baja

- [x] T2: Cada respuesta completa de la API se guarda.
  - Se guarda apenas llega `done`, para no perderla si el visitante cierra la página mientras el texto se revela. Las fallas, los "no encontrado" y los ejemplos guardados quedan afuera.
  - cubre: CA-1, CA-2, CA-3
  - archivos: `src/components/ask/use-ask.ts`; tests: `e2e/history.spec.ts` (nuevo), `e2e/support/history.ts` (nuevo)
  - complejidad: baja

- [x] T3: El botón "Historial" y el panel con la lista.
  - Agrega el `Sheet` de shadcn, el provider y el panel, con las entradas, el estado vacío y el aviso. Las entradas todavía no se pueden elegir: eso es T4.
  - El encabezado suma un control, así que en el celular el título compacto les deja más lugar.
  - cubre: CA-4, CA-10, CA-11, CA-12
  - archivos: `src/components/ui/sheet.tsx` (nuevo, con la CLI), `src/components/history/history-provider.tsx` (nuevo), `src/components/history/history-panel.tsx` (nuevo), `src/app/[lang]/layout.tsx`, `src/app/globals.css`, `src/components/layout/site-header.tsx`, `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`, `e2e/support/history.ts`, `e2e/ask-layout.spec.ts`
  - complejidad: media

- [x] T4: Elegir una entrada la muestra, sin llamar a la API.
  - Reusa el camino de los ejemplos guardados. Cambian dos cosas: lo escrito en la caja queda, y el foco vuelve a "Historial" en vez de ir a la caja.
  - La conversación cambia recién cuando el panel terminó de cerrarse.
  - cubre: CA-5, CA-6, CA-8, CA-12 (una entrada en pantalla)
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/components/ask/use-ask.ts`, `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`, `src/lib/ask/state.ts`; tests: `src/lib/ask/state.test.ts`, `e2e/history.spec.ts`
  - complejidad: media

- [x] T5: El panel abierto mientras llega una respuesta.
  - Las entradas se deshabilitan, con una línea que lo explica, y se habilitan solas al terminar o fallar. La respuesta nueva aparece en la lista apenas se guarda, pero ninguna se habilita hasta que su texto terminó de revelarse.
  - Al terminar, la conversación ya no se lleva el foco si el panel está abierto.
  - cubre: CA-7
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/components/ask/use-ask.ts`, `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`
  - complejidad: media

- [x] T6: Borrar una entrada o todo el historial.
  - Una se borra en el acto; todo pide confirmación en el mismo panel. El foco nunca se pierde al desaparecer el botón que se tocó.
  - Si el navegador no deja borrar, la lista queda igual, la confirmación se cierra y el foco sigue en el panel.
  - cubre: CA-9, CA-10 (falla al borrar)
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`
  - complejidad: media

- [ ] T7: Arreglos de la auditoría de la rama: comportamiento.
  - **Aviso final (hallazgo 1).** Si la respuesta termina con el panel abierto, "Respuesta completa" no sale: ni encima del panel ni después, al cerrarlo. Si el aviso ya estaba a la vista, abrir el panel lo cierra en menos de 1 s, sin esperar a que se vaya solo. Con el panel cerrado, la respuesta siguiente lo muestra como siempre. Se prueba a 360×640.
  - **Anuncio de una entrada (hallazgo 3).** Al elegir una entrada, la región `role="status"` de la conversación dice la nota y la pregunta: `Respuesta guardada el 18 de diciembre de 2026: <pregunta>` (`Saved answer from …: <pregunta>`). Dos entradas con la misma fecha, elegidas una después de la otra, dejan textos distintos. Al cambiar de idioma cambia la nota y la pregunta queda igual. `saved-note`, lo que se ve, no cambia, y un ejemplo guardado sigue anunciando solo la nota.
  - **Respuesta en blanco (hallazgo 4).** Una respuesta de la API con solo espacios o saltos de línea no se guarda, y la entrada que ya había de esa pregunta queda igual. `parseHistory` descarta una entrada con un `text` así. Un texto que sí sirve se guarda tal cual llegó, sin recortarlo.
  - **Regla de "no encontrado" (observación de T2).** Vive solo en `no-answer.ts`, como `isNotFound(llmCalled: boolean, text: string): boolean`: `true` si no se llamó al modelo o si `isNoAnswer(text)`. La usan `state.ts`, `saved-answer-check.ts` y `use-ask.ts`.
  - **Limpieza, sin tests nuevos (observaciones de T1, T5 y T6).** `HistoryEntry` sale de `z.infer`. Los dos `useEffect` de `setHistoryBusy` en `ask-panel.tsx` pasan a ser uno, con su limpieza. `history-panel.tsx` guarda la lista en una sola variable.
  - cubre: CA-1, CA-5, CA-7, CA-10, CA-12
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/use-ask.ts`, `src/components/history/history-panel.tsx`, `src/lib/ask/history.ts`, `src/lib/ask/no-answer.ts`, `src/lib/ask/state.ts`, `src/lib/ask/saved-answer-check.ts`; tests: `src/lib/ask/history.test.ts`, `src/lib/ask/no-answer.test.ts`, `e2e/history.spec.ts`
  - complejidad: media

- [ ] T8: Arreglos de la auditoría de la rama: solo tests. Nada de `src/` cambia.
  - **Elegir con Enter (hallazgo 5).** En el test de CA-5 con movimiento, el clic y Enter eligen entradas distintas, y después de Enter se ve la segunda y no la primera. El orden guardado sigue igual.
  - **`watchForText` (hallazgo 6).** Cada llamada tiene su propio resultado, aunque haya varias en la misma página. Su firma no cambia.
  - **Espera fija (observación de T5).** El test de CA-7 con movimiento espera a que termine la animación de apertura del panel, en vez de `waitForTimeout(500)`. Pasa con `--repeat-each=5`.
  - **`sampleEntry` (observación de T2)** da una fecha válida y distinta para cada `n`, por lo menos de 0 a 25, más vieja cuanto mayor es `n`.
  - **Repeticiones (observaciones de T2 y T3).** `e2e/history.spec.ts` importa `questionKey` en vez de copiarla, y `seedHistory` usa `seedRawHistory`.
  - **Nombre de un test (observación de T3).** En `e2e/ask-layout.spec.ts`, "encisman" pasa a "enciman".
  - cubre: CA-5, CA-7
  - archivos: tests: `e2e/history.spec.ts`, `e2e/support/history.ts`, `e2e/support/ask.ts`, `e2e/ask-layout.spec.ts`
  - implementador: ninguno
  - complejidad: baja
