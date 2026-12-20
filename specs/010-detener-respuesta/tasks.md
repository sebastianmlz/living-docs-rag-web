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

- [ ] T4: Escape, y que un gesto repetido no haga dos cosas.
  - Escape detiene desde cualquier parte de la página, salvo con el historial abierto, donde solo cierra el panel.
  - "Preguntar" y "Detener" comparten lugar: un doble clic o Enter apretado no puede enviar y detener, ni detener y volver a enviar, porque cada envío gasta una pregunta del día.
  - cubre: CA-6, CA-10
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`; tests: `e2e/stop.spec.ts`
  - complejidad: baja
