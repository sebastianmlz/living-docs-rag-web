# Métricas: Fuentes al final y ejemplos instantáneos

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | | | | |
| T2 | | | | |
| T3 | | | | |
| T4 | | | | |
| T5 | | | | |
| T6 | | | | |
| T7 | | | | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 6 | Descartados: 7 (sin tiempo máximo para cargar el JSON) y 8 (prueba de integración de la CLI) |
| Spec (ronda 2) | — | — | No se corrió: el usuario pidió saltarla tras corregir la spec |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
