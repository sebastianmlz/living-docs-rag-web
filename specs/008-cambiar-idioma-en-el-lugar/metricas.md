# Métricas: Cambiar de idioma en el lugar

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Neon high) | 0 | no | |
| T2 | | | | |
| T3 | | | | |
| T4 | ninguno (solo tests) | | | |
| T5 | | | | |
| T6 | | | | |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | `language-provider.tsx`: `setLang((current) => (current === next ? current : next))` equivale a `setLang(next)`; simplificar cuando T2 o T5 toquen el archivo | |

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
