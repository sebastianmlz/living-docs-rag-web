# Tareas: Historial de respuestas

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #78
Rama: feat/009-answer-history

- [ ] T1: Las reglas del historial y su lectura y escritura.
  - Agrega las funciones puras (`history.ts`) y las que tocan `localStorage` sin lanzar nunca (`history-storage.ts`). Todavía no las usa nadie.
  - Si no se puede leer, no se escribe: guardar encima borraría todo el historial. Un cambio que no se pudo hacer devuelve `null`, para que el panel lo sepa.
  - `localDate` sale de `capture-examples.ts` a `saved-date.ts`, para usarla también al guardar una respuesta.
  - cubre: CA-2, CA-3, CA-10, CA-11
  - archivos: `src/lib/ask/history.ts` (nuevo), `src/lib/ask/history-storage.ts` (nuevo), `src/lib/ask/saved-date.ts`, `src/lib/ask/capture-examples.ts`; tests: `src/lib/ask/history.test.ts` (nuevo), `src/lib/ask/history-storage.test.ts` (nuevo), `src/lib/ask/saved-date.test.ts`
  - complejidad: baja

- [ ] T2: Cada respuesta completa de la API se guarda.
  - Se guarda apenas llega `done`, para no perderla si el visitante cierra la página mientras el texto se revela. Las fallas, los "no encontrado" y los ejemplos guardados quedan afuera.
  - cubre: CA-1, CA-2, CA-3
  - archivos: `src/components/ask/use-ask.ts`; tests: `e2e/history.spec.ts` (nuevo), `e2e/support/history.ts` (nuevo)
  - complejidad: baja

- [ ] T3: El botón "Historial" y el panel con la lista.
  - Agrega el `Sheet` de shadcn, el provider y el panel, con las entradas, el estado vacío y el aviso. Las entradas todavía no se pueden elegir: eso es T4.
  - El encabezado suma un control, así que en el celular el título compacto les deja más lugar.
  - cubre: CA-4, CA-10, CA-11, CA-12
  - archivos: `src/components/ui/sheet.tsx` (nuevo, con la CLI), `src/components/history/history-provider.tsx` (nuevo), `src/components/history/history-panel.tsx` (nuevo), `src/app/[lang]/layout.tsx`, `src/app/globals.css`, `src/components/layout/site-header.tsx`, `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`, `e2e/support/history.ts`, `e2e/ask-layout.spec.ts`
  - complejidad: media

- [ ] T4: Elegir una entrada la muestra, sin llamar a la API.
  - Reusa el camino de los ejemplos guardados. Cambian dos cosas: lo escrito en la caja queda, y el foco vuelve a "Historial" en vez de ir a la caja.
  - La conversación cambia recién cuando el panel terminó de cerrarse.
  - cubre: CA-5, CA-6, CA-8, CA-12 (una entrada en pantalla)
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/components/ask/use-ask.ts`, `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`, `src/lib/ask/state.ts`; tests: `src/lib/ask/state.test.ts`, `e2e/history.spec.ts`
  - complejidad: media

- [ ] T5: El panel abierto mientras llega una respuesta.
  - Las entradas se deshabilitan, con una línea que lo explica, y se habilitan solas al terminar o fallar. La respuesta nueva aparece en la lista apenas se guarda, pero ninguna se habilita hasta que su texto terminó de revelarse.
  - Al terminar, la conversación ya no se lleva el foco si el panel está abierto.
  - cubre: CA-7
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/components/ask/use-ask.ts`, `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`
  - complejidad: media

- [ ] T6: Borrar una entrada o todo el historial.
  - Una se borra en el acto; todo pide confirmación en el mismo panel. El foco nunca se pierde al desaparecer el botón que se tocó.
  - Si el navegador no deja borrar, la lista queda igual, la confirmación se cierra y el foco sigue en el panel.
  - cubre: CA-9, CA-10 (falla al borrar)
  - archivos: `src/components/history/history-provider.tsx`, `src/components/history/history-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/history.spec.ts`
  - complejidad: media
