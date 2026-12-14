---
name: flujo-sdd
description: Orquesta las tareas de una feature con la spec ya aprobada (specs/NNN-<feature>/tasks.md) - auditoría de la spec, un worker de Orca por tarea (tester, implementador y evaluador, con máximo 2 rechazos), auditoría de la rama y PR. Se invoca a mano, por ejemplo "/flujo-sdd 001-pregunta".
disable-model-invocation: true
argument-hint: <NNN-feature>
---

# Flujo SDD: orquestador

Coordinas; no escribes código, tests ni specs. A los agentes les pasas rutas, nunca contenido. Lo que te devuelven es el contrato de `AGENTS.md` (`estado`, `motivo`, `archivos`): no pidas más que eso.

Feature: `specs/$ARGUMENTS/`.

Hay dos niveles, para que ninguna sesión crezca de más (cada llamada reenvía todo el historial):

- **La sesión principal** (esta) arranca la feature y la cierra. Entre medio solo lanza **un worker de Orca por tarea** y lee su contrato de tres líneas.
- **El worker de cada tarea** arranca limpio, hace tester → implementador → evaluador → commit, y termina. Sigue la sección "Una tarea", más abajo.

La feature corre sola. Se detiene solo cuando hace falta una decisión del usuario (`docs/sdd.md`, Quién decide qué): elegir hallazgos de una auditoría, una spec que no alcanza, un test en disputa que el tester no acepta, o un tercer rechazo.

Para los comandos de Orca, carga primero la skill `orchestration` y síguela.

## Sesión principal

### Antes de empezar

1. Que existan `requirements.md`, `design.md` y `tasks.md`, y que el usuario haya aprobado la spec y el diseño. Si no lo sabes, pregúntale.
2. **Auditoría de la spec**, solo si `tasks.md` todavía no tiene la línea `Rama:` completa (si la tiene, la spec ya se auditó). El auditor es GPT-6.3 Astra en Codex, de solo lectura. Córrelo en segundo plano (tarda unos minutos):
   ```
   codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s read-only -o .sdd/auditoria-spec.md "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: spec specs/$ARGUMENTS/"
   ```
   Muéstrale al usuario `.sdd/auditoria-spec.md` tal cual y pregúntale qué hallazgos toma. Si toma alguno, anótalo al final del archivo (qué toma y qué descarta) y detente: la spec se corrige en la sesión del planificador y después se vuelve a correr `/flujo-sdd`. Si no toma ninguno, sigue. Anota en `metricas.md` cuántos hallazgos hubo y cuántos tomó, una fila por ronda.
3. La rama de la feature (`docs/git.md`), con el árbol de trabajo limpio:
   - Si `tasks.md` ya tiene `Rama:`, cámbiate a esa rama y sigue con las tareas.
   - Si no, lo normal es que lo único sin commitear sea la spec que dejó el planificador, y `DESIGN.md` si la feature lo crea o lo cambia. Entonces, en orden y sin preguntar:
     1. `main` al día: `git switch main` y `git pull --ff-only`.
     2. El issue de la feature (`docs/git.md`, Issues), en inglés. El cuerpo: un párrafo propio de esta feature (por qué va ahora, qué se decidió al planificarla, qué deja para después; sin copiar el objetivo), la ruta de la spec y los criterios de `requirements.md` como checklist `- [ ] CA-n: ...`. `gh issue create --type Feature --milestone "<milestone abierto de la próxima versión>" --title "..." --body-file -`.
     3. El nombre de la rama, en inglés aunque la carpeta de la spec no lo esté: `feat/NNN-<slug en inglés>`, por ejemplo `feat/004-sources-and-citations` para `004-fuentes-y-citas`. El slug sin `feat/` es el alcance de los commits. Anota el número del issue y la rama en las líneas `Issue:` y `Rama:` de `tasks.md`.
     4. La rama, con `git switch -c <rama>` (la spec viaja con el cambio de rama), y el commit de la spec: `git add specs/$ARGUMENTS` (y `DESIGN.md` si cambió) y `git commit -m "docs(<alcance>): add the spec"`.
   - Si hay cambios sin commitear fuera de `specs/$ARGUMENTS/` y `DESIGN.md`, detente y pregunta al usuario.
4. Que `pnpm lint`, `pnpm typecheck` y `pnpm test` pasen antes de tocar nada.

### Las tareas: un worker por tarea

Por cada tarea sin marcar de `tasks.md`, en orden y de a una (cada tarea parte del commit de la anterior):

1. Escribe el pedido en `.sdd/tarea.md`, siempre con esta forma:
   ```
   Rol: orquestador de una sola tarea. Lee .claude/skills/flujo-sdd/SKILL.md y sigue solo la sección "Una tarea".
   Feature: $ARGUMENTS
   Tarea: Tn
   ```
2. Lanza el worker y termina tu turno. Orca te despierta cuando responde:
   ```
   orca orchestration worker-start --environment local --worktree current --agent claude --model claude-sonnet-5-5 --task-title "<feature> Tn" --spec-file .sdd/tarea.md
   ```
   Sonnet alcanza: el trabajo del worker es mecánico, y los modelos del tester y del evaluador los fija su propio frontmatter.
3. Cuando responda:
   - `hecho`: la tarea quedó aprobada y commiteada. Sigue con la próxima, sin leer el diff ni los reportes internos.
   - `rechazado`: se detuvo porque hace falta una decisión. Muéstrale al usuario el `motivo` y espera su respuesta. Con ella, vuelve a lanzar un worker para la misma tarea; agrega al pedido una línea `Decisión del usuario: ...`.

### Al terminar la feature

1. Corre `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.
2. **Auditoría de la rama**, en segundo plano:
   ```
   codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s read-only -o .sdd/auditoria-rama.md "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: rama <rama>"
   ```
   Muéstrale al usuario `.sdd/auditoria-rama.md` tal cual y pregúntale qué hallazgos toma. No corrijas nada por tu cuenta. Si toma alguno:
   - Agrega a `tasks.md` una tarea nueva, "Arreglos de la auditoría de la rama", con cada hallazgo tomado como un punto que se pueda probar, y los CA que toca en `cubre:`. Escríbelo con cuidado: un punto imposible de cumplir hace que el tester escriba un test imposible.
   - En el issue, desmarca los CA que toca.
   - Lánzala como cualquier otra tarea.
   - Lo que no toma, si vale la pena, va como issue de seguimiento (paso 5).
3. En `metricas.md`, completa la tabla de auditorías (cuántos hallazgos hubo y cuántos tomó el usuario) y lo que sepas del consumo. El porcentaje de cuota y el tiempo los completa el usuario.
4. **Push y PR**, sin preguntar: `git push -u origin <rama>` y `gh pr create` con el título como un commit y el cuerpo de `docs/git.md`, con `Closes #N`. Espera el CI con `gh pr checks <N> --watch`. Si falla, detente y avisa.
5. Dile al usuario que el PR está listo para revisar. El merge es suyo; hazlo solo si te lo pide (`gh pr merge <N> --merge`, y después la limpieza local de `docs/git.md`). Si quedaron límites conocidos o bugs anotados en `metricas.md`, propónle la lista de issues de seguimiento y crea los que elija.

## Una tarea

Esta sección la sigue el worker de una tarea. Recibes `Feature` y `Tarea` (y, si hubo, `Decisión del usuario`). La rama y el issue están en las líneas `Rama:` e `Issue:` de `specs/<feature>/tasks.md`. Haz solo esa tarea; al terminar, responde con `worker_done` y el contrato de `AGENTS.md`:

- `estado: hecho` si quedó aprobada y commiteada. En `motivo`, el hash del commit y lo que haya que anotar.
- `estado: rechazado` si te detuviste. En `motivo`, la decisión que necesitas del usuario, en máximo 3 líneas.

Para los comandos de Orca, carga primero la skill `orchestration`: eres un worker, y además coordinas al implementador.

1. **Tester.** Lanza el subagente `tester` con: `tarea Tn de specs/<feature>/tasks.md`. Si devuelve `rechazado`, la spec no alcanza: detente.
2. **Implementador.** Ver "Implementador en agy" y "Implementador en Codex", abajo. Si devuelve `rechazado`, mira el porqué:
   - Si dice que un test está mal y señala uno concreto (archivo, línea y por qué), retoma al mismo tester con ese motivo para que lo arregle sin cambiar lo que comprueba el criterio. Después vuelve al implementador, con un agy nuevo. No cuenta como rechazo.
   - Si el tester no está de acuerdo, o la causa es la spec (falta algo o pide algo imposible), detente.
3. **Evaluador.** Lanza el subagente `evaluador` con: `tarea Tn de specs/<feature>/tasks.md`.
4. **Resultado.**
   - `aprobado`:
     - Marca la tarea `[x]` en `tasks.md` y completa su fila en `metricas.md`: implementador, rechazos, escalamiento y notas.
     - Commitea todo con `git add -A` y `git commit -m "feat(<alcance>): Tn <descripción> [CA-n]"`, o `fix`/`test`/`chore` según la tarea, sin `Co-Authored-By`.
     - Marca en el issue los criterios que ya se cumplen: los que cubre esta tarea y ninguna tarea sin marcar. Baja el cuerpo con `gh issue view <N> --json body --jq .body` a un archivo, cambia esas casillas a `- [x]` y súbelo con `gh issue edit <N> --body-file <archivo>`.
   - `rechazado` por el código: vuelve al paso 2 con el motivo. Primer rechazo: reintento con el mismo modelo. Segundo rechazo: escala a Carbon. Si Carbon también es rechazado, detente. Nunca más intentos que esos: los bucles son lo que más cuota gasta.
   - `rechazado` porque un test está mal (no el código): retoma al tester como en el paso 2, y después vuelve a lanzar al evaluador. Al implementador vuelve solo si el código también tiene que cambiar. No cuenta como rechazo.

### Implementador en agy

El agente `implementador` de Antigravity (`.agents/agents/implementador.md`), como worker de Orca. Si la tarea dice `implementador: astra` y es su primer o segundo intento, usa en cambio Codex (ver "Implementador en Codex"); el escalamiento a Carbon es igual para los dos.

- Modelo `gemini-4-neon-high` (Neon con esfuerzo high: xhigh no agrega calidad en tareas chicas y alarga el trabajo). Usa `gemini-4-carbon-high` si la tarea dice `complejidad: alta` o si es el segundo intento después de un rechazo.
- Escribe el pedido en `.sdd/pedido.md` (está en `.gitignore`). Siempre con la misma forma, para que el caché sirva; solo cambian estas líneas:
  ```
  Tarea: Tn de specs/<feature>/tasks.md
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
  Si `wait` devuelve `blockedReason: agent-trust-workspace`, la ruta de `.sdd/agy-settings.json` no coincide con la del worktree. No contestes el diálogo ni cierres la pestaña (cerrarla con el diálogo abierto deja la carpeta como de confianza): detente y pide en el `motivo` que el usuario lo confirme en esa pestaña.
- Dale el pedido y termina tu turno; Orca te despierta cuando el implementador termina:
  ```
  orca orchestration worker-start --environment local --terminal <handle> --spec-file .sdd/pedido.md
  ```
- Cuando termine, cierra su terminal: Orca no la cierra porque no la creó él. Así cada intento arranca con un agy nuevo.
  ```
  orca terminal close --terminal <handle> --tab
  ```

### Implementador en Codex (a prueba)

Para las tareas con `implementador: astra`: GPT-6.3 Astra en Codex, con el mismo rol que el de agy. Codex lee `AGENTS.md`, las skills de `.agents/skills/` y sus MCPs de `.codex/config.toml` (Context7; ahí también queda apagado Engram).

- El pedido, en `.sdd/pedido.md`, lleva una línea más al principio, porque Codex no tiene agentes propios como agy:
  ```
  Rol: sigue .agents/agents/implementador.md (el cuerpo; el frontmatter es la configuración de agy).
  Tarea: Tn de specs/<feature>/tasks.md
  Tests: <los archivos que devolvió el tester>
  Rechazo anterior: <motivo del evaluador, o "ninguno">
  ```
- Abre la terminal tú, como con agy. Va sin sandbox ni permisos, igual que agy: dentro del sandbox de Windows los e2e tardan 20 veces más. Los `.env` quedan protegidos por la regla de `AGENTS.md`, como en agy.
  ```
  orca terminal create --worktree current --title implementador-Tn --command "codex -m gpt-6.3-astra -c model_reasoning_effort=high --dangerously-bypass-approvals-and-sandbox" --json
  orca terminal wait --terminal <handle> --for tui-idle --timeout-ms 60000 --json
  ```
  Si `wait` devuelve un bloqueo (un aviso o el diálogo de confianza de Codex), no lo contestes: detente y pide en el `motivo` que el usuario lo resuelva en esa pestaña.
- Después, igual que con agy: `worker-start --terminal`, y al terminar, `orca terminal close`.
