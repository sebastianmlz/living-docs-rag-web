# Copiar y compartir una respuesta

## Objetivo

Que una respuesta sirva fuera de la página. El visitante la copia con sus fuentes para pegarla en sus notas, o comparte la pregunta con un link que no le gasta a nadie su límite diario por abrirlo.

## Historias de usuario

- Como visitante, quiero copiar una respuesta con sus fuentes para guardarla en mis notas o en un issue.
- Como visitante, quiero pasarle mi pregunta a otra persona con un link.
- Como persona que recibe un link, quiero ver la pregunta y decidir yo si la envío, porque tengo 5 por día.

## Criterios de aceptación

Valen en los dos idiomas. **Una respuesta completa** terminó de aparecer en pantalla; incluye los ejemplos guardados y las del historial. **El link** es `<sitio>/#q=<pregunta>`.

- [ ] CA-1: Dada una respuesta completa, entonces debajo están "Copiar respuesta" y "Copiar enlace" ("Copy answer" y "Copy link"). No están en la portada, ni con una respuesta en curso, detenida, fallida o "no encontrado".
- [ ] CA-2: Dada una respuesta completa, cuando elige "Copiar respuesta", entonces se copia en Markdown: la pregunta como título, que al mostrarse se lee igual que como se escribió (también `__init__` o `https://example.com/a_b`), el texto tal como llegó (si termina con un bloque de código sin cerrar y hay fuentes, se cierra, o las fuentes quedarían dentro del código) y la sección "Fuentes" ("Sources", según el idioma de la interfaz). La sección trae solo las fuentes citadas, en su orden, cada una con su número original, su ruta completa y su link.
- [ ] CA-3: Dada una respuesta completa que no cita ninguna fuente, o que no trae fuentes, cuando la copia, entonces no hay sección "Fuentes". Excepción a CA-2 y CA-3: si falla el cálculo de las citas, se copian todas las fuentes, igual que la página, que tampoco atenúa ninguna.
- [ ] CA-4: Dada una respuesta completa, cuando elige "Copiar enlace", entonces se copia el link de su pregunta, sin el idioma en la ruta.
- [ ] CA-5: Dado cualquiera de los dos botones, cuando la copia sale bien, entonces ese botón dice "Copiado" ("Copied") por 2 segundos y vuelve a su texto. Si el navegador no deja copiar, dice "No se pudo copiar" ("Couldn't copy") del mismo modo. Si lo elige otra vez antes, los 2 segundos empiezan de nuevo. Un lector de pantalla oye el resultado de cada copia, el foco no se mueve y el botón no cambia de tamaño.
- [ ] CA-6: Dado un link, cuando lo abre, entonces ve la portada en su propio idioma, con la pregunta en la caja tal como se escribió, el foco en ella y el cursor al final. No se hace ningún `POST /ask` hasta que la envía. Vale también para una pregunta de ejemplo: no aparece su respuesta guardada, tampoco al enviarla.
- [ ] CA-7: Dado un link dañado, o con una pregunta de menos de 3 o más de 1000 caracteres, cuando lo abre en una pestaña nueva, entonces ve la portada de siempre, con la caja vacía y sin error.
- [ ] CA-8: Dada la app ya abierta, cuando pega un link en la misma pestaña, entonces la pregunta reemplaza lo que hubiera en la caja, y la respuesta en pantalla queda igual. Con una respuesta en curso, el link se ignora y la respuesta sigue. Un link dañado también se ignora: lo que hubiera en la caja queda igual.
- [ ] CA-9: Dado un link abierto, válido o no, entonces la barra de direcciones queda en `<sitio>/`, sin la pregunta, y pegar el mismo link otra vez funciona igual.
- [ ] CA-10: Dada una pantalla de 360px con una respuesta completa, entonces los dos botones se ven enteros, miden al menos 36px de alto y la página no tiene scroll horizontal.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- Los botones son una nota al pie de la respuesta: no compiten con "Preguntar" ni con las fuentes.

## Fuera de alcance

- Copiar una respuesta detenida o que falló a la mitad: pegada en otro lado parecería completa. El texto se puede seleccionar a mano.
- Que el link traiga la respuesta, o que muestre la guardada si es un ejemplo.
- El menú de compartir del celular, y copiar o compartir desde el panel del historial.
- Otra forma de copiar cuando el navegador no deja.
- Cambios en el backend.

## Qué cambia de specs anteriores

Nada. Sigue valiendo la regla de la 007: una pregunta escrita en la caja va siempre a la API, aunque sea igual a un ejemplo.
