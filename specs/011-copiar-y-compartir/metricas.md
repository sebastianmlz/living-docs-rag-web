# Métricas: Copiar y compartir una respuesta

<!-- Se completa al cerrar la feature. La completa el orquestador, con los datos de las sesiones, los commits y los PRs. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | | | | |
| T2 | | | | |
| T3 | | | | |

## El tester (issue #90)

<!-- Esta feature mide si el tester tarda menos desde que corre pocos e2e en rojo. Para comparar: en la T2 de la 010 tardó 22 de los 36 minutos de la tarea. -->

| Tarea | Minutos del tester | Minutos de la tarea | Tests mal escritos que aparecieron con el código |
| --- | --- | --- | --- |
| T1 | | | |
| T2 | | | |
| T3 | | | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 8 | 2 altas y 6 medias. Dos con ajuste: el 1 queda como excepción escrita (si falla el cálculo de citas se copian todas las fuentes) y del 3 se toma solo el título, no las URLs |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
