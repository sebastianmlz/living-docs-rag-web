# Métricas: Preguntar y leer la respuesta

<!-- Se completa al cerrar la feature. El orquestador anota rechazos y escalamientos; el resto, el usuario. -->

## Por tarea

| Tarea | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- |
| T1 | 0 | no | El primer arranque de agy quedó frenado en el aviso "Auto is now the default agent mode… esc to dismiss" hasta que el usuario apretó Esc. |
| T2 | 0 | no | El evaluador guardó una trampa en Engram: lo escrito en la caja antes de que React hidrate no llega al estado del `Composer`. |
| T3 | 0 | no | |
| T4 | 0 | no | Fuera de `design.md`: el CLI de RareUI agregó `react-use-measure`, que pide `AiStatus`, y `AskStatus` se carga con `next/dynamic` para no atrasar la hidratación con `motion`. |
| T5 | 0 | no | Fuera de `design.md`: `react-markdown` se carga con `next/dynamic`. |
| T6 | 0 | no | El implementador devolvió `rechazado` por el test de copiar de CA-7: en Windows, Chromium pasa `\n` a `\r\n` en el portapapeles. Con el sí del usuario se ajustaron la fila de CA-7 de `design.md` y el test (pasar `\r\n` a `\n`), sin volver a correr el implementador. `ask-panel.tsx` cambió una línea para pasarle los textos de copiar a `Answer`. |
| T7 | 0 | sí (complejidad alta) | El tester fijó la forma del plugin `rehypeWordFade`, que `design.md` no fijaba. |
| T8 | 0 | no | En `/es`, la región "Notifications alt+T" y el botón "Dismiss" de `sonner` quedan en inglés: la spec no tiene claves de diccionario para ellos. |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity):
  - Claude, al cerrar la feature: 56 % de la ventana de 5 h (arrancó a las 10:00, con la planificación de la 003) y 16 % de la semanal. `/usage` reparte el consumo de las últimas 24 h así: evaluador 23 %, tester 5 %, planificador 4 %; entre los MCP, chrome-devtools 7 %, context7 3 % y engram 2 %. Es aproximado, y las partes se solapan.
  - Gemini (grupo Neon y Carbon), al cerrar la feature: 83 % de la ventana de 5 h, que arrancó con la feature (11:08). De la semanal queda un 63 %, con la 002 incluida.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):

  Claude (registros de la sesión del orquestador y de sus subagentes, sin contar mensajes repetidos):

  | Agente | Modelo | Llamadas | Entrada sin caché | Escritura al caché | Lectura del caché | Salida |
  | --- | --- | ---: | ---: | ---: | ---: | ---: |
  | Orquestador | Opus 5.5 | 113 | 290 | 123k | 11,71M | 34,3k |
  | Evaluador (T1 a T8) | Opus 5.5 | 133 | 268 | 566k | 7,99M | 51,4k |
  | Tester (T1 a T8, más el ajuste de T6) | Sonnet 5.5 | 46 | 91 | 359k | 1,21M | 30,7k |
  | **Total** | | **292** | **649** | **1,05M** | **20,91M** | **116k** |

  No incluye la sesión aparte en la que se planificó la feature. El orquestador se midió antes de cerrar la feature, así que le faltan las últimas llamadas.

  Gemini (implementador; `transcript_full.jsonl` de cada conversación de agy, líneas `PLANNER_RESPONSE`):

  | Tarea | Modelo | Llamadas | Entrada sin caché | Lectura del caché | Salida |
  | --- | --- | ---: | ---: | ---: | ---: |
  | T1 | Neon xhigh | 30 | 189k | 1,68M | 20,6k |
  | T2 | Neon xhigh | 42 | 303k | 3,97M | 33,4k |
  | T3 | Neon xhigh | 30 | 228k | 2,20M | 21,4k |
  | T4 | Neon xhigh | 74 | 301k | 10,48M | 47,6k |
  | T5 | Neon xhigh | 62 | 391k | 7,01M | 44,0k |
  | T6 | Neon xhigh | 52 | 364k | 5,87M | 46,4k |
  | T7 | Carbon high | 28 | 301k | 2,54M | 54,9k |
  | T8 | Neon xhigh | 65 | 385k | 10,02M | 51,7k |
  | **Total** | | **383** | **2,46M** | **43,77M** | **320k** |

  Claude leyó del caché un 95 % de su entrada (contando las escrituras al caché); Gemini, también un 95 %. Gemini tuvo 16 llamadas sin nada leído del caché, unas 2 por tarea: la primera de cada arranque y, en general, una más a mitad de camino, como en la 002.
- Bugs encontrados después de aprobar:
  - El texto accesible del `Toaster` (región "Notifications alt+T", botón "Dismiss") no se traduce en `/es` (T8).
  - Un e2e intermitente: en la corrida final, `CA-10: en /en 503 unavailable muestra la tarjeta de error` falló una vez. Pasó en dos corridas completas más y con `--repeat-each=3`. El evaluador vio lo mismo en T8 con otro test y lo atribuye a la carrera de hidratación de T2: el test escribe en la caja antes de que React hidrate.
- Tiempo total, comparado con hacerlo solo con Opus: 2 h 25 min, del commit de la spec (11:06) al de T8 (13:31). No se midió cuánto tardaría hacerlo solo con Opus.
- ¿DevTools encontró algo en la revisión del implementador o del evaluador?: sí, una cosa. Al revisar T8 en el navegador, el evaluador vio los textos de `sonner` en inglés en `/es`. En las demás tareas, la consola solo mostró el `/health` de la API falsa, que falla como se espera.
