import { expect, test, type Route } from "@playwright/test";

import { fulfillSse, happyBody, mockAsk, sse } from "./support/ask";

test.use({ reducedMotion: "reduce" });

const cors = { "Access-Control-Allow-Origin": "*" };

const sources = [
  "sources",
  [{ id: 1, section: "Depends", url: "https://fastapi.tiangolo.com/", path: "tutorial/dependencies" }],
] as [string, unknown];

const texts = {
  es: {
    label: "Tu pregunta",
    button: "Preguntar",
    title: "No se pudo completar la respuesta",
    body: "Algo falló al consultar la documentación: puede ser la conexión o el servidor.",
    hint: "Intenta de nuevo en un momento.",
    complete: /^Respuesta completa en \d+ s$/,
  },
  en: {
    label: "Your question",
    button: "Ask",
    title: "The answer couldn't be completed",
    body: "Something went wrong while querying the docs: it may be the connection or the server.",
    hint: "Try again in a moment.",
    complete: /^Answer complete in \d+ s$/,
  },
} as const;

type Failure = {
  name: string;
  respond: (route: Route) => Promise<void> | void;
  partial?: boolean;
  langs: ("es" | "en")[];
};

const failures: Failure[] = [
  {
    name: "503 unavailable",
    respond: (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        headers: cors,
        body: JSON.stringify({ detail: { code: "unavailable", message: "mensaje-interno-api" } }),
      }),
    langs: ["es", "en"],
  },
  {
    name: "429 con Retry-After",
    respond: (route) =>
      route.fulfill({
        status: 429,
        contentType: "application/json",
        headers: { ...cors, "Retry-After": "60" },
        body: JSON.stringify({ detail: { code: "rate_limited", message: "mensaje-interno-api" } }),
      }),
    langs: ["es"],
  },
  {
    name: "422 pregunta inválida",
    respond: (route) =>
      route.fulfill({
        status: 422,
        contentType: "application/json",
        headers: cors,
        body: JSON.stringify({ detail: [] }),
      }),
    langs: ["es"],
  },
  {
    name: "error de red",
    respond: (route) => route.abort(),
    langs: ["es"],
  },
  {
    name: "evento error durante el stream",
    respond: (route) =>
      fulfillSse(
        route,
        sse([
          sources,
          ["delta", { text: "Texto parcial" }],
          ["error", { code: "unavailable", message: "mensaje-interno-api" }],
        ]),
      ),
    partial: true,
    langs: ["es"],
  },
  {
    name: "evento conocido con datos inválidos",
    respond: (route) =>
      fulfillSse(
        route,
        sse([sources, ["delta", { text: "Texto parcial" }], ["delta", "{no es json"]]),
      ),
    partial: true,
    langs: ["es"],
  },
  {
    name: "stream sin done",
    respond: (route) =>
      fulfillSse(route, sse([sources, ["delta", { text: "Texto parcial" }]])),
    partial: true,
    langs: ["es"],
  },
];

for (const failure of failures) {
  for (const lang of failure.langs) {
    const t = texts[lang];
    test(`CA-10: en /${lang} ${failure.name} muestra la tarjeta de error`, async ({
      page,
    }) => {
      await mockAsk(page, failure.respond);
      await page.goto(`/${lang}`);

      const box = page.getByRole("textbox", { name: t.label });
      await box.fill("¿Qué es Depends?");
      await page.getByRole("button", { name: t.button }).click();

      const card = page.getByTestId("ask-error");
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("role", "alert");
      await expect(card).toContainText(t.title);
      await expect(card).toContainText(t.body);
      await expect(card).toContainText(t.hint);
      await expect(card).not.toContainText("mensaje-interno-api");
      await expect(page.getByText(t.complete)).toHaveCount(0);

      await expect(box).toBeEnabled();
      await expect(page.getByRole("button", { name: t.button })).toBeEnabled();
      await expect(box).toBeFocused();

      if (failure.partial) {
        const answer = page.getByTestId("answer");
        await expect(answer).toContainText("Texto parcial");
        const answerBox = await answer.boundingBox();
        const cardBox = await card.boundingBox();
        expect(answerBox!.y).toBeLessThan(cardBox!.y);
      }
    });
  }
}

test("CA-11: un evento de nombre desconocido se ignora y la respuesta termina", async ({
  page,
}) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      sse([
        sources,
        ["delta", { text: "Hola " }],
        ["metrics", {}],
        ["delta", { text: "mundo" }],
        [
          "done",
          { retrieval_ms: 40, llm_called: true, model: "m", total_ms: 900 },
        ],
      ]),
    ),
  );
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Hola mundo");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
});

test("CA-10: tras una falla se puede preguntar de nuevo", async ({ page }) => {
  let calls = 0;
  await mockAsk(page, (route) => {
    calls += 1;
    return calls === 1 ? route.abort() : fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect(page.getByTestId("ask-error")).toBeVisible();
  // #22: al fallar, la pregunta vuelve a la caja para reintentar con un clic.
  await expect(box).toHaveValue("¿Qué es Depends?");

  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
});
