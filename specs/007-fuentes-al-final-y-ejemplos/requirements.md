# Fuentes al final y ejemplos instantáneos

## Objetivo

Que la primera impresión dé confianza. Las fuentes aparecen cuando la respuesta terminó, no antes, y no aparecen si la documentación no responde la pregunta. Y las tres preguntas de ejemplo muestran su respuesta al instante, aunque el servidor esté dormido y sin gastar la cuota diaria del modelo.

## Historias de usuario

- Como visitante, quiero ver las fuentes junto con una respuesta terminada, para no desconfiar al ver secciones que no tienen que ver con lo que pregunté.
- Como visitante que llega por primera vez, quiero ver una respuesta de ejemplo enseguida, para saber qué hace esto sin esperar un minuto.
- Como dueño del proyecto, quiero regenerar los ejemplos con un comando, para actualizarlos cuando cambien la documentación, el prompt o el modelo.

## Criterios de aceptación

Cada criterio de la interfaz vale en `/es` y en `/en`, con los textos en el idioma de la página. **Terminada** es una respuesta que recibió `done` y cuyo texto ya está entero en pantalla.

- [ ] CA-1: Dada cualquier página, responda `/health` bien, mal o nunca, entonces el pie muestra solo la aclaración de proyecto independiente, sin "API: …". La página sigue haciendo un solo `GET /health`, y el aviso de carga de la 006 funciona igual.
- [ ] CA-2: Dada una respuesta en curso, aunque hayan llegado `sources` y `done`, entonces no hay lista de fuentes hasta que está terminada. Cuando termina, aparece la lista, en el orden recibido.
- [ ] CA-3: Dada una respuesta terminada, cuando aparecen las fuentes, entonces entran de a una, en orden, cada una 120 ms después de la anterior, y las no citadas ya entran atenuadas. Con `prefers-reduced-motion`, aparecen todas juntas, sin animación.
- [ ] CA-4: Dada una respuesta en curso con citas, entonces cada cita se ve como la pastilla de siempre, pero no es un botón: no recibe el foco, no abre el tooltip, no marca nada y un clic no hace nada. Cuando aparecen las fuentes, funciona como en la 004, sin que el texto se mueva.
- [ ] CA-5: Dada una respuesta que falla después de `sources`, entonces las fuentes aparecen solo si quedó texto de la respuesta en pantalla, y sus citas funcionan. Si no quedó texto, no hay fuentes.
- [ ] CA-6: Dado un "no encontrado" con N fuentes, entonces nunca aparece una lista de fuentes. El bloque sigue diciendo cuántas secciones revisó, y la sugerencia es solo reformular con términos más específicos. **Cambió después de la 1.5.0 (#124):** ya no cuenta las secciones. Dice que la app solo responde con la documentación de FastAPI, y sugiere reformular si la pregunta es sobre eso.
- [ ] CA-7: Dado un ejemplo con respuesta guardada, cuando se hace clic (o se activa con el teclado), entonces aparecen la pregunta, el texto entero de una vez y sus fuentes como en CA-3, sin ningún `POST /ask`, aunque `/health` siga sin responder. La caja queda vacía, habilitada y con el foco, y la pregunta siguiente se envía como cualquier otra.
- [ ] CA-8: Dada una respuesta guardada en pantalla, entonces debajo dice "Respuesta guardada el 17 de diciembre de 2026" ("Saved answer from December 17, 2026"), con la fecha en que se generó. No aparecen "Búsqueda: X s" ni el aviso "Respuesta completa en X s".
- [ ] CA-9: Dado un ejemplo sin respuesta guardada, con una que no cumple CA-11, o si el archivo no se pudo cargar o no es válido, cuando se hace clic, entonces la pregunta va a la API, como en la 006. Si el archivo todavía se está cargando, el clic lo espera con "Buscando en la documentación…", aunque `/health` siga sin responder. Una pregunta escrita en la caja va siempre a la API, aunque sea igual a un ejemplo.
- [ ] CA-10: Dado `pnpm examples:pull`, entonces pide a la API solo los ejemplos sin respuesta, de a uno y con 15 s entre uno y otro, y guarda cada respuesta apenas llega. Ante un error HTTP, de red o del stream (también un evento inválido) se detiene sin reintentar y conserva lo guardado. No guarda una respuesta que no cumpla CA-11: avisa y sigue con el próximo. Con `--reset`, primero vacía todas las respuestas.
- [ ] CA-11: Dados los archivos de ejemplos, entonces un test falla si sus preguntas no son las del diccionario, en el mismo orden, o si una respuesta guardada no es válida, es un "no encontrado" o no cita ninguna de sus fuentes. Cuenta como cita solo lo que la página muestra como cita: no un `[1]` dentro de código o de un link.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- Las fuentes entran como una enumeración (1, 2, 3…), no como un bloque.
- Al activarse las citas no hay parpadeo ni un segundo fundido.
- La marca del ejemplo es una nota en grafito, en el lugar de la métrica.

## Fuera de alcance

- Cambiar de idioma sin cambiar de ruta: va en la 008.
- Simular el streaming de un ejemplo guardado, o regenerar los ejemplos en el CI.
- Cambios en el backend.

## Qué reemplaza de specs anteriores

- **001:** toda. **004:** CA-1 (fuentes antes del texto), CA-8 (fuentes tras una falla) y el clic en una cita antes de `done`. **005:** de CA-2, la lista "Secciones revisadas". **006:** la versión del pie en CA-1 y CA-3; CA-6 y CA-7 para los ejemplos guardados.
