# Detener una respuesta

## Objetivo

Que el visitante no tenga que esperar una respuesta que ya no quiere. La detiene cuando quiera, conserva lo que alcanzó a leer y enseguida puede hacer otra cosa.

## Historias de usuario

- Como visitante que se equivocó de pregunta, quiero detenerla y corregirla sin esperar a que termine.
- Como visitante que ya leyó lo que necesitaba, quiero detener la respuesta sin perder lo que está en pantalla.
- Como visitante que usa teclado o lector de pantalla, quiero detenerla igual de fácil y saber que se detuvo.

## Criterios de aceptación

Valen en los dos idiomas. **En curso** va desde que se envía la pregunta hasta que la respuesta termina de aparecer en pantalla o falla. **La marca** es la línea "Respuesta detenida" ("Answer stopped").

- [ ] CA-1: Dada una respuesta en curso, entonces el botón "Detener" ("Stop") ocupa el lugar de "Preguntar", y se llega a él con Tab. Cuando la respuesta termina, falla o se detiene, vuelve "Preguntar".
- [ ] CA-2: Dada una respuesta en curso sin texto en pantalla (preparando el buscador, buscando, generando o esperando el archivo de ejemplos), cuando la detiene antes de que llegue `done`, entonces el estado desaparece y quedan la pregunta como título y la marca. No hay respuesta ni fuentes. Si esperaba el archivo de ejemplos, no se hace ningún `POST /ask` ni aparece la respuesta guardada.
- [ ] CA-3: Dada una respuesta en curso con texto en pantalla, cuando la detiene antes de que llegue `done`, entonces queda exactamente el texto que se veía, sin cursor y con la marca debajo. Lo recibido que todavía no se veía no aparece.
- [ ] CA-4: Dada una respuesta detenida con texto, entonces aparecen las fuentes recibidas, ninguna como "no citada", y las citas del texto funcionan.
- [ ] CA-5: Dada una respuesta que ya recibió `done` pero todavía se está escribiendo, aunque no se vea ni la primera palabra, cuando la detiene, entonces aparece el resto de una vez y termina como cualquier respuesta completa: con fuentes, "Búsqueda: X s" y "Respuesta completa", sin la marca, con la caja vacía y con su entrada en el historial. La pregunta siguiente se envía como cualquier otra.
- [ ] CA-6: Dada una respuesta en curso, cuando presiona Escape, entonces se detiene igual que con el botón. Con el panel del historial abierto, Escape solo cierra el panel y la respuesta sigue.
- [ ] CA-7: Dada una respuesta detenida (CA-2 o CA-3), entonces la caja se habilita con la pregunta adentro, seleccionada entera y con el foco: escribir la reemplaza y Enter la vuelve a enviar. Las entradas del historial se pueden elegir.
- [ ] CA-8: Dada una respuesta detenida, entonces la petición a `/ask` queda cancelada y no aparecen la tarjeta de error, "Respuesta completa" ni "Búsqueda: X s". No se guarda en el historial, y si había una respuesta guardada a la misma pregunta, queda como estaba.
- [ ] CA-9: Dada una respuesta detenida, cuando pregunta enseguida otra cosa o abre una entrada del historial, entonces nada de la anterior aparece en la nueva, aunque sus eventos lleguen tarde, y la nueva termina con normalidad.
- [ ] CA-10: Dada una pregunta, cuando la envía con doble clic en "Preguntar" o dejando Enter apretado, entonces se envía una sola vez y no se detiene. Al revés, un doble clic en "Detener", o Enter apretado sobre él, la detiene y no la vuelve a enviar.
- [ ] CA-11: Dada una respuesta detenida, entonces un lector de pantalla oye la marca. Si cambia el idioma, la marca pasa al idioma nuevo y la pregunta y el texto quedan igual.
- [ ] CA-12: Dada una pantalla de 360px con una respuesta en curso, entonces "Detener" se ve entero, mide al menos 36px de alto y la página no tiene scroll horizontal.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- "Detener" no compite con "Preguntar": lleva borde y texto en tinta, no teal. La caja no salta al cambiar un botón por el otro.
- La marca es una nota en grafito, en el lugar de la métrica. No parece un error.

## Fuera de alcance

- Continuar una respuesta detenida, y las preguntas de seguimiento con contexto.
- Escribir en la caja mientras llega una respuesta: primero se detiene.
- Guardar en el historial una respuesta detenida.
- Avisar que la pregunta cuenta para el límite del día: a esa altura no se puede hacer nada, y si la petición no llegó a la API no sería cierto.
- Un botón "Reintentar" en una respuesta detenida: la pregunta ya está en la caja.
- Cambios en el backend.

## Qué cambia de specs anteriores

- **003:** de "Fuera del MVP", "detener una respuesta". En CA-3, el botón "Preguntar" ya no queda deshabilitado durante la respuesta: lo reemplaza "Detener".
- **007:** CA-5 (fuentes con texto parcial) vale también para una respuesta detenida.
- **009:** de "Fuera de alcance", "detener la que está en curso". CA-7: las entradas también se habilitan al detener.
