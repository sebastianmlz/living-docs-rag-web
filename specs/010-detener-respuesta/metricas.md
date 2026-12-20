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
| T1 | El test "CA-5: stop con done recibido desde %s" dice que parte de `searching` y `generating`, pero el `delta` previo deja siempre `writing`: no prueba un `done` sin texto. | sí, en T5 |
| T1 | El test "un evento que llega después de cancelar" repite al de "entre dos eventos". | no |
| T2 | Al detener, el foco cae en `body` porque el botón se desmonta (lo arregla T3, CA-7). | ya lo arregló T3 |
| T2 | `StoppedNote` repite casi entera a `SavedNote`; solo cambia el `data-testid`. | no |
| T2 | El test de CA-12 mide "Detener" solo con la respuesta en curso; antes de enviar compara solo el ancho de la caja. | no |
| T3 | El test "CA-7 … Enter vuelve a enviar la pregunta" cuenta 2 POST, pero no comprueba que el segundo lleve la misma pregunta; el título tampoco se verifica. | sí, en T5 (hallazgo 6) |
| T3 | En `ask-panel.tsx`, `instant: !busy` no tiene un comentario que diga por qué. | sí, en T5 |
| T4 | Los dos tests de CA-10 que escriben en la caja copian el bucle de `send`; convendría sacarlo a una función. | no |
| T4 | `handleButtonKeyDown` no lo prueba ningún test y en la práctica no actúa (el botón se desmonta con el primer Enter); es defensivo y lo pide `design.md`. | no, lo pide `design.md` |
| T4 | Para que Escape no detenga con el panel abierto, el código depende de que Base UI corte la propagación de esa tecla; el test del panel avisa si cambia. | no, un test avisa si cambia |
| T5 | `ask-panel.test.tsx` no estaba en los archivos de la tarea; hubo que ajustar su falso de `next/dynamic` para que llame a `onReady`, sin cambiar ninguna aserción. | ya resuelto en T5 |
| T5 | El test nuevo de doble clic en "Detener" copia `centerOf` e `isAt` en vez de ir dentro del `describe` de CA-10. | no |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 7 | 7 | 4 altas, 2 medias y 1 baja. La más grave: detener con `done` recibido dejaba bloqueada la pregunta siguiente |
| Rama | 6 | 4 | 4 altas y 2 medias. Toma 1, 3, 5 y 6 (T5); descarta 2 (detener antes de que cargue `AskStatus`) y 4 (detener cuando solo llegó `## `), muy poco probables |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-19, 21:52), Claude 36 % de la ventana de 5 h y 28 % semanal; Codex 23 % y 4 % (con la auditoría de la spec); Antigravity (Gemini) 0 % y 52 %. Al terminar T5 (últimas lecturas, 23:39 a 23:55), Claude 71 % y 33 %; Codex 31 % y 5 %; Antigravity (Gemini) 17 % y 56 %. En la semana: Claude +5, Gemini +4 y Codex +1. En la 009, con 8 tareas y Carbon en T4, T5 y T6, Gemini subió 10. Acá no hizo falta Carbon.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): Codex, auditoría de la spec: 826.620 de entrada (755.906 del caché) y 2.848 de salida. Auditoría de la rama: 1.130.885 de entrada (1.027.608 del caché) y 3.312 de salida. Claude en las tareas planeadas (worker, tester y evaluador), por tarea: 3,56 M leídos del caché, 248 k escritos en el caché y 31 k de salida, contra 2,97 M, 230 k y 23 k en la 009. Por tarea gastó más, no menos. En T5: 2,92 M, 264 k y 23 k.
- Bugs encontrados después de aprobar: 4, en la auditoría de la rama, con T1 a T4 ya aprobadas. Dos se arreglaron en T5: la respuesta se daba por completa antes de verse el texto si Markdown no había cargado, y un doble clic en "Detener" le quitaba el foco a la caja. Los otros dos, muy poco probables, quedan como límites conocidos: detener antes de que cargue `AskStatus`, y detener cuando solo llegó el comienzo de un encabezado.
- Tiempo total, comparado con hacerlo solo con Opus: unas 2 h 40 min, del primer mensaje al planificador (21:22) a la apertura del PR. Spec con su auditoría, 30 min; T1 a T4, 101; auditoría de la rama y elección de hallazgos, 8; T5, 18; cierre, el resto. No se midió cuánto tardaría hacerlo solo con Opus.
- Neon medium en el primer intento (se decide con esta feature, ver `docs/sdd.md`): minutos por tarea y rechazos, contra 21 minutos y 3 rechazos en 6 tareas en la 009: 24 minutos por tarea planeada (T1 12, T2 36, T3 17 y T4 32) y 1 rechazo en 4 tareas. El tiempo no bajó; los rechazos, algo, aunque son pocas tareas. El rechazo de T4 costó unos 12 minutos. En T2, 22 de los 36 minutos fueron del tester: sus corridas de e2e contra código que todavía no existía sumaron unos 13.
