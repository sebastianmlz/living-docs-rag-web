# Preguntar y leer la respuesta

## Objetivo

Que el visitante pueda hacerle una pregunta a la documentación de FastAPI y leer la respuesta mientras llega, con forma y con el código resaltado, con una experiencia tan fluida como la de los chats de IA conocidos. Una pregunta a la vez. Si algo falla, lo ve en una tarjeta clara, sin perder lo que ya había llegado.

## Historias de usuario

- Como visitante, quiero escribir una pregunta y enviarla con Enter, para no buscar a mano en la documentación.
- Como visitante, quiero ver qué está pasando mientras espero (buscando, generando, escribiendo), para saber que no se colgó.
- Como desarrollador, quiero que el código de la respuesta se vea como código, con colores y un botón de copiar, para usarlo directo.
- Como visitante, quiero saber cuándo terminó la respuesta y poder hacer otra pregunta enseguida.

## Criterios de aceptación

Cada criterio vale en `/es` y en `/en`, con los textos de la interfaz en el idioma de la página. La respuesta del LLM no se traduce.

- [ ] CA-1: Dada la caja vacía, cuando la pregunta, sin espacios al inicio ni al final, tiene menos de 3 caracteres, entonces el botón "Preguntar" está deshabilitado y Enter no envía nada. Con 3 o más, el botón se habilita. La caja no acepta más de 1000 caracteres.
- [ ] CA-2: Dada una pregunta válida, cuando presiona Enter, entonces se envía. Con Shift+Enter, en cambio, se agrega un salto de línea y no se envía.
- [ ] CA-3: Dada una pregunta válida, cuando la envía, entonces se hace un solo `POST /ask` con el cuerpo `{"question": "<pregunta sin espacios al inicio ni al final>"}` y nada más. La caja y el botón quedan deshabilitados, y la pregunta sigue escrita en la caja.
- [ ] CA-4: Dada la bienvenida, cuando envía la primera pregunta, entonces la bienvenida se reemplaza por un encabezado compacto con el logo de FastAPI y el texto "Búsqueda en la documentación de FastAPI". Debajo se ve la pregunta enviada.
- [ ] CA-5: Dada una pregunta enviada, entonces:
  - hasta que llega el evento `sources`, se ve el estado "Buscando en la documentación…" con los segundos transcurridos;
  - desde `sources` hasta el primer `delta`, se ve "Generando respuesta…";
  - con el primer `delta`, el estado desaparece.
- [ ] CA-6: Dada una respuesta en curso, cuando llegan los `delta`, entonces el texto se muestra en orden y como markdown: títulos, listas, negrita, tablas y código en línea. Además:
  - un link se abre en otra pestaña con `rel="noopener noreferrer"`;
  - una imagen no se carga y se ve su texto alternativo;
  - el HTML que venga en el texto se muestra como texto, nunca como elemento.
- [ ] CA-7: Dada una respuesta con un bloque de código, cuando se muestra, entonces el bloque tiene un encabezado con su lenguaje y un botón para copiar que pone el código en el portapapeles.
- [ ] CA-8: Dada una respuesta en curso, entonces se ve un cursor al final del texto. Cuando llega `done` y ya se mostró todo el texto:
  - el cursor desaparece;
  - aparece el aviso "Respuesta completa en N s";
  - la caja y el botón se habilitan, y el foco vuelve a la caja.
- [ ] CA-9: Dada una respuesta completa, cuando envía otra pregunta, entonces la pregunta y la respuesta anteriores desaparecen, y en su lugar se ven la nueva y su progreso.
- [ ] CA-10: Dada una pregunta enviada, cuando algo falla, entonces aparece la tarjeta de error genérica en el lugar de la respuesta, como alerta, con título, explicación y la sugerencia de intentar de nuevo. Cuenta como falla cualquiera de estos casos:
  - una respuesta HTTP que no es 2xx;
  - un error de red;
  - un evento `error`;
  - un evento conocido con datos inválidos;
  - un stream que termina sin `done`.

  En todos los casos no sale el aviso de respuesta completa, la caja se habilita y el foco vuelve a ella. Si ya había llegado texto, queda arriba de la tarjeta.
- [ ] CA-11: Dada una respuesta en curso, cuando llega un evento con un nombre desconocido, entonces se ignora y la respuesta termina con normalidad.

## Revisión visual (la hace el evaluador en el navegador, no un test)

- La bienvenida se encoge y sube hasta convertirse en el encabezado compacto, centrado.
- El estado tiene ícono y shimmer (`AiStatus` de RareUI), con un solo contador de segundos desde el envío.
- El texto aparece palabra a palabra, con un fundido corto por palabra. El ritmo se acelera si se acumula texto.
- Al enviar, la vista vuelve arriba, con el encabezado compacto y la pregunta a la vista, y la respuesta crece hacia abajo sin arrastrar el scroll.
- La caja queda fija al pie de la pantalla y crece hasta unas 6 líneas.
- El aviso final sale abajo al centro, por encima de la caja, con un check animado, y se va solo.
- El código tiene colores de sintaxis en teal, legibles en los dos temas.
- Con `prefers-reduced-motion`, nada se anima: el texto aparece por pedazos completos y no hay shimmer ni fundidos.
- El README tiene el link a https://rareui.com que pide la licencia de RareUI.

## Fuera de alcance

- **Para la 005:** tarjetas de error distintas para cada `code` o tipo de falla; la cuenta regresiva del 429; despertar el servidor con `/health`; un estilo propio para el "no encontrado", que en la 003 se ve como una respuesta normal.
- **Para la 004:** fuentes y citas. Las `[n]` se ven como texto plano.
- **Para la 006:** ejemplos clickeables y métricas.
- **Fuera del MVP:**
  - detener una respuesta;
  - historial de preguntas;
  - opciones avanzadas (`mode`, `k`, `rerank`);
  - compartir la pregunta por URL.
- **Otros:**
  - llevar la respuesta al cambiar de idioma: cada idioma tiene su propia página;
  - traducir la respuesta del LLM.
