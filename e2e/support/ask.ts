import type { Page, Route } from "@playwright/test";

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
