# Cómo aplicaremos SDD con agentes multi-provider

## Qué es SDD y por qué lo aplicamos

Cada feature arranca con una spec escrita y aprobada; el código viene después y se mide contra ella. En SDD (spec-driven development) la spec no es documentación de adorno: es el contrato entre agentes. Un agente la escribe, otro escribe los tests desde ella, otro implementa y otro evalúa contra ella.

Lo aplicamos por tres razones:

- **Calidad:** los errores se corrigen en un `.md` de una página, no en código ya generado.
- **Costo:** los agentes se pasan rutas a archivos, no conversaciones enteras, así que cada uno carga poco contexto.
- **Trazabilidad:** cada decisión queda en el repo (specs + commits), legible por cualquier provider.

## El equipo

Seis roles: Claude planifica, testea y evalúa; Gemini implementa; GPT audita. Así nadie revisa su propio trabajo.

| Rol | Modelo | Recibe | Entrega |
| --- | --- | --- | --- |
| Orquestador | Claude en Orca: una sesión que arranca y cierra la feature, y un worker (Sonnet) por tarea | Mi pedido | Coordina el flujo; no escribe código |
| Planificador | Claude Opus 5.5 | Mi idea + memorias relevantes de Engram | `requirements.md`, `design.md`, `tasks.md` |
| Auditor | GPT-6.3 Astra (Codex), esfuerzo high, solo lectura | Ruta a la spec, o la rama terminada | Hallazgos ordenados por gravedad; no bloquea |
| Tester | Claude Sonnet 5.5 | Ruta a los criterios de aceptación | Tests que fallan hasta que la tarea esté hecha |
| Implementador | Gemini 4 Neon, esfuerzo medium (Neon high si lo rechazan una vez, Carbon high si dos). A prueba: GPT-6.3 Astra high en las tareas con `implementador: astra` | Ruta a una tarea + ruta a sus tests | Código que pasa los tests, refactorizado |
| Evaluador | Claude Opus 5.5 | Diff con los checks en verde + ruta a la spec | Aprobado o rechazado + motivo y observaciones |

Por qué cada modelo:

- **Opus en planificación y evaluación:** son los dos puntos donde un error cuesta más. Uno lo introduce en todo lo que sigue; el otro es la última barrera.
- **Sonnet en tests:** escribir tests desde criterios claros es mecánico, y Sonnet es fuerte en código. Además es de otro provider que el implementador, así no comparten puntos ciegos.
- **Neon con escalamiento a Carbon:** la implementación es el rol que más tokens consume. Carbon se usa solo tras dos rechazos, en el tercer intento.
- **Carbon solo por escalamiento, y la revisión del evaluador acotada (desde la 007):** medido en la 006, Carbon gasta unas 4 a 5 veces más cuota por token que Neon (una corrida: 36 puntos de la ventana de 5 h de Gemini), y el evaluador revisor duplicó su costo por corrida, sobre todo por el navegador. La revisión en el navegador se queda, porque encontró los dos errores que los e2e no veían, pero mira solo lo que agrega la tarea, con una o dos capturas, y sobre el build de los e2e en vez de `pnpm dev`. La sesión principal tampoco repite la suite al cerrar la feature: ya la corrió el último worker y la corre el CI. Los números están en `specs/006-carga-ejemplos-y-metrica/metricas.md`.
- **Nunca xhigh, y sin repetir al evaluador (desde la 004):** lo que gasta no es el razonamiento sino la cantidad de llamadas, porque cada una reenvía todo el contexto. En la 004, las tareas más caras hicieron 65 a 73 llamadas, y cerca de un tercio fue revisar la app en Chrome y esperar la suite e2e, dos cosas que el evaluador vuelve a hacer. Por eso el implementador corre solo los tests de su tarea mientras trabaja y no abre el navegador: la revisión visual es solo del evaluador. Las tareas ya llegan chicas y con su contexto, así que xhigh no agrega calidad. Los números están en `specs/004-fuentes-y-citas/metricas.md`.
- **Esfuerzo por intento y una sola suite e2e (desde la 009):** Opus ya pensó la spec y partió el trabajo, así que el primer intento va con Neon medium, y el esfuerzo sube solo si hay un rechazo. La suite e2e completa corría dos veces por vuelta, en el implementador y en el worker (en la 007, unos 44 de 153 minutos); ahora la corre solo el worker. A cambio, un fallo fuera de la tarea aparece recién en los checks y cuesta otra vuelta. Para comparar: 22 minutos por tarea planeada en la 007 y en la 008, y 3 rechazos en las 11 tareas planeadas de la 006 y la 007, ninguno en la 008. Si con medium suben claramente, vuelve a high: cada rechazo suma de 10 a 19 minutos. En la 009 el tiempo por tarea no cambió (21 minutos sin contar T3, contra 22) y hubo 3 rechazos en 6 tareas, contra 3 en 11 entre la 006 y la 007; dos fueron de accesibilidad, y por eso el implementador ahora la revisa en su propio diff. En la 010 fueron 24 minutos por tarea planeada, 1 rechazo en 4 tareas, ninguna corrida de Carbon y 4 puntos de la cuota semanal de Gemini en 5 tareas, contra 10 en 8 en la 009; el tiempo no bajó y Claude gastó más por tarea (31 mil tokens de salida contra 23 mil). Decidido: Neon medium queda para el primer intento.
- **El tester corre pocos e2e en rojo (desde la 011):** en la T2 de la 010 el tester tardó 22 de los 36 minutos de la tarea; unos 10 se fueron en correr dos veces el archivo e2e entero con 18 tests fallando, y otras dos corridas no arrancaron porque los unitarios nuevos tumbaban el build. Por eso ahora escribe y corre primero los e2e (hasta 4, con timeout corto) y después los unitarios. A cambio, un test mal escrito puede aparecer recién cuando exista el código y cuesta una vuelta con el tester. Se mira en la 011: minutos del tester por tarea y tests que resultan mal escritos.
- **Workers de Playwright, por defecto:** medido antes de la 009 en mi compu (4 núcleos físicos, 8 GB de RAM), con un solo build y tres corridas de los 260 tests por configuración: 121 s de promedio con 4 workers y 123 s con 6. Ningún test falló, pero tampoco hay nada que ganar.
- **Astra como auditor:** en las features 002 y 003 el evaluador no rechazó ninguna tarea, y lo que se escapó vino de huecos de la spec. Un modelo de otro provider mira la spec antes de que yo la apruebe y la rama antes del PR, donde Claude no ve sus propios puntos ciegos. Su informe no bloquea: yo decido qué tomar.
- **El evaluador como revisor de código (desde la 006):** además de verificar la spec, juzga lo que una máquina no puede: si cada test fallaría con el código roto, la complejidad, la duplicación y cómo encaja la tarea con las anteriores. Lo menor va en `observaciones`, que antes se perdía, y los checks los corre el worker antes, para no gastar Opus en eso. Se calibró metiendo bugs a propósito en la T5 de la 005, de a uno: el contador que rueda con movimiento reducido, la caja que no se desbloquea con su test debilitado, y lógica duplicada en vez de usar la función que ya existía. El evaluador anterior atrapó los dos bugs y aprobó la duplicación. El nuevo rechazó los tres en menos de un minuto cada uno, y aprobó la T5 limpia con una observación de foco que en la 005 recién encontró la auditoría de la rama. Si cambia su prompt, la calibración se repite: un clon con `main` antes de la feature, el diff de una tarea aprobada más un bug, y `claude --agent evaluador -p "<el pedido del worker>"`.
- **Astra como implementador, a prueba:** solo en las tareas que marco con `implementador: astra`, para compararlo con Neon con las métricas de `metricas.md`. Si un reintento falla, escala a Carbon igual que Neon.

Regla: no se duplican roles entre providers, salvo la prueba de Astra como implementador. Si falta cuota de Opus, el primero que baja a Sonnet es el planificador en features chicas; el evaluador nunca.

## Estructura del repositorio

Lo que necesitan todos los agentes vive una sola vez en `AGENTS.md`, que leen las dos herramientas. Lo propio de cada herramienta (skills, subagentes, MCPs) va en su carpeta.

```
proyecto/
├── AGENTS.md                  ← reglas comunes + convenciones del stack + comandos (lo leen todos)
├── CLAUDE.md                  ← "@AGENTS.md" + lo específico de Claude
├── .mcp.json                  ← MCPs de Claude Code versionados (Chrome DevTools, Context7)
├── DESIGN.md                  ← identidad visual: la crea la primera feature con interfaz
├── specs/
│   └── 001-<feature>/
│       ├── requirements.md
│       ├── design.md
│       ├── tasks.md
│       └── metricas.md
├── .agents/                   ← lo de Antigravity (agy)
│   ├── agents/
│   │   └── implementador.md   ← el rol de Gemini, con sus MCPs
│   ├── hooks.json             ← reglas que agy aplica antes de cada herramienta
│   ├── hooks/reglas.mjs
│   └── skills/                ← skills del implementador (también las lee Codex)
│       └── <skill>/SKILL.md
├── .codex/                    ← lo de Codex
│   ├── config.toml            ← sus MCPs, y Engram apagado
│   └── roles/
│       └── auditor.md         ← el rol del auditor
└── .claude/                   ← lo de Claude Code
    ├── skills/                ← skills del planificador, el evaluador y el orquestador (flujo-sdd)
    ├── agents/
    │   ├── planificador.md
    │   ├── tester.md
    │   └── evaluador.md
    ├── hooks/verificar.mjs    ← lint y typecheck del archivo editado
    └── settings.json          ← hooks y permisos
```

El implementador de Antigravity tiene su rol en `.agents/agents/implementador.md`, con sus herramientas y sus MCPs en el frontmatter, por si se lo abre a mano con `agy --agent implementador`. En el flujo lo lanza el worker de cada tarea como worker de Orca propio (`worker-start --agent antigravity --model <modelo>`), y Orca corre agy como `agy acp`, sin `--agent` ni `--settings`. Por eso el pedido empieza con la línea `Rol:`, como con Codex, y lo que el frontmatter aseguraba lo fuerza `.agents/hooks.json`, un hook que agy corre antes de cada herramienta: ningún agente nombra un `.env*` (ni por archivo ni por comando), el pedido del implementador solo usa las herramientas de su frontmatter y Context7, y el del auditor queda en solo lectura. El hook decide por el rol que nombra el pedido; si falla, niega la herramienta, porque agy dejaría pasar todo. Context7 va en la configuración global de agy (`agy mcp add`), porque agy no tiene MCPs por proyecto.

Codex no tiene agentes que se puedan lanzar como sesión propia: sus roles de `.codex/agents/` son solo para los subagentes que abre una sesión de Codex. Por eso el rol va en un archivo y el pedido empieza por "lee tu rol en ...". Codex lee solo `AGENTS.md`, las skills de `.agents/skills/` y `.codex/config.toml` (este último, si el proyecto es de confianza en su configuración de usuario). Ese archivo le carga Context7 y le apaga Engram, que viene de la configuración de usuario.

- **Auditor:** `codex exec` con sandbox de solo lectura (`-s read-only`), lanzado por el orquestador. Deja el informe en `.sdd/`. La auditoría de la rama también puede ir con Sonnet en agy, como worker de Orca; ahí la solo lectura la fuerza el hook (ver `flujo-sdd`).
- **Implementador a prueba:** usa el mismo rol que agy (`.agents/agents/implementador.md`, sin el frontmatter). Corre sin sandbox, como agy: en el sandbox de Windows los e2e tardaron 9,8 minutos contra 28 segundos fuera de él. El sandbox tampoco puede bloquear los `.env`, porque Vite y Next los leen al arrancar, y un bloqueo deja un permiso `DENY` persistente en el archivo. Para los dos queda la regla de `AGENTS.md`.

Reglas de la estructura:

- `AGENTS.md` y `CLAUDE.md` se cargan en cada agente, siempre: se mantienen cortos y estables (ver Caché).
- Las convenciones del stack van en `AGENTS.md`, no como skill. Así las ven las dos herramientas sin duplicarlas. La regla de "convenciones como skills" sirve para equipos con varios stacks; aquí hay uno solo y la lista es corta.
- Las skills van en dos carpetas reales, sin enlaces: Claude Code solo lee `.claude/skills/` y Antigravity lee `.agents/skills/`. Sin symlinks, para que el repo funcione en cualquier Windows sin permisos de administrador (crear symlinks los exige). Una junction sí funciona sin admin, pero hoy no hace falta (ver abajo).
- Los subagentes no se comparten: el formato y los nombres de herramientas difieren. El cuerpo del prompt sí se puede reutilizar.
- Lo que no se versiona: Engram (memoria personal, va en la configuración de usuario) y cualquier dato personal. El repo es público.

### Skills: dónde viven y quién usa cada una

Son dos capas distintas. La **carpeta** separa por herramienta. La **lista de cada agente** separa por rol.

| Skill | Dónde | Orquestador | Planificador | Tester | Implementador (Gemini) | Evaluador |
| --- | --- | :-: | :-: | :-: | :-: | :-: |
| `flujo-sdd` (el flujo por tarea; solo a mano, `/flujo-sdd`) | `.claude/skills/` | ✓ | | | | |
| `orchestration` y `orca-cli` (comandos de Orca) | config de usuario (Orca) | ✓ | | | | |
| `grilling` (interroga antes de cerrar la spec; `grill-me` la llama) | `.claude/skills/` | | ✓ | | | |
| `frontend-design` (dirección visual: el planificador la define en `DESIGN.md`; el implementador la aplica desde `design.md` y no la vuelve a leer) | las dos | | ✓ | | | |
| `systematic-debugging` | `.agents/skills/` | | | | ✓ | |
| `modern-web-guidance` (accesibilidad, rendimiento; el implementador, solo para una duda puntual) | las dos | | | | ✓ | ✓ |
| `web-design-guidelines` (Vercel) | `.claude/skills/` | | | | | ✓ |

El tester no lleva skills: escribe tests desde la spec y `AGENTS.md`.

- Las skills de terceros se instalan con `npx skills add <skill> --agent <agente>`. Si la usan los dos lados, con los dos agentes y `--copy`: el modo symlink pide permisos que no hay. Las dos copias no se desincronizan porque nunca se editan a mano; para actualizarlas se reinstala.
- Una skill propia que usen los dos lados va en `AGENTS.md`. Si no cabe ahí, recién ahí se evalúa una junction.
- En Claude Code, cada subagente declara sus skills en el campo `skills:` del frontmatter. Esas skills se cargan **completas** al arrancar, así que la lista es corta. Las que no están en la lista igual puede invocarlas si las necesita.

### MCPs: dónde se instalan y quién usa cada uno

Mismas dos capas. **Dónde:** `.mcp.json` del repo para Claude Code, el frontmatter del implementador (`mcpServers`) para Gemini, `.codex/config.toml` para Codex (los mismos que Gemini, y Engram apagado), y Engram en la configuración de usuario. **Quién:** en los dos lados, el campo `tools:` de cada agente es una lista permitida; lo que no está ahí, no lo puede usar. En agy, además, `inheritMcp: false` hace que el implementador no herede ningún MCP, tampoco los globales (ahí queda Engram si lo usas en otros proyectos): solo tiene el que declara (Context7). Su `tools:` tiene que ser explícito: sin esa lista, agy no le da la terminal a un agente propio. Eso vale cuando se lo abre con `--agent implementador`; en el flujo, Orca lo lanza sin el agente, así que carga los MCPs globales (Context7 y Engram) y la lista la aplica `.agents/hooks.json`, que le niega todo lo demás.

| MCP | Planificador | Tester | Implementador (Gemini) | Evaluador |
| --- | :-: | :-: | :-: | :-: |
| Context7 (docs al día de shadcn, Tailwind, zod…; Next.js trae las suyas en `node_modules`) | ✓ | | ✓ | |
| Chrome DevTools (abrir la app, consola, red; desde la 004, solo el evaluador) | | | | ✓ |
| Engram | ✓ (lee) | | ✗ (no lo usa) | ✓ (escribe) |

El orquestador es una sesión normal de Claude Code: carga todos los MCPs, pero solo usa la CLI de Orca y git.

Sin MCP de GitHub ni de Docker: las CLIs `gh` y `docker` gastan menos contexto.

## Quién decide qué

Yo decido qué se construye y qué entra a `main`; los agentes hacen todo lo que queda en medio, sin pedirme permiso paso a paso, porque nada de eso toca `main`.

| Paso | Quién |
| --- | --- |
| La idea, y aprobar la spec y el diseño | Yo |
| Qué hallazgos de las auditorías se toman (spec y rama) | Yo |
| El issue de la feature, la rama, el commit de cada tarea aprobada y las casillas del issue | El orquestador |
| Detenerse por un test en disputa, una spec que no alcanza o un tercer rechazo | El orquestador se detiene; decido yo |
| El push y el PR | El orquestador: abrir un PR es pedir revisión, no aprobar |
| Revisar el PR y mergear | Yo, o el orquestador si se lo pido |
| Los issues de seguimiento | El orquestador propone; elijo yo |
| Cambios al proceso | Se proponen con datos; decido yo |

## El flujo

Yo apruebo la spec antes de que se escriba código, y los tests se escriben antes que la implementación.

```mermaid
flowchart TD
    idea([Mi idea]) --> req[Planificador: requirements.md]
    req --> ok1{¿Apruebo la spec?}
    ok1 -- no --> req
    ok1 -- sí --> dis[Planificador: design.md y tasks.md]
    dis --> ok2{¿Apruebo el diseño?}
    ok2 -- no --> dis
    ok2 -- sí --> aud1[Auditor: revisa la spec]
    aud1 --> ok3{¿Tomo algún hallazgo?}
    ok3 -- sí --> dis
    ok3 -- no --> test[Tester: tests que fallan]
    test --> impl[Implementador: Gemini Neon medium, o Astra a prueba]
    impl --> checks{Checks: lint, tipos y tests}
    checks -- en verde --> eval{Evaluador}
    eval -- aprobado --> commit[Commit de la tarea]
    commit -- quedan tareas --> test
    commit -- no quedan --> aud2[Auditor: revisa la rama]
    aud2 --> ok4{¿Tomo algún hallazgo?}
    ok4 -- sí --> test
    ok4 -- no --> pr[Push y PR]
    pr --> merge([Reviso el PR y mergeo])
    checks -- fallan --> rech{Rechazo}
    eval -- rechazado --> rech
    rech -- 1.º --> high[Implementador: Gemini Neon high, o Astra]
    high --> checks
    rech -- 2.º --> carbon[Implementador: Gemini Carbon]
    carbon --> checks
    rech -- 3.º --> stop([Orca se detiene y me pregunta])
```

El planificador repite hasta que apruebo la spec; después cada tarea de `tasks.md` recorre tester → implementador → checks → evaluador, en su propio worker de Orca. Los checks (lint, tipos y la suite completa) los corre el worker antes de llamar al evaluador; si fallan, es un rechazo y el evaluador no se gasta. Un rechazo vuelve al implementador, con más esfuerzo; el segundo escala a Carbon. Si tomo hallazgos de la auditoría de la rama u observaciones del evaluador, los arreglos chicos van juntos en una o dos tareas más: en la 008 fueron 2 tareas y 36 minutos, contra 5 tareas y unos 55 minutos en la 007.

Mi segunda aprobación es el diseño: reviso `design.md` y `tasks.md` antes de que empiece el tester. Revisar una página toma 5 minutos; corregir código hecho sobre una spec mal escrita toma la tarde.

## Plantillas de la spec

Tres archivos por feature, en `specs/NNN-<feature>/`. Cortos: si `requirements.md` pasa de una página, la feature es demasiado grande y se parte.

**requirements.md** — qué y por qué, sin decir cómo:

```markdown
# <Feature>

## Objetivo
Una o dos frases: qué problema resuelve y para quién.

## Historias de usuario
- Como <rol>, quiero <acción> para <beneficio>.

## Criterios de aceptación
- [ ] CA-1: Dado <contexto>, cuando <acción>, entonces <resultado verificable>.
- [ ] CA-2: ...

## Fuera de alcance
- Lo que explícitamente NO se hace en esta feature.
```

**design.md** — cómo, a nivel de arquitectura:

```markdown
# Diseño: <Feature>

## Enfoque
Decisión principal y por qué (alternativa descartada en una línea).

## Componentes afectados
- Backend: modelos, endpoints, servicios.
- Frontend: componentes, rutas.

## Contratos
Endpoints, payloads, esquemas de datos.

## Dirección visual
Solo si la feature toca la interfaz: qué de DESIGN.md aplica y qué agrega.
La primera feature con interfaz crea DESIGN.md.

## Seguridad
Autenticación, validación de entrada, secretos.

## Pruebas
Cómo encuentran los tests cada elemento (nombres accesibles o `data-testid`)
y cómo se simula la API (`page.route` en Playwright). El tester escribe los tests
antes de que exista la UI: si esto no queda fijado aquí, tester e implementador
usan nombres distintos y todo falla por eso.

## Riesgos
- Riesgo → mitigación.
```

**tasks.md** — tareas chicas, cada una trazable a un criterio:

```markdown
# Tareas: <Feature>

Issue: #<n>

- [ ] T1: <descripción>
  - cubre: CA-1
  - archivos: <rutas>
  - complejidad: baja | media | alta
- [ ] T2: ...
```

La complejidad no cambia el modelo: toda tarea empieza en Neon medium. Una tarea que sale `alta` casi siempre se puede partir, y conviene: hasta la 006, `alta` iba directo a Carbon, y una sola de esas corridas costó más que las seis de Neon de la feature.

## Contexto y cuota

Cada agente ve poco, devuelve poco y vive poco. Cada turno reenvía todo el historial, así que una sesión larga crece mucho más rápido que lineal; y cada agente paga un costo fijo al arrancar (system prompt, `AGENTS.md`, skills, herramientas de cada MCP).

Reglas, de mayor a menor impacto:

1. **Máximo 2 rechazos por tarea.** Al segundo, la tarea escala a Carbon; si vuelve a fallar, Orca se detiene y me pregunta. Los bucles son lo que más dispara el gasto.
2. **Referencias, no contenido.** Orca pasa rutas ("tarea T3 de `specs/001-<feature>/tasks.md`"), nunca pega la spec completa.
3. **Contrato de salida.** Lo que devuelve un subagente se acumula en Orca, así que todos responden con este formato y nada más:

```
estado: aprobado | rechazado | hecho
motivo: máximo 3 líneas
archivos: lista de rutas tocadas
```

El evaluador suma `observaciones:`, con lo menor que no bloquea. El worker las anota en `metricas.md` y yo elijo cuáles tomar al cerrar la feature, junto con la auditoría de la rama.

4. **Una tarea, una sesión.** Al cerrar cada tarea: commit, resumen en Engram (lo escribe el evaluador), y la siguiente arranca limpia. Vale también para el orquestador: cada tarea la coordina un worker de Orca nuevo, y la sesión principal solo recibe su contrato. En la 004, con una sola sesión para toda la feature, el orquestador hizo 180 llamadas que reenviaban un historial de hasta 150k tokens: fue lo que más gastó de Claude.
5. **Menos ruido de herramientas.** Tests en modo silencioso mostrando solo fallos (`vitest run --reporter=dot`, `playwright test --reporter=line`), grep antes que leer archivos completos, nunca `node_modules`, lockfiles ni logs grandes.
6. **Herramientas mínimas por agente.** El campo `tools:` del frontmatter filtra; un agente que no usa Engram ni el navegador no los recibe (ver las tablas de skills y MCPs en Estructura).
7. **Archivos base cortos y estables.** Lo que no cambia se cachea y sale más barato (ver Caché).

| Agente | Límite |
| --- | --- |
| Orquestador | Una sesión principal por feature (arranque y cierre) y un worker por tarea |
| Planificador | Una sesión por feature |
| Auditor | Una sesión por auditoría: dos por feature (spec y rama) |
| Tester | Una sesión por tarea |
| Implementador | Una sesión por tarea, máximo 2 reintentos |
| Evaluador | Una sesión por tarea; guarda el resumen en Engram |

Medición: al cerrar cada feature reviso el consumo con `/cost` o `/usage` en Claude Code y lo anoto en `specs/NNN-<feature>/metricas.md`.

## Caché (KV cache)

Cuando un pedido empieza exactamente igual que uno reciente, el proveedor reutiliza lo que ya calculó de ese prefijo y solo procesa lo nuevo. En Claude, leer del caché cuesta ~10% del precio normal de entrada, y escribirlo la primera vez, ~125%. El primer token también llega antes.

Cómo funciona:

- **Coincidencia exacta de prefijo.** El orden es herramientas → instrucciones del sistema → mensajes. Un cambio en cualquier punto invalida el caché desde ahí en adelante.
- **Vence.** Dura 5 minutos por defecto (hay opción de 1 hora), y cada acierto lo renueva.
- **Es por modelo.** Opus no reutiliza el caché de Sonnet, ni Carbon el de Neon.

Claude Code lo aplica solo. Nuestro trabajo es no romperlo:

1. **`AGENTS.md` y `CLAUDE.md` sin nada variable:** ni fechas, ni estado, ni "en qué vamos". El estado vive en `tasks.md` y en Engram. No se editan a mitad de una feature.
2. **Prefijo fijo por agente:** mismas instrucciones, misma lista de skills y mismos MCPs en cada tarea. No se agregan ni quitan MCPs a mitad de una sesión.
3. **Lo variable va al final:** Orca pasa "tarea T3 de `specs/001-<feature>/tasks.md`" como último mensaje, nunca dentro de las instrucciones del agente.
4. **Tareas de una feature en bloque:** seguidas mantienen el caché caliente; una pausa larga lo enfría.
5. **Los escalamientos pagan doble:** pasar a Carbon cambia el modelo y arranca sin caché. Otra razón para el límite de 2 rechazos.

Pendiente: confirmar cómo cachea Antigravity del lado de Gemini.

## Memoria y trazabilidad

Lo que se hizo queda en git; lo que se aprendió queda en Engram.

| Qué | Dónde | Ejemplo |
| --- | --- | --- |
| Qué se hizo, cuándo y por qué | Repo: specs, `tasks.md` marcado, un commit por tarea | `feat(<feature>): T3 <descripción> [CA-2]` |
| Lo aprendido que no está en el código | Engram | "El endpoint X necesita Y porque Z" |

Los commits y PRs no llevan `Co-Authored-By` de ningún agente: el repo es público y es portafolio.

Reglas de Engram:

- Solo escribe el evaluador (o Orca), con un resumen corto al cerrar cada tarea. Si escriben todos, se llena de ruido, y recuperar ruido también cuesta tokens.
- El planificador lee Engram al armar la spec. El tester no lo necesita.
- El implementador (Gemini) **no** recibe Engram: trabaja solo con su tarea y sus tests. Si algo de la memoria le sirve, el planificador lo deja escrito en `design.md` y le llega por la spec. Si con el uso se ve que le falta contexto, se agrega.
- Engram se configura en la configuración de usuario de Claude Code (no en el repo). Si Antigravity también lo tiene por otros proyectos, puede quedar: el agente `implementador` no hereda los MCPs globales (`inheritMcp: false`).
- Codex tampoco lo usa, ni el auditor ni el implementador a prueba: `.codex/config.toml` apaga el MCP y el plugin de Engram que vienen de la configuración de usuario.

Las ramas, los commits y los PRs siguen `docs/git.md`.

## Cuándo usarlo y cómo arrancar

El flujo completo es para features medianas o grandes; un fix chico va directo con Claude Code. En medio, un issue de seguimiento que cabe en los criterios de una feature ya mergeada va con `/flujo-sdd NNN-<feature> #N`: una tarea por el pipeline (tester, implementador, checks y evaluador), sin planificador ni auditorías. Saber cuándo no usarlo también es criterio.

Métricas por feature, anotadas en `metricas.md`:

- Consumo de cuota por agente.
- Tokens leídos del caché frente a tokens cobrados completos, si la herramienta lo muestra. Si es bajo, algo del prefijo cambia sin querer.
- Rechazos del evaluador y escalamientos a Carbon.
- Quién implementó cada tarea (Neon, Carbon o Astra), para comparar.
- Hallazgos del auditor en la spec y en la rama, y cuántos tomé.
- Bugs encontrados después de aprobar.
- Tiempo total, comparado con hacerlo solo con Opus.

Primero se arma **toda** la base, con los agentes multi-provider incluidos, y recién después se prueba con features. Para que una falla no se esconda entre tantas piezas, cada una se verifica al instalarla, y antes de la primera feature hay una prueba de humo de todo el circuito.

- [x] **Preparar la máquina:** `gh` instalado por usuario (sin admin) y autenticado. Se repite en cada compu: `docs/setup.md`.
- [x] **Esqueleto:** Next.js + pnpm, shadcn, Tailwind 4, tipos desde OpenAPI, dependencias del parser de SSE (`eventsource-parser`, zod), `react-markdown`, Vitest, Playwright, CI mínimo y el repo en GitHub.
- [x] **Base común:** `AGENTS.md` (convenciones + comandos reales) y `CLAUDE.md`, cortos. Plantillas en `specs/_plantillas/`.
- [x] **Lado Claude:** skills en `.claude/skills/`, `planificador.md`, `tester.md` y `evaluador.md` con sus listas de skills y herramientas, `.mcp.json` y hooks. Engram en la configuración de usuario: por compu.
- [x] **Lado Gemini:** el agente `implementador` en `.agents/agents/`, con Context7 y Chrome DevTools en su frontmatter, y sus skills en `.agents/skills/`.
- [x] **Orca:** el flujo tester → implementador → evaluador, con la regla de 2 rechazos y el escalamiento a Carbon, en la skill `flujo-sdd`.
- [x] **Prueba de humo:** una tarea mínima (por ejemplo, mostrar la versión de la API en el pie) que pase por todos los agentes, para confirmar los traspasos.
- [x] **Feature 001** con el flujo completo: la misma prueba de humo (`specs/001-api-version/`, PR #6).
- [x] Tras 2 o 3 features, revisar métricas y ajustar modelos: después de la 003 se sumó el auditor (GPT-6.3 Astra en Codex) y la prueba de Astra como implementador.
- [ ] Después de la 004, decidir con sus métricas si el auditor y Astra como implementador se quedan.

Compromiso personal: entender cada diff que aprueba el evaluador. Si no lo podría explicar en una entrevista, no lo entendí.
