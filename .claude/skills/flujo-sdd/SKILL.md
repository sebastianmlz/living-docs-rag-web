---
name: flujo-sdd
description: Orquesta las tareas de una feature con la spec ya aprobada (specs/NNN-<feature>/tasks.md) - auditoría de la spec, un worker de Orca por tarea (tester, implementador, checks y evaluador, con máximo 2 rechazos), auditoría de la rama y PR. Se invoca a mano, por ejemplo "/flujo-sdd 001-pregunta".
disable-model-invocation: true
argument-hint: <NNN-feature> [#issue]
---

# Flujo SDD: orquestador

Coordinas; no escribes código, tests ni specs. A los agentes les pasas rutas, nunca contenido. Lo que te devuelven es el contrato de `AGENTS.md` (`estado`, `motivo`, `archivos`): no pidas más que eso.

Feature: `specs/<NNN-feature>/`, la carpeta del primer argumento (`$ARGUMENTS`). Si hay un segundo, `#N`, es un arreglo de seguimiento: sigue "Arreglo de seguimiento", más abajo.

Hay dos niveles, para que ninguna sesión crezca de más (cada llamada reenvía todo el historial):

- **La sesión principal** (esta) arranca la feature y la cierra. Entre medio solo lanza **un worker de Orca por tarea** y lee su contrato de tres líneas.
- **El worker de cada tarea** arranca limpio, hace tester → implementador → checks → evaluador → commit, y termina. Sigue la sección "Una tarea", más abajo.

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
   Feature: <NNN-feature>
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

### Arreglo de seguimiento: `/flujo-sdd NNN-<feature> #N`

Para un issue de seguimiento de una feature ya mergeada, cuando el arreglo cabe en los criterios de su spec. No hay planificador ni auditorías: revisan el evaluador, en la tarea, y la CI, en el PR. Reemplaza "Antes de empezar" y "Al terminar la feature":

1. `main` al día (`git switch main` y `git pull --ff-only`) y una rama propia (`docs/git.md`): `fix/<tema en inglés>`, o `chore/<tema>` si la tarea es solo de tests.
2. Agrega al final del `tasks.md` de la feature la tarea siguiente, con el formato de siempre y una línea `issue: #N`. Sus puntos salen del issue y del hallazgo que lo originó (en `.sdd/auditoria-rama*.md`), cada uno como algo que se pueda probar. Si la tarea solo agrega o refuerza tests, lleva `implementador: ninguno`. Si el arreglo no cabe en ningún criterio de la spec, detente: es una feature nueva y va con el planificador.
3. Muéstrale la tarea al usuario y espera su ok: es la spec de este arreglo. Después, commitéala: `docs(<alcance>): add Tn for #N`.
4. Lanza el worker como en "Las tareas", con una línea más en el pedido: `Issue: #N`.
5. Cuando vuelva `hecho`: push, PR con `Closes #N` y el CI, como en "Al terminar la feature" (paso 3). Sin auditoría de la rama: la fila de la tarea y sus observaciones quedan en el `metricas.md` de la feature.

### Al terminar la feature

Los checks no se repiten acá: el worker de la última tarea corrió la suite completa sobre este mismo código, y el CI la corre otra vez en el PR.

1. **Auditoría de la rama**, en segundo plano:
   ```
   codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s read-only -o .sdd/auditoria-rama.md "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: rama <rama>"
   ```
   Si la feature pide la auditoría doble, o Codex no está disponible, lánzala también (o en su lugar) con Sonnet en agy, como worker de Orca:
   ```
   orca orchestration worker-start --environment local --worktree current --agent antigravity --model claude-sonnet-5-5-medium --task-title "<feature> auditoría de la rama" --spec "Lee primero tu rol en .codex/roles/auditor.md y síguelo. Pedido: rama <rama>. Responde con worker_done y el informe como cuerpo."
   ```
   El hook del repo lo deja en solo lectura (sin escribir ni editar archivos, y solo comandos de lectura), porque el pedido nombra el rol del auditor. Cuando Orca te despierte, guarda su informe tal cual en `.sdd/auditoria-rama-sonnet.md`. No uses `agy -p`: sin una persona que apruebe, agy corta la corrida al primer permiso que no tiene.

   Muéstrale al usuario los informes tal cual, más la tabla Observaciones del evaluador de `metricas.md`, y pregúntale qué hallazgos y observaciones toma. Si hay dos informes, marca los hallazgos que se repiten, también con una observación. No corrijas nada por tu cuenta. Si toma alguno:
   - Agrega a `tasks.md` una tarea nueva, "Arreglos de la auditoría de la rama", con cada hallazgo u observación tomados como un punto que se pueda probar, y los CA que toca en `cubre:`. Los arreglos chicos van juntos en una o dos tareas, no una por hallazgo: cada tarea paga su propio tester, checks y evaluador. Escríbelo con cuidado: un punto imposible de cumplir hace que el tester escriba un test imposible. Si un arreglo es grande, o los puntos se cruzan entre sí, pártelos en tareas chicas en vez de marcarla `complejidad: alta`: la complejidad no cambia el modelo, y una sola corrida de Carbon cuesta más que varias de Neon.
   - En el issue, desmarca los CA que toca.
   - Lánzala como cualquier otra tarea.
   - Lo que no toma, si vale la pena, va como issue de seguimiento (paso 4).
2. En `metricas.md`, completa la tabla de auditorías (cuántos hallazgos hubo y cuántos tomó el usuario), la columna "¿Se tomó?" de las observaciones del evaluador y el consumo. El porcentaje de cuota de cada agente (Claude, Codex, Antigravity) está en `%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca: anota el de antes de la primera tarea y el de ahora. Los tokens de Codex están en sus `~/.codex/sessions/<fecha>/rollout-*.jsonl` (el último `token_count`). El tiempo total va del primer mensaje al planificador al merge del PR (o a este paso, si todavía no se mergeó), sin las pausas largas y con su desglose (spec, tareas, auditoría, arreglos y cierre): las horas están en los `timestamp` de las sesiones (`~/.claude/projects/<proyecto>/*.jsonl`) y en `git log`. Los bugs encontrados después de aprobar son los de comportamiento que halló la auditoría de la rama, más los que aparezcan después.
3. **Push y PR**, sin preguntar: `git push -u origin <rama>` y `gh pr create` con el título como un commit y el cuerpo de `docs/git.md`, con `Closes #N`. Espera el CI con `gh pr checks <N> --watch`. Si falla, detente y avisa.
4. Dile al usuario que el PR está listo para revisar. El merge es suyo; hazlo solo si te lo pide (`gh pr merge <N> --merge`, y después la limpieza local de `docs/git.md`). Si quedaron límites conocidos o bugs anotados en `metricas.md`, propónle la lista de issues de seguimiento y crea los que elija.

## Una tarea

Esta sección la sigue el worker de una tarea. Recibes `Feature` y `Tarea` (y, si hubo, `Decisión del usuario`). La rama y el issue están en las líneas `Rama:` e `Issue:` de `specs/<feature>/tasks.md`, salvo que el pedido traiga `Issue:`: es un arreglo de seguimiento, la rama es la actual y no hay casillas que marcar, porque el PR cierra el issue. Haz solo esa tarea; al terminar, responde con `worker_done` y el contrato de `AGENTS.md`:

- `estado: hecho` si quedó aprobada y commiteada. En `motivo`, el hash del commit y lo que haya que anotar.
- `estado: rechazado` si te detuviste. En `motivo`, la decisión que necesitas del usuario, en máximo 3 líneas.

Para los comandos de Orca, carga primero la skill `orchestration`: eres un worker, y además coordinas al implementador.

1. **Tester.** Lanza el subagente `tester` con: `tarea Tn de specs/<feature>/tasks.md`. Si devuelve `rechazado`, la spec no alcanza: detente. Si la tarea dice `implementador: ninguno`, salta el paso 2 y sigue con los checks.
2. **Implementador.** Ver "Implementador en agy" y "Implementador en Codex", abajo: los dos son un worker de Orca propio. Si devuelve `rechazado`, mira el porqué:
   - Si dice que un test está mal y señala uno concreto (archivo, línea y por qué), retoma al mismo tester con ese motivo para que lo arregle sin cambiar lo que comprueba el criterio. Después vuelve al implementador, con un worker nuevo. No cuenta como rechazo.
   - Si el tester no está de acuerdo, o la causa es la spec (falta algo o pide algo imposible), detente.
3. **Checks.** Corre `pnpm lint`, `pnpm typecheck`, `pnpm test --reporter=dot` y `pnpm test:e2e`. Es la única vez que corre la suite e2e completa en cada vuelta: el implementador corre solo la de sus archivos. Antes del e2e, cierra lo que escuche en el puerto 3100: un evaluador anterior pudo dejar su servidor abierto. Si algo falla, es un rechazo del código y cuenta como tal (paso 5): vuelve al paso 2 con las líneas del fallo como motivo, sin lanzar al evaluador. La revisión de una persona, o de un agente, empieza con los checks en verde.
4. **Evaluador.** Lanza el subagente `evaluador` con: `tarea Tn de specs/<feature>/tasks.md. Checks en verde: lint, typecheck, test y test:e2e.`
5. **Resultado.**
   - `aprobado`:
     - Marca la tarea `[x]` en `tasks.md` y completa su fila en `metricas.md`: implementador, rechazos, escalamiento y notas. Si trae `observaciones` (distintas de `ninguna`), anota cada una en la tabla Observaciones del evaluador de `metricas.md`.
     - Commitea todo con `git add -A` y `git commit -m "feat(<alcance>): Tn <descripción> [CA-n]"`, o `fix`/`test`/`chore` según la tarea, sin `Co-Authored-By`. `<alcance>` es la rama de `Rama:` sin `feat/`, número incluido: con `feat/005-response-states`, `feat(005-response-states): ...`.
     - Marca en el issue los criterios que ya se cumplen: los que cubre esta tarea y ninguna tarea sin marcar. Baja el cuerpo con `gh issue view <N> --json body --jq .body` a un archivo, cambia esas casillas a `- [x]` y súbelo con `gh issue edit <N> --body-file <archivo>`.
   - `rechazado` por el código: vuelve al paso 2 con el motivo. Primer rechazo: reintento con más esfuerzo (Neon high; Astra repite igual). Segundo rechazo: escala a Carbon. Si Carbon también es rechazado, detente. Nunca más intentos que esos: los bucles son lo que más cuota gasta.
   - `rechazado` porque un test está mal o es débil (no el código): retoma al tester como en el paso 2, y después vuelve a los checks y al evaluador. Al implementador vuelve solo si el código también tiene que cambiar. No cuenta como rechazo.

### Implementador en agy

El implementador de Antigravity, como worker de Orca propio, igual que Codex. Si la tarea dice `implementador: astra` y es su primer o segundo intento, usa en cambio Codex (ver "Implementador en Codex"); el escalamiento a Carbon es igual para los dos.

- El modelo depende del intento, no de la `complejidad` de la tarea:
  - Primer intento: `gemini-4-neon-medium`. La tarea llega chica y explicada, con sus tests escritos.
  - Después de un rechazo: `gemini-4-neon-high`.
  - Después de dos: `gemini-4-carbon-high`.

  Un test en disputa no es un rechazo: el worker nuevo usa el mismo modelo que el anterior. Carbon gasta unas 4 a 5 veces más cuota por token que Neon: en la 006, una sola corrida se llevó 36 puntos de la ventana de 5 h, más que las seis de Neon juntas.
- Escribe el pedido en `.sdd/pedido.md` (está en `.gitignore`). Siempre con la misma forma, para que el caché sirva; solo cambian las tres últimas líneas:
  ```
  Rol: sigue .agents/agents/implementador.md (el cuerpo; el frontmatter es la configuración de agy).
  Tarea: Tn de specs/<feature>/tasks.md
  Tests: <los archivos que devolvió el tester>
  Rechazo anterior: <motivo del evaluador, o "ninguno">
  ```
- Lánzalo y termina tu turno; Orca te despierta con su `worker_done`:
  ```
  orca orchestration worker-start --environment local --worktree current --agent antigravity --model <modelo> --task-title "<feature> Tn implementador" --spec-file .sdd/pedido.md
  ```
  Cada intento es un worker nuevo, así que arranca sin historial. No uses `--terminal` ni `orca terminal send`: Orca no los deja usar desde un worker.
- Orca corre agy como `agy acp`, sin `--agent` ni `--settings`. Por eso el rol va en la línea `Rol:`, y lo que el frontmatter del agente aseguraba lo fuerza el hook del repo (`.agents/hooks.json`): ningún agente toca los `.env*`, y el pedido que nombra el rol del implementador solo puede usar las herramientas de su frontmatter y Context7.

### Implementador en Codex (a prueba)

Para las tareas con `implementador: astra`: GPT-6.3 Astra en Codex, con el mismo pedido que agy (`.sdd/pedido.md`, con la línea `Rol:`). Codex lee `AGENTS.md`, las skills de `.agents/skills/` y sus MCPs de `.codex/config.toml` (Context7; ahí también queda apagado Engram).

```
orca orchestration worker-start --environment local --worktree current --agent codex --model gpt-6.3-astra --effort high --task-title "<feature> Tn implementador" --spec-file .sdd/pedido.md
```

Orca corre Codex como `codex app-server`, con el acceso que diga su ajuste de permisos para agentes nuevos (hoy `full-access`: sin sandbox, como hace falta para que los e2e no tarden 20 veces más). Para comprobarlo, el último `~/.codex/sessions/<fecha>/rollout-*.jsonl` dice `sandbox_policy` y `approval_policy`. Los `.env` quedan protegidos por la regla de `AGENTS.md`.
