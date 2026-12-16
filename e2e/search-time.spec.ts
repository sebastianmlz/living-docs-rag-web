import { expect, test, type Page } from "@playwright/test";

import {
  answerBody,
  deferred,
  DONE,
  fulfillError,
  fulfillSse,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  sse,
  streamAskByHand,
} from "./support/ask";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

async function ask(page: Page, box = "Tu pregunta", button = "Preguntar") {
  await page.getByRole("textbox", { name: box }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: button }).click();
}

// La métrica queda debajo del elemento dado.
async function expectBelow(page: Page, testId: string) {
  const above = (await page.getByTestId(testId).boundingBox())!;
  const metric = (await page.getByTestId("search-time").boundingBox())!;
  expect(metric.y).toBeGreaterThanOrEqual(above.y + above.height);
}

const languages = [
  { lang: "es", box: "Tu pregunta", button: "Preguntar", metric: "Búsqueda: 0,7 s" },
  { lang: "en", box: "Your question", button: "Ask", metric: "Search: 0.7 s" },
];

for (const t of languages) {
  test(`CA-7: en /${t.lang} una respuesta completa muestra cuánto tardó la búsqueda`, async ({
    page,
  }) => {
    await mockHealth(page);
    await mockAsk(page, (route) =>
      fulfillSse(
        route,
        answerBody(sampleSources, ["Usa Depends [1]."], true, { ...DONE, retrieval_ms: 712 }),
      ),
    );
    await page.goto(`/${t.lang}`);

    await ask(page, t.box, t.button);

    await expect(page.getByTestId("search-time")).toHaveText(t.metric);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expectBelow(page, "answer");
  });
}

const notFoundCases = [
  {
    name: "sin LLM",
    body: answerBody([], [NO_ANSWER], true, { retrieval_ms: 1500, llm_called: false }),
    metric: "Búsqueda: 1,5 s",
  },
  {
    name: "del LLM",
    body: answerBody(sampleSources, [NO_ANSWER], true, { ...DONE, retrieval_ms: 40 }),
    metric: "Búsqueda: 0,1 s",
  },
];

for (const c of notFoundCases) {
  test(`CA-7: un "no encontrado" ${c.name} muestra la métrica debajo del bloque`, async ({
    page,
  }) => {
    await mockHealth(page);
    await mockAsk(page, (route) => fulfillSse(route, c.body));
    await page.goto("/es");

    await ask(page);

    await expect(page.getByTestId("ask-not-found")).toBeVisible();
    await expect(page.getByTestId("search-time")).toHaveText(c.metric);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expectBelow(page, "ask-not-found");
  });
}

test("CA-7: la métrica no aparece mientras la respuesta se escribe", async ({ page }) => {
  await mockHealth(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  await ask(page);

  await stream.push(
    sse([
      ["sources", sampleSources],
      ["delta", { text: "Usa Depends [1]." }],
    ]),
  );
  await expect(page.getByTestId("answer")).toContainText("Usa Depends");
  await expect(page.getByTestId("search-time")).toHaveCount(0);

  await stream.push(sse([["done", { ...DONE, retrieval_ms: 712 }]]));
  await stream.close();
  await expect(page.getByTestId("search-time")).toHaveText("Búsqueda: 0,7 s");
});

test("CA-7: con un error HTTP no hay métrica", async ({ page }) => {
  await mockHealth(page);
  await mockAsk(page, (route) => fulfillError(route, 503, "unavailable"));
  await page.goto("/es");

  await ask(page);

  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(page.getByTestId("search-time")).toHaveCount(0);
});

test("CA-7: con un error a mitad de la respuesta no hay métrica", async ({ page }) => {
  await mockHealth(page);
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      sse([
        ["sources", sampleSources],
        ["delta", { text: "Texto parcial" }],
        ["error", { code: "unavailable", message: "x" }],
      ]),
    ),
  );
  await page.goto("/es");

  await ask(page);

  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await expect(page.getByTestId("search-time")).toHaveCount(0);
});

// Retrasa el código del componente de Markdown, que se carga aparte. Se reconoce por su contenido
// (react-markdown), porque los nombres de los archivos cambian en cada build.
async function holdMarkdown(page: Page) {
  const gate = deferred();
  let held = 0;
  await page.route("**/_next/static/**/*.js", async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes("remarkjs/react-markdown")) {
      held += 1;
      await gate.promise;
    }
    await route.fulfill({ response });
  });
  return { held: () => held, release: gate.resolve };
}

test("CA-7: con el Markdown todavía cargando la métrica espera al texto de la respuesta", async ({
  page,
}) => {
  await mockHealth(page);
  const markdown = await holdMarkdown(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  // Anota si en algún momento hubo métrica sin el texto de la respuesta en pantalla.
  await page.evaluate(() => {
    const w = window as unknown as { __early: boolean };
    w.__early = false;
    new MutationObserver(() => {
      const metric = document.querySelector('[data-testid="search-time"]');
      const answer = document.querySelector('[data-testid="answer"]');
      if (metric && !answer?.textContent?.includes("Usa Depends")) w.__early = true;
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await ask(page);

  await stream.push(answerBody(sampleSources, ["Usa Depends [1]."], true, { ...DONE, retrieval_ms: 712 }));
  await stream.close();
  await expect.poll(markdown.held).toBeGreaterThan(0);
  // Tiempo de sobra para que un texto tan corto termine de revelarse.
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("search-time")).toHaveCount(0);

  markdown.release();
  await expect(page.getByTestId("answer")).toContainText("Usa Depends");
  await expect(page.getByTestId("search-time")).toHaveText("Búsqueda: 0,7 s");
  expect(await page.evaluate(() => (window as unknown as { __early: boolean }).__early)).toBe(false);
});

test('CA-7: un "no encontrado" muestra la métrica aunque el Markdown siga cargando', async ({
  page,
}) => {
  await mockHealth(page);
  const markdown = await holdMarkdown(page);
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody([], [NO_ANSWER], true, { retrieval_ms: 1500, llm_called: false })),
  );
  await page.goto("/es");

  await ask(page);

  await expect(page.getByTestId("ask-not-found")).toBeVisible();
  await expect.poll(markdown.held).toBeGreaterThan(0);
  await expect(page.getByTestId("search-time")).toHaveText("Búsqueda: 1,5 s");
  markdown.release();
});
