import { expect, test, type Page } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  DONE_NO_LLM,
  fulfillError,
  fulfillSse,
  longDeltas,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  sse,
  streamAskByHand,
} from "./support/ask";
import { mockExamples, NO_ANSWERS, QUESTIONS, type Answers } from "./support/examples";
import { mockHealth } from "./support/health";
import { sampleEntry, seedHistory, storedHistory } from "./support/history";

test.use({ reducedMotion: "reduce", timezoneId: "America/La_Paz" });

test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

// 2026-12-20 02:00 UTC es el 19 de diciembre, 22:00, en La Paz.
const NOW = new Date("2026-12-20T02:00:00Z");

const languages = [
  { lang: "es", box: "Tu pregunta", button: "Preguntar", retry: "Reintentar" },
  { lang: "en", box: "Your question", button: "Ask", retry: "Retry" },
] as const;

type Texts = (typeof languages)[number];

async function ask(page: Page, t: Texts, question: string) {
  await page.getByRole("textbox", { name: t.box }).fill(question);
  await page.getByRole("button", { name: t.button }).click();
}

// La clave con la que se decide si dos preguntas son la misma.
const key = (question: string) => question.trim().replace(/\s+/g, " ").toLowerCase();

for (const t of languages) {
  test(`CA-1: en /${t.lang} la respuesta completa queda guardada y sigue tras recargar`, async ({ page }) => {
    await page.clock.install({ time: NOW });
    await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, citedDeltas)));
    await page.goto(`/${t.lang}`);

    await ask(page, t, "¿Qué es Depends?");

    await expect.poll(() => storedHistory(page)).toEqual([
      {
        question: "¿Qué es Depends?",
        savedAt: "2026-12-19",
        text: citedDeltas.join(""),
        sources: sampleSources,
      },
    ]);

    await page.reload();
    expect(await storedHistory(page)).toHaveLength(1);
    expect((await storedHistory(page))[0].question).toBe("¿Qué es Depends?");
  });
}

test.describe("con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-1: se guarda apenas llega done, antes de que el texto termine de revelarse", async ({ page }) => {
    const hand = await streamAskByHand(page);
    await page.clock.install({ time: NOW });
    await page.clock.pauseAt(new Date(NOW.getTime() + 1_000));
    await page.goto("/es");

    await ask(page, languages[0], "¿Qué es Depends?");
    await hand.push(sse([["sources", sampleSources]]));
    expect(await storedHistory(page)).toEqual([]);

    await hand.push(
      sse([
        ...longDeltas.map((text): [string, unknown] => ["delta", { text }]),
        ["done", { retrieval_ms: 40, llm_called: true, model: "m" }],
      ]),
    );

    await expect.poll(() => storedHistory(page)).toHaveLength(1);
    const [entry] = await storedHistory(page);
    expect(entry).toEqual({
      question: "¿Qué es Depends?",
      savedAt: "2026-12-19",
      text: longDeltas.join(""),
      sources: sampleSources,
    });
    // El revelado sigue en curso: el reloj está pausado.
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "true");

    await page.clock.resume();
    await expect(page.getByTestId("answer")).not.toHaveAttribute("aria-busy", "true");
    expect(await storedHistory(page)).toHaveLength(1);
  });
});

test("CA-1: Reintentar guarda la respuesta que llega después de la falla", async ({ page }) => {
  let calls = 0;
  await mockAsk(page, (route) => {
    calls += 1;
    if (calls === 1) return fulfillError(route, 503, "unavailable");
    return fulfillSse(route, answerBody(sampleSources, ["Ahora sí [1]."]));
  });
  await page.goto("/es");

  await ask(page, languages[0], "¿Qué es Depends?");
  await expect(page.getByTestId("ask-error")).toBeVisible();
  expect(await storedHistory(page)).toEqual([]);

  await page.getByTestId("ask-error").getByRole("button", { name: "Reintentar" }).click();

  await expect.poll(() => storedHistory(page)).toHaveLength(1);
  const [entry] = await storedHistory(page);
  expect(entry.question).toBe("¿Qué es Depends?");
  expect(entry.text).toBe("Ahora sí [1].");
  expect(entry.sources).toEqual(sampleSources);
});

for (const t of languages) {
  test(`CA-1: en /${t.lang} un ejemplo que va a la API se guarda como cualquier pregunta`, async ({ page }) => {
    const question = QUESTIONS[t.lang][0];
    const examples = await mockExamples(page, t.lang, NO_ANSWERS);
    const { requests } = await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["Respuesta de la API [1]."])),
    );
    await page.goto(`/${t.lang}`);
    await expect.poll(examples.count).toBeGreaterThan(0);

    await page.getByRole("button", { name: question }).click();

    await expect.poll(() => storedHistory(page)).toHaveLength(1);
    const [entry] = await storedHistory(page);
    expect(entry.question).toBe(question);
    expect(entry.text).toBe("Respuesta de la API [1].");
    expect(requests).toEqual([{ question }]);
  });
}

const SAVED_ANSWER = {
  savedAt: "2026-12-17",
  sources: sampleSources,
  text: "Respuesta guardada del ejemplo [1].",
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};

const notSaved = [
  {
    name: "un 503",
    respond: (route: Parameters<Parameters<typeof mockAsk>[1]>[0]) =>
      fulfillError(route, 503, "unavailable"),
    visible: "ask-error",
  },
  {
    name: "un texto parcial y un evento error",
    respond: (route: Parameters<Parameters<typeof mockAsk>[1]>[0]) =>
      fulfillSse(
        route,
        sse([
          ["sources", sampleSources],
          ["delta", { text: "Texto parcial" }],
          ["error", { code: "unavailable", message: "mensaje-interno-api" }],
        ]),
      ),
    visible: "ask-error",
  },
  {
    name: "un no encontrado",
    respond: (route: Parameters<Parameters<typeof mockAsk>[1]>[0]) =>
      fulfillSse(route, answerBody([], [NO_ANSWER])),
    visible: "ask-not-found",
  },
  {
    name: "un done sin llamar al modelo",
    respond: (route: Parameters<Parameters<typeof mockAsk>[1]>[0]) =>
      fulfillSse(route, answerBody(sampleSources, ["Otro texto del servidor [1]."], true, DONE_NO_LLM)),
    visible: "ask-not-found",
  },
];

for (const c of notSaved) {
  test(`CA-1: no se guarda ${c.name}`, async ({ page }) => {
    await mockAsk(page, c.respond);
    await page.goto("/es");

    await ask(page, languages[0], "¿Qué es Depends?");

    await expect(page.getByTestId(c.visible)).toBeVisible();
    await page.waitForTimeout(300);
    expect(await storedHistory(page)).toEqual([]);
  });
}

test("CA-1: no se guarda un ejemplo con respuesta guardada", async ({ page }) => {
  const answers: Answers = [SAVED_ANSWER, null, null];
  const examples = await mockExamples(page, "es", answers);
  const { requests } = await mockAsk(page, (route) =>
    fulfillSse(route, answerBody(sampleSources, ["No debería llegar."])),
  );
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("button", { name: QUESTIONS.es[0] }).click();

  await expect(page.getByTestId("saved-note")).toBeVisible();
  await page.waitForTimeout(300);
  expect(await storedHistory(page)).toEqual([]);
  expect(requests).toEqual([]);
});

test("CA-2 y CA-3: la misma pregunta reemplaza a la anterior y con 20 sale la más vieja", async ({ page }) => {
  const seeded = Array.from({ length: 20 }, (_, i) => sampleEntry(i + 1));
  await seedHistory(page, seeded);
  let calls = 0;
  await mockAsk(page, (route) => {
    calls += 1;
    return fulfillSse(route, answerBody(sampleSources, [`Respuesta nueva ${calls} [1].`]));
  });
  await page.goto("/es");
  expect(await storedHistory(page)).toHaveLength(20);

  // La tercera, con otras mayúsculas y espacios de más.
  await ask(page, languages[0], `  ${seeded[2].question.toUpperCase().replace(" ", "   ")}  `);

  await expect.poll(async () => (await storedHistory(page))[0]?.text).toBe("Respuesta nueva 1 [1].");
  let stored = await storedHistory(page);
  expect(stored).toHaveLength(20);
  expect(key(stored[0].question)).toBe(key(seeded[2].question));
  expect(stored.slice(1).map((e) => e.question)).toEqual([
    ...seeded.slice(0, 2).map((e) => e.question),
    ...seeded.slice(3).map((e) => e.question),
  ]);

  await expect(page.getByRole("textbox", { name: "Tu pregunta" })).toBeEnabled();
  await ask(page, languages[0], "Una pregunta totalmente nueva");

  await expect.poll(async () => (await storedHistory(page))[0]?.text).toBe("Respuesta nueva 2 [1].");
  stored = await storedHistory(page);
  expect(stored).toHaveLength(20);
  expect(stored[0].question).toBe("Una pregunta totalmente nueva");
  expect(key(stored[1].question)).toBe(key(seeded[2].question));
  expect(stored.map((e) => e.question)).not.toContain(seeded[19].question);
  expect(stored.map((e) => e.question)).toContain(seeded[18].question);
});
