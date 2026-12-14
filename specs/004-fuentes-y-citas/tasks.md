# Tareas: Fuentes y citas

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. complejidad: alta va directo a Gemini 4 Carbon. "implementador: astra" la implementa GPT-6.3 Astra en Codex, a prueba (lo pidió el usuario para casi toda la 004; T5 queda en Neon para comparar). El número del issue lo completa el orquestador al arrancar /flujo-sdd. -->

Issue: #27

- [x] T1: Lógica de citas y fuentes en el estado.
  - Agrega `citations.ts` (`splitSection`, `safeUrl`, `CITATION_GROUP` y `splitCitations`), según el contrato de `design.md`.
  - `AskState` suma `sources`, y la acción `sources` lleva la lista. `useAsk` la despacha.
  - Solo lógica y tests unitarios: todavía no hay interfaz. El tester actualiza las llamadas existentes de `state.test.ts` a la acción nueva.
  - cubre: CA-1 y CA-8 (del lado del estado), CA-4 (la lógica)
  - archivos: `src/lib/ask/citations.ts` (nuevo), `src/lib/ask/state.ts`, `src/components/ask/use-ask.ts`; tests: `src/lib/ask/citations.test.ts` (nuevo), `src/lib/ask/state.test.ts`
  - complejidad: media
  - implementador: astra

- [x] T2: Sección "Fuentes".
  - Agrega `SourceList` sin marcado ni atenuado: número, título como link seguro, ruta y el fundido `.sources-in`.
  - La envoltura de la respuesta en `AskPanel` pasa a ser la grilla de `design.md`. La lista va debajo de la respuesta, y desde 1280px en la columna de 0px del margen derecho, fija al bajar, con alto máximo y desplazamiento propio del `ol`.
  - `AskPanel` expone `--composer-space` con la altura medida de la caja.
  - Agrega las 3 claves nuevas de los diccionarios.
  - El tester agrega a `e2e/support/ask.ts` lo que dice `design.md` (`DONE`, `sampleSources`, `longSources`, `citedDeltas`, `longDeltas` y `answerBody`), y escribe el test de componente de `AskPanel` con el stream detenido después de `sources`.
  - cubre: CA-1, CA-2, CA-3, CA-8
  - archivos: `src/components/ask/source-list.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, `src/app/globals.css`; tests: `src/components/ask/ask-panel.test.tsx` (nuevo), `e2e/support/ask.ts`, `e2e/ask-sources.spec.ts` (nuevo)
  - complejidad: media
  - implementador: astra

- [x] T3: Citas en el texto.
  - Agrega el plugin `rehypeCitations`, con el número de aparición de cada cita, y hace que `rehypeWordFade` no entre en `sup[data-citation]`.
  - Agrega el componente `sup` de `markdownComponents` y `Citation`: un `<button>` de 36×36px como mínimo, con la pastilla arriba y centrada (la línea con cita crece hasta 36px), y con su `aria-label`, `data-testid`, `data-source-id` y `data-occurrence`. Todavía sin marcado, clic ni tooltip.
  - Agrega `CitationsProvider` con `sourceById` y `citationLabel`.
  - `Answer` recibe `sources` y arma los plugins.
  - El tester actualiza `e2e/ask-flow.spec.ts` (líneas 77 y 103: `"FastAPI usa Pydantic 1."`).
  - cubre: CA-4
  - archivos: `src/lib/markdown/rehype-citations.ts` (nuevo), `src/lib/markdown/rehype-word-fade.ts`, `src/components/ask/citations-context.tsx` (nuevo), `src/components/ask/citation.tsx` (nuevo), `src/components/ask/markdown-components.tsx`, `src/components/ask/answer.tsx`, `src/components/ask/ask-panel.tsx`; tests: `src/lib/markdown/rehype-citations.test.ts` (nuevo), `src/lib/markdown/rehype-word-fade.test.ts`, `e2e/ask-citations.spec.ts` (nuevo), `e2e/ask-flow.spec.ts`
  - complejidad: alta
  - implementador: astra

- [x] T4: Marcado y salto a la fuente.
  - Agrega `marking.ts`.
  - `CitationsProvider` suma lo de T4 del contrato: puntero y foco por separado (manda el puntero), `flashed`, `jumpTo` y `registerSource`.
  - `Citation` marca solo su aparición, y `SourceList` marca la fuente y todas sus citas. Las dos responden al puntero y al foco visible, ponen `data-marked` y llevan los estilos del marcador.
  - El clic en una cita cierra el aviso de respuesta completa (`onJump` de `AskPanel`), baja hasta la fuente y la marca 2 s.
  - El `li` de cada fuente usa `--composer-space` (de T2) como `scroll-margin-bottom`.
  - cubre: CA-5 (marcado), CA-6
  - archivos: `src/lib/ask/marking.ts` (nuevo), `src/components/ask/citations-context.tsx`, `src/components/ask/citation.tsx`, `src/components/ask/source-list.tsx`, `src/components/ask/ask-panel.tsx`; tests: `src/lib/ask/marking.test.ts` (nuevo), `e2e/ask-citations.spec.ts` (suma CA-5 marcado y CA-6)
  - complejidad: media
  - implementador: astra

- [x] T5: Tooltip de la cita.
  - `pnpm dlx shadcn@latest add tooltip`, adaptado a la paleta: `--popover`, borde de regla, radio de 6px y sin sombra.
  - El botón de `Citation` pasa a ser el `TooltipTrigger`, con los mismos atributos y eventos, y con `TooltipContent` (`data-testid="citation-tooltip"`) que muestra el título y la ruta.
  - `TooltipProvider delay={300}` en el bloque de la pregunta.
  - cubre: CA-5 (tooltip)
  - archivos: `src/components/ui/tooltip.tsx` (shadcn), `src/components/ask/citation.tsx`, `src/components/ask/ask-panel.tsx`, y `package.json` y `pnpm-lock.yaml` si el CLI los cambia; tests: `e2e/ask-citations.spec.ts` (suma CA-5 tooltip)
  - complejidad: baja

- [x] T6: Fuentes no citadas.
  - `pnpm add unified remark-parse remark-rehype`.
  - Agrega `cited-ids.ts`, que cuenta las citas con el mismo árbol que el markdown, y `useCitedIds`, que lo carga con `import()` al completarse la respuesta.
  - `AskPanel` pasa `cited` a `SourceList`. Mientras la respuesta no esté completa, o el cálculo no haya terminado, pasa `null`.
  - `SourceList` pone `data-cited`, atenúa las no citadas como dice `DESIGN.md` y les pone "no citada" como descripción accesible del link (`aria-describedby`).
  - cubre: CA-7
  - archivos: `src/lib/markdown/cited-ids.ts` (nuevo), `src/components/ask/use-cited-ids.ts` (nuevo), `src/components/ask/source-list.tsx`, `src/components/ask/ask-panel.tsx`, `package.json`, `pnpm-lock.yaml`; tests: `src/lib/markdown/cited-ids.test.ts` (nuevo), `e2e/ask-sources.spec.ts` (suma CA-7)
  - complejidad: media
  - implementador: astra

- [x] T7: Arreglos de la auditoría de la rama.
  - Corrige los 6 hallazgos de `.sdd/auditoria-rama.md`, como dice la propuesta de cada uno (el usuario los tomó todos antes del merge):
    1. Desde 1280px, con una ventana baja (1280×360) y la caja crecida a seis líneas, la sección "Fuentes" tiene una altura útil: al bajar por la respuesta, el título y la primera fuente se ven, y la lista se desplaza por dentro. Desde 1280px la caja y las fuentes van en columnas distintas, así que la altura de la lista no descuenta la de la caja, y el test no compara su posición con la de la caja.
    2. Las citas que llegan en deltas distintos (`[1]` y después `[2]`) no desmontan la que ya estaba: la estructura de la cita no cambia desde su primera aparición, así que el foco se conserva y no queda una marca vieja.
    3. Un clic en una cita antes de `done` deja la fuente a la vista y marcada los 2 s, aunque sigan llegando deltas, y el aviso de respuesta completa que aparece después no la tapa en móvil.
    4. Con `prefers-reduced-motion`, el tooltip no se anima: las animaciones de abrir y cerrar van solo con `motion-safe:`.
    5. El e2e de clics consecutivos retira el puntero después de cada clic y comprueba que la segunda marca reemplaza a la primera y reinicia los 2 s.
    6. El test del estado inicial importa `initialAskState` de `state.ts` y comprueba su `sources: null`.
  - cubre: CA-3, CA-5, CA-6 y la revisión visual de movimiento reducido
  - archivos: `src/components/ask/source-list.tsx`, `src/lib/markdown/rehype-word-fade.ts`, `src/components/ask/citations-context.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ui/tooltip.tsx`; tests: `e2e/ask-sources.spec.ts`, `e2e/ask-citations.spec.ts`, `src/lib/markdown/rehype-word-fade.test.ts`, `src/lib/ask/state.test.ts`
  - complejidad: media
  - implementador: neon high (lo pidió el usuario)
