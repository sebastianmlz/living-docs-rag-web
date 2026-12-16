<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# living-docs-rag-web

Interfaz web para preguntarle a la API de [living-docs-rag](https://github.com/sebastianmlz/living-docs-rag-api) (RAG sobre la documentación de FastAPI): la respuesta llega en streaming y cita sus fuentes. Repo público y de portafolio.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | App en http://localhost:3000 |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Tipos de las rutas (`next typegen`) y `tsc --noEmit` |
| `pnpm test` | Vitest: `src/**/*.test.ts(x)`. Salida corta: `pnpm test --reporter=dot` |
| `pnpm test:e2e` | Playwright: `e2e/*.spec.ts`. Construye la app y la levanta en el puerto 3100 con una API falsa |
| `pnpm build` | Build de producción |
| `pnpm openapi:pull` | Baja `openapi/openapi.json` de la API (producción; otra con `API_URL=...`) |
| `pnpm openapi:types` | Regenera `src/lib/api/schema.d.ts` desde esa copia |

Una tarea está hecha cuando pasan `pnpm lint`, `pnpm typecheck` y `pnpm test`, y también `pnpm test:e2e` si tocó la interfaz o un flujo.

## Stack y convenciones

- Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, TypeScript estricto y pnpm. Alias `@/*` → `src/*`.
- Identificadores en inglés; comentarios y textos para personas en español.
- UI: shadcn/ui (preset base-nova, sobre Base UI) en `src/components/ui/`. Un componente nuevo se agrega con `pnpm dlx shadcn@latest add <componente>`, no se escribe a mano. Tailwind 4 con las variables de `src/app/globals.css`; clases condicionales con `cn()` de `@/lib/utils`.
- Identidad visual: `DESIGN.md` en la raíz (paleta, tipografía, layout y principios), distinto del `design.md` de cada spec. Lo crea el planificador con la primera feature con interfaz y desde ahí toda interfaz lo sigue; sus valores van en las variables de `globals.css`.
- Piezas puntuales (animaciones, efectos) de [RareUI](https://rareui.com), solo si `design.md` las pide: `pnpm dlx shadcn@latest add swamimalode07/rare-ui/<componente>`. Su licencia (MIT + Commons Clause + atribución) exige un comentario arriba del archivo con su copyright y licencia, y un link visible a https://rareui.com en el pie o el README.
- API: la URL sale de `process.env.NEXT_PUBLIC_API_URL` (producción `https://living-docs-rag-api.onrender.com`, local `http://127.0.0.1:8000`). El navegador la llama directo, con CORS. No hay route handlers de Next en el medio: una respuesta puede tardar más que el límite de las funciones de Vercel.
- Tipos de la API: nunca a mano. Salen de `src/lib/api/schema.d.ts`, generado desde `openapi/openapi.json`. **Única excepción:** los 4 eventos SSE de `POST /ask` (`sources`, `delta`, `done`, `error`), que OpenAPI no describe. Viven en un solo archivo con esquemas zod, que dan el tipo (`z.infer`) y validan cada evento al llegar.
- Streaming: `/ask` es POST, así que no sirve `EventSource`. Se lee con `fetch`, `ReadableStream` y `eventsource-parser`.
- Markdown de las respuestas: `react-markdown` con `remark-gfm`, **sin** `rehype-raw` ni HTML crudo. El texto viene de un LLM, y HTML crudo es una puerta a XSS. Los bloques de código se muestran con `CodeBlock` de RareUI, que resalta con Prism (`prism-react-renderer`).
- Tests unitarios (Vitest y Testing Library): lógica pura y componentes síncronos, junto al código como `*.test.ts(x)`.
- Tests e2e (Playwright): cubren los criterios de aceptación. La API se simula siempre con `page.route(`${API_URL}/...`)`, importando `API_URL` de `e2e/support/api.ts`: nunca se llama a la API real. Los elementos se buscan como diga `design.md`, por rol y nombre accesible (`getByRole`) o `data-testid`. Con Cache Components las páginas anteriores quedan ocultas en el DOM, y `getByRole` las excluye.

## Reglas para todos los agentes

- No leas `.env*` ni pidas secretos. Lo que el navegador necesita va en variables `NEXT_PUBLIC_`; un secreto nunca llega al front.
- No hagas `git push` ni reescribas la historia. La rama de la feature y los commits (uno por tarea) los hace el orquestador; ningún otro agente cambia de rama. Ramas, commits y PRs: `docs/git.md`.
- No edites a mano `src/lib/api/schema.d.ts` (se regenera), `pnpm-lock.yaml` (usa `pnpm add`) ni las skills de terceros de `.claude/skills/` y `.agents/skills/` (ver `SOURCES.md` en cada carpeta).
- Toca solo los archivos de tu tarea. Si necesitas otro, dilo en `motivo`.
- Este archivo y `CLAUDE.md` no cambian a mitad de una feature: invalidarían el caché de todos los agentes. El estado va en `tasks.md`, nunca acá.

## Flujo SDD

El proceso completo está en `docs/sdd.md`. Cada feature vive en `specs/NNN-<feature>/` (`requirements.md`, `design.md`, `tasks.md`, `metricas.md`), con plantillas en `specs/_plantillas/`. La spec manda: si algo no cierra con ella, no lo inventes; dilo.

Cuando un agente termina su parte, responde solo con esto:

```
estado: aprobado | rechazado | hecho
motivo: máximo 3 líneas
archivos: lista de rutas tocadas
```

El evaluador suma una línea, `observaciones:`, con lo menor que no bloquea (máximo 3 líneas, o `ninguna`).

Commits: uno por tarea, en inglés, con la forma `feat(<feature>): T3 <description> [CA-2]` (o `fix`, `test`, `chore`, `docs`). Sin `Co-Authored-By` de ningún agente.
