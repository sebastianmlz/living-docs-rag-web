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
| T7 | Neon high | 0 | No | arreglos de los 6 hallazgos de la auditoría de la rama. Neon rechazó dos veces por tests mal hechos, y no son rechazos del evaluador. 1.º: el test del hallazgo 1 era imposible por cómo redacté el punto 1 de T7; se rehízo. 2.º: un e2e de T3 dependía del agrupamiento de citas, y el helper del stream a mano no comprobaba nada antes de cerrar. Los arregló el tester y el evaluador aprobó el código de Neon sin otro intento. `design.md` quedó desactualizado en el alto máximo de la lista; se corrigió en el issue #29 |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec | 10 | 10 | 1.ª ronda: 4 altas, 5 medias, 1 baja; se corrigen en el planificador y se vuelve a auditar |
| Spec | 9 | 5 | 2.ª ronda: 4 altas, 4 medias, 1 baja; toma 1, 2, 3, 4 y 8 |
| Spec | 9 | 0 | 3.ª ronda: 4 altas, 4 medias, 1 baja; 3 repetían descartados de la 2.ª (5, 6 y 9) |
| Rama | 6 | 6 | 3 altas, 2 medias, 1 baja; el 1 repetía el 1 de la 3.ª ronda de la spec y el 2 sale del agrupamiento de citas de T3. Se arreglan en T7 antes del merge |

## Feature

- Consumo de cuota por agente: ver "Consumo medido", abajo. Codex gastó la ventana de 5 h casi entera y bajó al 83% de la semana; Gemini, a 81,8% de su ventana y 95,4% de la semana; Claude, 29% de la semana (va por el día 4, así que incluye otros días). Los porcentajes de Claude y Gemini no se pueden atribuir solo a la 004: sus ventanas empezaron a mitad de la feature.
- Tokens leídos del caché frente a tokens cobrados completos: casi todo se lee del caché (ver las tablas). Lo que gasta es la cantidad de llamadas, porque cada una reenvía el contexto entero.
- Bugs encontrados después de aprobar: 6, en la auditoría de la rama, con T1 a T6 ya aprobadas. Cuatro de código: la lista sin altura en pantallas anchas y bajas, el foco que se pierde al agrupar citas, el salto antes de `done` y el tooltip animado con movimiento reducido. Dos de tests débiles. Se arreglaron en T7.
- Codex en la ventana de 5 h: con T6 corriendo le quedaba 6% (captura del usuario). Le quedaba 85% de la semana.
- Tiempo total, comparado con hacerlo solo con Opus: unas 4 h 10 min, desde las correcciones del planificador (12:58) hasta el merge del PR #28 (17:07). No hay una medición solo con Opus para comparar.
- Astra frente a Neon (para decidir si se queda, como pide `docs/sdd.md`): Astra xhigh hizo T1, T2, T3, T4 y T6, todas aprobadas al primer intento. Neon xhigh hizo T5, aprobada al primer intento. Neon high hizo T7 y detectó bien dos veces tests mal escritos, sin cambiar los tests por su cuenta. De los 6 hallazgos de la rama, 3 son de código de Astra (T2, T3 y T4), 1 de código de Neon (el tooltip de T5) y 2 de tests del tester.

## Consumo medido

Sale de los logs de cada herramienta (`~/.codex/sessions`, `transcript_full.jsonl` de agy y los `.jsonl` de Claude Code). La "ventana de 5 h" es el porcentaje usado de Codex al terminar cada sesión.

### Codex (GPT-6.3 Astra)

| Qué | Esfuerzo | Llamadas | Entrada sin caché | Leído del caché | Razonamiento | Ventana de 5 h |
| --- | --- | --- | --- | --- | --- | --- |
| Auditoría de la spec, 3 rondas | high | 9 · 11 · 12 | 58k · 66k · 68k | 0,34M · 0,49M · 0,53M | 0,6k · 1,1k · 1,0k | ~14% en total |
| T1 | xhigh | 19 | 60k | 0,93M | 0,3k | 6% |
| T2 | xhigh | 73 | 134k | 7,72M | 2,5k | 23% |
| T3 | xhigh | 65 | 144k | 7,07M | 3,0k | 24% |
| T4 | xhigh | 45 | 111k | 3,70M | 1,8k | 16% |
| T6 | xhigh | 41 | 97k | 3,15M | 2,3k | 12% |
| Auditoría de la rama | high | 15 | 89k | 0,91M | 0,9k | 6% (ventana nueva) |

En T2, de las 73 llamadas, unas 21 fueron levantar la app y revisarla en el navegador, y unas 17 correr y esperar la suite e2e: las dos cosas las repite el evaluador. Además leyó secciones enteras de `modern-web-guidance`, de hasta 12k tokens, que después viajan en cada llamada.

### Gemini (agy)

| Qué | Modelo | Llamadas | Entrada sin caché | Leído del caché | Salida | Llamadas sin caché |
| --- | --- | --- | --- | --- | --- | --- |
| T5 (complejidad baja) | Neon xhigh | 58 | 263k | 7,21M | 37k | 2 |
| T7, 1.er intento | Neon high | 22 | 139k | 1,63M | 34k | 1 |
| T7, 2.º intento | Neon high | 26 | 286k | 2,25M | 46k | 2 |

### Claude

| Qué | Modelo | Llamadas | Leído del caché | Salida |
| --- | --- | --- | --- | --- |
| Orquestador (una sola sesión) | Opus | 180 | 23,6M | 75k |
| Planificador (correcciones de la spec) | Opus | 53 | 7,7M | 125k |
| Evaluador con revisión en Chrome (T2, T3, T5) | Opus | 24 a 28 cada uno | 1,8M a 2,0M cada uno | 8k a 15k |
| Evaluador sin ella (T1, T4, T6, T7) | Opus | 8 a 16 cada uno | 0,3M a 0,9M cada uno | 2k a 12k |
| Tester (7 tareas) | Sonnet | 5 a 15 cada uno | 0,1M a 0,7M cada uno | 1k a 14k |

### Conclusiones

- El esfuerzo xhigh casi no gasta en razonamiento (2k a 3k tokens por tarea). Lo que gasta es la cantidad de llamadas, y el implementador repetía la revisión en Chrome y la suite e2e que después hace el evaluador. Desde el issue #29, el implementador va en high, corre solo sus tests mientras trabaja y no abre el navegador.
- El orquestador, en una sola sesión larga, es lo que más gasta de Claude: más que todos los subagentes juntos.
- El plan de Google AI Pro trae Claude Opus 5.5 y Sonnet 5.5 en agy, con una cuota aparte de la de Gemini. Sirve para cuando el flujo pase entero a agy.
