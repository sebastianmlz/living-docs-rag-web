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

- [ ] T4: Tests de los demás estados al cambiar de idioma.
  - Errores, cuenta del límite, "no encontrado", borrador de la caja y ejemplos guardados. El código ya queda hecho con T1: esta tarea lo deja probado. Si un test falla, la tarea pasa a tener implementador.
  - cubre: CA-7, CA-8, CA-9, CA-10
  - archivos: tests: `e2e/language-in-place.spec.ts`
  - implementador: ninguno
  - complejidad: baja

- [ ] T5: Los textos se borran y se reescriben, en la portada.
  - Agrega `SwapText`, `wordDelays` y la secuencia de borrado en el provider, y los aplica a la portada, la caja y el pie.
  - `prefersReducedMotion` sale de `wake-notice.tsx` a `src/lib/motion.ts`, para no escribirla de nuevo.
  - cubre: CA-12 (portada)
  - archivos: `src/components/i18n/swap-text.tsx` (nuevo), `src/lib/i18n/word-delays.ts` (nuevo), `src/lib/motion.ts` (nuevo), `src/components/i18n/language-provider.tsx`, `src/app/globals.css`, `src/components/home/welcome.tsx`, `src/components/layout/site-footer.tsx`, `src/components/ask/example-questions.tsx`, `src/components/ask/wake-notice.tsx`, `src/components/ask/composer.tsx`, `src/components/ask/ask-panel.tsx`; tests: `src/components/i18n/swap-text.test.tsx` (nuevo), `src/lib/i18n/word-delays.test.ts` (nuevo), `src/components/i18n/language-provider.test.tsx`, `e2e/language-switcher.spec.ts`
  - complejidad: media

- [ ] T6: La reescritura, en la conversación.
  - Aplica `SwapText` a los textos de la interfaz que rodean una respuesta. La pregunta, la respuesta y los títulos de las fuentes no se animan, y los números de la cuenta del límite no se vuelven a montar.
  - Si la respuesta termina durante el borrado, el aviso "Respuesta completa" espera y sale en el idioma que quede. Para eso, `useLanguage` suma `switching`, y `AskPanel`, la prop opcional `switchingLanguage`.
  - cubre: CA-12 (conversación), CA-6 (la respuesta termina durante el borrado)
  - archivos: `src/components/i18n/language-provider.tsx`, `src/components/home/home-content.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ask/compact-header.tsx`, `src/components/ask/source-list.tsx`, `src/components/ask/error-card.tsx`, `src/components/ask/rate-limit-countdown.tsx`, `src/components/ask/not-found-card.tsx`, `src/components/ask/search-time.tsx`, `src/components/ask/saved-note.tsx`; tests: `src/components/i18n/language-provider.test.tsx`, `e2e/language-in-place.spec.ts`
  - complejidad: media

## Antes de mergear, a mano (el usuario)

La preview de Vercel pide login, así que los agentes no pueden abrirla. En la preview del PR:

1. Entrar a `/`: la URL no cambia y la página sale en tu idioma.
2. Cambiar de idioma y recargar: sigue en el idioma elegido.
3. Entrar a `/es` y a `/en`: las dos terminan en `/`, en el idioma del link.
