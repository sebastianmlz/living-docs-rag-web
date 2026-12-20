# Tareas: Copiar y compartir una respuesta

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #94
Rama: feat/011-copy-and-share

- [x] T1: Las reglas de lo que se copia y del link.
  - Un módulo arma la respuesta en Markdown y otro arma y lee el link. Todavía no los usa nadie.
  - Van aparte porque ahí están los casos raros (fuentes sin citar, links dañados, una pregunta con `__init__`, un texto que empieza con sangría), y así se prueban sin navegador.
  - cubre: CA-2, CA-3, CA-4, CA-7 (la lógica)
  - archivos: `src/lib/ask/answer-markdown.ts` (nuevo), `src/lib/ask/share-link.ts` (nuevo); tests: `src/lib/ask/answer-markdown.test.ts` (nuevo), `src/lib/ask/share-link.test.ts` (nuevo)
  - complejidad: baja

- [x] T2: "Copiar respuesta" y "Copiar enlace".
  - Los dos botones aparecen debajo de una respuesta completa, y solo ahí: una cortada, pegada en otro lado, parecería entera. Una completa sin fuentes también los lleva, y una que todavía se está escribiendo no, aunque ya haya llegado `done`.
  - El botón mismo dice si se copió o si el navegador no dejó, y un lector de pantalla lo oye en cada copia, también en dos seguidas.
  - cubre: CA-1, CA-2, CA-3, CA-4, CA-5, CA-10
  - archivos: `src/components/ask/copy-actions.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/copy.spec.ts` (nuevo), `e2e/support/clipboard.ts` (nuevo)
  - complejidad: media

- [x] T3: Abrir un link.
  - La pregunta del link queda escrita en la caja, sin enviarla: quien lo abre tiene 5 por día y decide si gasta una.
  - Funciona también al pegarlo en una pestaña que ya tiene la app abierta, sin tocar la respuesta en pantalla ni cortar una en curso. Un link dañado no borra lo que ya estaba escrito en la caja.
  - La barra de direcciones queda limpia, y Next no puede volver a poner la pregunta.
  - cubre: CA-6, CA-7, CA-8, CA-9
  - archivos: `src/components/ask/use-shared-question.ts` (nuevo), `src/components/ask/composer.tsx`, `src/components/ask/ask-panel.tsx`; tests: `e2e/share-link.spec.ts` (nuevo)
  - complejidad: media

- [ ] T4: Arreglos de la auditoría de la rama.
  - Una pregunta con `https://example.com/a_b` o `www.example.com/a_b` se copia de modo que, mostrada con `remark-gfm`, el título se lee igual y el link lleva a la dirección original (hallazgo 1).
  - Si la respuesta termina con un bloque de código sin cerrar y hay fuentes citadas, el bloque se cierra antes de la sección, y las fuentes se ven como título y links (hallazgo 2). Las reglas de los dos están en `design.md`, marcadas con T4.
  - CA-10 comprueba también que nada tape los botones, con el aviso "Respuesta completa" a la vista (hallazgo 5).
  - Dos e2e nuevos: abrir un link con el panel del historial abierto y durante la cuenta del límite diario (hallazgo 6). Estos y el de CA-10 cuidan algo que ya funciona: es normal que pasen antes del arreglo. Si alguno falla, es un bug de la app y se arregla en esta tarea.
  - cubre: CA-2, CA-8, CA-10
  - archivos: `src/lib/ask/answer-markdown.ts`; tests: `src/lib/ask/answer-markdown.test.ts`, `e2e/copy.spec.ts`, `e2e/share-link.spec.ts`
  - complejidad: baja
