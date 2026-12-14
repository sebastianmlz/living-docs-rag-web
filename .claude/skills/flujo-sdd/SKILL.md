---
name: flujo-sdd
description: Orquesta las tareas de una feature con la spec ya aprobada (specs/NNN-<feature>/tasks.md) - auditoría de la spec, tester, implementador y evaluador por tarea con máximo 2 rechazos, y auditoría de la rama. Se invoca a mano, por ejemplo "/flujo-sdd 001-pregunta".
disable-model-invocation: true
argument-hint: <NNN-feature>
---

# Flujo SDD: orquestador

Coordinas; no escribes código, tests ni specs. A los agentes les pasas rutas, nunca contenido. Lo que te devuelven es el contrato de `AGENTS.md` (`estado`, `motivo`, `archivos`): no pidas más que eso.

Feature: `specs/$ARGUMENTS/`.

## Antes de empezar

1. Que existan `requirements.md`, `design.md` y `tasks.md`, y que el usuario haya aprobado la spec y el diseño. Si no lo sabes, pregúntale.
2. **Auditoría de la spec**, solo si todavía no existe la rama `feat/$ARGUMENTS` (si existe, la spec ya se auditó). El auditor es GPT-6.3 Astra en Codex, de solo lectura. Córrelo en segundo plano (tarda unos minutos):
   ```
   codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s read-only -o .sdd/auditoria-spec.md "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: spec specs/$ARGUMENTS/"
   ```
   Muéstrale al usuario `.sdd/auditoria-spec.md` tal cual y pregúntale qué hallazgos toma. Si toma alguno, detente: la spec se corrige en la sesión del planificador y después se vuelve a correr `/flujo-sdd`. Si no toma ninguno, sigue. Anota en `metricas.md` cuántos hallazgos hubo y cuántos tomó.
3. La rama de la feature (`docs/git.md`), con el árbol de trabajo limpio:
   - Si ya existe `feat/$ARGUMENTS`, cámbiate a ella y sigue con la primera tarea sin marcar.
   - Si no existe, lo normal es que lo único sin commitear sea la spec que dejó el planificador, y `DESIGN.md` si la feature lo crea o lo cambia. Entonces, en orden:
     1. `main` al día: `git switch main` y `git pull --ff-only`.
     2. El issue de la feature (`docs/git.md`, Issues): muéstrale al usuario título y cuerpo en inglés. El cuerpo: un párrafo propio de esta feature (por qué va ahora, qué se decidió al planificarla, qué deja para después; sin copiar el objetivo), la ruta de la spec y los criterios de `requirements.md` como checklist `- [ ] CA-n: ...`. Solo con su sí: `gh issue create --type Feature --milestone "<milestone abierto de la próxima versión>" --title "..." --body-file -`. Anota el número en la línea `Issue:` de `tasks.md`.
     3. La rama, con `git switch -c feat/$ARGUMENTS` (la spec viaja con el cambio de rama), y el commit de la spec: `git add specs/$ARGUMENTS` (y `DESIGN.md` si cambió) y `git commit -m "docs($ARGUMENTS): add the spec"`.
   - Si hay cambios sin commitear fuera de `specs/$ARGUMENTS/` y `DESIGN.md`, detente y pregunta al usuario.
4. Que `pnpm lint`, `pnpm typecheck` y `pnpm test` pasen antes de tocar nada.
5. Para los comandos de Orca, carga primero la skill `orchestration` y síguela.

## Por cada tarea sin marcar de `tasks.md`, en orden

1. **Tester.** Lanza el subagente `tester` con: `tarea Tn de specs/$ARGUMENTS/tasks.md`. Si devuelve `rechazado`, la spec no alcanza: detente y avisa al usuario.
2. **Implementador.** El agente `implementador` de Antigravity (`.agents/agents/implementador.md`), como worker de Orca. Si la tarea dice `implementador: astra` y es su primer o segundo intento, usa en cambio Codex (ver "Implementador en Codex", abajo); el escalamiento a Carbon es igual para las dos.
   - Modelo `gemini-4-neon-high` (Neon con esfuerzo high: xhigh no agrega calidad en tareas chicas y alarga el trabajo). Usa `gemini-4-carbon-high` si la tarea dice `complejidad: alta` o si es el segundo intento después de un rechazo (ver paso 4).
   - Escribe el pedido en `.sdd/pedido.md` (está en `.gitignore`). Siempre con la misma forma, para que el caché sirva; solo cambian estas líneas:
     ```
     Tarea: Tn de specs/$ARGUMENTS/tasks.md
     Tests: <los archivos que devolvió el tester>
     Rechazo anterior: <motivo del evaluador, o "ninguno">
     ```
   - Escribe `.sdd/agy-settings.json` (sobrescríbelo si ya existe) con esta forma exacta y la ruta absoluta del worktree, con barras `\` (en JSON, `\\`):
     ```json
     {
       "trustedWorkspaces": ["C:\\ruta\\del\\worktree"],
       "permissions": {
         "deny": [
           "read_file(.env)", "read_file(.env.local)",
           "read_file(.env.development)", "read_file(.env.development.local)",
           "read_file(.env.production)", "read_file(.env.production.local)",
           "read_file(.env.test)", "read_file(.env.test.local)",
           "write_file(.env)", "write_file(.env.local)",
           "write_file(.env.development)", "write_file(.env.development.local)",
           "write_file(.env.production)", "write_file(.env.production.local)",
           "write_file(.env.test)", "write_file(.env.test.local)"
         ]
       }
     }
     ```
     `trustedWorkspaces` hace que agy confíe en la carpeta solo en esa sesión, sin preguntar y sin guardarlo. `permissions.deny` les bloquea los `.env` a sus herramientas de archivos, como `.claude/settings.json` a Claude. agy no acepta comodines en estas reglas: por eso van uno por uno.
   - Orca lanza `agy` sin poder elegir el agente, así que la terminal la abres tú y esperas a que arranque. `--dangerously-skip-permissions` hace que no pida permisos, como Claude Code en modo bypass (las reglas de deny siguen valiendo):
     ```
     orca terminal create --worktree current --title implementador-Tn --command "agy --agent implementador --model <modelo> --dangerously-skip-permissions --settings .sdd\agy-settings.json" --json
     orca terminal wait --terminal <handle> --for tui-idle --timeout-ms 60000 --json
     ```
     Si `wait` devuelve `blockedReason: agent-trust-workspace`, la ruta de `.sdd/agy-settings.json` no coincide con la del worktree. No contestes el diálogo ni cierres la pestaña (cerrarla con el diálogo abierto deja la carpeta como de confianza): pídele al usuario que lo confirme en esa pestaña, vuelve a esperar y corrige la ruta para el próximo intento.
   - Dale el pedido y termina tu turno; Orca te despierta cuando el worker termina:
     ```
     orca orchestration worker-start --environment local --terminal <handle> --spec-file .sdd/pedido.md
     ```
   - Cuando termine, cierra su terminal: Orca no la cierra porque no la creó él. Así cada intento arranca con un agy nuevo.
     ```
     orca terminal close --terminal <handle> --tab
     ```
   - Si devuelve `rechazado` (por ejemplo, cree que un test está mal), detente y avisa al usuario.
3. **Evaluador.** Lanza el subagente `evaluador` con: `tarea Tn de specs/$ARGUMENTS/tasks.md`.
4. **Resultado.**
   - `aprobado`: marca la tarea `[x]` en `tasks.md` y commitea todo con `git add -A` y `git commit -m "feat($ARGUMENTS): Tn <descripción> [CA-n]"` (o `fix`/`test`/`chore` según la tarea; sin `Co-Authored-By`). Después marca en el issue los criterios que ya se cumplen: los que cubre esta tarea y ninguna tarea sin marcar. Baja el cuerpo con `gh issue view <N> --json body --jq .body` a un archivo, cambia esas casillas a `- [x]` y súbelo con `gh issue edit <N> --body-file <archivo>`. Sigue con la próxima tarea.
   - `rechazado`: vuelve al paso 2 con el motivo. Primer rechazo: reintento con el mismo modelo. Segundo rechazo: escala a Carbon. Si Carbon también es rechazado, detente y pregunta al usuario. Nunca más intentos que esos: los bucles son lo que más cuota gasta.

## Implementador en Codex (a prueba)

Para las tareas con `implementador: astra`: GPT-6.3 Astra en Codex, con el mismo rol que el de agy. Codex lee `AGENTS.md`, las skills de `.agents/skills/` y sus MCPs de `.codex/config.toml` (Context7; ahí también queda apagado Engram).

- El pedido, en `.sdd/pedido.md`, lleva una línea más al principio, porque Codex no tiene agentes propios como agy:
  ```
  Rol: sigue .agents/agents/implementador.md (el cuerpo; el frontmatter es la configuración de agy).
  Tarea: Tn de specs/$ARGUMENTS/tasks.md
  Tests: <los archivos que devolvió el tester>
  Rechazo anterior: <motivo del evaluador, o "ninguno">
  ```
- Abre la terminal tú, como con agy. Va sin sandbox ni permisos, igual que agy: dentro del sandbox de Windows los e2e tardan 20 veces más. Los `.env` quedan protegidos por la regla de `AGENTS.md`, como en agy.
  ```
  orca terminal create --worktree current --title implementador-Tn --command "codex -m gpt-6.3-astra -c model_reasoning_effort=high --dangerously-bypass-approvals-and-sandbox" --json
  orca terminal wait --terminal <handle> --for tui-idle --timeout-ms 60000 --json
  ```
  Si `wait` devuelve un bloqueo (un aviso o el diálogo de confianza de Codex), no lo contestes: pídele al usuario que lo resuelva en esa pestaña y vuelve a esperar.
- Después, igual que con agy: `worker-start --terminal`, y al terminar, `orca terminal close`.

## Al terminar la feature

1. Corre `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.
2. **Auditoría de la rama**, en segundo plano:
   ```
   codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s read-only -o .sdd/auditoria-rama.md "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: rama feat/$ARGUMENTS"
   ```
   Muéstrale al usuario `.sdd/auditoria-rama.md` tal cual. No corrijas nada: lo que tome lo decide él, y va como fix aparte o como issue de seguimiento.
3. En `metricas.md`, anota los rechazos y escalamientos de cada tarea, quién la implementó, y los hallazgos de las dos auditorías (cuántos hubo y cuántos tomó el usuario). El consumo (`/usage`) y el tiempo los completa el usuario.
4. Dile al usuario que la rama está lista para revisar. El `git push` y el PR (`gh pr create`) los hace él, y el cuerpo del PR lleva `Closes #N` con el issue de `tasks.md`. Si quedaron límites conocidos o bugs anotados en `metricas.md`, propónle abrirlos como issues de seguimiento.
