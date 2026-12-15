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

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec, ronda 1 | 11 | 8 | Toma 1-5 (todas las altas), 9, 10 y 11; descarta 6, 7 y 8 |
| Rama | 7 | 2 | Toma A2 y A4 por repetirlos Sonnet (ver la tabla doble); van en T6 |

### Auditoría doble de la rama (aprobada para la 005)

El mismo pedido a Codex y a Sonnet 5.5 medium en agy, los dos de solo lectura.

| Auditor | Hallazgos | Tomados | Repetidos con el otro | Cuota (antes y después) |
| --- | --- | --- | --- | --- |
| Astra (Codex) | 7 | 2 (A2, A4) | A2 = S3; A4 ≈ S1 + S2 | Codex: lo completa el usuario |
| Sonnet (agy) | 5 | 3 (S1, S2, S3) | S3 = A2; S1 + S2 ≈ A4 | `agy usage --json` antes: Claude y GPT 97% semanal, 100% 5 h; después: no respondió (timeout de autenticación). Corrida: 95 s, 114k tokens de entrada, 366k leídos del caché, 9,6k de salida. Headless necesitó `--mode plan --dangerously-skip-permissions`: las reglas `allow` solo aceptan comandos exactos y un permiso denegado corta la corrida sin informe |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity, `/usage` en Codex):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
