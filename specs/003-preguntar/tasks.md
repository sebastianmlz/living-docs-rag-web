# Tareas: Preguntar y leer la respuesta

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. complejidad: alta va directo a Gemini 4 Carbon. El número del issue lo completa el orquestador al arrancar /flujo-sdd. -->

Issue: #16

- [x] T1: Eventos y cliente de `/ask`. Agrega los esquemas zod y `parseAskEvent` (`events.ts`), y `streamAsk` con `AskFailure` (`client.ts`), según los contratos de `design.md`. Solo lógica y tests unitarios: todavía no hay interfaz.
  - cubre: CA-10, CA-11 (del lado del cliente: fallas, eventos inválidos y desconocidos)
  - archivos: `src/lib/ask/events.ts` (nuevo), `src/lib/ask/client.ts` (nuevo); tests: `src/lib/ask/events.test.ts` (nuevo), `src/lib/ask/client.test.ts` (nuevo)
  - complejidad: media

- [x] T2: Caja, envío y vista de la pregunta.
  - Agrega:
    - `question.ts`, el reducer (`state.ts`) y `fill`;
    - todas las claves nuevas de los diccionarios (la tabla completa de `design.md`);
    - el `Textarea` de shadcn, `Composer`, `CompactHeader`, `useAsk` y `AskPanel`;
    - una versión simple de `Answer`: texto plano con `whitespace-pre-wrap`, `data-testid="answer"` y `aria-busy`.
  - `page.tsx` pasa a usar `AskPanel`.
  - Comportamiento:
    - al recibir `done`, `AskPanel` despacha `revealed` enseguida (T7 lo cambia por el ritmo de escritura);
    - con `complete`, el foco vuelve a la caja;
    - una falla deja la fase en `failed` y la caja habilitada (la tarjeta llega en T3).
  - Sin animaciones, sin estado y sin markdown todavía.
  - El tester crea `e2e/support/ask.ts`.
  - cubre: CA-1, CA-2, CA-3, CA-4, CA-9, CA-8 (`aria-busy`, caja habilitada y foco)
  - archivos: `src/lib/ask/question.ts`, `src/lib/ask/state.ts`, `src/lib/i18n/format.ts`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, `src/components/ui/textarea.tsx` (shadcn), `src/components/ask/composer.tsx`, `src/components/ask/compact-header.tsx`, `src/components/ask/use-ask.ts`, `src/components/ask/ask-panel.tsx`, `src/components/ask/answer.tsx`, `src/app/[lang]/page.tsx` (todos nuevos salvo los diccionarios y `page.tsx`); tests: `src/lib/ask/question.test.ts`, `src/lib/ask/state.test.ts`, `src/lib/i18n/format.test.ts`, `e2e/support/ask.ts`, `e2e/ask-composer.spec.ts`, `e2e/ask-flow.spec.ts` (todos nuevos)
  - complejidad: media

- [x] T3: Tarjeta de error genérica. Agrega `ErrorCard` debajo de la respuesta cuando la fase es `failed`, con `role="alert"` y los textos del diccionario, y el foco vuelve a la caja también al fallar.
  - cubre: CA-10, CA-11
  - archivos: `src/components/ask/error-card.tsx` (nuevo), `src/components/ask/ask-panel.tsx`; tests: `e2e/ask-errors.spec.ts` (nuevo)
  - complejidad: baja

- [x] T4: Estado con `AiStatus` y paso de bienvenida a encabezado.
  - Agrega `AiStatus` de RareUI, adaptado a la paleta, y con él `motion`.
  - Agrega `AskStatus` con `useElapsed`.
  - Agrega los `<ViewTransition>` `ask-brand` (`ask-morph`) y `ask-enter`, con su CSS, y la vuelta arriba al enviar.
  - Es la primera pieza de RareUI: agrega al `README.md` una sección "Credits" con el link a https://rareui.com.
  - cubre: CA-5
  - archivos: `src/components/ui/ai-status.tsx` (RareUI), `src/components/ask/ask-status.tsx` (nuevo), `src/components/ask/use-elapsed.ts` (nuevo), `src/components/ask/ask-panel.tsx`, `src/components/ask/use-ask.ts`, `src/app/globals.css`, `README.md`, `package.json` y `pnpm-lock.yaml` (por el CLI); tests: `e2e/ask-flow.spec.ts` (suma CA-5)
  - complejidad: media

- [x] T5: Respuesta en markdown.
  - `Answer` pasa a usar `react-markdown` con `remark-gfm` y `markdownComponents`: links, imágenes como texto alternativo, títulos corridos dos niveles, tablas y código en línea.
  - `pnpm add remark-gfm` y `pnpm remove rehype-highlight`.
  - Los bloques de código se ven, por ahora, como `<pre>` simple: llegan con T6.
  - cubre: CA-6
  - archivos: `src/components/ask/answer.tsx`, `src/components/ask/markdown-components.tsx` (nuevo), `package.json`, `pnpm-lock.yaml`; tests: `e2e/ask-markdown.spec.ts` (nuevo)
  - complejidad: media

- [x] T6: Bloques de código con `CodeBlock`.
  - Agrega `CodeBlock` de RareUI con las props `copyLabel` y `copiedLabel` en el botón de copiar.
  - Agrega `languageOf` y `codeText`.
  - El componente `pre` de `markdownComponents` lo renderiza con el acento `#009688`.
  - cubre: CA-7
  - archivos: `src/components/ui/code-block.tsx` (RareUI), `src/lib/markdown/code.ts` (nuevo), `src/components/ask/markdown-components.tsx`, `src/components/ask/answer.tsx` (pasa los textos de copiar), `package.json` y `pnpm-lock.yaml` (por el CLI); tests: `src/lib/markdown/code.test.ts` (nuevo), `e2e/ask-markdown.spec.ts` (suma CA-7)
  - complejidad: media

- [x] T7: Escritura palabra a palabra y cursor.
  - Agrega `nextShown`, `useReveal` y el plugin `rehypeWordFade`, con el fundido `.word` y el cursor por CSS, más sus versiones con movimiento reducido.
  - `AskPanel` despacha `revealed` solo cuando `useReveal` alcanzó al texto, y usa `instant: true` al fallar.
  - cubre: CA-8 (cursor, y completa solo al terminar de mostrar)
  - archivos: `src/lib/ask/reveal.ts` (nuevo), `src/components/ask/use-reveal.ts` (nuevo), `src/lib/markdown/rehype-word-fade.ts` (nuevo), `src/components/ask/answer.tsx`, `src/components/ask/ask-panel.tsx`, `src/app/globals.css`; tests: `src/lib/ask/reveal.test.ts` (nuevo), `src/lib/markdown/rehype-word-fade.test.ts` (nuevo)
  - complejidad: alta

- [x] T8: Aviso de respuesta completa.
  - Agrega `toast` de RareUI, adaptado a la paleta, y con él `sonner`.
  - Agrega el `Toaster` abajo al centro, por encima de la caja (`ResizeObserver`), y `toast.success` con `fill(texts.complete, …)` al pasar a `complete`.
  - cubre: CA-8 (aviso)
  - archivos: `src/components/ui/toast.tsx` (RareUI), `src/components/ask/ask-panel.tsx`, `package.json` y `pnpm-lock.yaml` (por el CLI); tests: `e2e/ask-flow.spec.ts` (suma el aviso a CA-8)
  - complejidad: media
