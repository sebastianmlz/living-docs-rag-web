# Métricas: Versión de la API en el pie

<!-- Se completa al cerrar la feature. El orquestador anota rechazos y escalamientos; el resto, el usuario. -->

## Por tarea

| Tarea | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- |
| T1 | 0 | No (Neon xhigh) | Aprobada al primer intento. Desvío menor que no bloqueó: `fetchApiVersion` le hacía `trim()` a `version`, y el diseño no lo pide; se sacó después, a pedido del usuario. La revisión en DevTools del implementador no tuvo hallazgos: no cambió código después de ella. |

## Feature

- Consumo de cuota por agente (`/usage` en Claude Code, `agy usage` en Antigravity):
  - Implementador (grupo Gemini de agy): 6,11 % de la ventana de 5 h y 1,57 % de la semanal.
  - Claude Code:
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra): sumados de los transcripts de cada agente. El orquestador cuenta hasta el commit de T1.

  | Agente | Modelo | Entrada sin caché | Escritura de caché | Lectura de caché | Salida | Entrada desde caché |
  | --- | --- | ---: | ---: | ---: | ---: | ---: |
  | Orquestador | Opus 5.5 | 66 | 60.621 | 2.049.040 | 9.142 | 97,1 % |
  | Tester | Sonnet 5.5 | 12 | 20.685 | 85.740 | 1.638 | 80,6 % |
  | Implementador | Neon xhigh | 197.360 | — | 1.870.318 | 20.998 | 90,5 % |
  | Evaluador | Opus 5.5 | 42 | 65.772 | 957.386 | 9.821 | 93,6 % |

  agy no informa la escritura de caché. De la entrada sin caché del implementador, 9.408 tokens son del arranque y 76.213 de un solo fallo de caché a mitad de la tarea. Su revisión en DevTools fue 10 de sus 31 llamadas.
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
