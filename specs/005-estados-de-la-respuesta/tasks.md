# Tareas: Estados de la respuesta

<!-- Tareas chicas, cada una trazable a un criterio. Una tarea = un commit. complejidad: alta va directo a Gemini 4 Carbon. "implementador: astra" (opcional, solo si el usuario lo pide) la implementa GPT-6.3 Astra en Codex, a prueba. En la 005 el usuario pidió Neon en T1 y T3 (lógica pura) y Astra en T2, T4 y T5 (interfaz), para ver a Astra con el diseño. El issue y la rama los completa el orquestador al arrancar /flujo-sdd; la rama va en inglés aunque la carpeta no lo esté. -->

Issue: #33
Rama: feat/005-response-states

- [x] T1: Lógica del "no encontrado".
  - Agrega `no-answer.ts` (`NO_ANSWER`, `isNoAnswer` y `couldBeNoAnswer`), según el contrato de `design.md`.
  - `AskState` suma `notFound` y la fase `not_found`. `done` lleva `llmCalled` y decide `notFound`, y `revealed` pasa a `not_found` o a `complete`. Agrega `visibleText`.
  - `useAsk` despacha `done` con `llmCalled`.
  - `isNoAnswer` y `couldBeNoAnswer` usan la misma normalización: todo prefijo de una variante aceptada queda retenido.
  - Solo lógica y tests unitarios: la interfaz todavía no cambia. El tester suma `notFound: false` al estado `initial` y a los dos `toEqual` de estado completo de `state.test.ts`, y actualiza las llamadas a `done`.
  - cubre: CA-1, CA-2 y CA-3 (la lógica)
  - archivos: `src/lib/ask/no-answer.ts` (nuevo), `src/lib/ask/state.ts`, `src/components/ask/use-ask.ts`; tests: `src/lib/ask/no-answer.test.ts` (nuevo), `src/lib/ask/state.test.ts`
  - complejidad: media

- [x] T2: Bloque "no encontrado" y texto retenido.
  - `pnpm dlx shadcn@latest add alert`, adaptado a `DESIGN.md`: variantes `destructive` y `neutral`.
  - Agrega `NotFoundCard`.
  - `AskPanel` muestra `visibleText` y el estado mientras el texto visible esté vacío. Con `not_found`, muestra el bloque, devuelve la pregunta a la caja y el foco, y le pasa a `SourceList` el título "Secciones revisadas".
  - `SourceList` recibe `title`.
  - Agrega las claves `ask.notFound` de los diccionarios.
  - El tester suma a `e2e/support/ask.ts` lo que dice `design.md` (`NO_ANSWER`, `DONE_NO_LLM`, el 4.º parámetro de `answerBody` y `fulfillError`), y el test de CA-3 con movimiento normal.
  - cubre: CA-1, CA-2, CA-3
  - archivos: `src/components/ui/alert.tsx` (shadcn), `src/components/ask/not-found-card.tsx` (nuevo), `src/components/ask/ask-panel.tsx`, `src/components/ask/source-list.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/support/ask.ts`, `e2e/ask-not-found.spec.ts` (nuevo)
  - complejidad: media
  - implementador: astra

- [x] T3: Lógica de los errores y de la cuenta.
  - `client.ts` suma `parseRetryAfter`, y `AskFailure` suma `retryAfter`, que se lee del header en las respuestas no 2xx. Una lectura que falla a mitad del stream pasa a ser `incomplete`, no `network`.
  - Agrega `failure.ts` (`AskError` y `classifyFailure`) y `countdown.ts` (`remainingParts`, `formatClock` y `describeRemaining`, con su tipo de textos propio hasta T5).
  - `AskState` suma `error`, `fail` lo guarda, y `useAsk` lo arma con `classifyFailure`.
  - Solo lógica y tests unitarios: la interfaz todavía no cambia. El tester suma `error: null` al estado `initial` y a los dos `toEqual` de estado completo de `state.test.ts`, actualiza las llamadas a `fail`, y cambia a `incomplete` el test de `client.test.ts` de la lectura que falla a mitad de camino.
  - cubre: CA-4 a CA-8 (la lógica)
  - archivos: `src/lib/ask/client.ts`, `src/lib/ask/failure.ts` (nuevo), `src/lib/ask/countdown.ts` (nuevo), `src/lib/ask/state.ts`, `src/components/ask/use-ask.ts`; tests: `src/lib/ask/client.test.ts`, `src/lib/ask/failure.test.ts` (nuevo), `src/lib/ask/countdown.test.ts` (nuevo), `src/lib/ask/state.test.ts`
  - complejidad: media

- [x] T4: Tarjetas por tipo de error y "Reintentar".
  - `ErrorCard` pasa a `Alert` (`destructive`), con `data-kind` y los textos de `ask.failures[kind]`. Lleva "Reintentar" (`Button` `outline`, `size="lg"`, 36px) en `unavailable`, `network` y `generic`. `rate_limited` muestra todavía solo su sugerencia, sin cuenta.
  - `AskPanel` le pasa `error` y `onRetry`, y le pasa `clearId={state.id}` a `Composer`, que vacía la caja cuando cambia.
  - Diccionarios: agrega `ask.failures` y `ask.retry`, y quita `errorTitle`, `errorBody` y `errorHint`.
  - El tester reescribe la tabla de fallas de `e2e/ask-errors.spec.ts` con los tipos nuevos (el 429 sale de ahí y pasa a T5), suma `fail()` a `streamAskByHand` y el test del stream cortado.
  - cubre: CA-6, CA-7, CA-8, CA-9, CA-10
  - archivos: `src/components/ask/error-card.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ask/composer.tsx`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`; tests: `e2e/ask-errors.spec.ts`, `e2e/support/ask.ts`
  - complejidad: media
  - implementador: astra

- [x] T5: Cuenta regresiva del límite.
  - `pnpm dlx shadcn@latest add swamimalode07/rare-ui/animated-counter`, con el comentario de licencia de RareUI arriba y sin animación con movimiento reducido.
  - Agrega `useCountdown` y `RateLimitCountdown`: la frase oculta para el lector de pantalla y la visible con el odómetro, con cada número en su `span` con `data-testid` y `data-value`.
  - `ErrorCard` muestra la cuenta en `rate_limited` con `retryAt`. `AskPanel` bloquea la caja mientras falte tiempo.
  - Agrega las claves `ask.rateLimit` de los diccionarios, y `countdown.ts` pasa a usar su tipo.
  - cubre: CA-4, CA-5
  - archivos: `src/components/ui/animated-counter.tsx` (RareUI), `src/components/ask/use-countdown.ts` (nuevo), `src/components/ask/rate-limit-countdown.tsx` (nuevo), `src/components/ask/error-card.tsx`, `src/components/ask/ask-panel.tsx`, `src/lib/ask/countdown.ts`, `src/lib/i18n/dictionaries/es.ts`, `src/lib/i18n/dictionaries/en.ts`, y `package.json` y `pnpm-lock.yaml` si el CLI los cambia; tests: `e2e/ask-rate-limit.spec.ts` (nuevo)
  - complejidad: media
  - implementador: astra

- [x] T6: Arreglos de la auditoría de la rama (los hallazgos que repitieron los dos auditores: A2 = S3 y A4 ≈ S1 + S2, en `.sdd/auditoria-rama.md` y `.sdd/auditoria-rama-sonnet.md`).
  - `Retry-After` que no da una fecha válida (A2, S3): `parseRetryAfter` devuelve `null` si el número no es un entero seguro (`Number.isSafeInteger`), y `classifyFailure` da `retryAt: null` si `now + segundos * 1000` no es una fecha válida. Así vale CA-5: la tarjeta sale sin cuenta y la caja queda habilitada, nunca `NaN:NaN`. Casos: `"99999999999999999"`, un valor de 400 dígitos y `"10000000000000"` (entero seguro, pero fuera del rango de `Date`).
  - Aviso del desbloqueo (A4, S1): cuando la cuenta llega a cero, "Ya puedes preguntar de nuevo" (o su texto en `/en`) se anuncia una sola vez, por una región `role="status"` que ya está montada, vacía, desde que aparece la tarjeta con cuenta. Los cambios de minuto no se anuncian, y la frase oculta `rate-limit-countdown` sigue como está.
  - Foco al desbloquear (A4, S2): cuando la cuenta llega a cero y la caja se habilita, el foco pasa a la caja.
  - Foco al reintentar (S2): después de tocar "Reintentar", el foco no queda en `body` mientras corre la respuesta, y al terminar vuelve a la caja, como en cualquier envío.
  - cubre: CA-5, CA-9
  - archivos: `src/lib/ask/client.ts`, `src/lib/ask/failure.ts`, `src/components/ask/rate-limit-countdown.tsx`, `src/components/ask/error-card.tsx`, `src/components/ask/ask-panel.tsx`; tests: `src/lib/ask/client.test.ts`, `src/lib/ask/failure.test.ts`, `e2e/ask-rate-limit.spec.ts`, `e2e/ask-errors.spec.ts`
  - complejidad: media
  - implementador: astra

- [x] T7: La frase de "no encontrado" con cualquier énfasis de Markdown.
  - issue: #35
  - `isNoAnswer` y `couldBeNoAnswer` reconocen también la frase en cursiva o negrita con guion bajo (`_frase_`, `__frase__`) y entre backticks, y retienen todos sus prefijos mientras llega, como hoy con `**`.
  - Las formas que ya se reconocen (sin énfasis, con comillas, con `**`) siguen igual.
  - En `/en`, una respuesta `__frase__` muestra el bloque "not found" en inglés, sin la frase en español.
  - cubre: CA-2, CA-3
  - archivos: `src/lib/ask/no-answer.ts`; tests: `src/lib/ask/no-answer.test.ts`, `e2e/ask-not-found.spec.ts`
  - complejidad: baja

- [x] T8: El foco de las tarjetas de respuesta, como en el resto de la página.
  - issue: #36
  - Con el foco del teclado, "Reintentar" muestra el anillo de `DESIGN.md` (2px teal con 2px de separación), igual que "Preguntar", y no el anillo de 3px de shadcn.
  - Después de "Reintentar" por teclado, mientras corre la respuesta, ningún anillo envuelve el contenedor de la caja: el anillo aparece solo alrededor de un elemento interactivo.
  - El foco se mueve como lo dejó la T6: al reintentar no queda en `body`, y al terminar vuelve a la caja.
  - El estilo de foco de los botones vive en un solo lugar: hoy "Preguntar" y el botón de tema lo repiten a mano sobre `Button`.
  - cubre: CA-9
  - archivos: `src/components/ui/button.tsx`, `src/components/ask/error-card.tsx`, `src/components/ask/composer.tsx`, `src/components/theme/theme-toggle.tsx`, `src/components/ask/ask-panel.tsx`, `src/app/globals.css` (los que hagan falta); tests: `e2e/ask-errors.spec.ts`
  - complejidad: baja

- [x] T9: Tests que prueban cada regla por separado.
  - issue: #37
  - "No encontrado" por cada regla sola: `done` con `llmCalled: false` y un texto que no es la frase da "no encontrado"; `llmCalled: true` con la frase, también. Hoy el test de la primera regla usa además la frase, así que si se quitara esa regla seguiría en verde.
  - Límite por cada condición sola: un 429 sin `code` da `rate_limited`, y `rate_limited` sin 429 (por un evento `error`) también.
  - De punta a punta: una respuesta que falla con texto retenido (un delta que es el comienzo de la frase y después un evento `error` o un corte del stream) muestra la tarjeta de error, y ese texto nunca aparece en pantalla.
  - Mientras el texto se retiene, el área de la respuesta queda vacía, y por eso no se dibuja el cursor.
  - cubre: CA-1, CA-2, CA-3, CA-4, CA-10
  - archivos: tests: `src/lib/ask/state.test.ts`, `src/lib/ask/failure.test.ts`, `e2e/ask-not-found.spec.ts`, `e2e/ask-errors.spec.ts`, `e2e/support/ask.ts`
  - implementador: ninguno
  - complejidad: baja

- [x] T10: El "no encontrado" se anuncia de forma confiable.
  - issue: #38
  - Desde que se envía la pregunta hasta que termina, la página tiene una región `role="status"` que sigue montada aunque cambie de fase (hoy la de `AskStatus` desaparece al terminar). Al llegar el "no encontrado", el título y la explicación del bloque se escriben en esa región ya montada.
  - El bloque visible (`data-testid="ask-not-found"`) se ve igual, pero sin `role="status"` propio: el mensaje se anuncia una sola vez.
  - Los avisos de "Buscando en la documentación…" y "Generando respuesta…" y el de "Respuesta completa" se anuncian como hoy.
  - cubre: CA-1, CA-2
  - archivos: `src/components/ask/not-found-card.tsx`, `src/components/ask/ask-panel.tsx`, `src/components/ask/ask-status.tsx` (los que hagan falta); tests: `e2e/ask-not-found.spec.ts`
  - complejidad: baja
