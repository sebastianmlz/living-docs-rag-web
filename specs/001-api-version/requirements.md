# Versión de la API en el pie

## Objetivo

Mostrar en el pie de la web qué commit de la API está desplegado, o que la API no está disponible. Sirve también como prueba de humo del flujo SDD: es una feature mínima que recorre todos los agentes.

## Historias de usuario

- Como dueño del proyecto, quiero ver en el pie qué commit de la API responde, para confirmar que producción corre el deploy esperado.
- Como visitante, quiero ver si la API no está disponible, para entender por qué la web no podría responder.

## Criterios de aceptación

- [ ] CA-1: Dado que `GET /health` responde 200 con `{"status": "ok", "version": "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b"}`, cuando se carga la página de inicio, entonces el pie muestra `API: 6e6ba69` (los primeros 7 caracteres de `version`).
- [ ] CA-2: Dado que `GET /health` falla en cualquiera de estos casos: responde con un estado que no es 2xx (por ejemplo 503), la petición no llega (error de red), el cuerpo no es JSON, o el JSON no trae un `version` de texto no vacío, cuando se carga la página de inicio, entonces el pie muestra `API: no disponible`.

## Fuera de alcance

- Un estado de carga visible: mientras la API no contesta (Render en frío puede tardar ~50 s), el pie no muestra nada de la versión.
- Timeout propio, reintentos, polling o botón para reintentar: se hace una sola petición al cargar la página.
- Distinguir la causa del error: todos los casos de CA-2 muestran el mismo texto.
- El SHA completo y el link al commit en GitHub.
- Reemplazar la plantilla de `page.tsx`, cambiar el `title`, la `description` o el `lang` del documento.
- `GET /health/db`.
