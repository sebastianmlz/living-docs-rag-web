# Ramas, commits y PRs

Modelo: GitHub Flow. `main` está siempre verde y lista para desplegar, y todo cambio entra por una rama de vida corta y un PR (lo exige el ruleset de `main`, también para los docs). No hay `develop` ni ramas de larga vida: con una sola persona y deploy continuo (Vercel desplegará cada merge a `main`), solo agregarían merges y conflictos.

## Qué rama para qué

| Rama | Cuándo | Ejemplo | La crea |
| --- | --- | --- | --- |
| `feat/NNN-<feature>` | Una feature con spec (flujo SDD completo) | `feat/001-api-version` | El orquestador, con `/flujo-sdd` |
| `fix/<tema>` | Arreglar algo que ya está en `main` | `fix/stream-cut-on-429` | Tú |
| `docs/<tema>` | Solo documentación: README, `docs/`, y `AGENTS.md` entre features | `docs/readme-screenshots` | Tú |
| `chore/<tema>` | Lo que no cambia lo que ve el usuario: herramientas, agentes, skills, CI, dependencias a mano | `chore/finish-base-setup` | Tú |
| `release/<x.y.z>` | Subir la versión y el CHANGELOG antes de etiquetar | `release/1.0.0` | Tú |
| `dependabot/…` | Actualizaciones automáticas | | Dependabot |

El prefijo de la rama es el tipo del commit principal, y el título del PR usa la misma forma: `feat(001-api-version): show the API version in the footer`. Los demás tipos de commit (`test`, `refactor`, `ci`, `build`) no llevan prefijo de rama propio: van dentro de la rama de lo que estés haciendo, o en una `chore/` si van solos. Los nombres de rama van en inglés y en minúsculas con guiones, como los commits.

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

1. `git push -u origin <rama>` y `gh pr create`.
2. Título con la forma de un commit. Cuerpo: qué y por qué, link a la spec, criterios de aceptación cubiertos y cómo se probó.
3. El CI (`check` y `e2e`) tiene que pasar: el ruleset no deja mergear sin eso.
4. Revisas el diff tú. Si no lo podrías explicar en una entrevista, no lo mergees.
5. Mergea con **Create a merge commit**: los commits de cada tarea quedan en `main`, agrupados bajo el merge del PR, igual que en el backend. Squash está desactivado porque juntaría todas las tareas en un solo commit.

## Versiones

Semver, en `0.x` hasta el MVP. Cuando un conjunto de features merece versión (el MVP será `1.0.0`), una rama `release/x.y.z` sube la versión en `package.json` y anota los cambios en `CHANGELOG.md` (se crea en la primera release). Tras mergearla, se etiqueta `main`: `gh release create vx.y.z --target main --generate-notes`.
