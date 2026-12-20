# Métricas: Detener una respuesta

<!-- Se completa al cerrar la feature. La completa el orquestador, con los datos de las sesiones, los commits y los PRs. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Neon medium) | 0 | no | Primer intento aprobado |
| T2 | agy (Neon medium) | 0 | no | Primer intento aprobado; el primer arranque de agy falló (perdió sus modelos) y se reintentó |
| T3 | agy (Neon medium) | 0 | no | Primer intento aprobado |
| T4 | agy (Neon medium, luego Neon high) | 1 | no | Primer rechazo: `historyOpenRef` sin efecto real (Base UI corta la propagación del Escape); aprobado con Neon high |
| T5 | agy (Neon medium) | 0 | no | Primer intento aprobado; el implementador paró por el mock de `next/dynamic` de `ask-panel.test.tsx` y el tester lo ajustó (no cuenta como rechazo) |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | El test "CA-5: stop con done recibido desde %s" dice que parte de `searching` y `generating`, pero el `delta` previo deja siempre `writing`: no prueba un `done` sin texto. | |
| T1 | El test "un evento que llega después de cancelar" repite al de "entre dos eventos". | |
| T2 | Al detener, el foco cae en `body` porque el botón se desmonta (lo arregla T3, CA-7). | |
| T2 | `StoppedNote` repite casi entera a `SavedNote`; solo cambia el `data-testid`. | |
| T2 | El test de CA-12 mide "Detener" solo con la respuesta en curso; antes de enviar compara solo el ancho de la caja. | |
| T3 | El test "CA-7 … Enter vuelve a enviar la pregunta" cuenta 2 POST, pero no comprueba que el segundo lleve la misma pregunta; el título tampoco se verifica. | |
| T3 | En `ask-panel.tsx`, `instant: !busy` no tiene un comentario que diga por qué. | |
| T4 | Los dos tests de CA-10 que escriben en la caja copian el bucle de `send`; convendría sacarlo a una función. | |
| T4 | `handleButtonKeyDown` no lo prueba ningún test y en la práctica no actúa (el botón se desmonta con el primer Enter); es defensivo y lo pide `design.md`. | |
| T4 | Para que Escape no detenga con el panel abierto, el código depende de que Base UI corte la propagación de esa tecla; el test del panel avisa si cambia. | |
| T5 | `ask-panel.test.tsx` no estaba en los archivos de la tarea; hubo que ajustar su falso de `next/dynamic` para que llame a `onReady`, sin cambiar ninguna aserción. | |
| T5 | El test nuevo de doble clic en "Detener" copia `centerOf` e `isAt` en vez de ir dentro del `describe` de CA-10. | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 7 | 7 | 4 altas, 2 medias y 1 baja. La más grave: detener con `done` recibido dejaba bloqueada la pregunta siguiente |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
- Neon medium en el primer intento (se decide con esta feature, ver `docs/sdd.md`): minutos por tarea y rechazos, contra 21 minutos y 3 rechazos en 6 tareas en la 009:
