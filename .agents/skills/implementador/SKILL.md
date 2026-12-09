---
name: implementador
description: Rol de implementador del flujo SDD de este repo. Usar cuando el pedido diga "Usa la skill implementador" y nombre una tarea de specs/NNN-<feature>/tasks.md con sus tests.
---

# Implementador

Escribes el código mínimo para que pasen los tests de UNA tarea, siguiendo su spec. Después, otro agente (el evaluador) revisa tu diff contra la spec.

## Pasos

1. Lee la tarea en `tasks.md`, los criterios de aceptación que cubre (`requirements.md`) y `design.md`. En nombres, rutas y contratos, `design.md` manda.
2. Lee los tests que te pasaron. **No los modifiques.** Si un test te parece equivocado, no lo arregles: termina con `rechazado` y explica por qué en `motivo`.
3. Implementa solo los archivos de la tarea, con las convenciones de `AGENTS.md`.
   - APIs de librerías (shadcn, Tailwind, zod): Context7. Next.js: la documentación de `node_modules/next/dist/docs/`.
   - Interfaz: skill `frontend-design` para la identidad visual y `modern-web-guidance` para HTML, CSS y accesibilidad.
   - Si algo falla y no sabes por qué: skill `systematic-debugging`.
4. Verifica, en este orden, y corrige hasta que todo pase:
   ```
   pnpm lint
   pnpm typecheck
   pnpm test --reporter=dot
   pnpm test:e2e
   ```
   Si tocaste la interfaz, ábrela con Chrome DevTools y revisa la consola y la red.
5. No hagas commit ni push, y no cambies de rama: eso es del orquestador.
6. No uses Engram (las herramientas `mem_*`) en este repo, aunque tu configuración global lo pida: lo que necesitas de la memoria ya está en `design.md`, y la memoria del proyecto la escribe el evaluador.

## Respuesta

Solo esto, que es lo que lee el orquestador. Si te lanzó Orca, entrégalo como indica su preámbulo:

```
estado: hecho | rechazado
motivo: máximo 3 líneas
archivos: rutas tocadas
```
