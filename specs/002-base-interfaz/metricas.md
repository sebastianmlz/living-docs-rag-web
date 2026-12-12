# Métricas: Base de la interfaz: página, tema e idioma

<!-- Se completa al cerrar la feature. El orquestador anota rechazos y escalamientos; el resto, el usuario. -->

## Por tarea

| Tarea | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- |
| T1 | 0 | no | Dos arranques de Neon. El primero se perdió porque se cerró su pestaña a mitad de los e2e. El segundo devolvió `rechazado` por un hueco de la spec: `global-not-found.tsx` no atiende el `notFound()` de `[lang]/layout`, así que `/fr` daba el 404 de Next. El planificador pasó CA-4 a T2, con un rewrite del proxy a `/_not-found`. |
| T2 | 0 | no | El tester siguió la tabla de `design.md` y verificó el h1 en CA-1 y CA-2, pero el h1 llega con T3. El planificador cambió esa verificación por el título del documento. |
| T3 | 0 | no | |
| T4 | 0 | no | |
| T5 | 0 | sí (complejidad alta) | El evaluador anotó dos agregados que `design.md` no pide: ThemeScript escucha `change` y `storage`, y `color-scheme` va en `:root`/`.dark`. Son menores. |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity):
  - Claude, al cerrar la feature: 22 % de la ventana de 5 h y 7 % de la semanal. A mitad de la feature (durante T2) iba en 9 % y 6 %. `/usage` reparte el consumo de las últimas 24 h así: evaluador 19 %, planificador 9 %, tester 4 %. Es aproximado, y las partes se solapan.
  - Gemini (grupo Neon y Carbon), al cerrar la feature: 56,5 % de la ventana de 5 h y 15,7 % de la semanal. En la ventana no hubo otro uso de Gemini.
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):

  Claude (registros de la sesión del orquestador y de sus subagentes, sin contar mensajes repetidos):

  | Agente | Modelo | Llamadas | Entrada sin caché | Escritura al caché | Lectura del caché | Salida |
  | --- | --- | ---: | ---: | ---: | ---: | ---: |
  | Orquestador | Opus 5.5 | 62 | 146 | 87k | 5,39M | 25,6k |
  | Evaluador (T1 a T5) | Opus 5.5 | 75 | 150 | 346k | 4,13M | 26,6k |
  | Planificador (2 ajustes de spec) | Opus 5.5 | 42 | 86 | 89k | 2,47M | 21,9k |
  | Tester (T1 a T5) | Sonnet 5.5 | 35 | 70 | 176k | 0,90M | 17,5k |
  | **Total** | | **214** | **452** | **698k** | **12,89M** | **91,6k** |

  No incluye la sesión aparte en la que se planificó la feature.

  Gemini (implementador; `transcript_full.jsonl` de cada conversación de agy, líneas `PLANNER_RESPONSE`):

  | Tarea | Modelo | Llamadas | Entrada sin caché | Lectura del caché | Salida |
  | --- | --- | ---: | ---: | ---: | ---: |
  | T1 (2 arranques) | Neon xhigh | 66 | 495k | 5,77M | 58,4k |
  | T2 | Neon xhigh | 18 | 148k | 0,74M | 13,8k |
  | T3 | Neon xhigh | 43 | 297k | 4,01M | 38,6k |
  | T4 | Neon xhigh | 36 | 291k | 3,35M | 37,2k |
  | T5 | Carbon high | 33 | 384k | 3,35M | 38,4k |
  | **Total** | | **196** | **1,62M** | **17,22M** | **186k** |

  Claude leyó del caché casi toda su entrada (un 95 %, contando las escrituras al caché). Gemini, un 91 %: los 1,62M de entrada sin caché son lo que más le cuesta.
- Bugs encontrados después de aprobar: ninguno.
- Tiempo total, comparado con hacerlo solo con Opus: 1 h 16 min, del commit de la spec (18:11) al de T5 (19:27). No se midió cuánto tardaría hacerlo solo con Opus.
- ¿DevTools encontró algo en la revisión del implementador o del evaluador?: no. En las 5 tareas, la consola solo mostró el `/health` de la API falsa de e2e, que falla como se espera.
