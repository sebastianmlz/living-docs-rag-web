# Métricas: Fuentes y citas

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. En la 004, Astra (xhigh) implementa todas las tareas menos T5, que queda en Neon para comparar. T3 es alta: si la rechazan dos veces, escala a Carbon. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | Astra xhigh | 0 | No | |
| T2 | Astra xhigh | 0 | No | el evaluador rechazó una vez por un test del tester que fallaba a veces (toast cargado después del teardown de jsdom); lo arregló el tester, no cuenta como rechazo del implementador |
| T3 | Astra xhigh | 0 | No | complejidad alta. Fuera del contrato, `rehype-word-fade.ts` agrupa las citas contiguas en un span inline-flex; se aceptó, pero no tiene test |
| T4 | Astra xhigh | 0 | No | |
| T5 | Neon xhigh | 0 | No | el evaluador guardó la memoria 167 en Engram, que repite en parte la 153, y quedó un conflicto pendiente porque no tiene `mem_judge` |
| T6 | Astra xhigh | 0 | No | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec | 10 | 10 | 1.ª ronda: 4 altas, 5 medias, 1 baja; se corrigen en el planificador y se vuelve a auditar |
| Spec | 9 | 5 | 2.ª ronda: 4 altas, 4 medias, 1 baja; toma 1, 2, 3, 4 y 8 |
| Spec | 9 | 0 | 3.ª ronda: 4 altas, 4 medias, 1 baja; 3 repetían descartados de la 2.ª (5, 6 y 9) |
| Rama | | | |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity, `/usage` en Codex):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
- Astra frente a Neon (para decidir si se queda, como pide `docs/sdd.md`):
