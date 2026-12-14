# Fuentes y citas

## Objetivo

Que el visitante pueda confiar en la respuesta: ver de qué partes de la documentación de FastAPI salió, ir a cada una, y saber qué afirmación se apoya en qué fuente. Es lo que distingue al producto de un chat cualquiera.

## Historias de usuario

- Como visitante, quiero ver las fuentes apenas se encuentran, para saber dónde se está buscando mientras se escribe la respuesta.
- Como desarrollador, quiero abrir la sección exacta de la documentación oficial que respalda la respuesta, para leerla completa.
- Como visitante, quiero saber a qué fuente apunta cada cita `[n]` sin perder el hilo del texto, para comprobar una afirmación puntual.

## Criterios de aceptación

Cada criterio vale en `/es` y en `/en`, con los textos de la interfaz en el idioma de la página. "Sección" es el campo `section` de cada fuente, que viene como tramos unidos por `" > "`: el **título** es el último tramo y la **ruta**, los anteriores.

- [ ] CA-1: Dada una pregunta enviada, cuando llega `sources` con una o más fuentes, entonces aparece la sección "Fuentes" antes de que llegue el texto. Tiene una entrada por fuente, en el orden recibido, y cada entrada muestra:
  - su número;
  - el título, como link a su `url`, que se abre en otra pestaña con `rel="noopener noreferrer"`;
  - debajo, la ruta, si la hay.
- [ ] CA-2: Dado un `sources` vacío, cuando termina la respuesta, entonces no hay sección "Fuentes".
- [ ] CA-3: Dadas fuentes en pantalla, entonces:
  - desde 1280px de ancho, la sección va a la derecha de la respuesta, en el margen. Su título y su primera entrada siguen a la vista al bajar por una respuesta larga, también con muchas fuentes (la lista se desplaza por dentro si no entra), y con una respuesta corta y muchas fuentes no se superpone con el pie;
  - con menos ancho, va debajo de la respuesta y arriba de la caja.
- [ ] CA-4: Dada una respuesta con citas, cuando se muestra, entonces cada `[n]` cuyo `n` es el número de una fuente se ve como una cita con el número, sin corchetes. `[n][m]` y `[n, m]` dan dos citas. Cada cita tiene su propia área para tocarla, de 36×36px como mínimo, sin pisarse con la de al lado ni con una cita de la línea de arriba o de abajo. Quedan como texto:
  - un número que no corresponde a ninguna fuente;
  - cualquier otro formato, como `[1-3]`;
  - lo que esté dentro de código en línea, de bloques de código o del texto de un link.
- [ ] CA-5: Dada una cita, cuando el puntero o el foco del teclado pasan por ella, entonces aparece un tooltip con el título y la ruta de su fuente, y se marcan con el color marcador esa cita y su fuente. Las otras citas de la misma fuente no se marcan. Cuando el puntero o el foco pasan por una fuente de la lista, se marcan ella y todas sus citas. Al salir, se desmarcan. Si el puntero pasa por una cita mientras el foco está en otra, se marca la del puntero, y al irse el puntero vuelve la marca de la enfocada.
- [ ] CA-6: Dada una cita, cuando se hace clic en ella, entonces la página baja hasta su fuente, que queda a la vista sin que la tape la caja (aunque la caja esté crecida) ni el aviso de respuesta completa (si estaba a la vista, se cierra), y la fuente queda marcada unos 2 s. No se abre la documentación.
- [ ] CA-7: Dada una respuesta completa, entonces las fuentes que el texto no cita se ven atenuadas, y su link tiene la descripción accesible "no citada". Cuenta como citada solo una fuente con al menos una cita visible en el texto. Si la respuesta falla, ninguna se atenúa.
- [ ] CA-8: Dada una respuesta que falla después de `sources`, entonces las fuentes siguen visibles. Cuando se envía otra pregunta, las fuentes anteriores desaparecen hasta que llegan las nuevas.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- Las fuentes entran con un fundido corto, como notas al margen de un manual técnico, no como tarjetas.
- La cita es una pastilla chica en superíndice. El marcador amarillo se usa solo para unir una cita con su fuente, y se lee bien en los dos temas.
- El tooltip sigue la paleta: superficie, borde de regla y radio de 6px.
- Con `prefers-reduced-motion`, nada se anima: ni el fundido, ni la bajada hasta la fuente, ni el marcado.

## Fuera de alcance

- Notas alineadas a la altura de su primera cita (estilo Tufte): queda la lista fija.
- Abrir la documentación desde la cita o desde el tooltip, y mostrar en el tooltip el texto de la fuente.
- Rangos de citas (`[1-3]`).
- **Para la 005:** el estilo propio del "no encontrado".
- **Para la 006:** ejemplos clickeables y métricas.
