---
name: flujo-sdd
description: Orquesta las tareas de una feature con la spec ya aprobada (specs/NNN-<feature>/tasks.md) - tester, implementador y evaluador por tarea, con máximo 2 rechazos. Se invoca a mano, por ejemplo "/flujo-sdd 001-pregunta".
disable-model-invocation: true
argument-hint: <NNN-feature>
---

# Flujo SDD: orquestador

Coordinas; no escribes código, tests ni specs. A los agentes les pasas rutas, nunca contenido. Lo que te devuelven es el contrato de `AGENTS.md` (`estado`, `motivo`, `archivos`): no pidas más que eso.

Feature: `specs/$ARGUMENTS/`.

## Antes de empezar

1. Que existan `requirements.md`, `design.md` y `tasks.md`, y que el usuario haya aprobado la spec y el diseño. Si no lo sabes, pregúntale.
2. La rama de la feature (`docs/git.md`), con el árbol de trabajo limpio:
   - Si ya existe `feat/$ARGUMENTS`, cámbiate a ella y sigue con la primera tarea sin marcar.
   - Si no existe, lo normal es que lo único sin commitear sea la spec que dejó el planificador. Desde `main` al día (`git switch main` y `git pull --ff-only`), crea la rama con `git switch -c feat/$ARGUMENTS` (la spec viaja con el cambio de rama) y commitéala: `git add specs/$ARGUMENTS` y `git commit -m "docs($ARGUMENTS): add the spec"`.
   - Si hay cambios sin commitear fuera de `specs/$ARGUMENTS/`, detente y pregunta al usuario.
3. Que `pnpm lint`, `pnpm typecheck` y `pnpm test` pasen antes de tocar nada.
4. Para los comandos de Orca, carga primero la skill `orchestration` y síguela.

## Por cada tarea sin marcar de `tasks.md`, en orden

1. **Tester.** Lanza el subagente `tester` con: `tarea Tn de specs/$ARGUMENTS/tasks.md`. Si devuelve `rechazado`, la spec no alcanza: detente y avisa al usuario.
2. **Implementador.** Un worker de Orca con Antigravity:
   - Modelo `gemini-4-neon-high`. Usa `gemini-4-carbon-high` si la tarea dice `complejidad: alta` o si es el segundo intento después de un rechazo (ver paso 4).
   - Escribe el pedido en `.sdd/pedido.md` (está en `.gitignore`). Siempre con la misma forma, para que el caché sirva; solo cambian las últimas líneas:
     ```
     Usa la skill implementador.
     Tarea: Tn de specs/$ARGUMENTS/tasks.md
     Tests: <los archivos que devolvió el tester>
     Rechazo anterior: <motivo del evaluador, o "ninguno">
     ```
   - Arráncalo y termina tu turno; Orca te despierta cuando el worker termina:
     ```
     orca orchestration worker-start --environment local --worktree current --agent antigravity --model <modelo> --spec-file .sdd/pedido.md
     ```
   - Si devuelve `rechazado` (por ejemplo, cree que un test está mal), detente y avisa al usuario.
3. **Evaluador.** Lanza el subagente `evaluador` con: `tarea Tn de specs/$ARGUMENTS/tasks.md`.
4. **Resultado.**
   - `aprobado`: marca la tarea `[x]` en `tasks.md` y commitea todo con `git add -A` y `git commit -m "feat($ARGUMENTS): Tn <descripción> [CA-n]"` (o `fix`/`test`/`chore` según la tarea; sin `Co-Authored-By`). Sigue con la próxima tarea.
   - `rechazado`: vuelve al paso 2 con el motivo. Primer rechazo: reintento con el mismo modelo. Segundo rechazo: escala a Carbon. Si Carbon también es rechazado, detente y pregunta al usuario. Nunca más intentos que esos: los bucles son lo que más cuota gasta.

## Al terminar la feature

1. Corre `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.
2. En `metricas.md`, anota los rechazos y escalamientos de cada tarea. El consumo (`/usage`) y el tiempo los completa el usuario.
3. Dile al usuario que la rama está lista para revisar. El `git push` y el PR (`gh pr create`) los hace él.
