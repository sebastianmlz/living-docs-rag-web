# Tareas: Fuentes al final y ejemplos instantáneos

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

<!-- Ninguna tarea llama a la API real ni gasta cuota. Generar las respuestas guardadas no es una tarea: lo hace el usuario después (ver el final). -->

Issue: #65
Rama: feat/007-sources-last-and-saved-examples

- [x] T1: Quitar la versión de la API del pie.
  - El pie queda solo con la aclaración, alineada a la izquierda. Se borran `ApiVersion`, su e2e y `footer.apiUnavailable`.
  - `/health` se sigue pidiendo una vez, para el aviso de carga. El store deja de guardar una versión que ya nadie muestra.
  - La plantilla de bugs deja de pedir el texto `API:` del pie, que ya no existe.
  - Los e2e que usaban la versión como señal de que `/health` respondió necesitan otra: ver "Tests de antes que cambian".
  - cubre: CA-1
  - archivos: `src/components/api-version.tsx` (se borra), `src/components/layout/site-footer.tsx`, `src/components/health/use-health.ts`, `src/lib/api/health.ts`, `src/lib/api/health-status.ts`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, `.github/ISSUE_TEMPLATE/bug.yml`; tests: `src/lib/api/health-status.test.ts`, `e2e/api-version.spec.ts` (se borra), `e2e/home.spec.ts`, `e2e/wake.spec.ts`, `e2e/examples.spec.ts`, `e2e/support/health.ts`
  - complejidad: media

- [x] T2: Las fuentes aparecen al terminar, y las citas se activan con ellas.
  - Agrega `shownSources` (pura). La lista sale con la respuesta terminada, o con una falla que dejó texto en pantalla. El "no encontrado" todavía muestra su lista: eso cambia en T4.
  - Mientras no hay lista, las citas se ven pero no hacen nada. Al activarse, ni se mueven ni repiten el fundido.
  - Se quita de `CitationsProvider` lo que solo servía para un clic antes de `done`.
  - cubre: CA-2, CA-4, CA-5
  - archivos: `src/lib/ask/state.ts`, `src/components/ask/ask-panel.tsx`, `src/components/ask/citation.tsx`, `src/components/ask/citations-context.tsx`; tests: `src/lib/ask/state.test.ts`, `src/components/ask/ask-panel.test.tsx`, `e2e/ask-sources.spec.ts`, `e2e/ask-citations.spec.ts`, `e2e/ask-errors.spec.ts`
  - complejidad: media

- [ ] T3: Las fuentes entran de a una.
  - Cada fuente se funde 120 ms después de la anterior. Con movimiento reducido, todas juntas y sin animación.
  - La lista espera a saber cuáles no están citadas, para que ninguna cambie de color después de entrar. Si ese cálculo falla, las fuentes aparecen igual.
  - cubre: CA-3
  - archivos: `src/components/ask/source-list.tsx`, `src/components/ask/use-cited-ids.ts`, `src/components/ask/ask-panel.tsx`, `src/app/globals.css`; tests: `e2e/ask-sources.spec.ts`
  - complejidad: baja

- [ ] T4: "No encontrado" sin fuentes.
  - `shownSources` devuelve `[]` en `not_found`. El bloque sigue diciendo cuántas secciones revisó, y deja de invitar a leerlas.
  - Se borran los dos textos que ya nadie usa.
  - cubre: CA-6
  - archivos: `src/lib/ask/state.ts`, `src/components/ask/ask-panel.tsx`, `src/components/ask/not-found-card.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `src/lib/ask/state.test.ts`, `e2e/ask-not-found.spec.ts`
  - complejidad: baja

- [ ] T5: Los archivos de ejemplos y su validación.
  - Crea `public/examples/es.json` y `en.json` con las preguntas del diccionario y `answer: null`, y `parseSavedExamples`, que valida el formato.
  - Agrega `savedAnswerProblem`, la única regla de qué respuesta guardada sirve. La van a usar también la página (T6) y el script (T7), para que nunca den resultados distintos.
  - cubre: CA-11
  - archivos: `public/examples/es.json` (nuevo), `public/examples/en.json` (nuevo), `src/lib/ask/saved-examples.ts` (nuevo), `src/lib/ask/saved-answer-check.ts` (nuevo), `src/lib/ask/events.ts`; tests: `src/lib/ask/saved-examples.test.ts` (nuevo), `src/lib/ask/saved-answer-check.test.ts` (nuevo)
  - complejidad: baja

- [ ] T6: Los ejemplos muestran su respuesta guardada.
  - La página carga los ejemplos de su idioma después de hidratar. Un clic muestra la respuesta guardada, entera y sin llamar a la API. Sin una respuesta guardada que sirva, pregunta en vivo como hoy.
  - Si el archivo todavía carga, el clic lo espera con "Buscando en la documentación…", aunque el buscador se esté preparando.
  - Después de una respuesta guardada se puede enviar otra pregunta: el bloqueo de envíos de `useAsk` se libera.
  - Agrega `SavedNote` en el lugar de la métrica, y la región de estado la anuncia. No sale el aviso "Respuesta completa".
  - Los tests que hacen clic en un ejemplo simulan el archivo, para no romperse cuando se guarden las respuestas reales.
  - El README (en inglés) dice que los ejemplos son respuestas guardadas.
  - cubre: CA-7, CA-8, CA-9
  - archivos: `src/lib/ask/saved-examples.ts`, `src/lib/ask/saved-date.ts` (nuevo), `src/lib/ask/state.ts`, `src/components/ask/use-ask.ts`, `src/components/ask/saved-note.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, `README.md`; tests: `src/lib/ask/saved-examples.test.ts`, `src/lib/ask/saved-date.test.ts` (nuevo), `src/lib/ask/state.test.ts`, `src/components/ask/ask-panel.test.tsx`, `e2e/support/examples.ts` (nuevo), `e2e/examples.spec.ts`
  - complejidad: media

- [ ] T7: El script que llena los ejemplos.
  - Agrega `pnpm examples:pull`, en TypeScript con `tsx`, para usar `streamAsk` y `savedAnswerProblem` en vez de copiarlos. `captureExamples` recibe la red, la espera y el disco como parámetros, para probarla sin la API.
  - Nadie lo corre contra producción: para probar la CLI se usan `API_URL` y `EXAMPLES_DIR`. Los dos JSON siguen con `answer: null`.
  - El README (en inglés) suma el comando a su tabla.
  - cubre: CA-10
  - archivos: `scripts/pull-examples.ts` (nuevo), `src/lib/ask/capture-examples.ts` (nuevo), `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` (con `pnpm add`), `README.md`; tests: `src/lib/ask/capture-examples.test.ts` (nuevo)
  - complejidad: media

## Después, a mano (el usuario, cuando haya cupo)

No bloquea el PR: hasta entonces, los ejemplos van a la API como hoy.

1. `pnpm examples:pull`. Guarda hasta 5 respuestas por día desde la misma red; al día siguiente, el mismo comando pide la que falta.
2. Leer las 6 respuestas: quedan fijas en la portada.
3. `pnpm test`, y commitear `public/examples/`.
