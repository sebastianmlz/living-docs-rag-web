# Tareas: Versión de la API en el pie

- [x] T1: Mostrar en el pie la versión de la API (o `API: no disponible`) a partir de `GET /health`, según `design.md`.
  - cubre: CA-1, CA-2
  - archivos: `src/lib/api/health.ts` (nuevo), `src/components/api-version.tsx` (nuevo), `src/app/layout.tsx`; test del tester: `e2e/api-version.spec.ts` (nuevo)
  - complejidad: baja
