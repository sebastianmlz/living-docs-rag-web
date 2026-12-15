import { expect, type Page, test } from "@playwright/test";

import {
  answerBody,
  DONE,
  DONE_NO_LLM,
  fulfillSse,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";

test.use({ reducedMotion: "reduce" });

const languages = [
  {
    lang: "es",
    label: "Tu pregunta",
    button: "Preguntar",
    title: "No encontré esto en la documentación",
    body: "La búsqueda no trajo ninguna sección de la documentación de FastAPI relacionada con tu pregunta.",
    hint: "Prueba reformulando la pregunta con términos más específicos.",
    reviewedOther:
      "Revisé 4 secciones de la documentación, pero ninguna responde tu pregunta.",
    hintReviewed:
      "Prueba reformulando la pregunta con términos más específicos, o lee las secciones revisadas.",
    sourcesTitle: "Secciones revisadas",
    complete: /^Respuesta completa en \d+ s$/,
  },
  {
    lang: "en",
    label: "Your question",
    button: "Ask",
    title: "I couldn't find this in the docs",
    body: "The search didn't return any section of the FastAPI docs related to your question.",
    hint: "Try rephrasing the question with more specific terms.",
    reviewedOther:
      "I reviewed 4 sections of the docs, but none of them answers your question.",
    hintReviewed:
      "Try rephrasing the question with more specific terms, or read the reviewed sections.",
    sourcesTitle: "Reviewed sections",
    complete: /^Answer complete in \d+ s$/,
  },
] as const;

const QUESTION = "¿Qué es Depends?";

async function ask(page: Page, lang = "es") {
  const t = languages.find((l) => l.lang === lang)!;
  await page.goto(`/${lang}`);
  await page.getByRole("textbox", { name: t.label }).fill(QUESTION);
  await page.getByRole("button", { name: t.button }).click();
}

for (const t of languages) {
  test(`CA-1: en /${t.lang} sin fuentes y sin LLM sale el bloque "no encontrado"`, async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody([], [NO_ANSWER], true, DONE_NO_LLM)),
    );
    await ask(page, t.lang);

    const card = page.getByTestId("ask-not-found");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("role", "status");
    await expect(card).toContainText(t.title);
    await expect(card).toContainText(t.body);
    await expect(card).toContainText(t.hint);
    await expect(page.getByTestId("sources")).toHaveCount(0);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("que tengo indexada");
    await expect(page.getByText(t.complete)).toHaveCount(0);

    const box = page.getByRole("textbox", { name: t.label });
    await expect(box).toHaveValue(QUESTION);
    await expect(box).toBeEnabled();
    await expect(box).toBeFocused();
  });

  test(`CA-2: en /${t.lang} con fuentes y la frase del LLM sale "Secciones revisadas"`, async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, [NO_ANSWER])),
    );
    await ask(page, t.lang);

    const card = page.getByTestId("ask-not-found");
    await expect(card).toBeVisible();
    await expect(card).toContainText(t.title);
    await expect(card).toContainText(t.reviewedOther);
    await expect(card).toContainText(t.hintReviewed);

    const sources = page.getByTestId("sources");
    await expect(sources).toBeVisible();
    await expect(
      sources.getByRole("heading", { level: 3, name: t.sourcesTitle }),
    ).toBeVisible();
    await expect(sources.getByRole("listitem")).toHaveCount(4);
    await expect(sources.locator("[data-cited]")).toHaveCount(0);
    await expect(
      page.getByTestId("source-4").getByRole("link"),
    ).toHaveAccessibleDescription("");
    await expect(page.getByText(t.complete)).toHaveCount(0);

    const box = page.getByRole("textbox", { name: t.label });
    await expect(box).toHaveValue(QUESTION);
    await expect(box).toBeEnabled();
    await expect(box).toBeFocused();
  });
}

test("CA-1: done con llm_called false es \"no encontrado\" aunque el texto no sea la frase", async ({
  page,
}) => {
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody([], ["Otro texto del servidor."], true, DONE_NO_LLM)),
  );
  await ask(page);

  await expect(page.getByTestId("ask-not-found")).toBeVisible();
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByText(/^Respuesta completa en \d+ s$/)).toHaveCount(0);
});

test("CA-2: con una sola fuente el bloque dice 1 sección", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody(sampleSources.slice(0, 1), [NO_ANSWER])),
  );
  await ask(page);

  await expect(page.getByTestId("ask-not-found")).toContainText(
    "Revisé 1 sección de la documentación, pero no responde tu pregunta.",
  );
});

const variants: { name: string; deltas: string[] }[] = [
  { name: "entre comillas y en negrita", deltas: ['"**' + NO_ANSWER + '**"'] },
  {
    name: "con espacios y sin el punto final",
    deltas: ["  " + NO_ANSWER.slice(0, -1) + "\n"],
  },
  {
    name: "partida en tres deltas",
    deltas: [
      NO_ANSWER.slice(0, 20),
      NO_ANSWER.slice(20, 70),
      NO_ANSWER.slice(70),
    ],
  },
];

for (const v of variants) {
  test(`CA-2: la frase ${v.name} también es "no encontrado"`, async ({ page }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, v.deltas)),
    );
    await ask(page);

    await expect(page.getByTestId("ask-not-found")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("que tengo indexada");
  });
}

const emphasized = [
  { name: "en cursiva con guion bajo", mark: "_" },
  { name: "en negrita con guion bajo", mark: "__" },
  { name: "entre backticks", mark: "`" },
];

for (const v of emphasized) {
  test(`CA-2: en /en la frase ${v.name} sale como "not found"`, async ({
    page,
  }) => {
    const t = languages.find((l) => l.lang === "en")!;
    await mockAsk(page, (route) =>
      fulfillSse(
        route,
        answerBody(sampleSources, [v.mark + NO_ANSWER + v.mark]),
      ),
    );
    await ask(page, t.lang);

    const card = page.getByTestId("ask-not-found");
    await expect(card).toBeVisible();
    await expect(card).toContainText(t.title);
    await expect(card).toContainText(t.reviewedOther);
    await expect(card).toContainText(t.hintReviewed);
    await expect(
      page
        .getByTestId("sources")
        .getByRole("heading", { level: 3, name: t.sourcesTitle }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText("que tengo indexada");
    await expect(page.getByText(t.complete)).toHaveCount(0);

    const box = page.getByRole("textbox", { name: t.label });
    await expect(box).toHaveValue(QUESTION);
    await expect(box).toBeEnabled();
  });

  test(`CA-3: la frase ${v.name} se retiene mientras llega`, async ({
    page,
  }) => {
    const hand = await streamAskByHand(page);
    await ask(page);

    await hand.push(sse([["sources", sampleSources]]));
    await hand.push(
      sse([["delta", { text: `${v.mark}No encontré esto` }]]),
    );
    await expect(page.getByTestId("ask-status")).toContainText(
      "Generando respuesta…",
    );
    await expect(page.getByTestId("answer")).toHaveText("");

    await hand.push(
      sse([
        [
          "delta",
          { text: NO_ANSWER.slice("No encontré esto".length) + v.mark },
        ],
      ]),
    );
    await expect(page.getByTestId("ask-status")).toContainText(
      "Generando respuesta…",
    );
    await expect(page.getByTestId("answer")).toHaveText("");
    await expect(page.locator("body")).not.toContainText("que tengo indexada");

    await hand.push(sse([["done", DONE]]));
    await expect(page.getByTestId("ask-not-found")).toBeVisible();
    await expect(page.getByTestId("ask-status")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("que tengo indexada");
  });
}

test("CA-3: el texto que puede ser la frase se retiene hasta que llega done", async ({
  page,
}) => {
  const hand = await streamAskByHand(page);
  await ask(page);

  await hand.push(sse([["sources", sampleSources]]));
  await hand.push(sse([["delta", { text: "No encontré esto" }]]));
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("ask-status")).toContainText(
    "Generando respuesta…",
  );

  await hand.push(
    sse([["delta", { text: NO_ANSWER.slice("No encontré esto".length) }]]),
  );
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("ask-status")).toContainText(
    "Generando respuesta…",
  );
  await expect(page.locator("body")).not.toContainText("que tengo indexada");

  await hand.push(sse([["done", DONE]]));
  await expect(page.getByTestId("ask-not-found")).toBeVisible();
  await expect(page.getByTestId("ask-status")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("que tengo indexada");
});

test("CA-3: mientras el texto se retiene, el área de la respuesta queda vacía y sin cursor", async ({
  page,
}) => {
  const hand = await streamAskByHand(page);
  await ask(page);
  const retained = await watchForText(page, "No encontré esto");
  const answer = page.getByTestId("answer");
  const caret = (el: Element) => getComputedStyle(el, "::after").content;

  await hand.push(sse([["sources", sampleSources]]));
  await hand.push(sse([["delta", { text: "No encontré esto" }]]));
  await expect(page.getByTestId("ask-status")).toContainText("Generando respuesta…");
  await expect(answer).toHaveAttribute("aria-busy", "true");
  await expect(answer).toHaveText("");
  // Sin ningún elemento adentro (un párrafo vacío ya dibujaría el cursor) y sin cursor propio.
  await expect(answer.locator("*")).toHaveCount(0);
  expect(await answer.evaluate(caret)).toBe("none");
  expect(await retained.seen()).toBe(false);

  // Control: apenas el texto se aparta, se muestra y el cursor aparece.
  await hand.push(sse([["delta", { text: " en otro lado." }]]));
  const paragraph = answer.locator("p");
  await expect(paragraph).toContainText("No encontré esto en otro lado.");
  expect(await paragraph.evaluate(caret)).toBe('""');
  expect(await retained.seen()).toBe(true);
});

test("CA-3: una respuesta normal que empieza igual se muestra desde el principio", async ({
  page,
}) => {
  const hand = await streamAskByHand(page);
  await ask(page);

  await hand.push(sse([["sources", sampleSources]]));
  await hand.push(sse([["delta", { text: "No" }]]));
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("ask-status")).toBeVisible();

  await hand.push(sse([["delta", { text: ", usa Depends [1]." }]]));
  await expect(page.getByTestId("answer")).toContainText("No, usa Depends");
  await expect(page.getByTestId("ask-status")).toHaveCount(0);

  await hand.push(sse([["done", DONE]]));
  await expect(page.getByText(/^Respuesta completa en \d+ s$/)).toBeVisible();
  await expect(page.getByTestId("ask-not-found")).toHaveCount(0);
});

test("CA-3: la frase más una respuesta se ve como respuesta normal", async ({
  page,
}) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      answerBody(sampleSources, [NO_ANSWER, " Sin embargo, Depends [1] sirve."]),
    ),
  );
  await ask(page);

  await expect(page.getByTestId("answer")).toContainText("Sin embargo");
  await expect(page.getByTestId("ask-not-found")).toHaveCount(0);
});

test.describe("con movimiento normal", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-3: al apartarse de la frase el texto se muestra desde el principio", async ({
    page,
  }) => {
    const hand = await streamAskByHand(page);
    await ask(page);

    await hand.push(sse([["sources", sampleSources]]));
    await hand.push(sse([["delta", { text: "No" }]]));
    await expect(page.getByTestId("answer")).toHaveText("");

    await hand.push(
      sse([["delta", { text: ", usa Depends para inyectar dependencias." }]]),
    );
    await expect(page.getByTestId("answer")).toContainText(
      "No, usa Depends para inyectar dependencias.",
    );
    await expect(page.getByTestId("ask-status")).toHaveCount(0);
  });
});
