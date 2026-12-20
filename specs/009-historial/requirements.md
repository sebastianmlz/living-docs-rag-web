# Historial de respuestas

## Objetivo

Que una respuesta no se pierda al recargar o al hacer otra pregunta. El visitante la vuelve a leer al instante, sin gastar su límite diario ni la cuota del modelo.

## Historias de usuario

- Como visitante, quiero volver a una respuesta de antes sin preguntar de nuevo.
- Como visitante que llegó al límite del día, quiero seguir leyendo lo que ya pregunté.
- Como visitante en una computadora compartida, quiero borrar mis preguntas.

## Criterios de aceptación

Valen en los dos idiomas. **Una entrada** es una pregunta con su respuesta, sus fuentes y su fecha.

- [ ] CA-1: Dada una pregunta enviada desde la caja o con "Reintentar", o un ejemplo respondido por la API, cuando la respuesta termina, entonces queda como primera entrada del historial y sigue ahí al recargar. No se guardan las fallas, los "no encontrado" ni los ejemplos guardados.
- [ ] CA-2: Dada una entrada, cuando la misma pregunta recibe otra respuesta completa, entonces la nueva reemplaza a la anterior y queda primera. Es la misma pregunta aunque cambien las mayúsculas o los espacios de más.
- [ ] CA-3: Dadas 20 entradas, cuando se guarda otra, entonces se borra la más vieja.
- [ ] CA-4: Dada la página, con o sin una pregunta en pantalla, cuando elige el botón "Historial" del encabezado, entonces se abre un panel con las entradas, de la más reciente a la más vieja, cada una con su pregunta y su fecha, y el aviso de que se guardan solo en ese navegador. Sin entradas, el panel dice que ahí van a aparecer las respuestas. Se cierra con su botón, con Escape o con un clic afuera, y el foco vuelve a "Historial".
- [ ] CA-5: Dado el panel abierto, cuando elige una entrada, entonces el panel se cierra y aparecen de una vez la pregunta, la respuesta con sus citas, las fuentes y "Respuesta guardada el…" con su fecha. No hay ningún `POST /ask`, aunque la API no responda, y el orden del historial no cambia.
- [ ] CA-6: Dado un texto sin enviar en la caja, cuando elige una entrada, entonces el texto sigue ahí.
- [ ] CA-7: Dada una respuesta en curso, cuando abre el panel, entonces las entradas no se pueden elegir y una línea explica por qué. Cuando la respuesta terminó de aparecer en pantalla, o falló, se pueden elegir sin volver a abrirlo.
- [ ] CA-8: Dada la tarjeta del límite diario, cuando elige una entrada, entonces la ve en lugar de la tarjeta y la caja queda habilitada. Si pregunta y la API vuelve a responder 429, la tarjeta reaparece.
- [ ] CA-9: Dado el panel abierto, cuando borra una entrada, entonces desaparece en el acto y no vuelve al recargar. "Borrar todo" pide confirmación en el mismo panel: al confirmar, el historial queda vacío; al cancelar, no cambia nada. Borrar la respuesta que está en pantalla no la quita de ahí.
- [ ] CA-10: Dado que el navegador no deja leer, guardar o borrar, entonces la página sigue funcionando sin mostrar un error, y lo que ya estaba guardado no se pierde: si falla un borrado, la lista queda igual. Dado que lo guardado está dañado, el historial empieza vacío y vuelve a guardar; si solo una entrada está dañada, las demás se conservan.
- [ ] CA-11: Dadas dos pestañas abiertas, cuando una guarda una respuesta y después la otra guarda la suya, entonces al abrir el panel en cualquiera están las dos.
- [ ] CA-12: Dado un cambio de idioma, entonces los textos y las fechas del panel, y "Respuesta guardada el…" si hay una entrada en pantalla, se ven en el idioma nuevo. Cada pregunta y respuesta sigue en el suyo.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- En un celular de 360px entran el título compacto y los tres controles del encabezado, sin cortarse ni encimarse.
- El panel se ve parte del sitio en los dos temas: sin sombra, sin vidrio y sin filas en forma de tarjeta.

## Fuera de alcance

- Responder desde el historial lo que se escribe en la caja, que siempre va a la API, y un botón "Volver a preguntar".
- Restaurar la última respuesta al recargar: la página sigue abriendo en la portada.
- Buscar en el historial, exportarlo o sincronizarlo entre dispositivos.
- Abrir una entrada mientras llega otra respuesta, o detener la que está en curso.
- Asegurar las dos respuestas si dos pestañas guardan en el mismo instante.
- Cambios en el backend.

## Qué cambia de specs anteriores

- **003:** de "Fuera del MVP", "historial de preguntas".
- **005:** la caja deja de estar bloqueada por el límite diario si se abre una entrada del historial.
- **007:** "Respuesta guardada el…" ya no es solo de los ejemplos.
