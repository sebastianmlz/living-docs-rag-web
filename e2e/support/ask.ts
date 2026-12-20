import type { APIResponse, Page, Route } from "@playwright/test";

import { API_URL } from "./api";

type SseEvent = [name: string, data: unknown];

// Arma el cuerpo de un stream SSE. Si `data` ya es un string, se usa tal cual (sirve para mandar JSON inválido).
export function sse(events: SseEvent[]): string {
  return events
    .map(
      ([name, data]) =>
        `event: ${name}\ndata: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`,
    )
    .join("");
}

export const happyBody = sse([
  [
    "sources",
    [{ id: 1, section: "Depends", url: "https://fastapi.tiangolo.com/", path: "tutorial/dependencies" }],
  ],
  ["delta", { text: "FastAPI usa " }],
  ["delta", { text: "Pydantic [1]." }],
  [
    "done",
    {
      retrieval_ms: 40,
      llm_called: true,
      model: "m",
      first_token_ms: 300,
      total_ms: 900,
      input_tokens: 10,
      output_tokens: 5,
    },
  ],
]);

export function fulfillSse(route: Route, body: string) {
  return route.fulfill({
    status: 200,
    contentType: "text/event-stream",
    headers: { "Access-Control-Allow-Origin": "*" },
    body,
  });
}

// Una promesa que el test resuelve a mano, para sostener la respuesta.
export function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

// Simula `POST /ask`. Devuelve los cuerpos de los POST recibidos.
export async function mockAsk(
  page: Page,
  respond: (route: Route) => Promise<void> | void,
) {
  const requests: unknown[] = [];
  await page.route(`${API_URL}/ask`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
      return;
    }
    requests.push(request.postDataJSON());
    await respond(route);
  });
  return { requests };
}

export const DONE = {
  retrieval_ms: 40,
  llm_called: true,
  model: "m",
  first_token_ms: 300,
  total_ms: 900,
  input_tokens: 10,
  output_tokens: 5,
};

export const sampleSources = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
  {
    id: 2,
    section: "Tutorial - User Guide > Dependencies > First Steps",
    url: "https://fastapi.tiangolo.com/tutorial/dependencies/#first-steps",
    path: "tutorial/dependencies/index.md",
  },
  {
    id: 3,
    section: "Features",
    url: "https://fastapi.tiangolo.com/features/",
    path: "features.md",
  },
  {
    id: 4,
    section: "Deployment > Docker",
    url: "https://fastapi.tiangolo.com/deployment/docker/",
    path: "deployment/docker.md",
  },
];

// 5 fuentes con rutas y títulos largos: una lista alta para una respuesta corta.
export const longSources = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1,
  section: `Tutorial - User Guide > Path Operation Configuration > Response description and deprecation of path operations in the generated OpenAPI schema, part ${i + 1}`,
  url: `https://fastapi.tiangolo.com/tutorial/path-operation-configuration/#part-${i + 1}`,
  path: "tutorial/path-operation-configuration.md",
}));

// Apariciones: 0 → fuente 1, 1 → 2, 2 → 3, 3 → 1, 4 → 2. Nunca cita la 4.
// Tiene una cita partida entre dos deltas y casos que quedan como texto.
export const citedDeltas = [
  "Usa `None` como valor por defecto [",
  "1]. Las dependencias se declaran con `Depends` [2][3], y se combinan [1, 2].\n\n",
  "Sin fuente: [7], [1-3] y `[2]`.\n\n```python\nitems = [1]\n```",
];

// Una respuesta larga: una cita al principio y otra al final.
export const longDeltas = [
  "Primero [1].\n\n",
  ...Array.from({ length: 60 }, () => "Párrafo de relleno para alargar la respuesta.\n\n"),
  "Final [2].",
];

// La frase fija de "no encontrado" del backend (`NO_ANSWER` en `src/ldr/generate/prompts.py`).
export const NO_ANSWER =
  "No encontré esto en la documentación de FastAPI que tengo indexada. Prueba reformulando la pregunta o con términos más específicos.";

// El `done` de una respuesta sin búsqueda: no se llamó al LLM.
export const DONE_NO_LLM = { retrieval_ms: 40, llm_called: false };

// sources + deltas + done (sin done si withDone es false; `done` es el que se manda).
export function answerBody(
  sources: unknown[],
  deltas: string[],
  withDone = true,
  done: unknown = DONE,
): string {
  return sse([
    ["sources", sources],
    ...deltas.map((text): SseEvent => ["delta", { text }]),
    ...(withDone ? [["done", done] as SseEvent] : []),
  ]);
}

// Respuesta HTTP de error con { detail: { code, message } }, CORS y headers extra.
export function fulfillError(
  route: Route,
  status: number,
  code: string,
  headers: Record<string, string> = {},
) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: { "Access-Control-Allow-Origin": "*", ...headers },
    body: JSON.stringify({ detail: { code, message: "mensaje-interno-api" } }),
  });
}

// Vigila desde ahora todo lo que se ve en la página. `seen()` dice si `text` estuvo visible en algún
// momento, aunque después haya desaparecido. Se llama con la página ya cargada.
export async function watchForText(page: Page, text: string) {
  // Cada llamada guarda su resultado en su propia clave, aunque haya varias en la página.
  const id = await page.evaluate((needle) => {
    const w = window as unknown as { __textSeen?: Record<string, boolean>; __textSeenCount?: number };
    const seenById = (w.__textSeen ??= {});
    const key = String((w.__textSeenCount = (w.__textSeenCount ?? 0) + 1));
    const check = () => {
      if (document.body.innerText.includes(needle)) seenById[key] = true;
    };
    seenById[key] = false;
    check();
    new MutationObserver(check).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    return key;
  }, text);

  return {
    seen: () =>
      page.evaluate(
        (key) => (window as unknown as { __textSeen: Record<string, boolean> }).__textSeen[key],
        id,
      ),
  };
}

// Retrasa el código del componente de Markdown, que se carga aparte. Se reconoce por su contenido
// (react-markdown), porque los nombres de los archivos cambian en cada build.
export async function holdMarkdown(page: Page) {
  const gate = deferred();
  let held = 0;
  await page.route("**/_next/static/**/*.js", async (route) => {
    let response: APIResponse;
    let body: string;
    try {
      response = await route.fetch();
      body = await response.text();
    } catch (error) {
      // Si el test termina con un archivo en camino, Playwright descarta la respuesta: ya no hay a quién entregarla.
      if (page.isClosed() || String(error).includes("disposed")) return;
      throw error;
    }
    if (body.includes("remarkjs/react-markdown")) {
      held += 1;
      await gate.promise;
    }
    await route.fulfill({ response });
  });
  return { held: () => held, release: gate.resolve };
}

// Un stream que el test alimenta a mano. `route.fulfill` entrega el cuerpo entero de una vez, así que
// para probar lo que pasa mientras llegan los deltas se reemplaza `fetch` de `POST ${API_URL}/ask`.
// Sin índice, `push`, `close` y `fail` actúan sobre la última petición; `pushTo` y `failAt`, sobre la
// número `index` (desde 0). El `fetch` falso no corta el stream al cancelar la señal: así un evento
// puede llegar tarde.
export async function streamAskByHand(page: Page) {
  await page.addInitScript((apiUrl) => {
    type Hand = {
      __askControllers?: ReadableStreamDefaultController<string>[];
      __askSignals?: (AbortSignal | null)[];
      __askBodies?: (string | null)[];
      __askPushTo?: (index: number, chunk: string) => void;
      __askClose?: () => void;
      __askFailAt?: (index: number) => void;
      __askCount?: number;
    };
    const w = window as unknown as Hand;
    const controllers: ReadableStreamDefaultController<string>[] = [];
    const signals: (AbortSignal | null)[] = [];
    const bodies: (string | null)[] = [];
    w.__askControllers = controllers;
    w.__askSignals = signals;
    w.__askBodies = bodies;
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url !== `${apiUrl}/ask`) return realFetch(input, init);
      w.__askCount = (w.__askCount ?? 0) + 1;
      signals.push(init?.signal ?? null);
      bodies.push(typeof init?.body === "string" ? init.body : null);
      const body = new ReadableStream<string>({
        start(controller) {
          controllers.push(controller);
        },
      }).pipeThrough(new TextEncoderStream());
      return Promise.resolve(
        new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
      );
    };
    w.__askPushTo = (index, chunk) => {
      try {
        controllers[index]?.enqueue(chunk);
      } catch {
        // el stream ya se cerró
      }
    };
    w.__askClose = () => {
      // Tras `done` el cliente cancela el lector y el stream ya no se puede cerrar.
      try {
        controllers[controllers.length - 1]?.close();
      } catch {
        // ya estaba cerrado
      }
    };
    // Corta el stream a mitad de camino: la lectura siguiente rechaza.
    w.__askFailAt = (index) => {
      try {
        controllers[index]?.error(new TypeError("network error"));
      } catch {
        // ya estaba cerrado
      }
    };
  }, API_URL);

  type Window = {
    __askControllers: unknown[];
    __askSignals: (AbortSignal | null)[];
    __askBodies: (string | null)[];
    __askPushTo: (index: number, chunk: string) => void;
    __askFailAt: (index: number) => void;
  };

  return {
    // Cuántos `POST /ask` recibió.
    count: () =>
      page.evaluate(() => (window as unknown as { __askCount?: number }).__askCount ?? 0),
    fail: () =>
      page.evaluate(() => {
        const w = window as unknown as Window;
        w.__askFailAt(w.__askControllers.length - 1);
      }),
    failAt: (index: number) =>
      page.evaluate((i) => (window as unknown as Window).__askFailAt(i), index),
    push: (chunk: string) =>
      page.evaluate((c) => {
        const w = window as unknown as Window;
        w.__askPushTo(w.__askControllers.length - 1, c);
      }, chunk),
    pushTo: (index: number, chunk: string) =>
      page.evaluate(([i, c]) => (window as unknown as Window).__askPushTo(i as number, c as string), [index, chunk] as const),
    // Si la señal que recibió `fetch` en la petición `index` está cancelada.
    aborted: (index: number) =>
      page.evaluate((i) => (window as unknown as Window).__askSignals[i]?.aborted ?? false, index),
    // El cuerpo (JSON ya leído) de la petición `index`, o `null` si no hay o no era un JSON.
    bodyAt: (index: number) =>
      page.evaluate((i) => {
        const raw = (window as unknown as Window).__askBodies[i];
        return raw ? (JSON.parse(raw) as unknown) : null;
      }, index),
    close: () =>
      page.evaluate(() => (window as unknown as { __askClose: () => void }).__askClose()),
  };
}
