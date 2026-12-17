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

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T1 | El test de `home.spec.ts` "mientras /health no responde" también pasaría con el código anterior; lo cubren los casos ok y 503 | |
| T1 | `HEALTH_VERSION` de `e2e/support/health.ts` ya no se usa fuera del archivo y no hace falta exportarlo | |
| T1 | La respuesta `invalid` (200 sin JSON) ahora da `ready`, como pide `design.md` ("no lee el cuerpo") | |
| T2 | Debajo de 1280px, con barras de scroll clásicas, al aparecer la lista sale la barra y la columna se corre unos 7,5px; se arregla con `scrollbar-gutter: stable` en `html` (T3 ya toca `globals.css`) | |
| T2 | `holdMarkdown` quedó copiado en `e2e/ask-sources.spec.ts` y `e2e/search-time.spec.ts`; conviene llevarlo a `e2e/support/` | |
| T2 | El evaluador no pudo registrar el veredicto que Engram pidió para su memoria nueva: no tiene `mem_judge` | |
| T3 | Viene de T2: debajo de 1280px con barra de scroll clásica, la lista que aparece al final agrega la barra y el texto se corre 8px (CA-4); se arreglaría con `scrollbar-gutter: stable` en `html` | |
| T3 | En `e2e/ask-sources.spec.ts`, comprobar que el título tiene `animation-delay` `0s` siempre pasa: el `h3` no tiene animación, lo que entra es el `aside` | |
| T3 | La primera fuente se funde junto con el `aside`, así que su opacidad efectiva es el producto de las dos; en el navegador no se nota | |
| T4 | `e2e/ask-citations.spec.ts` está fuera de T4: corrige una carrera que dejó T3 (los tests hacían clic antes de que las citas se activaran) y va en el commit de T4 | |
| T4 | `SourceList` recibe siempre `texts.sourcesTitle`, así que su prop `title` sobra | |
| T5 | Mientras los dos JSON tengan `answer: null`, el test "cada respuesta guardada sirve" no comprueba nada: es lo que pide la spec y empieza a valer cuando el script llene las respuestas | |
| T6 | En `use-ask.ts`, el campo `ExamplesCache.lang` y su comparación con `lang` nunca cambian el resultado: cada idioma es otra instancia de `AskPanel` | |
| T6 | Al volver a mostrarse la página (Cache Components), el efecto pide de nuevo el archivo; un clic inmediato pasa un instante por "Buscando en la documentación…" | |
| T6 | El e2e "la pregunta siguiente va a la API" entra por el camino de espera sin fijarlo; sería mejor con `holdExamples` y `release` | |
| T7 | El script toma `today` en UTC: si se corre de noche en Bolivia, `savedAt` puede quedar con el día siguiente | |
| T7 | En `capture-examples.ts`, el tipo de `rejected` se repite a mano en vez de tomarlo de `CaptureResult["rejected"]` | |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 6 | Descartados: 7 (sin tiempo máximo para cargar el JSON) y 8 (prueba de integración de la CLI) |
| Spec (ronda 2) | — | — | No se corrió: el usuario pidió saltarla tras corregir la spec |
| Rama | | | |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca): antes de T1 (2026-12-16 22:00): Claude 23 % (5 h) y 66 % (semana); Antigravity Gemini 2 % (5 h) y 24 % (semana); Codex 5 % (5 h) y 1 % (semana).
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
