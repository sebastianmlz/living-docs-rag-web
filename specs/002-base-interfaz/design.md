# Diseño: Base de la interfaz: página, tema e idioma

## Enfoque

- **El idioma va en la URL**, con el root layout en `src/app/[lang]/` (guía de i18n de Next 16, `node_modules/next/dist/docs/app/guides/internationalization.md`). `/es` y `/en` salen como páginas estáticas, cada una con su `lang` y sus textos. Un `proxy.ts` atiende `/` (elige el idioma y redirige) y las rutas cuyo primer segmento no es un idioma (las reescribe al 404 de `global-not-found.tsx`).
- **El tema** sigue la guía "Preventing flash before hydration" de Next 16: un script en línea aplica la clase `dark` en `<html>` antes del primer pintado, a partir de `localStorage` o de la preferencia del sistema. El botón cambia la clase y la guarda.
- **Las animaciones** usan la View Transitions API: `<ViewTransition>` de React 19.3 junto con `<Link transitionTypes>` para el idioma, y `document.startViewTransition` para el tema. No suman dependencias.

**Alternativas descartadas:**
- Idioma en `localStorage`: la página llega en un idioma y cambia al hidratar.
- `next-themes`: Next 16 documenta el mismo patrón en pocas líneas, y `next-themes` renderiza un `<script>` desde un componente, lo que con React 19 da un aviso en la consola de desarrollo.
- `framer-motion`: el navegador ya hace las transiciones.

**Sobre la navegación entre idiomas:** pasar de `/es` a `/en` es una navegación del lado del cliente, sin recarga. Next solo hace una carga completa cuando cambia el *archivo* del root layout, no el valor del parámetro (`client/components/router-reducer/is-navigating-to-new-root-layout.js`).

**Código modular (lo pidió el usuario):** un archivo por trabajo, sin archivos de más de ~120 líneas. La lógica pura va en `src/lib/` con sus tests unitarios, y los componentes en `src/components/<área>/`. Los textos viven solo en los diccionarios; ningún componente tiene texto escrito a mano.

## Componentes afectados

```
src/
├── proxy.ts                         (nuevo) redirige "/" a /es o /en; idioma no soportado → 404
├── app/
│   ├── layout.tsx                   (se borra: pasa a [lang]/layout.tsx)
│   ├── page.tsx                     (se borra: pasa a [lang]/page.tsx)
│   ├── global-not-found.tsx         (nuevo) 404 de toda la app
│   ├── globals.css                  tokens de DESIGN.md, fuentes, CSS de transiciones
│   └── [lang]/
│       ├── layout.tsx               (nuevo) <html lang>, fuentes, encabezado, pie, metadatos
│       └── page.tsx                 (nuevo) la bienvenida
├── lib/
│   ├── i18n/
│   │   ├── locales.ts               LOCALES, Locale, hasLocale, LANG_COOKIE
│   │   ├── negotiate.ts             pickLocale (lógica pura) + negotiate.test.ts
│   │   ├── get-dictionary.ts        getDictionary(locale)
│   │   └── dictionaries/{es,en}.ts  los textos
│   └── theme/
│       ├── theme.ts                 Theme, resolveTheme, nextTheme, THEME_SCRIPT + theme.test.ts
│       ├── dom.ts                   applyTheme, currentTheme, saveTheme (tocan el DOM)
│       └── circular-reveal.ts       withCircularReveal
└── components/
    ├── api-version.tsx              recibe el texto de "no disponible" por prop
    ├── layout/{site-header,site-footer}.tsx
    ├── home/welcome.tsx
    ├── brand/fastapi-logo.tsx
    ├── i18n/{language-switcher,lang-swap}.tsx
    └── theme/{theme-script,theme-toggle}.tsx
```

- `next.config.ts` agrega `experimental.globalNotFound: true`.
- Se borran `public/next.svg` y `public/vercel.svg`. El favicon queda como está.

## Contratos

### Idiomas (`src/lib/i18n/locales.ts`)

- `LOCALES = ["es", "en"] as const`, `type Locale = (typeof LOCALES)[number]` y `hasLocale(value: string): value is Locale`.
- `LANG_COOKIE = "lang"`. La escribe el selector con `lang=<es|en>; path=/; max-age=31536000; samesite=lax`.

### `pickLocale({ cookie, acceptLanguage }): Locale` (`negotiate.ts`, pura, nunca lanza)

1. Si `cookie` es `"es"` o `"en"`, devuelve eso. Cualquier otro valor se ignora.
2. Si no, lee `acceptLanguage`:
   - Separa por comas. Cada entrada es `tag;q=x`, con `q` 1 por defecto; si `q` no es un número entre 0 y 1, cuenta como 0.
   - Descarta las de `q=0` y el comodín `*`, y ordena por `q` de mayor a menor. A igual `q` manda el orden original.
   - Si la primera tiene subetiqueta principal `es` (sin importar mayúsculas: `es`, `es-AR`, `ES-es`), devuelve `"es"`.
3. En cualquier otro caso, incluido `null` o un header vacío o mal formado, devuelve `"en"`.

| `cookie` | `acceptLanguage` | Resultado |
| --- | --- | --- |
| `undefined` | `es-ES,es;q=0.9,en;q=0.8` | `es` |
| `undefined` | `en-US,en;q=0.9,es;q=0.8` | `en` |
| `undefined` | `pt-BR,pt;q=0.9,es;q=0.8` | `en` |
| `undefined` | `en;q=0.5,es-AR;q=0.9` | `es` |
| `undefined` | `null` o `""` o `";;,"` | `en` |
| `"en"` | `es-ES` | `en` |
| `"es"` | `en-US` | `es` |
| `"fr"` | `es-ES` | `es` |

### `src/proxy.ts`

- `export function proxy(request: NextRequest)` con `config = { matcher: ["/((?!_next/|.*\\..*).*)"] }`: corre en toda ruta de página, y deja afuera `/_next/*` y todo lo que tenga un punto (`/favicon.ico`, archivos de `public/`, `/.well-known/*`). Sin esa exclusión, el proxy mandaría al 404 el CSS, el JS y el favicon.
- Decide según `pathname` y su primer segmento (`pathname.split("/")[1]`), en este orden:
  1. **`pathname === "/"`:** llama a `pickLocale` con la cookie `lang` y el header `accept-language`, y responde `NextResponse.redirect` (307) a `/${locale}`, conservando la query string.
  2. **`hasLocale(primerSegmento)`** (solo `es` o `en`, en minúsculas: `/ES` es un idioma no soportado): `NextResponse.next()`. Cubre `/es`, `/en` y cualquier ruta debajo; si debajo no existe, Next responde el 404 de `global-not-found.tsx` por su cuenta.
  3. **Cualquier otro caso** (`/fr`, `/fr/foo`, `/ES`, `/_not-found`): `NextResponse.rewrite(new URL("/_not-found", request.url))`. La URL del navegador no cambia y responde la página de `global-not-found.tsx` con estado 404.
- **Por qué el rewrite a `/_not-found`:** en Next 16.5, `global-not-found.tsx` solo atiende las rutas que no coinciden con ninguna. `/fr` sí coincide con `[lang]`, y el `notFound()` del layout cae al 404 incorporado de Next (`<h1>404</h1>`), no a `global-not-found.tsx`. Con `cacheComponents` no existe `dynamicParams = false` para cortarlo antes. `/_not-found` es la ruta que Next arma con `global-not-found.tsx` (aparece en la tabla de `next build` como `○ /_not-found`).
- **Cómo se verificó** (no está en la documentación; se leyó el código de `next@16.5.0`):
  - `build/index.js`: al prerenderizar, la ruta `/_not-found` se guarda en el manifiesto con `initialStatus: 404`.
  - `build/templates/app-page-runtime.js`: al servir una página prerenderizada, `res.statusCode = cachedData.status` en pedidos HTML. Así, el rewrite a `/_not-found` sale con 404.
  - `server/lib/router-utils/resolve-routes.js` no bloquea un rewrite del proxy hacia `/_not-found`, y `router-server.js` resuelve esa misma ruta (`fsChecker.getItem("/_not-found")`) para las URLs que no coinciden con nada.
  - `next-app-loader`: con `experimental.globalNotFound`, el layout de `/_not-found` es `global-not-found.tsx` y la página, un stub vacío. No hay root layout de `[lang]` en el medio.

### Rutas

**`src/app/[lang]/layout.tsx`** es el root layout:
- `generateStaticParams` devuelve `[{ lang: "es" }, { lang: "en" }]`.
- Si `!hasLocale(lang)`, llama a `notFound()`. Queda como defensa: con el proxy, un idioma no soportado ya no llega acá, salvo las rutas que el `matcher` deja afuera (las que tienen un punto, como `/fr.txt`), que responden 404 con la página incorporada de Next.
- Renderiza `<html lang={lang} suppressHydrationWarning className="<variables de las fuentes> h-full antialiased">` y `<body className="min-h-full flex flex-col">`. El cuerpo lleva `<ThemeScript />` (T5), `<SiteHeader />`, `{children}` y `<SiteFooter />`.
- `generateMetadata` devuelve el `title` y la `description` del diccionario.

**`src/app/[lang]/page.tsx`** renderiza `<main className="flex-1 …"><Welcome … /></main>`.

**`src/app/global-not-found.tsx`** (con `experimental.globalNotFound`):
- Importa `./globals.css` y las fuentes.
- Renderiza `<html lang="es">` con un `<script>` en el `<head>` que lleva `THEME_SCRIPT` (lo agrega T5).
- El contenido es un `<main>` con `<h1>Página no encontrada</h1>`, `<p lang="en">Page not found.</p>` y un link "Ir al inicio" a `/`.
- `metadata.title`: `404`.

**`/fr`** y cualquier otro primer segmento que no sea un idioma responden 404 con esa página, gracias al rewrite del proxy (T2). Las rutas que no coinciden con ninguna (`/es/no-existe`) la reciben de Next directamente. Hasta que llega T2, `/fr` responde el 404 incorporado de Next.

### Diccionarios (`dictionaries/es.ts` y `en.ts`)

- `es.ts` exporta un objeto `as const`, y `type Dictionary` se deriva de él.
- `en.ts` exporta `satisfies Dictionary`: así `tsc` falla si falta una clave.
- `getDictionary(locale)` devuelve el que corresponde.

T1 carga todos los textos de esta tabla, aunque los componentes lleguen después.

| Clave | `es` | `en` |
| --- | --- | --- |
| `meta.title` | `living-docs-rag: pregúntale a la documentación de FastAPI` | `living-docs-rag: ask the FastAPI docs` |
| `meta.description` | `Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.` | `Ask questions about the FastAPI documentation and get answers that cite their sources.` |
| `header.languageNav` | `Idioma` | `Language` |
| `theme.toDark` | `Cambiar a modo oscuro` | `Switch to dark mode` |
| `theme.toLight` | `Cambiar a modo claro` | `Switch to light mode` |
| `welcome.logoLabel` | `Logo de FastAPI` | `FastAPI logo` |
| `welcome.title` | `¿Qué quieres saber de FastAPI?` | `What do you want to know about FastAPI?` |
| `welcome.subtitle` | `Las respuestas salen de la documentación oficial y citan sus fuentes.` | `Answers come from the official documentation and cite their sources.` |
| `footer.apiUnavailable` | `no disponible` | `unavailable` |
| `footer.disclaimer` | `Proyecto independiente, no afiliado a FastAPI.` | `Independent project, not affiliated with FastAPI.` |

Los textos que no se traducen viven en una sola constante: el nombre `living-docs-rag`, las siglas `ES` y `EN`, y los nombres de los idiomas `Español` y `English`, que siempre se muestran en su propio idioma.

### Componentes

Los Server Components reciben el diccionario. Los de cliente reciben solo los textos que usan, por props.

**`SiteHeader`** (server):
- Es un `<header>` hijo directo de `<body>`, con rol `banner`.
- A la izquierda, `<p>` con `living-docs-rag` (no es un link).
- A la derecha, `<LanguageSwitcher>` (T4) y `<ThemeToggle>` (T5).

**`Welcome`** (server):
- `<FastApiLogo label={…} />`, `<h1>` con `welcome.title` y `<p>` con `welcome.subtitle`.
- La columna tiene 68ch como máximo, alineada a la izquierda y arrancando en el tercio superior (ver `DESIGN.md`).

**`FastApiLogo`**:
- Es un `<svg role="img" aria-label={label}>` en línea, con el path del ícono `fastapi` de simple-icons (CC0), bajado de `https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/fastapi.svg`.
- Arriba lleva un comentario con el origen y la licencia.
- El color sale de `--primary` (`fill="currentColor"` con `text-primary`), y el tamaño es de 48px.
- No se agrega `simple-icons` como dependencia.

**`SiteFooter`** (server):
- Es un `<footer>` hijo directo de `<body>`, con rol `contentinfo`.
- Lleva `<ApiVersion unavailableLabel={dict.footer.apiUnavailable} />` y un `<p data-testid="disclaimer">` con `footer.disclaimer`.
- En escritorio va en una fila (versión a la izquierda, aclaración a la derecha); en móvil, apilado.

**`ApiVersion`** (cliente): el mismo de la 001, pero el error muestra `API: ${unavailableLabel}`. Todo lo demás de `specs/001-api-version/design.md` se mantiene: `data-testid`, punto de color, una sola petición y el `AbortController`.

**`LanguageSwitcher`** (cliente, T4):
- Es un `<nav aria-label={dict.header.languageNav}>` con dos `next/link`, uno por idioma, a `/es` y `/en`.
- **Cada link:**
  - Texto visible `ES` o `EN`, con `aria-label` `Español` o `English` y `hrefLang` igual a su idioma.
  - El link del idioma actual lleva `aria-current="page"`.
  - Lleva `transitionTypes={["lang-switch"]}`.
  - En `onClick`, escribe la cookie `lang` antes de navegar.
- **Estilo:** el activo va en tinta, con subrayado teal de 2px; el otro, en grafito.

**`LangSwap`** (server, T4): envuelve un bloque cuyo texto cambia con el idioma.

```tsx
import { ViewTransition } from "react";
const swap = { "lang-switch": "lang-swap", default: "none" } as const;
<ViewTransition name={name} share={swap} update={swap} enter={swap} default="none">{children}</ViewTransition>
```

Se aplica a 4 bloques, con estos `name` y en este orden de arriba hacia abajo: `lang-header` (el grupo de controles del encabezado), `lang-welcome-title`, `lang-welcome-text` y `lang-footer`. Los `name` no se usan en ningún otro lado. Ningún elemento lleva `view-transition-name` fijo en el CSS: lo pondría también en las transiciones del tema y rompería el círculo.

### Tema (T5)

**`theme.ts`** (puro):
- `type Theme = "light" | "dark"` y `THEME_STORAGE_KEY = "theme"`.
- `resolveTheme(stored: string | null, prefersDark: boolean): Theme`: `stored` si es `"light"` o `"dark"`; si no, `"dark"` cuando `prefersDark`, y `"light"` en el resto.
- `nextTheme(t)`: el otro tema.
- `THEME_SCRIPT`: un string con una IIFE en `try/catch`. Lee `localStorage`, aplica `resolveTheme` con `matchMedia("(prefers-color-scheme: dark)")`, alterna la clase `dark` en `document.documentElement` y fija `style.colorScheme`. Se arma solo con las constantes de este archivo, nunca con datos de afuera.

**`dom.ts`**:
- `currentTheme()` lee la clase `dark` de `<html>`.
- `applyTheme(t)` alterna la clase y fija `colorScheme`.
- `saveTheme(t)` escribe en `localStorage` dentro de `try/catch`.

**`ThemeScript`** (cliente):
- Inserta `<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />` con `useServerInsertedHTML` y una bandera `useRef`, para que se inserte una sola vez (es lo que propone la guía para evitar el aviso de React por `<script>`).
- Además, en un `useLayoutEffect(() => …, [])`, vuelve a aplicar el tema guardado o el del sistema. Cubre el remontaje de `StrictMode` y el caso en que React limpie los atributos de `<html>` al cambiar de idioma.
- No renderiza nada visible.

**`ThemeToggle`** (cliente):
- Es un `<Button variant="ghost" size="icon">` de shadcn, con `Moon` y `Sun` de `lucide-react` superpuestos y `aria-hidden`. En claro se ve la luna; en oscuro, el sol. Pasan de uno a otro con rotación y escala en `--duration-base`, usando variantes `dark:`.
- **El nombre accesible no depende de estado de React.** El botón lleva dos `<span className="sr-only">`: `toDark` con `dark:hidden` y `toLight` con `hidden dark:inline`. Así el nombre es el correcto desde el primer pintado y no hay diferencia de hidratación.
- **Al hacer clic:**
  1. Calcula `t = nextTheme(currentTheme())`.
  2. Llama a `saveTheme(t)`.
  3. Llama a `withCircularReveal({ x, y } /* centro del botón */, () => applyTheme(t))`.

**`withCircularReveal(origin, update)`**:
- Si no existe `document.startViewTransition` o se cumple `matchMedia("(prefers-reduced-motion: reduce)")`, llama a `update()` y termina.
- Si no, `const vt = document.startViewTransition(update)`. Cuando `vt.ready` se resuelve, ejecuta `document.documentElement.animate({ clipPath: ["circle(0px at Xpx Ypx)", "circle(Rpx at Xpx Ypx)"] }, { duration: 450, easing: "cubic-bezier(0.2, 0, 0, 1)", pseudoElement: "::view-transition-new(root)" })`. `R` es la distancia del origen a la esquina más lejana de la ventana.

### CSS de transiciones (`globals.css`)

- `::view-transition { pointer-events: none; }`.
- `::view-transition-old(root)` y `::view-transition-new(root)` llevan `animation: none; mix-blend-mode: normal;`. El círculo del tema lo anima JS, y en el cambio de idioma el resto de la página se cambia sin animación.
- `::view-transition-old(.lang-swap)`: se desvanece en `--duration-fast`, sin demora.
- `::view-transition-new(.lang-swap)`: opacidad de 0 a 1 y `translateY` de −8px a 0, en `--duration-base`, con `--ease-out` y `both`.
- Las demoras van por nombre: `::view-transition-new(lang-header)` 0ms, `lang-welcome-title` 60ms, `lang-welcome-text` 120ms y `lang-footer` 180ms.
- Con `@media (prefers-reduced-motion: reduce)`, todos los `::view-transition-*(*)` llevan `animation-duration: 0s !important; animation-delay: 0s !important;`.

## Dirección visual

`DESIGN.md` nace con esta feature. Resumen de lo que aplica acá:
- **Paleta:** papel, tinta, grafito, regla y teal, en claro ("día") y oscuro ("noche"). Va en `:root` y `.dark` de `globals.css`, reemplazando los grises de shadcn. `--highlight` se define ya, aunque se use desde la 004.
- **Fuentes:**
  - `Atkinson_Hyperlegible_Next` va a `--font-sans`.
  - `Atkinson_Hyperlegible_Mono` va a una variable nueva, `--font-code`.
  - En `@theme inline`, `--font-mono: var(--font-code)`. Geist sale.
- **Layout:** columna de 68ch alineada a la izquierda, bienvenida en el tercio superior, encabezado y pie sin bordes. Detalle y wireframe en `DESIGN.md`.
- **Movimiento:** los dos únicos momentos animados son el círculo del tema y la cascada del idioma. Sin animaciones al cargar la página.

Cómo se revisó la propuesta contra lo genérico:
- Lo que saldría por defecto para "chat de documentación" (Geist con grises zinc, acento violeta, bienvenida centrada con tarjetas de sugerencias) se cambió por:
  - El teal de FastAPI y un oscuro teal profundo.
  - Una tipografía elegida por legibilidad de código.
  - Una columna alineada a la izquierda con margen para notas.
- La bienvenida centrada que había pensado primero quedó alineada con la columna de lectura.
- El marcador amarillo se reservó para las citas, para que tenga un significado.

## Seguridad

- **Sin secretos ni variables nuevas.** La cookie `lang` no es sensible, así que no es `httpOnly` (la escribe el navegador). El proxy solo acepta `es` o `en` y descarta cualquier otro valor.
- **`THEME_SCRIPT` es un string constante,** sin datos del usuario interpolados: no abre XSS. El valor leído de `localStorage` se valida (`light` o `dark`) antes de usarlo.
- **`Accept-Language`** se lee de forma defensiva: un header raro da `en`, nunca una excepción.
- **El logo es un SVG en línea** con un path fijo, no un archivo remoto.

## Pruebas

**Unitarias (Vitest), junto al código:**
- `src/lib/i18n/negotiate.test.ts`: todas las filas de la tabla de `pickLocale`.
- `src/lib/theme/theme.test.ts`: `resolveTheme` (guardado válido, guardado inválido con y sin `prefersDark`) y `nextTheme`.

**E2E (Playwright):**
- `API_URL` sale de `e2e/support/api.ts`.
- Si un test necesita `GET /health`, registra la ruta antes del `goto` con `Access-Control-Allow-Origin: *`. Los demás no la simulan: la petición falla sola contra `api.e2e.test` y el pie muestra "no disponible", sin afectar el test.
- Los tests que hacen clic en el tema o el idioma usan `test.use({ reducedMotion: "reduce" })`, para no depender de la duración de las animaciones.

| Elemento | Cómo se encuentra |
| --- | --- |
| Encabezado | `page.getByRole("banner")` |
| Nombre | `banner.getByText("living-docs-rag", { exact: true })` |
| Selector de idioma | `page.getByRole("navigation", { name: "Idioma" })` (en `/en`: `"Language"`) |
| Link a un idioma | `nav.getByRole("link", { name: "Español" })` o `{ name: "English" }`. El actual tiene `aria-current="page"` |
| Botón de tema | `banner.getByRole("button", { name: "Cambiar a modo oscuro" })`, y lo mismo con `toLight` y los textos en inglés |
| Logo | `page.getByRole("img", { name: "Logo de FastAPI" })` (en `/en`: `"FastAPI logo"`) |
| Título de bienvenida | `page.getByRole("heading", { level: 1, name: "<welcome.title>" })` |
| Bajada | `page.getByText("<welcome.subtitle>")` |
| Pie | `page.getByRole("contentinfo")` |
| Versión de la API | `contentinfo.getByTestId("api-version")` |
| Aclaración | `contentinfo.getByTestId("disclaimer")` |
| Título y descripción del documento | `expect(page).toHaveTitle("<meta.title>")` y `page.locator('meta[name="description"]')` con `toHaveAttribute("content", "<meta.description>")` |
| Idioma del documento | `page.locator("html")` con `toHaveAttribute("lang", "es")` |
| Tema | `page.locator("html")` con `toHaveClass(/\bdark\b/)` o `not.toHaveClass(/\bdark\b/)` |

Los textos son los del diccionario, exactos.

CA-1 y CA-2 (T2) verifican el idioma con el título del documento, que existe desde T1 (`generateMetadata`), y no con el h1, que llega con T3. El h1 en cada idioma lo cubre `home.spec.ts` (CA-5, T3).

| Test (archivo) | Cómo se arma | Qué verifica |
| --- | --- | --- |
| CA-1 (`locale-routing.spec.ts`, T2) | `test.use({ locale: "es-ES" })`, `goto("/")` | URL `/es`, `lang="es"` y `toHaveTitle` con el `meta.title` en español |
| CA-2 (`locale-routing.spec.ts`, T2) | `locale: "en-US"` y, en otro test, `"pt-BR"`; `goto("/")` | URL `/en`, `lang="en"` y `toHaveTitle` con el `meta.title` en inglés |
| CA-4 (`locale-routing.spec.ts`, T2) | `const res = await page.goto("/fr")`, y en otro test `goto("/fr/foo")` | `res.status()` es 404, la URL sigue siendo `/fr` (o `/fr/foo`: es un rewrite, no un redirect) y se ve `heading` nivel 1 "Página no encontrada" |
| CA-3 (`language-switcher.spec.ts`) | `locale: "es-ES"`, `goto("/es")`, `page.evaluate(() => { window.__sinRecarga = true })`, clic en `English` | URL `/en`, h1 en inglés, `window.__sinRecarga === true` (sin recarga), `English` con `aria-current="page"`. Después, `goto("/")` termina en `/en`. Y al revés: `locale: "en-US"`, `/en` → `Español` → `goto("/")` termina en `/es` |
| CA-5 (`home.spec.ts`) | Para cada idioma, `goto("/<lang>")` con `/health` simulado OK | Nombre, logo, h1, bajada, aclaración, título y descripción en ese idioma. T4 agrega el selector y T5 el botón de tema |
| CA-6 (`api-version.spec.ts`) | `/health` OK y con las fallas de la 001 | En `/es`: `API: 6e6ba69` y `API: no disponible`. En `/en`: `API: 6e6ba69` y `API: unavailable` |
| CA-7 (`theme.spec.ts`) | `test.use({ colorScheme: "dark" })` (y otro con `"light"`). Antes del `goto("/es")`, `page.addInitScript` registra un `MutationObserver` sobre `document` que, en cuanto existe `document.body`, guarda `document.documentElement.className` en `window.__claseAlLlegarElBody` y se desconecta | Que `__claseAlLlegarElBody` incluya `dark` (o no, en claro). El `<body>` existe antes de que React hidrate, así que esto prueba el primer pintado |
| CA-8 (`theme.spec.ts`) | `colorScheme: "light"`, `goto("/es")`, clic en "Cambiar a modo oscuro" | `html` con `dark` y el botón ahora se llama "Cambiar a modo claro". Clic de nuevo: sin `dark`. Lo mismo en `/en` con los textos en inglés |
| CA-9 (`theme.spec.ts`) | `colorScheme: "light"`, `/es`, clic a oscuro, `page.reload()`. Después, `page.emulateMedia({ colorScheme: "light" })` y otro `reload()`. Por último, clic en `English` | Sigue `dark` en cada paso, también en `/en` |

**El test de la 001 cambia:** `e2e/api-version.spec.ts` pasa de `goto("/")` a `goto("/es")`. Playwright llega con el navegador en inglés, así que `/` ahora termina en `/en`. Se le suman los casos en `/en` de CA-6.

## Riesgos

- **El rewrite a `/_not-found` usa una ruta interna de Next, no documentada.** Se verificó leyendo el código de `next@16.5.0` (ver "`src/proxy.ts`"), no con una guía, y una versión nueva de Next podría cambiarla. CA-4 lo detecta: si el test da 200 o la página incorporada, el implementador lo dice en `motivo` y no inventa otro arreglo.
- **El 404 está verificado en producción, no en `pnpm dev`.** El estado sale del manifiesto de prerenderizado, que solo existe después de `next build`; en `pnpm dev`, `/fr` podría mostrar la página correcta con estado 200. No se exige en desarrollo: `pnpm test:e2e` corre sobre `pnpm build && pnpm start`.
- **El `matcher` deja afuera las rutas con un punto.** `/fr.txt` no pasa por el proxy y responde el 404 incorporado de Next (sigue siendo 404). Es el precio de no mandar al 404 los archivos estáticos.
- **React podría limpiar la clase `dark` de `<html>`** al cambiar de idioma, al rehacer el root layout, o en `StrictMode`. El `useLayoutEffect` de `ThemeScript` la vuelve a aplicar antes del pintado. Lo verifica CA-9.
- **Las páginas ocultas por Cache Components** (`Activity`) siguen en el DOM con los mismos `name` de `ViewTransition`. Si el navegador ve nombres duplicados, salta la animación del idioma, pero el cambio funciona igual. El evaluador lo revisa en DevTools; si pasa, se anota en `metricas.md` y se resuelve en una tarea aparte.
- **Playwright espera a que `webServer.url` responda antes de correr los tests.** Sin proxy (T1), `/` da 404, y Playwright no da por listo un 404. Por lo mismo, CA-4 no se puede probar en T1: sin el rewrite, `/fr` da la página incorporada. Por eso T1 cambia `webServer.url` en `playwright.config.ts` a `${BASE_URL}/es`, que siempre responde 200.
- **Los navegadores sin View Transitions** cambian de tema y de idioma sin animación. Es lo esperado.
