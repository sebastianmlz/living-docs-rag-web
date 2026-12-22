# DESIGN.md: identidad visual de living-docs-rag

La sigue toda interfaz del repo. Los valores van en las variables de `src/app/globals.css`. Cambiar algo de acá es una decisión del usuario, no de una tarea.

## Brief

- **Tema:** la documentación de FastAPI.
- **Audiencia:** desarrolladores que buscan una respuesta concreta, y quien revisa el portafolio.
- **Trabajo principal:** hacer una pregunta y poder confiar en la respuesta, porque cita sus fuentes.
- **Forma:** un chat, una pregunta a la vez.

La identidad sale de ese mundo: la documentación técnica, sus notas al margen y el teal de FastAPI. No sale del kit SaaS de siempre.

## Paleta

Dos temas con los mismos roles. El teal es el único acento de acción. El marcador queda reservado para las citas (desde la 004) y no se usa para nada más.

| Rol | Variable de shadcn | Claro ("día") | Oscuro ("noche") |
| --- | --- | --- | --- |
| Papel (fondo) | `--background` | `#F5F8F7` | `#0D1918` |
| Tinta (texto) | `--foreground`, `--card-foreground`, `--popover-foreground` | `#13201E` | `#E3EEEB` |
| Superficie (hover, bloques de código, fondos sutiles) | `--muted`, `--secondary`, `--accent`, `--card`, `--popover` | `#EAF1EF` | `#152523` |
| Grafito (texto secundario) | `--muted-foreground` | `#566663` | `#93A9A4` |
| Regla (bordes, inputs) | `--border`, `--input` | `#D3DDDA` | `#243835` |
| Teal (acción, foco, links) | `--primary`, `--ring` | `#00796B` | `#4DD0B6` |
| Sobre teal | `--primary-foreground` | `#FFFFFF` | `#0D1918` |
| Error | `--destructive` | `#B3261E` | `#F2867E` |
| Marcador (solo citas) | `--highlight` (nueva) | `#F3D27A` | `#5C4A14` |

- `--secondary-foreground` y `--accent-foreground` usan la tinta del tema.
- Contraste revisado: tinta, grafito y teal pasan AA sobre el papel de cada tema, y el texto sobre teal también.
- El oscuro es un teal muy profundo, no un negro neutro: es la misma familia de color que el claro, de noche.

## Tipografía

Una sola familia con dos cortes: **Atkinson Hyperlegible Next** para la interfaz y el texto, y **Atkinson Hyperlegible Mono** para el código. Está diseñada para que cada carácter se distinga (`l` de `1`, `O` de `0`), y eso importa en respuestas llenas de nombres de código. Las dos se cargan con `next/font/google`.

| Uso | Tamaño | Peso | Interlineado |
| --- | --- | --- | --- |
| Título de bienvenida (h1) | `clamp(2rem, 5vw, 3rem)` | 700 | 1.1, tracking −0.01em |
| Título de sección (h2) | 1.5625rem (25px) | 600 | 1.25 |
| Texto | 1rem (16px) | 400 | 1.6 |
| Bajada | 1.25rem (20px) | 400 | 1.5 |
| Pie, detalles | 0.875rem (14px) | 400 | 1.4 |
| Código | 0.9375rem (15px) | 400 | 1.55 |

- La escala es de tercera mayor (×1.25).
- Sin mayúsculas sostenidas en etiquetas, y sin una palabra destacada dentro de un título.

## Layout

Una columna de lectura de 68ch como máximo. En la portada va alineada a la izquierda, con el nombre del sitio. Con una pregunta en pantalla, la columna va centrada en la pantalla, y desde 1280px el margen a su derecha (unos 18rem como mínimo) queda reservado para las fuentes como notas al margen (desde la 004). En móvil, todo en una columna con 16px de margen lateral.

```
┌─────────────────────────────────────────────────────────────────────┐
│ living-docs-rag                                     ES  EN    ☾       │  encabezado
│                                                                       │
│                                                                       │
│     ⚡ (logo FastAPI)                                                  │
│     ¿Qué quieres saber de FastAPI?                    ┊                │  columna ≤ 68ch
│     Las respuestas salen de la documentación…         ┊  margen para   │
│                                                       ┊  las fuentes   │
│                                                       ┊  (004)         │
│     [ caja de pregunta, anclada abajo (003) ]                         │
│ Proyecto independiente, no afiliado a FastAPI.     Código en GitHub   │  pie
└─────────────────────────────────────────────────────────────────────┘
```

- **La bienvenida** arranca en el tercio superior, no centrada en la pantalla, y alineada con el nombre del sitio.
- **Volver a la portada:** el nombre del sitio y el encabezado compacto llevan a la portada (desde la 1.5.0). Se ven igual que antes, sin subrayado ni color de link.
- **El encabezado y el pie** usan el mismo contenedor que la columna, sin bordes ni sombras: los separa el espacio. El pie lleva la aclaración de proyecto independiente, alineada a la izquierda con el nombre del sitio, y desde la 1.5.0 un link al código en GitHub, a la derecha o debajo si no entra.
- **Radios:** 6px en controles e inputs, nada de tarjetas redondeadas en serie. Sin sombras decorativas y sin degradados.

### Pregunta y respuesta (desde la 003)

```
┌─────────────────────────────────────────────────────────────────────┐
│ living-docs-rag     ⚡ Búsqueda en la documentación de FastAPI   ES EN ☾ │  encabezado, con el compacto al centro
│                                                                       │
│          ¿Cómo declaro un parámetro de query opcional?                │  la pregunta (h2), columna centrada
│          ◌ Buscando en la documentación…  3 s                         │  estado (hasta el primer texto)
│          Para declararlo, usa un valor por defecto [1]…▍              │  respuesta + cursor
│          ┌ python ───────────────────────────── Copiar ┐              │
│          │ 1  def read(q: str | None = None): ...      │   ┊ fuentes  │  CodeBlock; fuentes al margen (004)
│          └─────────────────────────────────────────────┘              │
│          ┌──────────────────────────────────────┐ ┌───────────┐       │
│          │ Pregunta algo sobre FastAPI…         │ │ Preguntar │       │  caja fija al pie, vacía
│          └──────────────────────────────────────┘ └───────────┘       │
└─────────────────────────────────────────────────────────────────────┘
```

- **Encabezado compacto:** al enviar la primera pregunta, la bienvenida se encoge y sube hasta la fila del encabezado del sitio: el logo (28px) y el título en 1.25rem/600, centrados entre el nombre del sitio y los botones de idioma y tema. Debajo de 1280px no entran los dos: el nombre del sitio se oculta mientras hay una pregunta en pantalla, y el compacto ocupa su lugar a la izquierda, con el logo de 24px y el título en 1rem (0.9375rem en móvil), en hasta dos líneas; debajo de 640px, hasta tres (desde la 009), porque el encabezado suma el botón del historial.
- **La conversación** (pregunta, estado, respuesta y caja) va en la columna centrada. El paso de "portada" a "lectura" se nota en que todo se centra.
- **La pregunta** es un título de sección (h2), alineada con la columna.
- **La caja** queda fija al pie de la pantalla, sobre el papel, sin sombra ni vidrio. Se vacía al enviar, porque la pregunta ya se ve arriba; si la respuesta falla, la pregunta vuelve a la caja para reintentar con un Enter. El `textarea` lleva borde de regla, radio de 6px y anillo teal con el foco, y crece hasta 6 líneas. El botón tiene texto ("Preguntar"), es teal y se hunde 1px al presionarlo. Sin íconos de flecha.
- **La respuesta:**
  - texto en 1rem/1.6;
  - títulos de la respuesta en 1.25rem/600 y 1rem/600;
  - listas con sangría de 1.25rem;
  - tablas con bordes de regla;
  - links en teal con subrayado.
- **Código en línea:** una pastilla sobre la superficie, en la mono a 0.9375em, con radio de 4px.
- **Bloques de código:** `CodeBlock` de RareUI con el acento `#009688`, el teal de FastAPI. Los colores de sintaxis salen de ese acento, en los dos temas.
- **Error:** un bloque sobre la superficie, con borde izquierdo de 3px en `--destructive`, ícono de alerta, título, explicación y qué hacer. Va en el lugar de la respuesta, debajo del texto parcial si lo hay. Desde la 005 es el `Alert` de shadcn (ver "Estados de la respuesta").
- **Aviso final:** abajo al centro, por encima de la caja, sobre `--popover`, con borde de regla y check teal. Se va solo a los 3 s. Con el panel del historial abierto no sale (desde la 009).
- **Métrica (desde la 006):** debajo de la respuesta o del bloque "no encontrado", 1rem más abajo, una sola línea en grafito a 0.875rem/1.4 con cifras tabulares: "Búsqueda: 0,7 s". Es una nota al pie, no un panel de estadísticas. En un ejemplo guardado (desde la 007) o una respuesta del historial (desde la 009), la misma línea dice en cambio "Respuesta guardada el 17 de diciembre de 2026", sin ícono ni etiqueta.

### Portada: carga y ejemplos (desde la 006)

```
│     ⚡ (logo FastAPI)                                                  │
│     ¿Qué quieres saber de FastAPI?                                     │
│     Las respuestas salen de la documentación…                          │
│                                                                        │
│     Pregunta con un clic:                                              │  etiqueta en grafito
│     ¿Cómo declaro un parámetro de query opcional?                      │  preguntas en teal,
│     ¿Cómo comparto lógica entre endpoints con Depends?                 │  una por línea
│     ¿Cómo lanzo varios workers de Uvicorn?                             │
│                                                                        │
│     Preparando el buscador… La primera pregunta puede tardar unos…     │  aviso de carga (solo si tarda)
│     ━━━━━━━━━──────────────────────────────────────────────            │  pista de 2px
│     [ caja de pregunta ]                                               │
```

- **Los ejemplos:** debajo de la bajada, con 2rem de aire arriba. La etiqueta va en grafito a 0.875rem/1.4. Cada pregunta es un botón `link` en su propia línea: teal a 1rem, alineada a la izquierda, subrayada solo con el hover, con 36px de alto como mínimo. No son chips ni tarjetas, y no llevan íconos ni flechas. Se van con la primera pregunta.
- **El aviso de carga:** aparece solo si el buscador tarda más de 2 s en responder al cargar la página, y solo en la portada. Va encima de la caja, alineado con ella: una línea en grafito a 0.875rem/1.4, y debajo una pista de 2px de alto y de todo el ancho, en el color de la regla, por la que cruza sin fin un tramo de un tercio del ancho en grafito. Sin teal, porque no se puede tocar. Habla de "el buscador", nunca de "el servidor".

### Fuentes y citas (desde la 004)

```
          Para declararlo, usa un valor por defecto ¹ y …          Fuentes
          …con Depends ² ³.                                        ¹ Optional parameters
                                                                     Query Parameters
                                                                   ² First Steps
                                                                     Tutorial - User Guide › Dependencies
```

- **Las fuentes son notas al margen**, no tarjetas:
  - desde la 007, aparecen cuando la respuesta terminó, no mientras se escribe;
  - desde 1280px, una columna de 16rem a 2rem a la derecha de la respuesta, alineada con su primera línea, que sigue a la vista al bajar;
  - debajo de 1280px, después de la respuesta, separada por una regla arriba;
  - título "Fuentes" en 1rem/600;
  - cada entrada es una fila: el número en pastilla, el título de la sección como link teal subrayado, y debajo la ruta de títulos en grafito a 0.875rem, con los tramos separados por `›`;
  - sin bordes por entrada, sin favicons y sin íconos de link externo.
- **La cita** es una pastilla en superíndice:
  - 0.75em, peso 600, cifras tabulares;
  - fondo de superficie, número teal y radio de 4px;
  - va arriba y centrada en un botón invisible de 36×36px, para que cada cita se pueda tocar sola: también en `[1][2]`, y con dos citas en líneas seguidas. Por eso queda un poco más de aire alrededor de la cita que un espacio, y una línea con cita queda un poco más alta que las demás.

  La misma pastilla numera las fuentes: es lo que las une a la vista.

  Mientras no están las fuentes (desde la 007), la cita se ve igual pero con el número en grafito, y no se puede tocar. Pasa a teal, en `--duration-fast`, cuando aparecen.
- **El marcador** (`--highlight`, con texto en tinta) une una cita con su fuente:
  - al señalar una cita con el puntero o el foco, pinta esa cita y su fuente, no las otras citas de la misma fuente;
  - al señalar una fuente de la lista, pinta la fuente y todas sus citas;
  - un clic en una cita deja su fuente pintada un momento.

  No se usa para nada más.
- **Una fuente no citada**, con la respuesta completa:
  - la pastilla queda sin relleno, con borde de regla y el número en grafito;
  - el título va en grafito, todavía subrayado, porque sigue siendo un link.
- **El tooltip de la cita:** superficie `--popover`, borde de regla, radio de 6px y sin sombra. Muestra el título en 0.875rem/600 y la ruta en grafito.

### Estados de la respuesta (desde la 005)

```
          ▍ ⊘ No encontré esto en la documentación
          ▍   Solo respondo con la documentación de FastAPI, y ahí…
          ▍   Si es sobre FastAPI, prueba reformularla…

          ▍ ⚠ Llegaste al límite de preguntas de hoy
          ▍   Esta demo tiene un límite diario de preguntas por visitante.
          ▍   Se renueva a las 14:12 (en 5 h 12 min).
```

- **Una sola pieza para el error y el "no encontrado":** el `Alert` de shadcn sobre la superficie, con borde izquierdo de 3px, radio de 6px y sin sombra.
  - **Error:** borde e ícono de alerta en `--destructive`.
  - **No encontrado:** borde e ícono de búsqueda en grafito. No es una falla: no lleva rojo.
- **El texto del backend no se muestra:** título y explicación salen del diccionario, según el tipo de error o el "no encontrado".
- **"Reintentar":** botón `outline`, de 36px de alto, con borde de regla y texto en tinta, debajo del texto de la tarjeta. No es teal: el teal queda para "Preguntar".
- **La cuenta del límite:** una frase en tinta con la hora local de renovación y lo que falta. Las horas y los minutos ruedan como un odómetro (`animated-counter` de RareUI), con cifras tabulares. No es un reloj grande ni una barra de progreso.
- **Un "no encontrado" no muestra fuentes** (desde la 007): el bloque dice que la app solo responde con la documentación de FastAPI y sugiere reformular. No cuenta ni lista las secciones que revisó: si la pregunta no es sobre FastAPI, serían ruido.

### Historial (desde la 009)

```
                              ES EN  ↺  ☾
        ┊ Historial                     ✕ │
        ┊                                 │
        ┊ ¿Cómo declaro un parámetro   🗑 │
        ┊ de query opcional?              │
        ┊ 19 de diciembre de 2026         │
        ┊ ─────────────────────────────── │
        ┊ ¿Qué hace Depends?           🗑 │
        ┊ 18 de diciembre de 2026         │
        ┊                                 │
        ┊ Se guarda solo en este          │
        ┊ navegador.         Borrar todo  │
```

- **El botón:** un ícono de reloj entre el idioma y el tema, con el mismo tamaño y los mismos colores que el de tema. Está siempre, aunque no haya nada guardado. Debajo de 640px, los controles del encabezado van a 4px entre sí.
- **El panel** es el índice de un cuaderno, no una bandeja de tarjetas:
  - entra desde la derecha, a toda la altura, con 24rem de ancho; en el celular deja a la vista 3rem de la página;
  - va sobre el papel, con una regla en su borde izquierdo, sin sombra, sin esquinas redondeadas y sin desenfocar lo de atrás;
  - detrás, un velo liso: la tinta del tema claro al 25 % de día, y negro al 50 % de noche.
- **Cada entrada:** la pregunta en tinta a 1rem, en dos líneas como máximo, y debajo la fecha en grafito a 0.875rem. Las separa una regla. Toda la fila abre la respuesta, menos el botón de borrar, y con el puntero encima toma el fondo de superficie. La pregunta no va en teal: con veinte seguidas, el acento dejaría de marcar algo.
- **Borrar una:** un ícono en grafito a la derecha, de 36px, siempre a la vista, porque en el celular no hay hover.
- **El pie** queda fijo, con una regla arriba: el aviso en grafito a 0.875rem y "Borrar todo" como botón `ghost`. La confirmación ocupa ese mismo lugar, y "Sí, borrar" es lo único en `--destructive`.
- **Vacío:** una frase en grafito debajo del título, sin ilustración ni ícono.

### Detener (desde la 010)

```
          Para declararlo, usa un valor por defecto ¹ y
          Respuesta detenida
          ┌──────────────────────────────────────┐ ┌───────────┐
          │ ¿Cómo declaro un parámetro de query… │ │ Preguntar │  la pregunta vuelve, seleccionada
          └──────────────────────────────────────┘ └───────────┘
```

- **"Detener"** ocupa el lugar de "Preguntar" mientras llega una respuesta. Es un botón `outline` con texto en tinta, sin ícono, del alto y el ancho de "Preguntar": la caja no cambia de tamaño. No es teal: el teal queda para "Preguntar".
- **"Respuesta detenida"** es una nota al pie, no un error: una línea en grafito a 0.875rem/1.4, en el lugar de la métrica, sin ícono ni tarjeta. Sin texto de respuesta, queda sola debajo de la pregunta.
- El botón y la marca cambian en el acto, sin animación.

### Copiar y compartir (desde la 011)

```
          Para declararlo, usa un valor por defecto ¹ y …
          Búsqueda: 0,7 s
          Copiar respuesta   Copiar enlace
```

- **Los dos botones** son parte de la nota al pie de la respuesta: una fila debajo de la métrica o de "Respuesta guardada el…", 0.5rem más abajo. Su texto queda alineado con el de la respuesta.
- Son botones `ghost` de 36px de alto, con texto en grafito a 0.875rem y fondo de superficie con el puntero encima. Sin ícono, sin borde y sin teal: el teal queda para "Preguntar".
- **El resultado** ("Copiado" o "No se pudo copiar") reemplaza el texto del botón por 2 s, en tinta, sin cambiar su ancho. La falla no va en rojo: no se perdió nada.
- El texto cambia en el acto, sin animación.

## Principios

1. **El texto primero.** Las respuestas son documentos cortos: columna angosta, interlineado generoso, código bien distinguible.
2. **Las fuentes son estructura, no adorno.** Van al margen, como notas de un manual técnico. El marcador amarillo existe solo para unir una cita `[n]` con su fuente.
3. **Un solo acento.** El teal marca lo que se puede tocar y el foco. Nada más lleva color. La única excepción son los colores de sintaxis dentro de los bloques de código, que salen del mismo teal.
4. **Movimiento solo como respuesta a una acción:** cambiar de tema, cambiar de idioma, enviar una pregunta y el texto que llega en streaming. Sin animaciones de entrada al cargar la página. Con `prefers-reduced-motion`, todo es instantáneo. Las únicas excepciones muestran una espera real: la cuenta del límite (005) y la barra de carga (006).
5. **Lo que se evita:** grillas de tarjetas iguales, degradados, vidrio, etiquetas en mayúsculas sobre los títulos, etiquetas en monoespaciada, cadenas con puntos medios (`A · B · C`) y flechas `→` en botones o links.

## Movimiento

| Token | Valor | Uso |
| --- | --- | --- |
| `--duration-fast` | 120ms | Salidas, cambios de color |
| `--duration-base` | 240ms | Entradas |
| `--duration-reveal` | 450ms | Revelado circular del tema |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Todo lo que entra |

- **Cambio de tema:** el tema nuevo se expande en un círculo desde el botón. El ícono rota y escala entre sol y luna.
- **Cambio de idioma (desde la 008):** los textos de la interfaz se borran y se reescriben, como una respuesta. El viejo se desvanece en `--duration-fast` y el nuevo aparece palabra por palabra, de arriba hacia abajo, con el mismo fundido de `--duration-base`. Van 30ms entre palabras, o menos si hay muchas: todo termina en menos de 1 s. La pregunta, la respuesta y los títulos de las fuentes no se mueven ni se animan. El estado en curso usa su propio reemplazo, el mismo de cuando cambia de fase.
- **Primera pregunta (desde la 003):** la bienvenida se encoge y sube hasta el encabezado compacto en `--duration-reveal`, la caja se desliza de la izquierda al centro y la pregunta entra subiendo 8px.
- **Mientras espera:** el estado (`AiStatus` de RareUI) muestra un ícono por fase y un shimmer en tinta y grafito, con los segundos desde el envío.
- **Mientras escribe:** cada palabra aparece con un fundido de `--duration-base`, a un ritmo que se acelera si se acumula texto. Al final del texto parpadea un cursor teal de 2px.
- **Al terminar:** el aviso de "respuesta completa" entra con un check animado.
- **Fuentes (desde la 004; en cascada desde la 007):** al terminar la respuesta, cada fuente entra con un fundido de `--duration-base`, 120ms después de la anterior, y el título entra con la primera. Con movimiento reducido, todas juntas y sin fundido. El marcador aparece y se va en `--duration-fast`. El clic en una cita baja suave hasta su fuente.
- **Cuenta del límite (desde la 005):** los números ruedan en `--duration-base` cuando cambia el minuto. No responde a una acción, y se acepta porque cuenta un tiempo real. Con movimiento reducido, el número cambia sin rodar.
- **Historial (desde la 009):** el panel se desliza desde el borde derecho en `--duration-base` y se va en `--duration-fast`, y el velo aparece y se va con él. La respuesta elegida entra cuando el panel ya se fue, con el mismo movimiento que una pregunta nueva. Una entrada borrada desaparece en el acto. Con movimiento reducido, el panel aparece y se va sin deslizarse.
- **Carga (desde la 006):** el aviso entra con un fundido de `--duration-base` y se va con uno de `--duration-fast`. El tramo de la barra cruza la pista cada 1,4 s, con `ease-in-out`, sin fin. Como la cuenta, no responde a una acción: muestra una espera real. Con movimiento reducido, el tramo queda quieto al principio de la pista y no hay fundidos.

## Marcas ajenas y piezas externas

- **Logo de FastAPI:** el de simple-icons (CC0), en teal, como referencia al tema del producto. El pie aclara que el proyecto es independiente y no está afiliado a FastAPI. Sin logo de Python.
- **RareUI:** piezas puntuales, solo cuando un `design.md` las pide. Desde la 003 se usan `AiStatus`, `CodeBlock` y `toast`, y desde la 005 `AnimatedCounter`, teñidas con la paleta de acá y no con sus grises por defecto. El link a https://rareui.com que exige su licencia va en el README (sección Credits).

## Foco y accesibilidad

- Foco visible en todo lo interactivo: anillo de 2px en teal con 2px de separación.
- Objetivos táctiles de 36px como mínimo.
- Los dos temas pasan AA.
