# Métricas: Historial de respuestas

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | Neon medium (agy) | 0 | no | e2e: un fallo intermitente en wake.spec.ts bajo carga, pasa solo |
| T2 | Neon medium (agy) | 0 | no | |
| T3 | Neon medium (agy) | 0 | no | El primer worker se estancó sin avanzar (12 min); se cortó y se relanzó con el mismo modelo, sin contar como rechazo. El segundo tardó 51 min, sin causa conocida |
| T4 | Neon medium, Neon high y Carbon high (agy) | 2 | sí | 1.º: la fecha de la entrada no llegaba a los lectores de pantalla (aria-label); 2.º: la clase `block` anulaba `line-clamp-2` |
| T5 | Neon medium (agy) | 0 | no | |
| T6 | Neon medium, luego Neon high (agy) | 1 | no | rechazo por accesibilidad: la confirmación de "Borrar todo" sin role=group ni aria-labelledby |
| T7 | Neon medium (agy) | 0 | no | |
| T8 | ninguno (solo tests) | 0 | no | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | `HistoryEntry` está escrito a mano junto a `historyEntrySchema`; podría salir de `z.infer`. | Sí, en T7 |
| T2 | La regla "no encontrado" (`!llm_called || isNoAnswer`) está repetida en `state.ts`, `saved-answer-check.ts` y `use-ask.ts`; llevarla a `no-answer.ts`. | Sí, en T7 |
| T2 | En `e2e/history.spec.ts`, `key` copia `questionKey`; podría importarse de `src/lib/ask/history`. | Sí, en T8 |
| T3 | En `e2e/support/history.ts`, `seedHistory` podría ser `seedRawHistory(page, JSON.stringify(entries))` en vez de repetir el init script. | Sí, en T8 |
| T3 | En `e2e/ask-layout.spec.ts`, el nombre de un test dice "encisman" y debería decir "enciman". | Sí, en T8 |
| T4 | `openHistory` repite el par `submit` y `saved` de `submitExample`; extraer a una función si T5 lo vuelve a tocar. | No: es muy poco código |
| T4 | El efecto de `registerOpen` depende del objeto `history` entero y vuelve a registrar el handler; podría depender solo de `history?.registerOpen`. | No hizo falta: el código final ya depende solo de `registerOpen` |
| T5 | Con el historial vacío, `history-busy` no aparece (`busy && entries.length > 0`); `design.md` no lo dice. | No, igual que el hallazgo 2 de la rama |
| T5 | Los dos `useEffect` de `setHistoryBusy` en `ask-panel.tsx` podrían ser uno solo, con su limpieza. | Sí, en T7 |
| T5 | Un e2e con movimiento espera `waitForTimeout(500)` antes de pausar el reloj, en vez de una condición. | Sí, en T8 |
| T2 | `sampleEntry(19)` y `sampleEntry(20)` comparten fecha `2026-12-01`; el diseño pide una fecha propia por entrada. | Sí, en T8 |
| T6 | El panel guarda `entries` dos veces (`entries` y `list`); una sola variable alcanza. | Sí, en T7 |
| T6 | `removeEntry` devuelve la lista y `clearEntries` un booleano; el aviso "Se guarda solo en este navegador" desaparece mientras se confirma. | No: `DESIGN.md` pide que la confirmación ocupe ese lugar |
| T7 | `e2e/history.spec.ts` tiene finales de línea mezclados (CRLF y LF); git los deja en LF. | No: no afecta |
| T7 | Los tests nuevos de T7 esperan con `waitForTimeout(500/1000)`, como los anteriores. | No: comprueban que algo no aparece, y eso no tiene una condición que esperar |
| T7 | En `history-panel.tsx`, `if (!history \|\| !entries)` es redundante pero TypeScript lo necesita. | No: se deja |
| T8 | La espera de CA-7 no espera nada si `getAnimations` se llama antes de que empiece la transición del panel (`data-starting-style`); pasó 5 de 5. | No en esta feature: issue #80 |
| T8 | En CA-5, el `toHaveCount(0)` del título de la primera entrada repite lo que ya prueba `expectEntryShown`. | No: no molesta |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 8 | Del 1, solo limitar CA-11 a guardados consecutivos; el 4, con una regla corta |
| Rama | 6 | 5 | No se tomó el 2 (la línea de espera con el historial vacío): sin entradas no hay nada que abrir, y quedó aclarado en `design.md`. Los demás van en T7 y T8 |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-19), Claude 25 % de la ventana de 5 h y 16 % semanal; Codex 0 % y 4 %; Antigravity (Gemini) 36 % y 42 %. Al cerrar (lecturas de las 19:32 a las 19:49), Claude 79 % y 23 %; Codex 7 % y 1 %; Antigravity (Gemini) 37 % y 52 %. En la semana: Claude +7 y Gemini +10; la de Codex se renovó en el medio. La ventana de 5 h de Gemini también se renovó: entre las 18:21 y las 19:09 pasó de 9 % a 29 %, con Carbon en T4, T5 y el comienzo de T6.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): Codex, auditoría de la spec: 440.706 de entrada (381.315 del caché) y 2.151 de salida. Auditoría de la rama: 1.113.567 de entrada (1.016.588 del caché) y 3.304 de salida.
- Bugs encontrados después de aprobar: 3, en la auditoría de la rama, con T1 a T6 ya aprobadas: el aviso final salía encima del panel abierto, dos entradas de la misma fecha se anunciaban igual y una respuesta en blanco se guardaba. Se arreglaron en T7. En la prueba a mano en producción, después del merge, ninguno.
- Tiempo de los workers por tarea, en minutos (estrena Neon medium y una sola suite e2e; para comparar, 22 por tarea planeada en la 007 y en la 008): T1 10, T2 15, T3 85, T4 39, T5 13, T6 27, T7 15 y T8 10; en total, 3 h 34, medidas entre commits. Las seis planeadas dan 32 por tarea, por los 63 min de los implementadores de T3; sin T3, 21.
- Tiempo total, comparado con hacerlo solo con Opus: 4 h 11 min, del primer mensaje al planificador (15:56) al merge del PR #79 (20:07). Spec con su auditoría, 24 min; T1 a T6, 189; auditoría de la rama y elección de hallazgos, 5; T7 y T8, 25; cierre, 8. T3 sola llevó 85 de esos minutos. No se midió cuánto tardaría hacerlo solo con Opus.
