# Métricas: Copiar y compartir una respuesta

<!-- Se completa al cerrar la feature. La completa el orquestador, con los datos de las sesiones, los commits y los PRs. -->

## Por tarea

| Tarea | Implementador | Rechazos del evaluador | ¿Escaló a Carbon? | Notas |
| --- | --- | --- | --- | --- |
| T1 | agy Neon medium | 0 (1 rechazo del evaluador por un test débil, no cuenta) | no | El tester borró answer-markdown.ts al probar mutaciones y hubo que reescribirlo; un e2e falló una vez y pasó al repetir (349 de 349) |
| T2 | agy Neon medium | 0 | no | Dos e2e fallaron una vez por carga (stop.spec.ts:404 y wake.spec.ts:334) y pasaron al repetirlos; al primer intento se lanzó un worker con el pedido viejo de la T1 y se detuvo antes de que tocara nada |
| T3 | agy Neon medium | 0 (2 aserciones mal escritas por el tester, arregladas sin contar como rechazo) | no | Los 383 e2e pasaron a la primera |
| T4 | agy Neon medium | 0 | no | Los 3 e2e nuevos pasaron antes del arreglo, como decía la spec; 387 e2e a la primera |

## El tester (issue #90)

<!-- Esta feature mide si el tester tarda menos desde que corre pocos e2e en rojo. Para comparar: en la T2 de la 010 tardó 22 de los 36 minutos de la tarea. -->

| Tarea | Minutos del tester | Minutos de la tarea | Tests mal escritos que aparecieron con el código |
| --- | --- | --- | --- |
| T1 | 3 (y 2 más al reforzar un test) | 24 (10:40 a 11:04) | 1 (el de escape, pasaba sin escapar nada) |
| T2 | 4 (11:04 a 11:08) | 20 (11:04 a 11:24) | 0 |
| T3 | 3 (y 2 más al corregir 2 aserciones) | 20 (11:24 a 11:44) | 2 (innerText sin `useInnerText`; citas esperadas con corchetes) |
| T4 | 3 (sin mutaciones) | | 0 |

## Observaciones del evaluador

<!-- Lo menor que no bloqueó, una fila por observación. El worker las anota al aprobar la tarea; al cerrar la feature se muestran junto a las auditorías, y el usuario elige qué tomar. -->

| Tarea | Observación | ¿Se tomó? |
| --- | --- | --- |
| T2 | `CopyActions` no lleva `key={state.id}`: al pasar de una respuesta completa a otra en menos de 2 s (entre dos entradas del historial) el botón puede seguir diciendo "Copiado"; lo puede cerrar la T3 | No: falso positivo. Cada respuesta suma uno a `state.id`, y el bloque que envuelve los botones ya lleva `key={state.id}` |
| T3 | Ningún e2e cubre las filas "panel del historial abierto" y "límite diario" de la tabla de estados; solo las sostiene el código (`focusShared={!historyOpen && !locked}`) | Sí, en T4 (es el hallazgo 6 de la auditoría) |
| T4 | `GFM_AUTOLINK_PREFIX` usa `(?<![a-z0-9])`, pero micromark acepta `http(s)://` tras un dígito: con `v2https://example.com/a_b` el título sigue saliendo con barras; se arregla con `(?<![a-z])` | |
| T4 | `closeUnclosedFence` no sabe de listas: un bloque abierto en una lista que sigue en la columna 0 recibe igual un cierre y las fuentes quedan dentro del código; con 4 espacios fuera de una lista agrega una línea de cierre al código. Casos raros | |
| T3 | La espera a Next con `queueMicrotask` depende de que Next toque `history.replaceState` en el mismo pase de efectos; solo la protege el test de `router.refresh()` | No: si Next cambia, ese test falla |

## Auditor (GPT-6.3 Astra)

| Auditoría | Hallazgos | Tomados | Notas |
| --- | --- | --- | --- |
| Spec (ronda 1) | 8 | 8 | 2 altas y 6 medias. Dos con ajuste: el 1 queda como excepción escrita (si falla el cálculo de citas se copian todas las fuentes) y del 3 se toma solo el título, no las URLs |
| Rama | 7 | 5 | 4 altas, 2 medias y 1 baja. Toma 1, 2, 5 y 6 (T4) y 7 (estos horarios, corregidos al anotarlo). Descarta 3 (tercera copia dentro de 50 ms) y 4 (dos copias que el navegador resuelve en orden inverso), muy poco probables: quedan como límites conocidos |

## Feature

- Consumo de cuota por agente, antes y después (`%APPDATA%/orca/orca-usage-readings.json`, el historial del panel de uso de Orca):
- Tokens leídos del caché frente a tokens cobrados completos (si la herramienta lo muestra):
- Bugs encontrados después de aprobar:
- Tiempo total, comparado con hacerlo solo con Opus:
