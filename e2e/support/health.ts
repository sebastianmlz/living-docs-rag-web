import type { Page, Route } from "@playwright/test";

import { API_URL } from "./api";

export const HEALTH_VERSION = "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b";

export type HealthReply = "ok" | "503" | "abort" | "invalid"; // invalid: 200 con text/plain "ok"

const cors = { "Access-Control-Allow-Origin": "*" };

function answer(route: Route, reply: HealthReply) {
  switch (reply) {
    case "ok":
      return route.fulfill({
        status: 200,
        headers: cors,
        json: { status: "ok", version: HEALTH_VERSION },
      });
    case "503":
      return route.fulfill({
        status: 503,
        headers: cors,
        contentType: "text/plain",
        body: "Service Unavailable",
      });
    case "abort":
      return route.abort();
    case "invalid":
      return route.fulfill({ status: 200, headers: cors, contentType: "text/plain", body: "ok" });
  }
}

// Responde `GET ${API_URL}/health` enseguida. Devuelve cuántos GET llegaron.
export async function mockHealth(page: Page, reply: HealthReply = "ok") {
  let gets = 0;
  await page.route(`${API_URL}/health`, async (route) => {
    if (route.request().method() === "GET") gets += 1;
    await answer(route, reply);
  });
  return { count: () => gets };
}

// Sostiene `GET ${API_URL}/health` hasta que el test llame a `release`.
export async function holdHealth(page: Page) {
  let gets = 0;
  let arrived!: () => void;
  const requested = new Promise<void>((resolve) => {
    arrived = resolve;
  });
  let open!: (reply: HealthReply) => void;
  const gate = new Promise<HealthReply>((resolve) => {
    open = resolve;
  });
  const answers: Promise<void>[] = [];

  await page.route(`${API_URL}/health`, async (route) => {
    if (route.request().method() === "GET") gets += 1;
    const done = gate.then((reply) => answer(route, reply));
    answers.push(done);
    arrived();
    await done;
  });

  return {
    count: () => gets,
    requested,
    release: async (reply: HealthReply = "ok") => {
      open(reply);
      await Promise.all(answers);
    },
  };
}

type Tracked = { __healthSettled: Promise<void> };

// Se llama antes de `goto`. Devuelve una función que espera a que la página haya recibido la respuesta
// de `GET /health` (o su falla) y haya tenido ocasión de procesarla. Espera con `MessageChannel`, que el
// reloj falso de Playwright no detiene.
export async function trackHealth(page: Page) {
  await page.addInitScript((apiUrl) => {
    let settled!: () => void;
    (window as unknown as Tracked).__healthSettled = new Promise<void>((resolve) => {
      settled = resolve;
    });

    const tick = () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    const processed = async (response?: Response) => {
      await response?.arrayBuffer().catch(() => undefined);
      for (let i = 0; i < 10; i++) await tick();
      settled();
    };

    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      const request = realFetch(input, init);
      if (url === `${apiUrl}/health`) {
        void request.then(
          (response) => processed(response.clone()),
          () => processed(),
        );
      }
      return request;
    };
  }, API_URL);

  return () => page.evaluate(() => (window as unknown as Tracked).__healthSettled);
}
