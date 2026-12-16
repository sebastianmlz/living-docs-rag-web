# Puesta en marcha en una compu nueva

Lo que vive en el repo llega con `git clone`: agentes, skills, MCPs del proyecto, hooks y specs. Esto es lo que vive en la configuración de cada compu y se hace una sola vez. Todo funciona sin permisos de administrador.

## 1. Herramientas

- Node.js 24 (24.15 o más nuevo dentro de la 24), y pnpm 11: `npm install -g pnpm@11`.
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

Copia la plantilla: `cp .env.example .env.local`. Apunta a producción; con el backend local, cambia la URL a `http://127.0.0.1:8000`. `.env.local` no se versiona. Esto lo haces tú: `.claude/settings.json` no deja que Claude Code lea ni escriba archivos `.env*`, tampoco por terminal.

## 3. Engram

- Instálalo y regístralo en Claude Code como MCP de usuario con el nombre `engram`: el planificador y el evaluador piden herramientas `mcp__engram__*`. No va en el repo, porque la memoria es personal y el repo es público.
  ```bash
  claude mcp add --scope user engram -- C:/Users/<usuario>/go/bin/engram.exe mcp --tools=agent
  ```
  Con barras `/`: en Git Bash (y en `!` dentro de Claude Code) las barras `\` se pierden y la ruta queda rota. `claude mcp get engram` tiene que decir `Connected`.
- Importa las memorias exportadas de la otra compu: `engram import <archivo>.json` (una vez por cada export). Usa la misma versión de Engram en las dos compus: una más vieja importa las memorias pero descarta las relaciones entre ellas.
- En Antigravity no hace falta. Si ya lo tienes ahí por otros proyectos, puede quedar: el agente `implementador` no hereda los MCPs globales.

## 4. Claude Code

- Abre Claude Code en modo interactivo dentro del repo y acepta el diálogo de confianza. Sin eso, ignora los permisos de `.claude/settings.json` (también en `claude -p`).
- La primera vez que abras el repo, aprueba los dos MCPs del proyecto (`context7` y `chrome-devtools`, de `.mcp.json`). `/mcp` muestra su estado. La primera vez `npx` los descarga y pueden pasarse del tiempo de arranque (30 s): reconéctalos desde `/mcp`.
- Comprueba que `/agents` muestra `planificador`, `tester` y `evaluador` en el proyecto, y que `/flujo-sdd` aparece entre los comandos.

## 5. Antigravity

En la carpeta del repo:

- Abre `agy` una vez y acepta el diálogo de confianza de la carpeta.
- `agy agents` muestra `implementador`.
- `agy mcp list` muestra `context7`. Si no está: `agy mcp add context7 cmd -- /c npx -y @upstash/context7-mcp@4.9.6` desde PowerShell (Git Bash convierte el `/c` en `C:/`). Va en la configuración global porque agy no tiene MCPs por proyecto, y el implementador lo necesita cuando Orca lo lanza sin `--agent`.
- `.agents/hooks.json` es del repo: agy lo corre antes de cada herramienta (ver `docs/sdd.md`). Usa `node`.
- `/skills`, dentro de `agy`, muestra `frontend-design`, `systematic-debugging` y `modern-web-guidance`.

## 6. Orca

- Agrega el repo como proyecto en Orca.
- Comprueba que estén las skills de Orca para los dos lados: `orca-cli` y `orchestration` en `~/.claude/skills/` y en `~/.gemini/config/skills/`.
- `orca agent installed` muestra `antigravity` y `codex`: el worker de cada tarea los lanza con `orca orchestration worker-start --agent <id>`.
- En los ajustes de Orca, el permiso por defecto de los agentes tiene que ser `full-access`. Codex y agy corren sin sandbox, como hace falta para los e2e, y sin pedir permisos que nadie va a aprobar.
- Orca copia a cada sesión de agy tu `~/.gemini/antigravity-cli/settings.json`: si una carpeta nueva pregunta si confías en ella, agrégala ahí en `trustedWorkspaces`.

## 7. Primer uso: la prueba de humo

Antes de la feature 001, una tarea mínima que pase por todos los agentes, para confirmar los traspasos (por ejemplo, mostrar la versión de la API en el pie de la página):

1. `claude --agent planificador`: te entrevista y escribe `specs/001-<feature>/`. Apruebas la spec y después el diseño.
2. En una sesión normal de Claude Code dentro de Orca: `/flujo-sdd 001-<feature>`.
3. Al final revisas la rama, haces `git push` y abres el PR (`docs/git.md`). El CI tiene que pasar para poder mergear.
