# Base de la interfaz: página, tema e idioma

## Objetivo

Reemplazar la plantilla de Next por la pantalla real del producto: un chat sobre la documentación de FastAPI, todavía sin la caja de pregunta (llega en la 003). Deja resueltos el idioma (español e inglés) y el tema (claro y oscuro), para que cada feature siguiente nazca en los dos idiomas y los dos temas. Es la primera feature con interfaz: crea `DESIGN.md`.

## Historias de usuario

- Como visitante, quiero ver la página en mi idioma sin buscar cómo cambiarlo, y poder cambiarlo si prefiero el otro.
- Como visitante, quiero que la página respete mi modo claro u oscuro, y poder cambiarlo con un botón.
- Como visitante, quiero entender al llegar qué es esto y de dónde salen las respuestas.

## Criterios de aceptación

- [ ] CA-1: Dado un navegador que prefiere español y sin un idioma elegido antes, cuando entra a `/`, entonces termina en `/es`, el documento tiene `lang="es"` y toda la interfaz está en español.
- [ ] CA-2: Dado un navegador que prefiere cualquier otro idioma (inglés, portugués…) y sin un idioma elegido antes, cuando entra a `/`, entonces termina en `/en`, con `lang="en"` y la interfaz en inglés.
- [ ] CA-3: Dada la página en `/es`, cuando elige `EN` en el selector de idioma, entonces la URL pasa a `/en` y la interfaz se ve en inglés sin recargar la página; y si después vuelve a entrar a `/` con el navegador en español, termina en `/en`. Lo mismo al revés.
- [ ] CA-4: Dada una URL con un idioma no soportado (por ejemplo `/fr`), cuando se carga, entonces responde la página 404.
- [ ] CA-5: Dada la página en un idioma, cuando se carga, entonces se ven en ese idioma: el encabezado con el nombre `living-docs-rag`, el selector de idioma y el botón de tema; la bienvenida con el logo de FastAPI, su título y su bajada; el pie con la versión de la API y la aclaración de proyecto no afiliado; y el título y la descripción del documento.
- [ ] CA-6: Dada la página en `/en`, cuando `GET /health` falla, entonces el pie muestra `API: unavailable` (en `/es` sigue `API: no disponible`). Con `GET /health` correcto, los dos muestran `API: <7 caracteres>`.
- [ ] CA-7: Dado un sistema en modo oscuro (o claro) y sin un tema elegido antes, cuando se carga la página, entonces se ve en ese modo desde el primer pintado, sin pasar por el otro.
- [ ] CA-8: Dada la página en modo claro, cuando toca el botón de tema, entonces pasa a modo oscuro y el nombre accesible del botón pasa a decir que cambia a modo claro. Lo mismo al revés.
- [ ] CA-9: Dado un tema elegido con el botón, cuando recarga la página o cambia de idioma, entonces el tema elegido se mantiene, aunque el sistema diga otro.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- El cambio de tema es fluido: el tema nuevo se expande en un círculo desde el botón y el ícono pasa de sol a luna (o al revés).
- El cambio de idioma es fluido: los textos se reemplazan en cascada, de arriba hacia abajo.
- Con `prefers-reduced-motion` o sin soporte de View Transitions, los dos cambios son instantáneos.
- Se ve bien en móvil y en escritorio, con foco de teclado visible, en los dos temas.

## Fuera de alcance

- La caja de pregunta, `POST /ask` y todo lo que se ve de una respuesta: features 003 en adelante.
- Fuentes y citas, estados de la API (despertar, 429, cuota), ejemplos y métricas.
- Una opción "sistema" en el botón de tema, más idiomas y traducir la respuesta del LLM o los mensajes de la API.
- El logo de Python, un logo propio y el favicon.
- Piezas de RareUI: ninguna aplica a esta feature (la primera es `AiStatus`, en la 003).
