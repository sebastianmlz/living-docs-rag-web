# Métricas: Carga, ejemplos y métrica

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Gemini 4 Neon high) | 0 | No | Aprobada al primer intento |
| T2 | agy (Gemini 4 Neon high) | 1 | No | El aviso reaparecía un instante al volver a una página oculta; los e2e, con movimiento reducido, no lo detectaban |
| T3 | agy (Gemini 4 Neon high) | 1 | No | Con Tab, la caja fija tapaba el ejemplo con el foco (WCAG 2.4.11); los e2e no lo detectaban |
| T4 | agy (Gemini 4 Neon high) | 0 | No | Aprobada al primer intento |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | El parámetro `signal` de `fetchApiVersion` (`src/lib/api/health.ts`) ya no lo usa nadie; la spec dice que ese archivo no cambia | |
| T2 | Al aparecer y al irse, el aviso de carga empuja la caja unos 42px (CLS 0,006 cada vez, bajo el umbral de 0,1). La spec no pide reservar el espacio | |
| T2 | `WakeNotice` maneja la salida con estado propio, una guarda `onScreen` para las páginas ocultas y un temporizador de respaldo: si se toca, con cuidado | |
| T3 | Con unos 640px de alto visible, la tercera pregunta queda tapada por la caja fija al cargar (y la segunda durante la carga), por el margen `18svh` de la portada: es tema de diseño, para un issue | |
| T3 | La clase `shrink` del botón en `example-questions.tsx` no hace nada: su contenedor no es flex | |
| T4 | En `state.test.ts`, varias llamadas a `done` dejan `llmCalled: true, retrievalMs: 712,` en una sola línea; es solo formato | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 9 | 5 | Tomó 1, 2, 3, 4 y 7; descartó 5, 6, 8 y 9 (tests más estrictos y la cascada de los ejemplos) |
| Spec (ronda 2) | 5 | 3 | Tomó 1, 3 y 4 (delta sin fuentes, mock de useHealth, reloj); descartó 2 y 5 (foco) |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-16 12:00): Claude 16 % sesión y 51 % semana; Codex 5 % sesión y 23 % semana; Antigravity 0 % Gemini 5 h y 8 % Gemini semana.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
