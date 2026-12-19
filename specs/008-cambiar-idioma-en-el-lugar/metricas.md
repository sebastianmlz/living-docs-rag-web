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

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | `language-provider.tsx`: `setLang((current) => (current === next ? current : next))` equivale a `setLang(next)`; simplificar cuando T2 o T5 toquen el archivo | |
| T2 | El test de CA-3 con `goto("/fr")` y `goBack()` no prueba la sincronización con la cookie: Chrome vuelve a pedir `/` y el servidor ya responde en el idioma de la cookie (riesgo de design.md); revisado a mano | |
| T2 | `language-provider.tsx`: el snapshot relee la cookie en cada render, así que otra pestaña podría cambiar el idioma en un re-render sin recargar; hoy nada lo dispara | |
| T3 | `createMarkdownComponents` ya no se usa en producción, solo en su test; el contexto de textos de copia lo cubre solo el e2e de CA-5 | |
| T3 | Si el chunk de `sonner` tarda y el idioma cambia antes de que cargue, el aviso de esa respuesta se pierde en vez de salir en el idioma nuevo; en la práctica no pasa, porque se precarga al montar | |
| T4 | En el test de CA-9, `ALL_SAVED` tiene el mismo texto en los dos idiomas: el test distingue solo por el título de la pregunta; `states.*.questions` repite `QUESTIONS` de `e2e/support/examples.ts`, que se podría exportar | |
| T5 | `swap-text.test.tsx`: falta el caso del texto ya partido en palabras que cambia por otra razón que un cambio de idioma | |
| T5 | `stubMatchMedia` está repetida en los tests del provider y de `SwapText` | |
| T5 | `use-reveal.ts`, `citations-context.tsx` y `circular-reveal.ts` siguen con su propia consulta de movimiento reducido en vez de `src/lib/motion.ts` | |
| T6 | `language-provider.test.tsx`: el `Probe` conserva un cast y un comentario que dicen que `switching` "todavía no está en el tipo"; sobran | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 10 | 8 | Tomó 1, 2, 3, 4, 7, 8, 9 y 10; descartó 5 (ejemplo sin respuesta guardada válida) y 6 (cookies bloqueadas) |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-19 11:11): Claude 25 % (5 h) y 4 % (semana); Antigravity Gemini 0 % (5 h), sin lectura semanal nueva (33 % el 2026-12-17); Codex 3 % (5 h) y 3 % (semana).
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
