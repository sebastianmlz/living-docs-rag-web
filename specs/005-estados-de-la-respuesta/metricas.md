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
| T6 | Astra (Codex) | 0 | No | Lanzado con `worker-start --agent codex`; el evaluador anotó que con "Reintentar" por teclado el anillo de foco envuelve todo el contenedor de la caja |
| T7 | Neon (agy) | 0 | No | Arreglo de seguimiento de #35; lanzado con `worker-start --agent antigravity` |
| T8 | Neon (agy) | 0 | No | Arreglo de seguimiento de #36; lanzado con `worker-start --agent antigravity` |
| T9 | Ninguno (solo tests) | 0 | No | Arreglo de seguimiento de #37 |
| T10 | Neon (agy) | 0 | No | Arreglo de seguimiento de #38; lanzado con `worker-start --agent antigravity` |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T7 | La tabla de variantes de `design.md` no lista `_frase_`, `__frase__` ni la frase entre backticks | Sí, `design.md` al día |
| T7 | El front y `classify` de los evals del backend normalizan distinto (`classify` solo quita `*`) y pueden contar distinto un mismo "no encontrado" | Después del MVP del front, en el backend |
| T7 | El CA-2 nuevo en /en repite casi todo el cuerpo del CA-2 por idioma | No |
| T8 | El anillo de foco sigue definido en tres lugares: la regla base de `globals.css`, `buttonVariants` y el `Textarea` de `composer.tsx` | No |
| T9 | El test de CA-3 sin cursor (`ask-not-found.spec.ts`) no distingue a la vista un delta sin procesar de un texto retenido, así que en teoría podría pasar sin probar nada; fue estable | No |
| T9 | `Awaited<ReturnType<typeof streamAskByHand>>` se repite en `ask-errors.spec.ts` y podría ser un alias | No |
| T10 | `design.md` sigue pidiendo `role="status"` en el bloque "no encontrado" y contradice a T10 | Sí, `design.md` al día |
| T10 | `role={undefined}` en `NotFoundCard` depende de que `Alert` reparta las props después de su `role="alert"`; revisarlo si se regenera `alert.tsx` | No |
| T10 | En modo exploración, el lector de pantalla lee el "no encontrado" dos veces (región oculta y bloque); la tarea lo acepta | No |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec, ronda 1 | 11 | 8 | Toma 1-5 (todas las altas), 9, 10 y 11; descarta 6, 7 y 8 |
| Rama | 7 | 2 | Toma A2 y A4 por repetirlos Sonnet (ver la tabla doble); van en T6 |

### Auditoría doble de la rama (aprobada para la 005)

El mismo pedido a Codex y a Sonnet 5.5 medium en agy, los dos de solo lectura.

| Auditor | Hallazgos | Tomados | Repetidos con el otro | Cuota (antes y después) |
| --- | --- | --- | --- | --- |
| Astra (Codex) | 7 | 2 (A2, A4) | A2 = S3; A4 ≈ S1 + S2 | Codex semanal 21% → 22% usado; 950k de entrada (859k del caché), 2,9k de salida |
| Sonnet (agy) | 5 | 3 (S1, S2, S3) | S3 = A2; S1 + S2 ≈ A4 | `agy usage --json` antes: Claude y GPT 97% semanal, 100% 5 h; después: no respondió (timeout de autenticación). Corrida: 95 s, 114k tokens de entrada, 366k leídos del caché, 9,6k de salida. Headless necesitó `--mode plan --dangerously-skip-permissions`: las reglas `allow` solo aceptan comandos exactos y un permiso denegado corta la corrida sin informe |

## Feature

- Consumo de cuota por agente, % usado de la cuenta al cerrar (panel de uso de Orca, 2026-12-15): Claude 55% de 5 h y 39% semanal; Codex 38% de 5 h y 23% semanal (17% semanal después de la auditoría de la spec); Antigravity Gemini 3% de 5 h y 5% semanal; Antigravity Claude/GPT 25% de 5 h y 15% semanal (0% y 3% antes de la auditoría de la rama con Sonnet: esas corridas, con las pruebas de permisos y los dos intentos fallidos, se llevaron un cuarto de la ventana de 5 h). Son de la cuenta entera, no solo de esta feature.
- Tokens leídos del caché frente a tokens cobrados completos: Codex (6 sesiones: 2 auditorías y 4 implementaciones) 7,50M de entrada, 7,12M de ellos del caché (95%), y 22,8k de salida. Sonnet en agy (auditoría de la rama) 114k de entrada sin caché, 366k del caché y 9,6k de salida.
- Bugs encontrados después de aprobar: ninguno al cerrar. Después apareció uno, durante la 006: si se apretaba Tab justo cuando salía la tarjeta de error, el foco volvía a la caja (#51, arreglado en el PR #54). Del cierre quedaron los issues de seguimiento #35 a #38, con hallazgos de la auditoría de la rama que no se tomaron.
- Tiempo total, comparado con hacerlo solo con Opus: 3 h 42 min, del primer mensaje al planificador (12:03) al merge del PR #34 (15:45). Spec con su auditoría, 63 min; T1 a T5, 77; auditoría doble de la rama y elección de hallazgos, 19; T6, 18; cierre, 45, con 21 de espera por una respuesta del usuario. Los seguimientos #35 a #38 llevaron 1 h 9 min más esa tarde (18:56 a 20:05). No se midió cuánto tardaría hacerlo solo con Opus.
