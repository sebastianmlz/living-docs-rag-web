# Estados de la respuesta

## Objetivo

Que el visitante entienda qué pasó cuando no hay una respuesta normal: si la documentación no tiene lo que busca, si llegó al límite del día, si el servidor o la conexión fallaron. Y que en cada caso sepa qué hacer, en vez de ver la misma tarjeta genérica o una frase en español en la página en inglés.

## Historias de usuario

- Como visitante, quiero saber cuándo la documentación no responde mi pregunta, para reformularla o leer las secciones más cercanas.
- Como visitante que llegó al límite, quiero saber cuándo puedo volver a preguntar.
- Como visitante, quiero distinguir un problema del servidor de uno de mi conexión, y reintentar con un clic.

## Criterios de aceptación

Cada criterio vale en `/es` y en `/en`, con los textos en el idioma de la página. **La frase** es la frase fija de "no encontrado" del backend ("No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando…"). Una respuesta es **no encontrado** si llega `done` con `llm_called: false`, o si el texto completo es la frase, aunque venga entre comillas, en negrita, con espacios alrededor o sin el punto final.

- [ ] CA-1: Dado `sources` vacío, la frase y `done` con `llm_called: false`, cuando termina, entonces en lugar de la respuesta aparece el bloque "No encontré esto en la documentación", con la sugerencia de reformular con términos más específicos. No hay lista de fuentes, no sale el aviso "Respuesta completa", y la pregunta vuelve a la caja, habilitada y con el foco.
- [ ] CA-2: Dadas N fuentes y un texto del LLM que es solo la frase, cuando llega `done`, entonces aparece el mismo bloque, que dice que revisó N secciones y que ninguna responde la pregunta. La lista sigue a la vista con el título "Secciones revisadas", sin atenuar y sin la descripción "no citada". Lo demás, como en CA-1.
- [ ] CA-3: Dada una respuesta en curso, mientras el texto recibido pueda ser el comienzo de la frase, no se muestra ni aparece el cursor, y "Generando respuesta…" sigue a la vista. Apenas el texto se aparta de la frase, empieza a mostrarse desde el principio, como cualquier respuesta. Si al llegar `done` el texto no es la frase (por ejemplo, la frase más una respuesta parcial), se ve como una respuesta normal. En un "no encontrado", la frase nunca aparece en pantalla.
- [ ] CA-4: Dado un 429 `rate_limited` con `Retry-After`, entonces aparece la tarjeta de error "Llegaste al límite de preguntas de hoy". Dice "Se renueva a las HH:MM (en X h Y min)", con la hora local del visitante. Con menos de una hora dice solo los minutos; con menos de un minuto, "en menos de 1 min". La cuenta se actualiza cada minuto. La caja y el botón quedan deshabilitados, con la pregunta adentro. No hay "Reintentar".
- [ ] CA-5: Dada la cuenta del 429, cuando llega a cero, entonces la tarjeta dice "Ya puedes preguntar de nuevo" y la caja se habilita, con la pregunta. Si `Retry-After` falta o no es un número de segundos válido, la tarjeta sale sin la cuenta y la caja queda habilitada.
- [ ] CA-6: Dado `quota_exhausted`, por un 503 o por un evento `error`, entonces aparece la tarjeta "La demo agotó sus preguntas de hoy", que dice que vuelva mañana. No hay cuenta ni "Reintentar", y la caja queda habilitada.
- [ ] CA-7: Dado `unavailable` o `not_configured`, por un 503 o por un evento `error`, entonces aparece la tarjeta "El modelo no está disponible ahora", con la sugerencia de intentar en un momento y el botón "Reintentar".
- [ ] CA-8: Dado un `fetch` que no llega al servidor, entonces aparece la tarjeta "No se pudo conectar con el servidor", con "Reintentar". Cualquier otra falla de la 003 (otro HTTP, un `code` desconocido, un evento inválido, un stream sin `done` o que se corta a mitad) muestra la tarjeta genérica de hoy, ahora con "Reintentar".
- [ ] CA-9: Dada una tarjeta con "Reintentar", cuando se hace clic, entonces se hace un solo `POST /ask` con la misma pregunta. La tarjeta y el texto parcial desaparecen, se ve "Buscando en la documentación…", y la caja queda vacía y deshabilitada, como en cualquier envío.
- [ ] CA-10: En todas las tarjetas de error, el texto que ya estaba a la vista queda arriba (lo retenido por CA-3 no aparece), y el título y la explicación salen del diccionario, nunca del `message` del backend.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- El error y el "no encontrado" son la misma pieza (`Alert` de shadcn) en dos variantes: borde izquierdo de 3px en rojo con ícono de alerta, o en grafito con ícono de búsqueda. Sin sombra, sobre la superficie.
- Los números de la cuenta ruedan como un odómetro (`animated-counter` de RareUI) cuando cambia el minuto.
- Con `prefers-reduced-motion`, los números cambian sin rodar.

## Fuera de alcance

- **Para la 006:** despertar el servidor con `/health`, junto con ejemplos clickeables y métricas.
- Guardar el límite al recargar la página.
- Detectar la frase traducida por el LLM o mezclada con una respuesta: se ve como respuesta normal.
- Una cuenta regresiva para `quota_exhausted`.
- Textos propios para 413, 422 y `rerank_disabled`: usan la tarjeta genérica.
