# Tareas: Carga, ejemplos y métrica

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. complejidad: alta va directo a Gemini 4 Carbon. "implementador: astra" (opcional, solo si el usuario lo pide) la implementa GPT-6.3 Astra en Codex, a prueba. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #49
Rama: feat/006-wake-examples-and-metric

- [x] T1: Un solo pedido a `/health`, compartido.
  - Agrega `createHealthStore` y sus tipos, con el umbral de carga de 2 s, según el contrato de `design.md`. Es lógica pura: se prueba con relojes falsos.
  - Agrega `useHealth`, con un solo store por página. `ApiVersion` lo usa en vez de pedir `/health` por su cuenta.
  - Por qué: el pie y la portada necesitan el mismo pedido, y despertar al servidor dos veces no tiene sentido.
  - El pie se ve igual que hoy: `e2e/api-version.spec.ts` sigue pasando sin cambios.
  - cubre: CA-1 y CA-3 (la lógica y el pie)
  - archivos: `src/lib/api/health-status.ts` (nuevo), `src/components/health/use-health.ts` (nuevo), `src/components/api-version.tsx`; tests: `src/lib/api/health-status.test.ts` (nuevo)
  - complejidad: media

- [x] T2: El aviso de carga y el estado "Preparando el buscador…".
  - Agrega `statusPhase` (pura), y `AskStatus` suma la fase `waking`. Si llega un evento de la respuesta durante la carga (las fuentes, o un texto sin fuentes), el estado sigue como hoy.
  - Agrega `WakeNotice`, con la barra de `DESIGN.md` y su animación en `globals.css`. Va encima de la caja, solo en la portada y durante la carga, y sigue en el idioma nuevo si se cambia de idioma, sin otro pedido a `/health`.
  - `AskPanel` lee `useHealth`, usa `statusPhase`, y la región `role="status"` anuncia el aviso.
  - Agrega `ask.waking` y `ask.wakingHint` a los diccionarios.
  - El tester escribe `e2e/support/health.ts` (`mockHealth`, `holdHealth` y `HEALTH_VERSION`), y suma `mockHealth` en un `test.beforeEach` a los tres e2e de antes que esperan "Buscando en la documentación…", para que no dependan del DNS. En `ask-panel.test.tsx` simula `useHealth`, para que montar `AskPanel` nunca pida `/health` desde Vitest. Los tests de carga pausan el reloj antes de navegar.
  - cubre: CA-1, CA-2, CA-3, CA-4
  - archivos: `src/lib/ask/status.ts` (nuevo), `src/components/ask/ask-status.tsx`, `src/components/ask/wake-notice.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/app/globals.css`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `src/lib/ask/status.test.ts` (nuevo), `e2e/support/health.ts` (nuevo), `e2e/wake.spec.ts` (nuevo), `e2e/ask-flow.spec.ts`, `e2e/ask-errors.spec.ts`, `e2e/ask-not-found.spec.ts`, `src/components/ask/ask-panel.test.tsx`
  - complejidad: media

- [x] T3: Las preguntas de ejemplo.
  - Agrega `ExampleQuestions`: la etiqueta y los tres botones. `AskPanel` lo muestra solo en la portada, y un clic envía la pregunta como si se hubiera escrito. Mientras corre la respuesta, el foco no queda en `body`, igual que con "Reintentar".
  - Las preguntas largas se parten en líneas: a 320px ninguna se sale de la pantalla, y cada botón mide al menos 36px. `button.tsx` no cambia.
  - Los ejemplos siguen habilitados durante la carga.
  - Agrega `ask.examples` a los diccionarios.
  - cubre: CA-1 (los ejemplos durante la carga), CA-5, CA-6
  - archivos: `src/components/ask/example-questions.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/examples.spec.ts` (nuevo)
  - complejidad: baja

- [x] T4: La métrica de la búsqueda.
  - `AskState` suma `retrievalMs`, que `done` guarda y `useAsk` saca del evento.
  - Agrega `formatSearchSeconds` (pura) y `SearchTime`. `AskPanel` recibe `lang` de `page.tsx` y muestra la línea con la respuesta completa o el "no encontrado".
  - Agrega `ask.searchTime` a los diccionarios.
  - El tester suma `retrievalMs: null` al estado `initial` y a los `toEqual` de estado completo de `state.test.ts`, `retrievalMs` a las llamadas a `done`, y `lang="es"` al `render` de `ask-panel.test.tsx`.
  - cubre: CA-7
  - archivos: `src/lib/ask/state.ts`, `src/components/ask/use-ask.ts`, `src/lib/ask/search-time.ts` (nuevo), `src/components/ask/search-time.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/app/[lang]/page.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `src/lib/ask/search-time.test.ts` (nuevo), `src/lib/ask/state.test.ts`, `src/components/ask/ask-panel.test.tsx`, `e2e/search-time.spec.ts` (nuevo)
  - complejidad: media

- [x] T5: Arreglos de la auditoría de la rama.
  - Ejemplos visibles al cargar (observación T3): a 360×640, con `/health` ya respondido y sin desplazar la página, las tres preguntas de ejemplo se ven enteras por encima de la caja fija (el borde inferior de cada botón queda sobre el borde superior del contenedor de la caja).
  - Ejemplo con foco y aviso (hallazgo 1): a 320×640, con un ejemplo enfocado con el teclado y `/health` sin responder, cuando aparece el aviso a los 2 s (con el reloj controlado), ese ejemplo queda entero a la vista, sin que lo tape la caja ni el aviso. Vale para cualquiera de los tres ejemplos.
  - La caja no salta con el aviso (observación T2): cuando el aviso aparece y cuando se va, el campo de texto de la caja queda en la misma posición vertical en la pantalla (1 px de tolerancia), a 1280×800 y a 360×640. Esto no puede romper los dos puntos anteriores.
  - Fundido de salida al enviar (hallazgo 3): si se envía una pregunta durante la carga, el aviso no se desmonta de golpe: hace su salida de 120 ms y después deja de estar en el DOM. Con `prefers-reduced-motion` se va enseguida, como hoy. El aviso ya maneja la salida con estado propio, la guarda `onScreen` de las páginas ocultas y un temporizador de respaldo (observación T2): el arreglo no puede volver a traer el rechazo de T2 (el aviso que reaparecía al volver a una página oculta).
  - La métrica después del texto (hallazgo 2): con la respuesta completa (`done` recibido y el texto revelado) pero el componente de Markdown todavía cargando, la métrica no aparece; aparece cuando el texto de la respuesta ya está en pantalla. Se prueba retrasando la carga del Markdown. El "no encontrado" sin texto de respuesta sigue mostrando la métrica como hoy.
  - Limpieza (observaciones T1 y T3): `fetchApiVersion` (`src/lib/api/health.ts`) deja el parámetro `signal`, que nadie usa; el botón de `example-questions.tsx` deja la clase `shrink`, que no hace nada.
  - Todo lo demás sigue igual: los e2e y unitarios existentes pasan sin cambiar lo que comprueban.
  - cubre: CA-1, CA-4, CA-5, CA-7
  - archivos: `src/components/ask/ask-panel.tsx`, `src/components/ask/wake-notice.tsx`, `src/components/ask/example-questions.tsx`, `src/components/ask/answer.tsx`, `src/lib/api/health.ts`, `src/app/globals.css`; tests: `e2e/examples.spec.ts`, `e2e/wake.spec.ts`, `e2e/search-time.spec.ts`, `src/components/ask/ask-panel.test.tsx`
  - complejidad: alta
