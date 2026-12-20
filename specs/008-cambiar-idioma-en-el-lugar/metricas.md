# Métricas: Cambiar de idioma en el lugar

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Neon high) | 0 | no | |
| T2 | agy (Neon high) | 0 | no | Un test de CA-3 (Atrás) era intermitente; el tester le agregó `waitForURL` |
| T3 | agy (Neon high) | 0 | no | |
| T4 | ninguno (solo tests) | 0 | no | |
| T5 | agy (Neon high) | 0 | no | |
| T6 | agy (Neon high) | 0 | no | Dos tests de T6 (CA-12 y CA-6) los corrigió el tester por disputa del implementador: contar solo `[data-lang-text] .word`, `rate-limit-visible` y `clock.resume()` |
| T7 | agy (Neon high) | 0 | no | Dos tests de language-switcher los corrigió el tester por disputa del implementador: `stubMatchMedia(true)` en `beforeEach` y `act()` alrededor de `advanceTimersByTime` |
| T8 | agy (Neon high) | 0 | no | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | `language-provider.tsx`: `setLang((current) => (current === next ? current : next))` equivale a `setLang(next)`; simplificar cuando T2 o T5 toquen el archivo | No: la línea ya no existe |
| T2 | El test de CA-3 con `goto("/fr")` y `goBack()` no prueba la sincronización con la cookie: Chrome vuelve a pedir `/` y el servidor ya responde en el idioma de la cookie (riesgo de design.md); revisado a mano | Sí, T7 (hallazgo 2) |
| T2 | `language-provider.tsx`: el snapshot relee la cookie en cada render, así que otra pestaña podría cambiar el idioma en un re-render sin recargar; hoy nada lo dispara | No |
| T3 | `createMarkdownComponents` ya no se usa en producción, solo en su test; el contexto de textos de copia lo cubre solo el e2e de CA-5 | Sí, T8 |
| T3 | Si el chunk de `sonner` tarda y el idioma cambia antes de que cargue, el aviso de esa respuesta se pierde en vez de salir en el idioma nuevo; en la práctica no pasa, porque se precarga al montar | Sí, T7 (hallazgo 3) |
| T4 | En el test de CA-9, `ALL_SAVED` tiene el mismo texto en los dos idiomas: el test distingue solo por el título de la pregunta; `states.*.questions` repite `QUESTIONS` de `e2e/support/examples.ts`, que se podría exportar | Sí, T8 (hallazgo 7) |
| T5 | `swap-text.test.tsx`: falta el caso del texto ya partido en palabras que cambia por otra razón que un cambio de idioma | Sí, T8 |
| T5 | `stubMatchMedia` está repetida en los tests del provider y de `SwapText` | Sí, T8 |
| T5 | `use-reveal.ts`, `citations-context.tsx` y `circular-reveal.ts` siguen con su propia consulta de movimiento reducido en vez de `src/lib/motion.ts` | Sí, T8 |
| T6 | `language-provider.test.tsx`: el `Probe` conserva un cast y un comentario que dicen que `switching` "todavía no está en el tipo"; sobran | Sí, T8 |
| T7 | `language-switcher.test.tsx` suma una tercera copia de `stubMatchMedia`; conviene sumarlo a la lista de T8 | Sí, T8 |
| T7 | `MarkdownCopyTexts` ahora lleva también `lang`, y su nombre ya no describe lo que contiene | No |
| T7 | En `use-ask.ts`, `exampleLang` es solo otro nombre para `lang` | No |
| T8 | `design.md` (línea 94) todavía dice que se mantiene la firma de `createMarkdownComponents`, ya borrada | Sí, en el PR |
| T8 | `ask-panel.test.tsx` tiene su propio stub de `matchMedia`, y `e2e/examples.spec.ts` y `e2e/language-switcher.spec.ts` repiten las preguntas en vez de usar `QUESTIONS` | No |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 10 | 8 | Tomó 1, 2, 3, 4, 7, 8, 9 y 10; descartó 5 (ejemplo sin respuesta guardada válida) y 6 (cookies bloqueadas) |
| Rama | 8 | 6 | Tomó 1, 2, 3, 4, 6 y 7 (T7 y T8); descartó 5 (el título de las notas al pie, anterior a la 008) y 8 (duración total de la animación). El 3 y el 7 coinciden con observaciones de T3 y T4 |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-19 11:11): Claude 25 % (5 h) y 4 % (semana); Antigravity Gemini 0 % (5 h), sin lectura semanal nueva (33 % el 2026-12-17); Codex 3 % (5 h) y 3 % (semana). Al cerrar (14:10): Claude 85 % (5 h) y 12 % (semana); Antigravity Gemini 35 % (5 h) y 42 % (semana); Codex 14 % (5 h) y 4 % (semana, lectura de las 13:37). En la semana: Claude +8, Codex +1.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): Codex, auditoría de la spec: 669.599 de entrada (589.737 del caché) y 2.771 de salida. Auditoría de la rama: 1.572.593 de entrada (1.471.326 del caché) y 4.280 de salida.
- Bugs encontrados después de aprobar: 5, en la auditoría de la rama, con T1 a T6 ya aprobadas: el foco al elegir idioma en Safari, el idioma viejo al volver con Atrás, el aviso final que se perdía si el idioma cambiaba antes de que cargara, el `lang` de las respuestas guardadas y una transición con movimiento reducido. Se arreglaron en T7. La misma auditoría encontró el título de las notas al pie siempre en inglés, anterior a la 008 (#73).
- Tiempo de los workers por tarea, en minutos: T1 19, T2 20, T3 22, T4 11, T5 20, T6 39, T7 22 y T8 14; en total, 2 h 47. En T6 y T7 el implementador disputó dos tests y tuvo razón: los corrigió el tester.
- Tiempo total, comparado con hacerlo solo con Opus: 3 h 31 min, del primer mensaje al planificador (10:55) al merge del PR #71 (14:26). Spec con su auditoría, 27 min; T1 a T6, 131; auditoría de la rama y elección de hallazgos, 8; T7 y T8, 37; cierre, 8. No se midió cuánto tardaría hacerlo solo con Opus.
