# Tareas: Base de la interfaz: página, tema e idioma

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. complejidad: alta va directo a Gemini 4 Carbon. El número del issue lo completa el orquestador al arrancar /flujo-sdd. -->

Issue: #12

- [x] T1: Idioma en la URL. Pasa el root layout a `src/app/[lang]/` con `generateStaticParams`, `notFound()` para idiomas no soportados (queda como defensa), `<html lang>` y `generateMetadata` desde los diccionarios.
  - Carga los diccionarios completos (toda la tabla de `design.md`).
  - Crea `global-not-found.tsx` (con `experimental.globalNotFound` en `next.config.ts`) y `SiteFooter`, y `ApiVersion` recibe `unavailableLabel`. El 404 de `/fr` con esa página llega en T2.
  - `page.tsx` se mueve sin cambios: T3 lo reemplaza.
  - En `playwright.config.ts`, `webServer.url` pasa a `/es`. El test de la 001 pasa a `goto("/es")` y suma los casos en `/en`.
  - cubre: CA-6
  - archivos: `src/app/[lang]/layout.tsx` (nuevo), `src/app/[lang]/page.tsx` (movido desde `src/app/page.tsx`), `src/app/layout.tsx` (se borra), `src/app/global-not-found.tsx` (nuevo), `next.config.ts`, `playwright.config.ts`, `src/lib/i18n/locales.ts`, `src/lib/i18n/get-dictionary.ts`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, `src/components/layout/site-footer.tsx`, `src/components/api-version.tsx`; tests: `e2e/api-version.spec.ts` (se modifica)
  - complejidad: media

- [x] T2: Proxy de idioma. Agrega `pickLocale` (lógica pura) y `src/proxy.ts`, que redirige `/` a `/es` o `/en` según la cookie `lang` y `Accept-Language`, y reescribe a `/_not-found` toda ruta cuyo primer segmento no sea un idioma, con el `matcher` de `design.md`.
  - cubre: CA-1, CA-2, CA-4
  - archivos: `src/lib/i18n/negotiate.ts`, `src/proxy.ts`; tests: `src/lib/i18n/negotiate.test.ts` (nuevo), `e2e/locale-routing.spec.ts` (nuevo: CA-1, CA-2 y CA-4)
  - complejidad: baja

- [ ] T3: La pantalla según `DESIGN.md`. Pasa la paleta (claro y oscuro, más `--highlight`) a `globals.css` y cambia Geist por Atkinson Hyperlegible Next y Mono.
  - Agrega `SiteHeader` con el nombre, `Welcome` con `FastApiLogo` (path de simple-icons), título y bajada, y la aclaración en `SiteFooter`.
  - Reemplaza la plantilla de `page.tsx` y borra `public/next.svg` y `public/vercel.svg`.
  - cubre: CA-5 (todo menos el selector de idioma y el botón de tema)
  - archivos: `src/app/globals.css`, `src/app/[lang]/layout.tsx`, `src/app/[lang]/page.tsx`, `src/app/global-not-found.tsx` (fuentes), `src/components/layout/site-header.tsx` (nuevo), `src/components/layout/site-footer.tsx`, `src/components/home/welcome.tsx` (nuevo), `src/components/brand/fastapi-logo.tsx` (nuevo), `public/next.svg` y `public/vercel.svg` (se borran); tests: `e2e/home.spec.ts` (nuevo)
  - complejidad: media

- [ ] T4: Selector de idioma. Agrega `LanguageSwitcher` (links con `transitionTypes`, `aria-current` y la cookie `lang`) y `LangSwap` en los 4 bloques, con el CSS de la cascada y de `prefers-reduced-motion`.
  - cubre: CA-3, CA-5 (selector de idioma)
  - archivos: `src/components/i18n/language-switcher.tsx` (nuevo), `src/components/i18n/lang-swap.tsx` (nuevo), `src/components/layout/site-header.tsx`, `src/components/layout/site-footer.tsx`, `src/components/home/welcome.tsx`, `src/app/globals.css`; tests: `e2e/language-switcher.spec.ts` (nuevo), `e2e/home.spec.ts` (suma el selector)
  - complejidad: media

- [ ] T5: Tema claro y oscuro. Agrega `theme.ts` (puro), `dom.ts`, `circular-reveal.ts`, `ThemeScript` (con `useServerInsertedHTML` y `useLayoutEffect`) y `ThemeToggle` (nombre accesible por CSS, íconos que rotan y revelado circular).
  - También el script en `global-not-found.tsx` y el CSS de `::view-transition-*(root)`.
  - cubre: CA-7, CA-8, CA-9, CA-5 (botón de tema)
  - archivos: `src/lib/theme/theme.ts`, `src/lib/theme/dom.ts`, `src/lib/theme/circular-reveal.ts`, `src/components/theme/theme-script.tsx`, `src/components/theme/theme-toggle.tsx`, `src/components/layout/site-header.tsx`, `src/app/[lang]/layout.tsx`, `src/app/global-not-found.tsx`, `src/app/globals.css`; tests: `src/lib/theme/theme.test.ts` (nuevo), `e2e/theme.spec.ts` (nuevo), `e2e/home.spec.ts` (suma el botón)
  - complejidad: alta
