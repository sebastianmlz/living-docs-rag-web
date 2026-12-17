import { expect, type Locator, type Page, test } from "@playwright/test";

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
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

// Sin esto, `/health` depende del DNS y podría aparecer el estado de la carga.
test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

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
    invitation: /secciones revisadas/i,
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
    invitation: /reviewed sections/i,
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
    await expect(card).not.toHaveAttribute("role", "status");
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

  test(`CA-6: en /${t.lang} con fuentes y la frase del LLM nunca hay lista de fuentes`, async ({
    page,
  }) => {
    const hand = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);
    const listed = await watchForSources(page);
    await page.getByRole("textbox", { name: t.label }).fill(QUESTION);
    await page.getByRole("button", { name: t.button }).click();

    await hand.push(sse([["sources", sampleSources]]));
    await hand.push(sse([["delta", { text: NO_ANSWER }]]));
    await hand.push(sse([["done", DONE]]));

    const card = page.getByTestId("ask-not-found");
    await expect(card).toBeVisible();
    await expect(page.getByTestId("sources")).toHaveCount(0);
    expect(await listed.seen()).toBe(false);

    await expect(card).toContainText(t.title);
    await expect(card.getByText(t.reviewedOther, { exact: true })).toBeVisible();
    await expect(card.getByText(t.hint, { exact: true })).toBeVisible();
    await expect(card).not.toContainText(t.invitation);
    await expect(page.getByText(t.complete)).toHaveCount(0);

    const box = page.getByRole("textbox", { name: t.label });
    await expect(box).toHaveValue(QUESTION);
    await expect(box).toBeEnabled();
    await expect(box).toBeFocused();
  });
}

// Anota desde ahora si en algún momento hubo una lista de fuentes, una fuente o un link a una de ellas,
// aunque después haya desaparecido. Se llama con la página ya cargada.
async function watchForSources(page: Page) {
  await page.evaluate(
    (urls) => {
      const selector = [
        '[data-testid="sources"]',
        '[data-testid^="source-"]',
        ...urls.map((url) => `a[href="${url}"]`),
      ].join(",");
      const w = window as unknown as { __sourcesSeen: boolean };
      const check = () => {
        if (document.querySelector(selector)) w.__sourcesSeen = true;
      };
      w.__sourcesSeen = false;
      check();
      new MutationObserver(check).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    },
    sampleSources.map((source) => source.url),
  );

  return {
    seen: () =>
      page.evaluate(
        () => (window as unknown as { __sourcesSeen: boolean }).__sourcesSeen,
      ),
  };
}

// Guarda las regiones `role="status"` que hay ahora, para comprobar después que el aviso se escribió
// en una que ya estaba montada (una región que aparece junto con su texto puede no anunciarse).
async function rememberStatusRegions(page: Page) {
  await page.getByRole("status").evaluateAll((els) => {
    (window as unknown as { __regions: Element[] }).__regions = els;
  });
}

function wasRemembered(region: Locator) {
  return region.evaluate((el) =>
    (window as unknown as { __regions: Element[] }).__regions.includes(el),
  );
}

async function expectAnnouncedOnce(page: Page, texts: string[]) {
  const [title] = texts;
  const region = page.getByRole("status").filter({ hasText: title });
  await expect(region).toHaveCount(1);
  for (const text of texts) await expect(region).toContainText(text);
  expect(await wasRemembered(region)).toBe(true);
  await expect(region).not.toHaveAttribute("aria-live", "off");

  // El bloque visible no anuncia nada por su cuenta: ni como región propia ni con la de `Alert`.
  const card = page.getByTestId("ask-not-found");
  await expect(card).toBeVisible();
  for (const text of texts) await expect(card).toContainText(text);
  expect(
    await card.evaluate(
      (el) =>
        el.matches('[role="status"], [role="alert"], [aria-live]') ||
        el.querySelector('[role="status"], [role="alert"], [aria-live]') !== null,
    ),
  ).toBe(false);
  await expect(page.getByRole("alert").filter({ hasText: title })).toHaveCount(0);

  // Si el bloque no está dentro de la región, esa copia del texto es solo para el lector de pantalla.
  const size = await region.evaluate((el) =>
    el.querySelector('[data-testid="ask-not-found"]')
      ? null
      : el.getBoundingClientRect(),
  );
  if (size) {
    expect(size.width).toBeLessThanOrEqual(1);
    expect(size.height).toBeLessThanOrEqual(1);
  }
}

for (const t of languages) {
  const searching =
    t.lang === "es"
      ? "Buscando en la documentación…"
      : "Searching the docs…";
  const generating =
    t.lang === "es" ? "Generando respuesta…" : "Generating the answer…";

  test(`CA-1: en /${t.lang} el "no encontrado" sin fuentes se escribe en una región ya montada, en cada envío`, async ({
    page,
  }) => {
    const hand = await streamAskByHand(page);
    await ask(page, t.lang);
    const announced = page.getByRole("status").filter({ hasText: t.title });
    const searchingStatus = page
      .getByRole("status")
      .filter({ hasText: searching });

    // Dos vueltas: la segunda, con la misma pregunta, tiene que volver a anunciarse.
    for (const round of [1, 2]) {
      if (round === 2) {
        await page.getByRole("button", { name: t.button }).click();
      }
      await expect(searchingStatus).toHaveCount(1);
      await expect(announced).toHaveCount(0);
      await rememberStatusRegions(page);

      await hand.push(sse([["sources", []]]));
      await expect(
        page.getByRole("status").filter({ hasText: generating }),
      ).toHaveCount(1);
      await hand.push(sse([["delta", { text: NO_ANSWER }]]));
      await expect(announced).toHaveCount(0);

      await hand.push(sse([["done", DONE_NO_LLM]]));
      await expectAnnouncedOnce(page, [t.title, t.body, t.hint]);
    }
  });

  test(`CA-6: en /${t.lang} el "no encontrado" del LLM se escribe en una región ya montada`, async ({
    page,
  }) => {
    const hand = await streamAskByHand(page);
    await ask(page, t.lang);
    const announced = page.getByRole("status").filter({ hasText: t.title });

    await expect(
      page.getByRole("status").filter({ hasText: searching }),
    ).toHaveCount(1);
    await rememberStatusRegions(page);

    await hand.push(sse([["sources", sampleSources]]));
    await hand.push(sse([["delta", { text: NO_ANSWER }]]));
    await expect(
      page.getByRole("status").filter({ hasText: generating }),
    ).toHaveCount(1);
    await expect(announced).toHaveCount(0);

    await hand.push(sse([["done", DONE]]));
    await expectAnnouncedOnce(page, [
      t.title,
      t.reviewedOther,
      t.hint,
    ]);
    await expect(
      page.getByRole("status").filter({ hasText: t.title }),
    ).not.toContainText(t.invitation);
  });
}

test("CA-2: en una respuesta normal la región sigue montada hasta el final y no anuncia \"no encontrado\"", async ({
  page,
}) => {
  const t = languages[0];
  const hand = await streamAskByHand(page);
  await ask(page);
  await expect(
    page.getByRole("status").filter({ hasText: "Buscando en la documentación…" }),
  ).toHaveCount(1);
  await rememberStatusRegions(page);

  // Cuántas de las regiones del envío siguen montadas y a la vista del lector de pantalla.
  const stillMounted = async () => {
    const flags = await page
      .getByRole("status")
      .evaluateAll((els) =>
        els.map((el) =>
          (window as unknown as { __regions: Element[] }).__regions.includes(el),
        ),
      );
    return flags.filter(Boolean).length;
  };

  await hand.push(sse([["sources", sampleSources]]));
  await hand.push(sse([["delta", { text: "No encontré esto" }]]));
  await hand.push(sse([["delta", { text: " en otro lado [1]." }]]));
  await expect(page.getByTestId("answer")).toContainText("en otro lado");
  await expect(page.getByTestId("ask-status")).toHaveCount(0);
  expect(await stillMounted()).toBeGreaterThan(0);

  await hand.push(sse([["done", DONE]]));
  await expect(page.getByText(t.complete)).toBeVisible();
  expect(await stillMounted()).toBeGreaterThan(0);
  await expect(
    page.getByRole("status").filter({ hasText: t.title }),
  ).toHaveCount(0);
  // El aviso de "Respuesta completa" ya lo anuncia el toast: no se repite en una región de estado.
  await expect(
    page.getByRole("status").filter({ hasText: t.complete }),
  ).toHaveCount(0);
});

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

test("CA-6: con una sola fuente el bloque dice 1 sección, sin lista", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody(sampleSources.slice(0, 1), [NO_ANSWER])),
  );
  await ask(page);

  await expect(page.getByTestId("ask-not-found")).toContainText(
    "Revisé 1 sección de la documentación, pero no responde tu pregunta.",
  );
  await expect(
    page.getByTestId("ask-not-found").getByText(languages[0].hint, { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("sources")).toHaveCount(0);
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
  test(`CA-6: en /en la frase ${v.name} sale como "not found" sin fuentes`, async ({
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
    await expect(card.getByText(t.hint, { exact: true })).toBeVisible();
    await expect(card).not.toContainText(t.invitation);
    await expect(page.getByTestId("sources")).toHaveCount(0);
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
