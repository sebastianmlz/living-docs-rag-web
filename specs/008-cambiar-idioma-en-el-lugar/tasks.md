# Tareas: Cambiar de idioma en el lugar

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #70
Rama: feat/008-switch-language-in-place

- [x] T1: El idioma cambia en el navegador, sin navegar.
  - Agrega `LanguageProvider` y `useLanguage`. El encabezado, la bienvenida, la conversación y el pie toman sus textos de ahí, así que al cambiar nada se desmonta.
  - El selector pasa de links a botones. También cambian `lang`, el título y la descripción del documento.
  - Se borra la cascada por bloques (`LangSwap`, su CSS y el tipo `lang-switch`): dependía de la navegación. Hasta T5, el cambio no tiene animación.
  - Las rutas `/es` y `/en` siguen como están: eso es T2.
  - cubre: CA-2, CA-9 (el ejemplo que se está cargando), CA-11
  - archivos: `src/components/i18n/language-provider.tsx` (nuevo), `src/components/home/home-content.tsx` (nuevo), `src/components/i18n/language-switcher.tsx`, `src/components/i18n/lang-swap.tsx` (se borra), `src/components/layout/site-header.tsx`, `src/components/layout/site-footer.tsx`, `src/components/home/welcome.tsx`, `src/components/ask/compact-header.tsx`, `src/components/ask/example-questions.tsx`, `src/app/[lang]/layout.tsx`, `src/app/[lang]/page.tsx`, `src/app/globals.css`, `src/lib/i18n/locales.ts`; tests: `src/components/i18n/language-provider.test.tsx` (nuevo), `e2e/language-switcher.spec.ts`, `e2e/home.spec.ts`, `e2e/theme.spec.ts`, `e2e/wake.spec.ts`, `e2e/examples.spec.ts`, `e2e/ask-layout.spec.ts`
  - complejidad: media

- [x] T2: Una sola URL, `/`.
  - El proxy sirve `/` en el idioma que corresponde sin redirigir. Los links a `/es` y `/en` llevan a `/` y dejan ese idioma elegido.
  - Al montar, el provider respeta la cookie si la página guardada por el navegador quedó en el otro idioma (volver con Atrás).
  - cubre: CA-1, CA-3, CA-4
  - archivos: `src/proxy.ts`, `src/components/i18n/language-provider.tsx`, `playwright.config.ts`; tests: `e2e/locale-routing.spec.ts`, `e2e/language-switcher.spec.ts`
  - complejidad: media

- [x] T3: Una respuesta en pantalla o en curso sobrevive al cambio.
  - El aviso "Respuesta completa" que estaba a la vista se cierra, porque quedaría en el idioma anterior.
  - Los bloques de código dejan de volver a montarse cuando cambian los textos de "Copiar código".
  - `streamAskByHand` cuenta los `POST /ask`, para probar que el cambio no pregunta de nuevo.
  - cubre: CA-5, CA-6
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/answer.tsx`, `src/components/ask/markdown-components.tsx`; tests: `e2e/language-in-place.spec.ts` (nuevo), `e2e/support/ask.ts`
  - complejidad: media

- [x] T4: Tests de los demás estados al cambiar de idioma.
  - Errores, cuenta del límite, "no encontrado", borrador de la caja y ejemplos guardados. El código ya queda hecho con T1: esta tarea lo deja probado. Si un test falla, la tarea pasa a tener implementador.
  - cubre: CA-7, CA-8, CA-9, CA-10
  - archivos: tests: `e2e/language-in-place.spec.ts`
  - implementador: ninguno
  - complejidad: baja

- [x] T5: Los textos se borran y se reescriben, en la portada.
  - Agrega `SwapText`, `wordDelays` y la secuencia de borrado en el provider, y los aplica a la portada, la caja y el pie.
  - `prefersReducedMotion` sale de `wake-notice.tsx` a `src/lib/motion.ts`, para no escribirla de nuevo.
  - cubre: CA-12 (portada)
  - archivos: `src/components/i18n/swap-text.tsx` (nuevo), `src/lib/i18n/word-delays.ts` (nuevo), `src/lib/motion.ts` (nuevo), `src/components/i18n/language-provider.tsx`, `src/app/globals.css`, `src/components/home/welcome.tsx`, `src/components/layout/site-footer.tsx`, `src/components/ask/example-questions.tsx`, `src/components/ask/wake-notice.tsx`, `src/components/ask/composer.tsx`, `src/components/ask/ask-panel.tsx`; tests: `src/components/i18n/swap-text.test.tsx` (nuevo), `src/lib/i18n/word-delays.test.ts` (nuevo), `src/components/i18n/language-provider.test.tsx`, `e2e/language-switcher.spec.ts`
  - complejidad: media

- [x] T6: La reescritura, en la conversación.
  - Aplica `SwapText` a los textos de la interfaz que rodean una respuesta. La pregunta, la respuesta y los títulos de las fuentes no se animan, y los números de la cuenta del límite no se vuelven a montar.
  - Si la respuesta termina durante el borrado, el aviso "Respuesta completa" espera y sale en el idioma que quede. Para eso, `useLanguage` suma `switching`, y `AskPanel`, la prop opcional `switchingLanguage`.
  - cubre: CA-12 (conversación), CA-6 (la respuesta termina durante el borrado)
  - archivos: `src/components/i18n/language-provider.tsx`, `src/components/home/home-content.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ask/compact-header.tsx`, `src/components/ask/source-list.tsx`, `src/components/ask/error-card.tsx`, `src/components/ask/rate-limit-countdown.tsx`, `src/components/ask/not-found-card.tsx`, `src/components/ask/search-time.tsx`, `src/components/ask/saved-note.tsx`; tests: `src/components/i18n/language-provider.test.tsx`, `e2e/language-in-place.spec.ts`
  - complejidad: media

- [x] T7: Arreglos de la auditoría de la rama: comportamiento.
  - **Foco (hallazgo 1).** Al elegir un idioma, el botón elegido queda con el foco aunque el navegador no enfoque los botones al hacer clic (Safari), y la página no se desplaza por eso (`preventScroll`). Se prueba en un test unitario con `fireEvent.click`, que en jsdom tampoco enfoca. No se agrega WebKit a Playwright.
  - **Volver con Atrás (hallazgo 2).** Cuando el navegador restaura la página entera (`pageshow` con `persisted: true`) y la cookie tiene un idioma válido distinto del que se ve, la página pasa a ese idioma en el acto: sin `data-lang-leaving` y sin `.word`. Si había un borrado en curso, se cancela. Con `persisted: false`, o sin una cookie válida, no cambia nada. Se prueba en el test unitario del provider, disparando el evento.
  - **Aviso final (hallazgo 3).** Si la respuesta termina cuando el módulo del aviso (`@/components/ui/toast`) todavía no cargó, y el idioma cambia antes de que cargue, "Respuesta completa" sale una sola vez, en el idioma nuevo, con los segundos de la respuesta. Si carga durante el borrado, espera a que termine. Si antes de que cargue se envía otra pregunta, el aviso de la anterior no sale. Lo demás del aviso sigue como en T3 y T6.
  - **Idioma del contenido (hallazgo 4).** Mientras hay una respuesta guardada en pantalla, el `<h2>` de la pregunta y `getByTestId("answer")` llevan el `lang` del idioma en que se eligió el ejemplo, y no cambian al cambiar de idioma. Dentro de la respuesta, los controles de la interfaz (los botones de las citas y el de "Copiar código") llevan el `lang` de la interfaz. Con una pregunta que va a la API, ni el `<h2>` ni la respuesta llevan `lang`: su idioma no se conoce. Cómo llega el dato hasta ahí lo decide el implementador; las props de `AskPanel` no cambian.
  - **Movimiento reducido (hallazgo 6).** Con `prefers-reduced-motion`, los botones de idioma no tienen transición: su `transition-property` calculada es `none` (`motion-reduce:transition-none` no cambia la duración, así que no se mide por ella).
  - cubre: CA-2, CA-3, CA-6, CA-9, CA-12
  - archivos: `src/components/i18n/language-switcher.tsx`, `src/components/i18n/language-provider.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ask/use-ask.ts`, `src/lib/ask/state.ts`, `src/components/ask/answer.tsx`, `src/components/ask/citation.tsx`, `src/components/ask/citations-context.tsx`, `src/components/ask/markdown-components.tsx`, `src/components/ui/code-block.tsx`; tests: `src/components/i18n/language-switcher.test.tsx` (nuevo), `src/components/i18n/language-provider.test.tsx`, `src/components/ask/ask-panel.test.tsx`, `src/lib/ask/state.test.ts`, `e2e/language-switcher.spec.ts`, `e2e/language-in-place.spec.ts`
  - complejidad: media

- [x] T8: Arreglos de la auditoría de la rama: tests y limpieza. Nada de esto cambia lo que ve el usuario.
  - **Ejemplos distinguibles (hallazgo 7 y observación de T4).** En los e2e de CA-9 y CA-10, cada respuesta guardada tiene un texto propio según el idioma y la pregunta, y el test comprueba que se ve la que corresponde y ninguna de las otras. `e2e/support/examples.ts` exporta `QUESTIONS`, y `language-in-place.spec.ts` la usa en vez de repetir las preguntas.
  - **`SwapText` (observación de T5).** Un test: un texto ya partido en palabras por un cambio de idioma, que después cambia por otra razón, se muestra directo, sin `.word`.
  - **`stubMatchMedia` (observación de T5)** queda en un solo archivo, `src/lib/testing/match-media.ts`, que usan los tests del provider, de `SwapText` y del selector.
  - **`src/lib/motion.ts` (observación de T5)** es el único archivo de `src/`, fuera de los tests y de `globals.css`, con la consulta `(prefers-reduced-motion: reduce)`. `use-reveal.ts`, `citations-context.tsx` y `circular-reveal.ts` usan `prefersReducedMotion`; `use-reveal.ts` sigue reaccionando si la preferencia cambia con la página abierta, con la consulta que exporta `motion.ts`.
  - **`createMarkdownComponents` (observación de T3)** se borra. `markdown-components.test.tsx` prueba los mismos casos con los componentes y el provider de textos que usa la respuesta en pantalla. Esto reemplaza lo que dice `design.md` sobre mantener su firma.
  - **`Probe` (observación de T6)** de `language-provider.test.tsx` pierde el cast y el comentario de `switching`.
  - cubre: CA-9, CA-10, CA-12
  - archivos: `src/lib/motion.ts`, `src/components/ask/use-reveal.ts`, `src/components/ask/citations-context.tsx`, `src/lib/theme/circular-reveal.ts`, `src/components/ask/markdown-components.tsx`; tests: `src/lib/testing/match-media.ts` (nuevo), `src/components/i18n/language-provider.test.tsx`, `src/components/i18n/swap-text.test.tsx`, `src/components/i18n/language-switcher.test.tsx`, `src/components/ask/markdown-components.test.tsx`, `e2e/support/examples.ts`, `e2e/language-in-place.spec.ts`
  - complejidad: baja

## Antes de mergear, a mano (el usuario)

La preview de Vercel pide login, así que los agentes no pueden abrirla. En la preview del PR:

1. Entrar a `/`: la URL no cambia y la página sale en tu idioma.
2. Cambiar de idioma y recargar: sigue en el idioma elegido.
3. Entrar a `/es` y a `/en`: las dos terminan en `/`, en el idioma del link.
