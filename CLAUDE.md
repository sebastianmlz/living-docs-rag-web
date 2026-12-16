@AGENTS.md

## Claude Code

- Agentes en `.claude/agents/`:
  - `planificador`: se usa como sesión propia, `claude --agent planificador`, porque entrevista al usuario.
  - `tester` y `evaluador`: los lanza el orquestador como subagentes.
  - El implementador es Gemini en Antigravity: `.agents/agents/implementador.md`.
  - El auditor es GPT-6.3 Astra en Codex: `.codex/roles/auditor.md`. Codex también implementa, a prueba, las tareas con `implementador: astra`.
- El orquestador es una sesión normal que sigue la skill `flujo-sdd` (`/flujo-sdd 001-<feature>`).
- Engram: lo leen el planificador y el evaluador, y solo el evaluador escribe. Las memorias del proyecto están en los proyectos `living-docs-rag-web` y `living-docs-rag-api` de Engram.
- Después de cada edición de un `.ts`/`.tsx`, un hook corre ESLint y `tsc` sobre ese archivo (`.claude/hooks/verificar.mjs`). Si te muestra errores, arréglalos antes de seguir.
