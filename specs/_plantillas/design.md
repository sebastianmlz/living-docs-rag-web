# Diseño: <Feature>

<!-- Cómo, a nivel de arquitectura. Lo que el implementador necesite saber de Engram va acá: él no lo tiene. -->

## Enfoque

Decisión principal y por qué (alternativa descartada en una línea).

## Componentes afectados

- Rutas y componentes: `src/app/...`, `src/components/...`
- Lógica: `src/lib/...`

## Contratos

Endpoints de la API que se usan (tipos de `src/lib/api/schema.d.ts`), eventos SSE, estados de la interfaz. Y lo que toca un test: lo que exporta cada módulo nuevo y su firma, las props y los campos del estado que lee un test. Lo que ningún test toca no va: lo decide el implementador.

## Dirección visual

Solo si la feature toca la interfaz. Qué de `DESIGN.md` aplica acá y qué le agrega esta feature, si algo. Si `DESIGN.md` todavía no existe, esta feature lo crea: resume acá la dirección elegida.

## Seguridad

Validación de entrada, qué se muestra del texto del LLM y cómo (sin HTML crudo), secretos (ninguno en el front).

## Pruebas

Cómo encuentran los tests cada elemento y cómo se simula la API. El tester escribe los tests antes de que exista la interfaz: si esto no queda fijado acá, tester e implementador usan nombres distintos y todo falla por eso.

| Elemento | Cómo se encuentra |
| --- | --- |
| Caja de pregunta | `getByRole("textbox", { name: "..." })` |
| ... | ... |

| Test | Rutas simuladas con `page.route(`${API_URL}/...`)` | Respuesta |
| --- | --- | --- |
| CA-1 | `POST /ask` | eventos `sources`, `delta`, `done` |

## Riesgos

- Riesgo → mitigación.
