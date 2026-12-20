# Métricas: Fuentes al final y ejemplos instantáneos

<!-- Se completa al cerrar la feature. El orquestador anota implementador, rechazos, escalamientos y auditorías; el resto, el usuario. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento |
| T2 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento |
| T3 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento |
| T4 | agy (Gemini Neon high) | 0 | No | El e2e completo falló una vez por una carrera de T3 en `ask-citations.spec.ts`; la arregló el tester, no cuenta como rechazo |
| T5 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento |
| T6 | agy (Gemini Neon high) | 1 | No | Rechazo: al cambiar de idioma mientras cargaba el archivo, la pantalla quedaba trabada; el tester sumó el e2e y se arregló al segundo intento |
| T7 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento |
| T8 | agy (Gemini Neon high) | 0 | No | Un test viejo (`ask-layout.spec.ts`, #22) medía el centro contra el viewport; lo arregló el tester. No cuenta como rechazo |
| T9 | agy (Gemini Neon high) | 0 | No | Checks en verde al primer intento; antes del e2e se cerró un servidor que quedó en el puerto 3100 |
| T10 | ninguno (solo tests) | 0 | No | Checks en verde al primer intento |
| T11 | ninguno (solo tests) | 0 | No | El CI (Linux) falló en el e2e de 360x640 de la 006; el test ahora emula un teléfono. Checks en verde al primer intento |
| T12 | agy (Gemini Neon high) | 0 | No | Arreglo del hallazgo 4 de la auditoría de la rama (#67). Checks en verde al primer intento |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | El test de `home.spec.ts` "mientras /health no responde" también pasaría con el código anterior; lo cubren los casos ok y 503 | No |
| T1 | `HEALTH_VERSION` de `e2e/support/health.ts` ya no se usa fuera del archivo y no hace falta exportarlo | No |
| T1 | La respuesta `invalid` (200 sin JSON) ahora da `ready`, como pide `design.md` ("no lee el cuerpo") | No |
| T2 | Debajo de 1280px, con barras de scroll clásicas, al aparecer la lista sale la barra y la columna se corre unos 7,5px; se arregla con `scrollbar-gutter: stable` en `html` (T3 ya toca `globals.css`) | Sí, T8 |
| T2 | `holdMarkdown` quedó copiado en `e2e/ask-sources.spec.ts` y `e2e/search-time.spec.ts`; conviene llevarlo a `e2e/support/` | No |
| T2 | El evaluador no pudo registrar el veredicto que Engram pidió para su memoria nueva: no tiene `mem_judge` | No |
| T3 | Viene de T2: debajo de 1280px con barra de scroll clásica, la lista que aparece al final agrega la barra y el texto se corre 8px (CA-4); se arreglaría con `scrollbar-gutter: stable` en `html` | Sí, T8 |
| T3 | En `e2e/ask-sources.spec.ts`, comprobar que el título tiene `animation-delay` `0s` siempre pasa: el `h3` no tiene animación, lo que entra es el `aside` | No |
| T3 | La primera fuente se funde junto con el `aside`, así que su opacidad efectiva es el producto de las dos; en el navegador no se nota | No |
| T4 | `e2e/ask-citations.spec.ts` está fuera de T4: corrige una carrera que dejó T3 (los tests hacían clic antes de que las citas se activaran) y va en el commit de T4 | No |
| T4 | `SourceList` recibe siempre `texts.sourcesTitle`, así que su prop `title` sobra | No |
| T5 | Mientras los dos JSON tengan `answer: null`, el test "cada respuesta guardada sirve" no comprueba nada: es lo que pide la spec y empieza a valer cuando el script llene las respuestas | Sí, T9 (README) |
| T6 | En `use-ask.ts`, el campo `ExamplesCache.lang` y su comparación con `lang` nunca cambian el resultado: cada idioma es otra instancia de `AskPanel` | No |
| T6 | Al volver a mostrarse la página (Cache Components), el efecto pide de nuevo el archivo; un clic inmediato pasa un instante por "Buscando en la documentación…" | No |
| T6 | El e2e "la pregunta siguiente va a la API" entra por el camino de espera sin fijarlo; sería mejor con `holdExamples` y `release` | Sí, T10 |
| T7 | El script toma `today` en UTC: si se corre de noche en Bolivia, `savedAt` puede quedar con el día siguiente | Sí, T9 |
| T7 | En `capture-examples.ts`, el tipo de `rejected` se repite a mano en vez de tomarlo de `CaptureResult["rejected"]` | No |
| T8 | `e2e/ask-layout.spec.ts` no estaba en los archivos de T8 y cambió: con el espacio reservado, el centro se mide contra el ancho de `html`; el e2e nuevo comprueba la regla, no que el texto no se mueva, como pide la tarea | No |
| T9 | `design.md:165` todavía dice `today: string`; conviene alinearlo con `now: () => Date` al cerrar la spec | Sí, al cerrar la spec |
| T10 | El e2e comprueba «un solo POST» una vez, apenas aparece la respuesta, igual que el resto de `examples.spec.ts` | No |
| T11 | Los tests de 320px de `examples.spec.ts` siguen en el perfil de escritorio, donde la página mide 305px: es más exigente y no hace falta cambiarlos | No hace falta |
| T12 | Un `[1]` dentro de un link no web ahora se ve como texto suelto y sigue sin ser cita, igual que cuenta `citedIds` | No |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 6 | Descartados: 7 (sin tiempo máximo para cargar el JSON) y 8 (prueba de integración de la CLI) |
| Spec (ronda 2) | — | — | No se corrió: el usuario pidió saltarla tras corregir la spec |
| Rama | 7 | 5 | Tomados los que repiten observaciones del evaluador: 1 (scrollbar-gutter), 5 (fecha), 6 (e2e de CA-7) y 7 (README) → T8-T10. El 4 (`safeUrl` en los links) se tomó después → T12, #67. Descartados: 2 y 3 |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-16 22:00): Claude 23 % (5 h) y 66 % (semana); Antigravity Gemini 2 % (5 h) y 24 % (semana); Codex 5 % (5 h) y 1 % (semana). Al cerrar (2026-12-17 01:15): Claude 86 % (5 h) y 74 % (semana); Antigravity Gemini 39 % (5 h) y 33 % (semana); Codex 14 % (5 h) y 2 % (semana). En la semana: Claude +8, Gemini +9, Codex +1.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): Codex, auditoría de la spec: 637.726 de entrada (562.400 del caché) y 2.365 de salida. Auditoría de la rama: 1.396.876 de entrada (1.275.389 del caché) y 2.985 de salida.
- Bugs encontrados después de aprobar: el CI del PR #66 falló en un e2e de la 006 (360x640 en `/en`) que en Windows pasaba: T8 reservó 15px para la barra y en Linux el título saltó de línea. Se arregla en T11.
- Tiempo total, comparado con hacerlo solo con Opus: 4 h 52 min de trabajo en dos días. El 2026-12-16, del primer mensaje al planificador (21:31) al corte para dormir (1:25), 3 h 54: spec con su auditoría, 29 min; T1 a T7, 157; auditoría de la rama y elección de hallazgos, 5; T8 a T10, 39; cierre, 4. El 2026-12-17, de las 8:58 al merge del PR #66 (9:56), 58 min, con T11 y T12. Aparte, guardar las 6 respuestas de ejemplo (PR #69) llevó 35 min el 2026-12-19, sin contar los intentos fallidos del 17. No se midió cuánto tardaría hacerlo solo con Opus.
