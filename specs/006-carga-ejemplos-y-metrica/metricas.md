# Métricas: Carga, ejemplos y métrica

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Gemini 4 Neon high) | 0 | No | Aprobada al primer intento |
| T2 | agy (Gemini 4 Neon high) | 1 | No | El aviso reaparecía un instante al volver a una página oculta; los e2e, con movimiento reducido, no lo detectaban |
| T3 | agy (Gemini 4 Neon high) | 1 | No | Con Tab, la caja fija tapaba el ejemplo con el foco (WCAG 2.4.11); los e2e no lo detectaban |
| T4 | agy (Gemini 4 Neon high) | 0 | No | Aprobada al primer intento |
| T5 | agy (Gemini 4 Carbon high) | 0 | No | Aprobada al primer intento; el e2e del anillo de Reintentar (005) falló una vez en la suite completa y pasó 30 de 30 aislado y en la segunda corrida |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | El parámetro `signal` de `fetchApiVersion` (`src/lib/api/health.ts`) ya no lo usa nadie; la spec dice que ese archivo no cambia | Sí (T5) |
| T2 | Al aparecer y al irse, el aviso de carga empuja la caja unos 42px (CLS 0,006 cada vez, bajo el umbral de 0,1). La spec no pide reservar el espacio | Sí (T5) |
| T2 | `WakeNotice` maneja la salida con estado propio, una guarda `onScreen` para las páginas ocultas y un temporizador de respaldo: si se toca, con cuidado | Sí (T5) |
| T3 | Con unos 640px de alto visible, la tercera pregunta queda tapada por la caja fija al cargar (y la segunda durante la carga), por el margen `18svh` de la portada: es tema de diseño, para un issue | Sí (T5) |
| T3 | La clase `shrink` del botón en `example-questions.tsx` no hace nada: su contenedor no es flex | Sí (T5) |
| T4 | En `state.test.ts`, varias llamadas a `done` dejan `llmCalled: true, retrievalMs: 712,` en una sola línea; es solo formato | No |
| T5 | `xl:-translate-x-[10.5rem]` (la mitad de los `21rem` de `page.tsx`) y `4.75rem` (alto del encabezado) en `ask-panel.tsx` no tienen comentario y se rompen si cambia el layout | Sí (#52, comentados) |
| T5 | `e2e/support/composer.ts` y `notice-record.ts` no figuran en los archivos de T5 | No (solo registro) |
| T5 | La rama `top < clearance` de `keepFocusedVisible` no la ejercita ningún caso de la tarea | Sí (#52: la rama no se puede alcanzar con este layout, se quitó) |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 9 | 5 | Tomó 1, 2, 3, 4 y 7; descartó 5, 6, 8 y 9 (tests más estrictos y la cascada de los ejemplos) |
| Spec (ronda 2) | 5 | 3 | Tomó 1, 3 y 4 (delta sin fuentes, mock de useHealth, reloj); descartó 2 y 5 (foco) |
| Rama | 4 | 3 | Tomó 1, 2 y 3 (en T5); descartó 4 (igual al 5 de la ronda 1 de la spec) |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-16 12:00): Claude 16 % sesión y 51 % semana; Codex 5 % sesión y 23 % semana; Antigravity 0 % Gemini 5 h y 8 % Gemini semana. Al cerrar (2026-12-16 15:30): Claude 55 % sesión y 57 % semana; Antigravity 59 % Gemini 5 h y 23 % Gemini semana; Codex 0 % y 0 % (la lectura muestra la ventana reiniciada, así que no sirve para comparar: ver sus tokens abajo).
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): Codex, en las tres auditorías (spec ronda 1, spec ronda 2 y rama): 1.554.686 tokens de entrada, de los que 1.357.133 salieron del caché (87 %), y 6.346 de salida. Claude y Antigravity no lo muestran por corrida.
- Bugs encontrados después de aprobar: 3, en la auditoría de la rama, con T1 a T4 ya aprobadas: la caja podía tapar un ejemplo con el foco cuando aparecía el aviso, la métrica podía salir antes que el texto y el aviso de carga se iba de golpe al enviar una pregunta. Se arreglaron en T5.
- Tiempo total, comparado con hacerlo solo con Opus: 3 h 39 min, del primer mensaje al planificador (11:10) al merge del PR #50 (14:49). Spec con dos rondas de auditoría, 60 min; T1 a T4, 100; auditoría de la rama y elección de hallazgos, 10; T5, 34; cierre, 15. No se midió cuánto tardaría hacerlo solo con Opus.
