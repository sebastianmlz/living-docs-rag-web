# Carga, ejemplos y métrica

## Objetivo

Que la primera visita no parezca rota ni vacía. Si el buscador está dormido (el plan gratis de Render lo apaga sin uso), el visitante ve que se está preparando y puede preguntar igual. En la portada tiene tres preguntas de ejemplo que se envían con un clic. Y debajo de cada respuesta, una métrica discreta muestra cuánto tardó la búsqueda.

## Historias de usuario

- Como visitante que llega con el buscador dormido, quiero saber que se está preparando, para no irme pensando que no funciona.
- Como visitante que no sabe qué preguntar, quiero probar con un ejemplo con un solo clic.
- Como desarrollador o quien revisa el portafolio, quiero ver cuánto tardó la búsqueda.

## Criterios de aceptación

Cada criterio vale en `/es` y en `/en`, con los textos en el idioma de la página. **La carga** es el tiempo en que `GET /health`, que la página pide una sola vez al cargar, lleva más de 2 s sin responder.

- [ ] CA-1: Dado `/health` sin responder, cuando pasan 2 s desde que cargó la portada, entonces aparece encima de la caja el aviso "Preparando el buscador… La primera pregunta del día puede tardar hasta un minuto.", con una barra de carga. Antes de los 2 s no está. La caja y los ejemplos siguen habilitados. La página hace un solo `GET /health`, que también da la versión del pie, aunque se cambie de idioma durante la carga: el aviso sigue, en el idioma nuevo.
- [ ] CA-2: Dado `/health` que responde antes de 2 s, entonces el aviso nunca aparece.
- [ ] CA-3: Dado el aviso a la vista, cuando `/health` responde (bien, con un error HTTP, con un cuerpo inválido o con una falla de red), entonces el aviso desaparece, y el pie muestra la versión o "API: no disponible", como hoy.
- [ ] CA-4: Dada la carga, cuando se envía una pregunta, entonces el aviso desaparece, y mientras dure la carga y no haya llegado ningún evento de la respuesta, el estado de la respuesta dice "Preparando el buscador…" en lugar de "Buscando en la documentación…". Cuando `/health` responde, el estado sigue como hoy. Si llega un evento de la respuesta (las fuentes, o el texto sin fuentes antes) antes que la respuesta de `/health`, el buscador ya despertó: todo sigue como hoy ("Generando respuesta…" o el texto). Si la pregunta se envía antes de los 2 s, el estado dice "Buscando en la documentación…" hasta que empieza la carga.
- [ ] CA-5: Dada la portada, entonces debajo de la bajada de la bienvenida está la etiqueta "Pregunta con un clic:" y tres preguntas de ejemplo: "¿Cómo declaro un parámetro de query opcional?", "¿Cómo comparto lógica entre endpoints con Depends?" y "¿Cómo lanzo varios workers de Uvicorn?". En `/en`: "Ask with one click:", "How do I declare an optional query parameter?", "How do I share logic between endpoints with Depends?" y "How do I run multiple Uvicorn workers?". Con 320px de ancho, cada pregunta se parte en líneas sin salirse de la pantalla, y cada botón mide al menos 36px de alto.
- [ ] CA-6: Dado un ejemplo, cuando se hace clic (o se activa con el teclado), entonces se hace un solo `POST /ask` con esa pregunta, como si se hubiera escrito y enviado: la pregunta queda como título, la caja queda vacía, y la bienvenida y los ejemplos desaparecen.
- [ ] CA-7: Dada una respuesta completa, o un "no encontrado" (con o sin LLM), cuando termina, entonces debajo de la respuesta o del bloque aparece "Búsqueda: X s" ("Search: X s"), con `retrieval_ms` del evento `done` en segundos con un decimal y el separador de cada idioma, y como mínimo 0,1 s. Ejemplos: 712 da "0,7 s" ("0.7 s"), 1500 da "1,5 s" y 40 da "0,1 s". No aparece mientras la respuesta se escribe, ni con una tarjeta de error.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- El aviso es una línea en grafito con una barra fina debajo, también en grafito, que se mueve sin fin. Al irse, se desvanece rápido. Con `prefers-reduced-motion`, la barra queda quieta.
- Los ejemplos son una lista vertical de preguntas en teal, no chips ni tarjetas. La etiqueta va en grafito.
- La métrica es una línea en grafito a 0,875rem, que no compite con la respuesta.

## Fuera de alcance

- Reintentar `/health` si falla, o bloquear la caja durante la carga.
- Medir cuánto tarda de verdad el despertar: el "hasta un minuto" se ajusta después de medirlo.
- Primer token, tokens, modelo y tiempo total en la métrica.
- Volver a mostrar los ejemplos después de la primera pregunta, o cambiarlos en cada visita.
- Una barra que se llena según el progreso: no se sabe cuánto falta.
