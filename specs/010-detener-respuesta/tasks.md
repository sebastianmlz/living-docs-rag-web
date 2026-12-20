# Tareas: Detener una respuesta

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #88
Rama: feat/010-stop-answer

- [x] T1: Las reglas de una respuesta detenida y una petición que se puede cancelar.
  - El estado suma la fase `stopped` y la acción `stop`, y `streamAsk` acepta una señal. Todavía no los usa nadie.
  - Con `done` ya recibido, `stop` completa en vez de cortar: la respuesta ya está entera en el historial.
  - cubre: CA-2, CA-3, CA-4, CA-5, CA-8 (la lógica)
  - archivos: `src/lib/ask/state.ts`, `src/lib/ask/client.ts`; tests: `src/lib/ask/state.test.ts`, `src/lib/ask/client.test.ts`
  - complejidad: baja

- [x] T2: El botón "Detener" y la marca.
  - "Detener" reemplaza a "Preguntar" mientras hay una respuesta en curso, cancela la petición y deja lo que se veía con "Respuesta detenida" debajo.
  - Una pregunta detenida no puede tocar la siguiente, tampoco la de un ejemplo que esperaba su archivo, traiga o no su respuesta.
  - Detener deja siempre libre el envío siguiente, también si ya había llegado `done`.
  - Si Markdown todavía no cargó, el visitante no vio ningún texto: se detiene como si no lo hubiera.
  - cubre: CA-1, CA-2, CA-3, CA-8, CA-9, CA-12
  - archivos: `src/components/ask/use-ask.ts`, `src/components/ask/composer.tsx`, `src/components/ask/stopped-note.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/stop.spec.ts` (nuevo), `e2e/support/ask.ts`, `e2e/ask-composer.spec.ts`, `e2e/ask-sources.spec.ts` y `e2e/search-time.spec.ts` (solo importan `holdMarkdown`), `src/components/ask/use-ask.test.tsx` (nuevo), `src/components/ask/composer.test.tsx`
  - complejidad: media

- [x] T3: Lo que se puede hacer después de detener.
  - La pregunta vuelve a la caja, seleccionada y con el foco, para corregirla o escribir otra encima.
  - Si la respuesta ya había llegado entera, el resto aparece de una vez y termina como siempre, aunque todavía no se viera ni una palabra.
  - cubre: CA-4, CA-5, CA-7, CA-9 (historial), CA-11
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`; tests: `e2e/stop.spec.ts`
  - complejidad: media

- [x] T4: Escape, y que un gesto repetido no haga dos cosas.
  - Escape detiene desde cualquier parte de la página, salvo con el historial abierto, donde solo cierra el panel.
  - "Preguntar" y "Detener" comparten lugar: un doble clic o Enter apretado no puede enviar y detener, ni detener y volver a enviar, porque cada envío gasta una pregunta del día.
  - cubre: CA-6, CA-10
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`; tests: `e2e/stop.spec.ts`
  - complejidad: baja

- [ ] T5: Arreglos de la auditoría de la rama.
  - **Final con Markdown sin cargar (hallazgo 1).** Con `done` recibido y el texto de la respuesta todavía sin verse porque Markdown no cargó, la respuesta sigue en curso: se ve "Detener" y no sale "Respuesta completa". Al cargar, aparece el texto y termina como siempre, sin que el visitante haga nada. Si la detiene en ese momento, termina como completa, sin la marca (CA-5), y al cargar se ve el texto entero. Un "no encontrado" no espera a Markdown, como hoy. Se prueba con `holdMarkdown`.
  - **Doble clic en "Detener" (hallazgo 3).** Después del segundo clic, la caja sigue con el foco y con la pregunta seleccionada entera, y escribir la reemplaza. Hoy el `mousedown` del segundo clic le pasa el foco a "Preguntar". Un solo clic en "Preguntar" funciona como siempre. Se prueba a 1024×768, con el segundo clic hecho como en el test de CA-10 que ya existe.
  - **Solo tests (hallazgo 5).** El test de CA-5 "nunca aparece la marca" vigila "Respuesta detenida" con `watchForText` desde antes del clic en "Detener", y al final comprueba que nunca se vio.
  - **Solo tests (hallazgo 6 y observación de T3).** El test de CA-7 que reenvía con Enter comprueba que las dos peticiones llevan la misma pregunta. Para eso `streamAskByHand` suma una forma de leer el cuerpo de cada petición; lo de hoy no cambia.
  - **Solo tests (observación de T1).** En `state.test.ts`, `stop` con `done` recibido se prueba también desde `searching` y `generating` sin ningún `delta`, y da lo mismo que `revealed`. Los casos que pasan por un `delta` no dicen que parten de esas fases.
  - **Limpieza, sin test (observación de T3).** En `ask-panel.tsx`, un comentario corto dice por qué `instant` es `!busy`.
  - cubre: CA-1, CA-5, CA-7, CA-10
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`; tests: `e2e/stop.spec.ts`, `e2e/support/ask.ts`, `src/lib/ask/state.test.ts`
  - complejidad: baja
