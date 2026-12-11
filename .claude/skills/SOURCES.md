# Skills de Claude Code: de dónde salen

Las skills de terceros están copiadas tal cual de su repo, sin editar. Para actualizar una, se vuelve a copiar desde su fuente (o con `npx skills add <repo> --skill <skill> --agent claude-code --copy`) y se revisa el diff antes de commitear.

| Skill | Usa | Fuente | Commit | Licencia |
| --- | --- | --- | --- | --- |
| `grilling` | planificador (precargada) | [mattpocock/skills](https://github.com/mattpocock/skills) `skills/productivity/grilling` | `c31e169` | MIT |
| `grill-me` | usuario (`/grill-me`, llama a `grilling`) | [mattpocock/skills](https://github.com/mattpocock/skills) `skills/productivity/grill-me` | `c31e169` | MIT |
| `frontend-design` | planificador (precargada) | [anthropics/skills](https://github.com/anthropics/skills) `skills/frontend-design` | `c82f95b` | Apache-2.0 (`LICENSE.txt`) |
| `web-design-guidelines` | evaluador | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/web-design-guidelines` | `5a37a63` | MIT (según su README) |
| `modern-web-guidance` | evaluador | [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) `skills/modern-web-guidance` | `9eb7c28` | Apache-2.0 |

`frontend-design` es la misma copia que usa el implementador en `.agents/skills/`: si se actualiza, se actualizan las dos.

`modern-web-guidance` busca las guías con su CLI (`npx -y modern-web-guidance@latest search|retrieve`), que necesita red; ese comando está permitido en `.claude/settings.json`. Las guías no se copian al repo.

Skill propia: `flujo-sdd` (orquestador).
