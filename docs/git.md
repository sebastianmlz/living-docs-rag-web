# Issues, ramas, commits y PRs

Modelo: GitHub Flow. `main` está siempre verde y lista para desplegar, y todo cambio entra por una rama de vida corta y un PR (lo exige el ruleset de `main`, también para los docs). No hay `develop` ni ramas de larga vida: con una sola persona y deploy continuo (Vercel desplegará cada merge a `main`), solo agregarían merges y conflictos.

## Qué rama para qué

| Rama | Cuándo | Ejemplo | La crea | Su issue |
| --- | --- | --- | --- | --- |
| `feat/NNN-<feature>` | Una feature con spec (flujo SDD completo) | `feat/001-api-version` | El orquestador, con `/flujo-sdd` | Feature |
| `fix/<tema>` | Arreglar algo que ya está en `main` | `fix/stream-cut-on-429` | Tú | Bug |
| `docs/<tema>` | Solo documentación: README, `docs/`, y `AGENTS.md` entre features | `docs/readme-screenshots` | Tú | Task + `documentation` |
| `chore/<tema>` | Lo que no cambia lo que ve el usuario: herramientas, agentes, skills, CI, dependencias a mano | `chore/finish-base-setup` | Tú | Task |
| `release/<x.y.z>` | Subir la versión y el CHANGELOG antes de etiquetar | `release/1.0.0` | Tú | Task |
| `dependabot/…` | Actualizaciones automáticas | | Dependabot | Ninguno |

El prefijo de la rama es el tipo del commit principal, y el título del PR usa la misma forma: `feat(001-api-version): show the API version in the footer`. Los demás tipos de commit (`test`, `refactor`, `ci`, `build`) no llevan prefijo de rama propio: van dentro de la rama de lo que estés haciendo, o en una `chore/` si van solos. Los nombres de rama van en inglés y en minúsculas con guiones, como los commits; también los de las features, aunque la carpeta de la spec esté en español (`specs/004-fuentes-y-citas/` va en `feat/004-sources-and-citations`, y ese es el alcance de sus commits).

## Issues

Todo trabajo empieza con un issue y termina en un PR que lo cierra: así el historial muestra issue → rama → PR → merge. El issue se abre antes de la rama, en inglés como los PRs.

- **Tipo:** dice qué clase de trabajo es (columna "Su issue" de la tabla de arriba): Feature, Bug o Task. Las etiquetas solo agregan lo que el tipo no dice: `documentation` en una Task de solo documentación. `enhancement` y `bug` no se usan, porque las reemplaza el tipo; `dependencies` es de Dependabot.
- **Milestone:** los Features y Bugs van al de la próxima versión (hoy `1.0.0 (MVP)`), que muestra cuánto falta para ella.
- **Sub-issues:** solo cuando una idea se parte en varias features (el planificador lo propone si `requirements.md` pasa de una página): la idea es el issue padre y cada feature, un sub-issue. No uno por tarea: eso ya lo lleva `tasks.md`.
- **Seguimiento:** los límites conocidos de un PR y los bugs que aparecen después de aprobar se vuelven issues propios, para que no se pierdan.
- **Features:** el issue lo abre el orquestador al arrancar `/flujo-sdd` y anota su número en `tasks.md`. El cuerpo tiene dos partes fijas: la ruta de la spec y los criterios de aceptación como checklist (`- [ ] CA-n: ...`), uno por criterio, sin relleno. El párrafo de arriba se escribe para cada feature: por qué va ahora, qué se decidió al planificarla y qué deja para después. No copia el objetivo de `requirements.md`: si no, todos los issues dicen lo mismo con otras palabras.
- **Avance:** cada vez que se aprueba una tarea, el orquestador marca en el issue los criterios que ya se cumplen. Un criterio que cubren varias tareas se marca con la última. Así la lista de issues muestra cuánto falta ("4 of 9"), y un issue cerrado nunca queda con casillas vacías.
- **Bugs que reporta otra persona:** llegan por el formulario `.github/ISSUE_TEMPLATE/bug.yml`, que ya pone el tipo Bug.
- **Cierre:** el cuerpo del PR lleva `Closes #N`. Al mergear, GitHub cierra el issue y los deja enlazados.

## Cuántas ramas

Las mínimas: una por trabajo en curso, y en curso hay poco.

- Una feature a la vez (el flujo SDD es secuencial): una sola `feat/` abierta.
- Un `fix/` urgente puede convivir con ella. Sale de `main`, no de la feature.
- Una rama vive días, no semanas. Si pasa de una semana, la feature era demasiado grande: pártela.
- Al mergear, GitHub borra la rama. En tu compu: `git switch main`, `git pull` y `git fetch --prune`; después `git branch -d <rama>`.

## Casos que confunden

- **Un bug en medio de una feature.** Si está en el código de la feature (todavía sin mergear), se arregla dentro de ella: es parte de la tarea o una tarea nueva en `tasks.md`. Si está en `main` y no tiene que ver, va en un `fix/` aparte. Un PR, un propósito.
- **Un fix chico** no necesita el flujo SDD (`docs/sdd.md`): va directo con Claude Code, pero igual por rama y PR, y con un test que lo cubra.
- **Cambiar la spec a mitad de feature:** en la misma rama, como `docs(NNN-<feature>): ...`. `AGENTS.md` y `CLAUDE.md` no se tocan a mitad de feature; eso va después, en una `docs/` o `chore/`.
- **`main` avanzó mientras trabajabas:** antes de abrir el PR, `git rebase main` en tu rama. Con el PR ya abierto, `git merge main` (o el botón "Update branch") para no reescribir lo que ya revisaste.

## Commits

En inglés, con Conventional Commits: `tipo(alcance): descripción`. En una feature, uno por tarea: `feat(001-api-version): T2 show the version in the footer [CA-1]`. Sin `Co-Authored-By` de ningún agente (`.claude/settings.json` ya lo desactiva en Claude Code).

## PRs

1. `git push -u origin <rama>` y `gh pr create`. En una feature los hace el orquestador al terminar (`docs/sdd.md`, Quién decide qué).
2. Título con la forma de un commit. Cuerpo: qué y por qué, link a la spec, criterios de aceptación cubiertos, cómo se probó y `Closes #N` con su issue.
3. El CI (`check` y `e2e`) tiene que pasar: el ruleset no deja mergear sin eso. Si el PR toca solo documentación (`.md` o `docs/`), los dos se saltan y GitHub los cuenta como aprobados.
4. Revisas el diff tú. Si no lo podrías explicar en una entrevista, no lo mergees.
5. Mergea con **Create a merge commit**: los commits de cada tarea quedan en `main`, agrupados bajo el merge del PR, igual que en el backend. Squash está desactivado porque juntaría todas las tareas en un solo commit.

## Versiones

Semver, en `0.x` hasta el MVP. Cuando un conjunto de features merece versión (el MVP será `1.0.0`), una rama `release/x.y.z` sube la versión en `package.json` y anota los cambios en `CHANGELOG.md` (se crea en la primera release). Tras mergearla, se etiqueta `main`: `gh release create vx.y.z --target main --generate-notes`.
