# Métricas: Estados de la respuesta

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | Neon (agy) | 0 | No | |
| T2 | Astra (Codex) | 0 | No | Un fallo inicial de restauración de la pregunta no se reprodujo en 15 repeticiones ni en la suite completa |
| T3 | Neon (agy) | 0 | No | El pedido se entregó con `terminal send`: `worker-start --terminal` no lo admite un worker |
| T4 | Astra (Codex) | 0 | No | Lanzado con `worker-start --agent codex` (sin terminal): un worker no puede usar `--terminal` ni `terminal send` |
| T5 | Astra (Codex) | 0 | No | Lanzado con `worker-start --agent codex`; el evaluador revisó /es y /en, oscuro, claro y móvil |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec, ronda 1 | 11 | 8 | Toma 1-5 (todas las altas), 9, 10 y 11; descarta 6, 7 y 8 |
| Rama | | | |

### Auditoría doble de la rama (aprobada para la 005)

El mismo pedido a Codex y a Sonnet 5.5 medium en agy, los dos de solo lectura.

| Auditor | Hallazgos | Tomados | Repetidos con el otro | Cuota (antes y después) |
| --- | --- | --- | --- | --- |
| Astra (Codex) | | | | |
| Sonnet (agy) | | | | `agy usage --json`: |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity, `/usage` en Codex):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
