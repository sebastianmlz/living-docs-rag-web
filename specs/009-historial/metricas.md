# Métricas: Historial de respuestas

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | Neon medium (agy) | 0 | no | e2e: un fallo intermitente en wake.spec.ts bajo carga, pasa solo |
| T2 | Neon medium (agy) | 0 | no | |
| T3 | Neon medium (agy) | 0 | no | El primer worker se estancó sin avanzar (10 min); se cortó y se relanzó con el mismo modelo, sin contar como rechazo |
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
| T7 | Los tests nuevos de T7 esperan con `waitForTimeout(500/1000)`, como los anteriores. | Por decidir al cerrar; fuera de T8: comprueban que algo no aparece, y eso no tiene una condición que esperar |
| T7 | En `history-panel.tsx`, `if (!history \|\| !entries)` es redundante pero TypeScript lo necesita. | No: se deja |
| T8 | La espera de CA-7 no espera nada si `getAnimations` se llama antes de que empiece la transición del panel (`data-starting-style`); pasó 5 de 5. | |
| T8 | En CA-5, el `toHaveCount(0)` del título de la primera entrada repite lo que ya prueba `expectEntryShown`. | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 8 | Del 1, solo limitar CA-11 a guardados consecutivos; el 4, con una regla corta |
| Rama | 6 | 5 | No se tomó el 2 (la línea de espera con el historial vacío): sin entradas no hay nada que abrir, y quedó aclarado en `design.md`. Los demás van en T7 y T8 |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-19), Claude 25 % de la ventana de 5 h y 16 % semanal; Codex 0 % y 4 %; Antigravity (Gemini) 36 % y 42 %.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo de los workers por tarea, en minutos (estrena Neon medium y una sola suite e2e; para comparar, 22 por tarea planeada en la 007 y en la 008):
- Tiempo total, comparado con hacerlo solo con Opus:
