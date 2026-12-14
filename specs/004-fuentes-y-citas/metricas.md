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
| T7 | Neon high | 0 | No | arreglos de los 6 hallazgos de la auditoría de la rama. Neon rechazó dos veces por tests mal hechos, y no son rechazos del evaluador. 1.º: el test del hallazgo 1 era imposible por cómo redacté el punto 1 de T7; se rehízo. 2.º: un e2e de T3 dependía del agrupamiento de citas, y el helper del stream a mano no comprobaba nada antes de cerrar. Los arregló el tester y el evaluador aprobó el código de Neon sin otro intento. Queda desactualizado `design.md` (líneas 246 y 278), que todavía descuenta `--composer-space` del alto máximo de la lista |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec | 10 | 10 | 1.ª ronda: 4 altas, 5 medias, 1 baja; se corrigen en el planificador y se vuelve a auditar |
| Spec | 9 | 5 | 2.ª ronda: 4 altas, 4 medias, 1 baja; toma 1, 2, 3, 4 y 8 |
| Spec | 9 | 0 | 3.ª ronda: 4 altas, 4 medias, 1 baja; 3 repetían descartados de la 2.ª (5, 6 y 9) |
| Rama | 6 | 6 | 3 altas, 2 medias, 1 baja; el 1 repetía el 1 de la 3.ª ronda de la spec y el 2 sale del agrupamiento de citas de T3. Se arreglan en T7 antes del merge |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity, `/usage` en Codex):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar: 6, en la auditoría de la rama, con T1 a T6 ya aprobadas. Cuatro de código: la lista sin altura en pantallas anchas y bajas, el foco que se pierde al agrupar citas, el salto antes de `done` y el tooltip animado con movimiento reducido. Dos de tests débiles. Se arreglaron en T7.
- Codex en la ventana de 5 h: con T6 corriendo le quedaba 6% (captura del usuario). Le quedaba 85% de la semana.
- Tiempo total, comparado con hacerlo solo con Opus:
- Astra frente a Neon (para decidir si se queda, como pide `docs/sdd.md`): Astra xhigh hizo T1, T2, T3, T4 y T6, todas aprobadas al primer intento. Neon xhigh hizo T5, aprobada al primer intento. Neon high hizo T7 y detectó bien dos veces tests mal escritos, sin cambiar los tests por su cuenta. De los 6 hallazgos de la rama, 3 son de código de Astra (T2, T3 y T4), 1 de código de Neon (el tooltip de T5) y 2 de tests del tester.
