# Métricas: Copiar y compartir una respuesta

<!-- Se completa al cerrar la feature. La completa el orquestador, con los datos de las sesiones, los commits y los PRs. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy Neon medium | 0 (1 rechazo del evaluador por un test débil, no cuenta) | no | El tester borró answer-markdown.ts al probar mutaciones y hubo que reescribirlo; un e2e falló una vez y pasó al repetir (349 de 349) |
| T2 | agy Neon medium | 0 | no | Dos e2e fallaron una vez por carga (stop.spec.ts:404 y wake.spec.ts:334) y pasaron al repetirlos; al primer intento se lanzó un worker con el pedido viejo de la T1 y se detuvo antes de que tocara nada |
| T3 | | | | |

## El tester (issue #90)

<!-- Esta feature mide si el tester tarda menos desde que corre pocos e2e en rojo. Para comparar: en la T2 de la 010 tardó 22 de los 36 minutos de la tarea. -->

| Tarea | Minutos del tester | Minutos de la tarea | Tests mal escritos que aparecieron con el código |
| --- | --- | --- | --- |
| T1 | 3 (y 2 más al reforzar un test) | 40 (10:40 a 11:05) | 1 (el de escape, pasaba sin escapar nada) |
| T2 | 4 (11:03 a 11:07) | 15 aprox. (11:03 a 11:20) | 0 |
| T3 | | | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T2 | `CopyActions` no lleva `key={state.id}`: al pasar de una respuesta completa a otra en menos de 2 s (entre dos entradas del historial) el botón puede seguir diciendo "Copiado"; lo puede cerrar la T3 | |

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
