# Puesta en marcha en una compu nueva

Lo que vive en el repo llega con `git clone`: agentes, skills, MCPs del proyecto, hooks y specs. Esto es lo que vive en la configuración de cada compu y se hace una sola vez. Todo funciona sin permisos de administrador.

## 1. Herramientas

- Node.js 24.15 o más nuevo, y pnpm 11: `npm install -g pnpm@11`.
- Git y GitHub CLI: `winget install --id GitHub.cli --scope user`. Después:
  - `gh auth login`: cuenta personal, HTTPS, y acepta "Authenticate Git with your GitHub credentials" para que git use esta sesión y no otra cuenta guardada en Windows.
  - `gh auth refresh -s workflow`: sin ese permiso, GitHub rechaza los push que tocan `.github/workflows/`.
- Claude Code, Antigravity (`agy`) y Orca, con sesión iniciada en cada uno.

## 2. El repo

```bash
gh repo clone sebastianmlz/living-docs-rag-web
cd living-docs-rag-web
pnpm install
pnpm exec playwright install chromium
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
```

Crea `.env.local` con `NEXT_PUBLIC_API_URL=https://living-docs-rag-api.onrender.com` (o `http://127.0.0.1:8000` con el backend local). No se versiona.

## 3. Engram (solo del lado de Claude Code)

- Instálalo y regístralo como MCP de usuario con el nombre `engram`: el planificador y el evaluador piden herramientas `mcp__engram__*`. No va en el repo, porque la memoria es personal y el repo es público.
- Importa las memorias exportadas de la otra compu: `engram import <archivo>.json` (una vez por cada export).
- No lo configures en Antigravity: el implementador no usa Engram.

## 4. Claude Code

- Abre Claude Code en modo interactivo dentro del repo y acepta el diálogo de confianza. Sin eso, ignora los permisos de `.claude/settings.json` (también en `claude -p`).
- La primera vez que abras el repo, aprueba los dos MCPs del proyecto (`context7` y `chrome-devtools`, de `.mcp.json`). `/mcp` muestra su estado.
- Comprueba que `/agents` muestra `planificador`, `tester` y `evaluador` en el proyecto, y que `/flujo-sdd` aparece entre los comandos.

## 5. Antigravity

En la carpeta del repo:

- `agy plugin list` muestra `living-docs-rag`, que trae Context7 y Chrome DevTools para el implementador. Si aparece desactivado: `agy plugin enable living-docs-rag`.
- `/skills`, dentro de `agy`, muestra `implementador`, `frontend-design`, `systematic-debugging` y `modern-web-guidance`.

## 6. Orca

- Agrega el repo como proyecto en Orca.
- Comprueba que estén las skills de Orca para los dos lados: `orca-cli` y `orchestration` en `~/.claude/skills/` y en `~/.gemini/config/skills/`.
- `orca orchestration worker-start --help` debe nombrar `antigravity` entre los agentes.

## 7. Primer uso: la prueba de humo

Antes de la feature 001, una tarea mínima que pase por todos los agentes, para confirmar los traspasos (por ejemplo, mostrar la versión de la API en el pie de la página):

1. `claude --agent planificador`: te entrevista y escribe `specs/001-<feature>/`. Apruebas la spec y después el diseño.
2. En una sesión normal de Claude Code dentro de Orca: `/flujo-sdd 001-<feature>`.
3. Al final revisas la rama, haces `git push` y abres el PR. El CI tiene que pasar para poder mergear.
