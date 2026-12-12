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

Una columna de lectura de 68ch como máximo, alineada a la izquierda. En pantallas de 1280px o más, la columna deja a su derecha un margen de unos 18rem, reservado para las fuentes como notas al margen (desde la 004). En móvil, todo en una columna con 16px de margen lateral.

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
│ ● API: 6e6ba69                Proyecto independiente, no afiliado…    │  pie
└─────────────────────────────────────────────────────────────────────┘
```

- **La bienvenida** arranca en el tercio superior, no centrada en la pantalla, y alineada con la columna.
- **El encabezado y el pie** usan el mismo contenedor que la columna, sin bordes ni sombras: los separa el espacio.
- **Radios:** 6px en controles e inputs, nada de tarjetas redondeadas en serie. Sin sombras decorativas y sin degradados.

## Principios

1. **El texto primero.** Las respuestas son documentos cortos: columna angosta, interlineado generoso, código bien distinguible.
2. **Las fuentes son estructura, no adorno.** Van al margen, como notas de un manual técnico. El marcador amarillo existe solo para unir una cita `[n]` con su fuente.
3. **Un solo acento.** El teal marca lo que se puede tocar y el foco. Nada más lleva color.
4. **Movimiento solo como respuesta a una acción:** cambiar de tema, cambiar de idioma y, más adelante, el texto que llega en streaming. Sin animaciones de entrada al cargar la página. Con `prefers-reduced-motion`, todo es instantáneo.
5. **Lo que se evita:** grillas de tarjetas iguales, degradados, vidrio, etiquetas en mayúsculas sobre los títulos, etiquetas en monoespaciada, cadenas con puntos medios (`A · B · C`) y flechas `→` en botones o links.

## Movimiento

| Token | Valor | Uso |
| --- | --- | --- |
| `--duration-fast` | 120ms | Salidas, cambios de color |
| `--duration-base` | 240ms | Entradas |
| `--duration-reveal` | 450ms | Revelado circular del tema |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Todo lo que entra |

- **Cambio de tema:** el tema nuevo se expande en un círculo desde el botón. El ícono rota y escala entre sol y luna.
- **Cambio de idioma:** los textos que cambian se reemplazan en cascada, de arriba hacia abajo. El viejo se desvanece y el nuevo baja 8px mientras aparece, con 60ms de diferencia entre bloques.

## Marcas ajenas y piezas externas

- **Logo de FastAPI:** el de simple-icons (CC0), en teal, como referencia al tema del producto. El pie aclara que el proyecto es independiente y no está afiliado a FastAPI. Sin logo de Python.
- **RareUI:** piezas puntuales, solo cuando un `design.md` las pide. La primera es `AiStatus`, en la 003. Exige un link visible a https://rareui.com en el pie o el README.

## Foco y accesibilidad

- Foco visible en todo lo interactivo: anillo de 2px en teal con 2px de separación.
- Objetivos táctiles de 36px como mínimo.
- Los dos temas pasan AA.
