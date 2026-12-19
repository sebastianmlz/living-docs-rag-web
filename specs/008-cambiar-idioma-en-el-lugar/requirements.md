# Cambiar de idioma en el lugar

## Objetivo

Que cambiar de idioma no cueste nada: la página sigue siendo la misma, y la pregunta, la respuesta y lo que se estaba escribiendo quedan donde estaban. Solo cambian los textos de la interfaz.

## Historias de usuario

- Como visitante con una respuesta en pantalla, quiero cambiar el idioma sin perderla ni volver a preguntar.
- Como visitante, quiero que la página me reciba en mi idioma y recuerde el que elegí.
- Como visitante con un link viejo a `/es` o `/en`, quiero que siga funcionando.

## Criterios de aceptación

Cada criterio vale en los dos sentidos, de español a inglés y al revés. **La interfaz** es todo texto que escribe la página, incluidos los nombres accesibles. **El contenido** es la pregunta, la respuesta, los títulos y las rutas de las fuentes, y lo escrito en la caja.

- [ ] CA-1: Dado un navegador que prefiere español y sin un idioma elegido antes, cuando entra a `/`, entonces la URL sigue siendo `/` y la página ya llega del servidor en español: textos, `lang`, título y descripción del documento. Con cualquier otro idioma preferido, lo mismo en inglés.
- [ ] CA-2: Dada la portada, cuando elige el otro idioma, entonces cambian a ese idioma toda la interfaz, las preguntas de ejemplo y el `lang`, el título y la descripción del documento. La URL sigue siendo `/`, la página no se recarga, el historial del navegador no suma un paso y el foco queda en el botón elegido, que pasa a ser el actual. Elegir el idioma actual no cambia nada.
- [ ] CA-3: Dado un idioma elegido, cuando recarga o vuelve a entrar a `/`, entonces la página llega en ese idioma, aunque el navegador prefiera el otro.
- [ ] CA-4: Dado un link a `/es` o `/en`, cuando entra, entonces termina en `/`, con la misma query string, en el idioma del link, y ese idioma queda elegido aunque antes hubiera otro. `/fr` y `/es/otra-cosa` siguen respondiendo la página 404.
- [ ] CA-5: Dada una respuesta completa, cuando cambia de idioma, entonces el contenido queda igual y la interfaz cambia: el encabezado compacto, "Fuentes", los nombres de las citas, "no citada", "Copiar código" y la métrica, con su separador decimal. No hay otro `POST /ask`. Si el aviso "Respuesta completa en N s" estaba a la vista, se cierra.
- [ ] CA-6: Dada una respuesta en curso, cuando cambia de idioma, entonces sigue llegando hasta el final, sin cortarse ni pedirse de nuevo. El estado cambia de idioma sin que sus segundos vuelvan a cero, y el aviso final sale en el idioma nuevo.
- [ ] CA-7: Dada una tarjeta de error o un "no encontrado", cuando cambia de idioma, entonces la tarjeta se ve en el idioma nuevo. La cuenta del límite sigue por donde iba, y "Reintentar" envía la misma pregunta.
- [ ] CA-8: Dado un texto sin enviar en la caja, cuando cambia de idioma, entonces el texto sigue ahí y cambian el texto de ayuda y el botón "Preguntar".
- [ ] CA-9: Dado un ejemplo guardado en pantalla, o uno que todavía se está cargando, cuando cambia de idioma, entonces la pregunta y la respuesta quedan (o llegan) en el idioma en que se eligió, y "Respuesta guardada el…" se ve en el idioma nuevo, con la fecha en su formato.
- [ ] CA-10: Dado un cambio de idioma en la portada, cuando elige un ejemplo del idioma nuevo, entonces aparece su respuesta guardada, sin ningún `POST /ask`.
- [ ] CA-11: Dado el aviso "Preparando el buscador…" a la vista, cuando cambia de idioma, entonces sigue, en el idioma nuevo y sin otro `GET /health`.
- [ ] CA-12: Dado un cambio de idioma, entonces los textos de la interfaz que se ven se reescriben palabra por palabra, de arriba hacia abajo, y todo termina en menos de 1 s. Hay dos excepciones: el estado en curso ("Buscando…") cambia como cuando pasa de una fase a otra, y el texto de ayuda de la caja cambia sin animación. El contenido no se vuelve a animar. Los lectores de pantalla reciben cada texto entero, no por palabras. Con `prefers-reduced-motion`, el cambio es instantáneo.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- El texto viejo se borra rápido y el nuevo se escribe con el mismo fundido por palabra que una respuesta: se siente como la misma mano.
- Lo que se está leyendo no salta mientras se escriben los textos nuevos.
- Cambiar varias veces seguidas no deja textos a medias ni mezclados.
- Al cargar la página no hay parpadeo de idioma ni animación.

## Fuera de alcance

- Traducir la pregunta o la respuesta, o cambiar un ejemplo en pantalla por el del otro idioma.
- Conservar la conversación al recargar.
- Cambiar el idioma en las otras pestañas abiertas: lo toman al recargar.
- Que los buscadores indexen los dos idiomas: con una sola URL, lo esperable es que vean la versión en inglés.
- Más idiomas, traducir la página 404 y cambios en el backend.

## Qué reemplaza de specs anteriores

- **002:** CA-1, CA-2 y CA-3; de CA-5, el selector, que pasa de links a botones; y la cascada por bloques del cambio de idioma. Siguen CA-4 (404) y CA-9 (el tema se mantiene).
- **003:** de "Fuera de alcance", "llevar la respuesta al cambiar de idioma".
- **003 a 007:** donde dicen "en `/es` y en `/en`", se lee "en los dos idiomas".
