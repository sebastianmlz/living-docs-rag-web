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
  watchForText,
} from "./support/ask";
import { mockExamples, NO_ANSWERS, QUESTIONS, type Answers } from "./support/examples";
import { holdHealth, mockHealth } from "./support/health";
import { HISTORY_KEY, questionKey, type HistoryEntry } from "../src/lib/ask/history";
import { formatSavedDate } from "../src/lib/ask/saved-date";
import { sampleEntry, seedHistory, seedRawHistory, storedHistory } from "./support/history";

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
  expect(questionKey(stored[0].question)).toBe(questionKey(seeded[2].question));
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
  expect(questionKey(stored[1].question)).toBe(questionKey(seeded[2].question));
  expect(stored.map((e) => e.question)).not.toContain(seeded[19].question);
  expect(stored.map((e) => e.question)).toContain(seeded[18].question);
});

// T3: el botón "Historial" y el panel con la lista.

const panelTexts = {
  es: {
    title: "Historial",
    close: "Cerrar historial",
    empty: "Tus respuestas van a aparecer aquí, para leerlas de nuevo sin volver a preguntar.",
    note: "Se guarda solo en este navegador.",
  },
  en: {
    title: "History",
    close: "Close history",
    empty: "Your answers will appear here, so you can read them again without asking twice.",
    note: "Saved only in this browser.",
  },
} as const;

const historyButton = (page: Page, lang: "es" | "en") =>
  page.getByRole("banner").getByRole("button", { name: panelTexts[lang].title });
const historyPanel = (page: Page, lang: "es" | "en") =>
  page.getByRole("dialog", { name: panelTexts[lang].title });

for (const t of languages) {
  const p = panelTexts[t.lang];

  test(`CA-4: en /${t.lang} el panel lista las entradas de la más reciente a la más vieja, en la portada y en una conversación`, async ({
    page,
  }) => {
    const seeded = [1, 2, 3].map(sampleEntry);
    await seedHistory(page, seeded);
    await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Nueva [1]."])));
    await page.goto(`/${t.lang}`);

    await historyButton(page, t.lang).click();
    const panel = historyPanel(page, t.lang);
    await expect(panel).toBeVisible();
    let entries = panel.getByTestId("history-entry");
    await expect(entries).toHaveCount(3);
    for (const [i, entry] of seeded.entries()) {
      await expect(entries.nth(i)).toContainText(entry.question);
      await expect(entries.nth(i).getByTestId("history-date")).toHaveText(
        formatSavedDate(entry.savedAt, t.lang),
      );
    }
    await expect(panel.getByTestId("history-note")).toHaveText(p.note);
    await expect(panel.getByTestId("history-empty")).toHaveCount(0);

    await panel.getByRole("button", { name: p.close }).click();
    await expect(panel).toBeHidden();

    // Con una respuesta en pantalla, la nueva se suma primera.
    await ask(page, t, "Una pregunta de la conversación");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await historyButton(page, t.lang).click();
    entries = historyPanel(page, t.lang).getByTestId("history-entry");
    await expect(entries).toHaveCount(4);
    await expect(entries.nth(0)).toContainText("Una pregunta de la conversación");
    await expect(entries.nth(1)).toContainText(seeded[0].question);
    await expect(historyPanel(page, t.lang).getByTestId("history-note")).toHaveText(p.note);
  });

  test(`CA-4: en /${t.lang} sin historial el panel lo dice, y se cierra con el botón, Escape y un clic afuera`, async ({
    page,
  }) => {
    await page.goto(`/${t.lang}`);
    const trigger = historyButton(page, t.lang);
    const panel = historyPanel(page, t.lang);

    const closers = [
      () => panel.getByRole("button", { name: p.close }).click(),
      () => page.keyboard.press("Escape"),
      () => page.mouse.click(10, 300),
    ];
    for (const close of closers) {
      await trigger.click();
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId("history-empty")).toHaveText(p.empty);
      await expect(panel.getByTestId("history-entry")).toHaveCount(0);

      await close();
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });
}

test("CA-10: con el navegador bloqueado la página responde igual y el panel queda vacío", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript((key) => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (this: Storage, name: string, ...rest: string[]) {
        if (name === key) throw new Error("bloqueado");
        return (original as (...args: string[]) => string | null).call(this, name, ...rest);
      } as never;
    }
  }, HISTORY_KEY);
  await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
  await page.goto("/es");

  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-empty")).toBeVisible();
  await historyPanel(page, "es").getByRole("button", { name: "Cerrar historial" }).click();
  await expect(historyPanel(page, "es")).toBeHidden();

  await ask(page, languages[0], "¿Qué es Depends?");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("answer")).toContainText("Texto");

  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-empty")).toBeVisible();
  await expect(historyPanel(page, "es").getByTestId("history-entry")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("CA-10: con el guardado dañado el historial empieza vacío y vuelve a guardar", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await seedRawHistory(page, "{");
  await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
  await page.goto("/es");

  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-empty")).toBeVisible();
  await historyPanel(page, "es").getByRole("button", { name: "Cerrar historial" }).click();

  await ask(page, languages[0], "¿Qué es Depends?");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");

  await historyButton(page, "es").click();
  const entries = historyPanel(page, "es").getByTestId("history-entry");
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText("¿Qué es Depends?");
  expect(errors).toEqual([]);
});

test("CA-10: con una entrada dañada entre dos buenas las demás se conservan", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const good = sampleEntry(1);
  await seedRawHistory(
    page,
    JSON.stringify([{ question: "Sin texto", savedAt: "2026-12-01" }, good, { nope: true }]),
  );
  await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
  await page.goto("/es");

  await historyButton(page, "es").click();
  let entries = historyPanel(page, "es").getByTestId("history-entry");
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText(good.question);
  await historyPanel(page, "es").getByRole("button", { name: "Cerrar historial" }).click();

  await ask(page, languages[0], "¿Qué es Depends?");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");

  await historyButton(page, "es").click();
  entries = historyPanel(page, "es").getByTestId("history-entry");
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText("¿Qué es Depends?");
  await expect(entries.nth(1)).toContainText(good.question);
  expect(errors).toEqual([]);
});

test("CA-11: dos pestañas que guardan una después de la otra conservan las dos respuestas", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await mockHealth(other);
  for (const p of [page, other]) {
    await mockAsk(p, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
    await p.goto("/es");
  }

  await ask(page, languages[0], "Pregunta de la primera pestaña");
  await expect.poll(() => storedHistory(page)).toHaveLength(1);
  await ask(other, languages[0], "Pregunta de la segunda pestaña");
  await expect.poll(() => storedHistory(other)).toHaveLength(2);

  for (const [p, first, second] of [
    [other, "Pregunta de la segunda pestaña", "Pregunta de la primera pestaña"],
    [page, "Pregunta de la segunda pestaña", "Pregunta de la primera pestaña"],
  ] as const) {
    await p.bringToFront();
    await historyButton(p, "es").click();
    const entries = historyPanel(p, "es").getByTestId("history-entry");
    await expect(entries).toHaveCount(2);
    await expect(entries.nth(0)).toContainText(first);
    await expect(entries.nth(1)).toContainText(second);
  }
});

test("CA-12: el panel cambia de idioma y la pregunta guardada queda como estaba", async ({ page }) => {
  const entry = sampleEntry(1);
  await seedHistory(page, [entry]);
  await page.goto("/es");

  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-note")).toHaveText(panelTexts.es.note);
  await expect(historyPanel(page, "es").getByTestId("history-date")).toHaveText(
    formatSavedDate(entry.savedAt, "es"),
  );
  await historyPanel(page, "es").getByRole("button", { name: "Cerrar historial" }).click();
  await expect(historyPanel(page, "es")).toBeHidden();

  await page.getByRole("group", { name: "Idioma" }).getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "History" })).toBeVisible();

  await historyButton(page, "en").click();
  const panel = historyPanel(page, "en");
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("history-note")).toHaveText(panelTexts.en.note);
  await expect(panel.getByTestId("history-date")).toHaveText(formatSavedDate(entry.savedAt, "en"));
  await expect(panel.getByTestId("history-entry")).toContainText(entry.question);
  await expect(panel.getByRole("button", { name: panelTexts.en.close })).toBeVisible();
});

// T4: elegir una entrada la muestra, sin llamar a la API.

const shownTexts = {
  es: {
    citation: "Fuente 1: Optional parameters",
    note: (savedAt: string) => `Respuesta guardada el ${formatSavedDate(savedAt, "es")}`,
    complete: "Respuesta completa",
    searchTime: "Búsqueda: ",
    language: { group: "Idioma", name: "Español" },
  },
  en: {
    citation: "Source 1: Optional parameters",
    note: (savedAt: string) => `Saved answer from ${formatSavedDate(savedAt, "en")}`,
    complete: "Answer complete",
    searchTime: "Search: ",
    language: { group: "Language", name: "English" },
  },
} as const;

// Los títulos de las fuentes de `sampleSources`, como se ven en la lista.
const sourceTitles = ["Optional parameters", "First Steps", "Features", "Docker"];

// Abre el panel y elige la entrada, con el puntero o con Enter.
async function openEntry(page: Page, lang: "es" | "en", question: string, how: "click" | "enter") {
  await historyButton(page, lang).click();
  const button = historyPanel(page, lang)
    .getByTestId("history-entry")
    .getByRole("button", { name: question, exact: true });
  if (how === "click") {
    await button.click();
  } else {
    await button.focus();
    await page.keyboard.press("Enter");
  }
}

// La entrada quedó en pantalla, entera y como una respuesta guardada.
async function expectEntryShown(page: Page, lang: "es" | "en", entry: HistoryEntry) {
  const x = shownTexts[lang];
  await expect(historyPanel(page, lang)).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: entry.question })).toBeVisible();
  const answer = page.getByTestId("answer");
  await expect(answer).toContainText(entry.text.replace(" [1].", ""));
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer.getByRole("button", { name: x.citation })).toHaveCount(1);
  await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("saved-note")).toHaveText(x.note(entry.savedAt));
}

test.describe("elegir una entrada, con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  for (const t of languages) {
    const x = shownTexts[t.lang];

    test(`CA-5: en /${t.lang} elegir una entrada la muestra de una vez, sin POST, con /health sin responder`, async ({
      page,
    }) => {
      await holdHealth(page);
      const { requests } = await mockAsk(page, (route) =>
        fulfillSse(route, answerBody(sampleSources, ["No debería llegar."])),
      );
      const seeded = [1, 2, 3].map(sampleEntry);
      await seedHistory(page, seeded);
      await page.goto(`/${t.lang}`);
      await expect(page.getByRole("textbox", { name: t.box })).toBeVisible();

      const complete = await watchForText(page, x.complete);
      const searchTime = await watchForText(page, x.searchTime);

      // El clic y Enter eligen entradas distintas: tras Enter se ve la elegida con Enter, no la del clic.
      const picks = [
        { how: "click", entry: seeded[1] },
        { how: "enter", entry: seeded[2] },
      ] as const;
      for (const { how, entry } of picks) {
        await openEntry(page, t.lang, entry.question, how);
        await expectEntryShown(page, t.lang, entry);
        await expect(historyButton(page, t.lang)).toBeFocused();
      }
      await expect(page.getByRole("heading", { level: 2, name: seeded[1].question })).toHaveCount(0);

      await page.waitForTimeout(800);
      expect(await complete.seen()).toBe(false);
      expect(await searchTime.seen()).toBe(false);
      await expect(page.getByTestId("search-time")).toHaveCount(0);
      expect(requests).toEqual([]);
      expect(await storedHistory(page)).toEqual(seeded);
    });
  }
});

test("CA-5: desde otra respuesta se ve la entrada y la pregunta siguiente se responde normal", async ({
  page,
}) => {
  const seeded = [1, 2].map(sampleEntry);
  await seedHistory(page, seeded);
  let calls = 0;
  const { requests } = await mockAsk(page, (route) => {
    calls += 1;
    return fulfillSse(route, answerBody(sampleSources, [`Respuesta ${calls === 1 ? "A" : "B"} [1].`]));
  });
  await page.goto("/es");

  await ask(page, languages[0], "Pregunta A");
  await expect(page.getByTestId("answer")).toContainText("Respuesta A");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect.poll(() => storedHistory(page)).toHaveLength(3);

  await openEntry(page, "es", seeded[1].question, "click");
  await expectEntryShown(page, "es", seeded[1]);
  await expect(page.getByRole("heading", { level: 2, name: "Pregunta A" })).toHaveCount(0);
  await expect(page.getByTestId("answer")).not.toContainText("Respuesta A");
  expect(requests).toEqual([{ question: "Pregunta A" }]);

  await ask(page, languages[0], "Pregunta B");
  await expect(page.getByRole("heading", { level: 2, name: "Pregunta B" })).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText("Respuesta B");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("saved-note")).toHaveCount(0);
  await expect(page.getByTestId("search-time")).toBeVisible();
  expect(requests).toEqual([{ question: "Pregunta A" }, { question: "Pregunta B" }]);
});

for (const [from, to] of [
  ["es", "en"],
  ["en", "es"],
] as const) {
  test(`CA-12: con una entrada en pantalla, de ${from} a ${to} cambian la nota y la interfaz, y la entrada queda igual`, async ({
    page,
  }) => {
    const entry = sampleEntry(1);
    await seedHistory(page, [entry]);
    const { requests } = await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["No debería llegar."])),
    );
    await page.goto(`/${from}`);
    await openEntry(page, from, entry.question, "click");
    await expectEntryShown(page, from, entry);

    const answerBefore = await page.getByTestId("answer").innerText();
    await page
      .getByRole("group", { name: shownTexts[from].language.group })
      .getByRole("button", { name: shownTexts[to].language.name })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", to);

    await expect(page.getByTestId("saved-note")).toHaveText(shownTexts[to].note(entry.savedAt));
    await expect(page.getByRole("heading", { level: 2, name: entry.question })).toBeVisible();
    await expect(page.getByTestId("answer")).toContainText(entry.text.replace(" [1].", ""));
    expect(await page.getByTestId("answer").innerText()).toBe(answerBefore);
    for (const title of sourceTitles) {
      await expect(page.getByTestId("sources")).toContainText(title);
    }
    await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
    await expect(
      page.getByRole("banner").getByRole("button", { name: shownTexts[to].language.name }),
    ).toBeFocused();
    expect(requests).toEqual([]);
  });
}

test("CA-6: lo escrito en la caja sigue ahí tras elegir una entrada", async ({ page }) => {
  const entry = sampleEntry(1);
  await seedHistory(page, [entry]);
  await page.goto("/es");
  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("Un borrador sin enviar");

  await openEntry(page, "es", entry.question, "click");

  await expectEntryShown(page, "es", entry);
  await expect(box).toHaveValue("Un borrador sin enviar");
});

test("CA-6: tras una falla, la pregunta repuesta y editada sigue en la caja", async ({ page }) => {
  const entry = sampleEntry(1);
  await seedHistory(page, [entry]);
  await mockAsk(page, (route) => fulfillError(route, 503, "unavailable"));
  await page.goto("/es");
  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await ask(page, languages[0], "¿Qué es Depends?");
  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(box).toHaveValue("¿Qué es Depends?");
  await box.fill("¿Qué es Depends? editada");

  await openEntry(page, "es", entry.question, "enter");

  await expectEntryShown(page, "es", entry);
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
  await expect(box).toHaveValue("¿Qué es Depends? editada");
});

test.describe("con el límite diario", () => {
  test.use({ timezoneId: "UTC" });

  test("CA-8: elegir una entrada reemplaza la tarjeta y libera la caja; si la API vuelve a responder 429, la tarjeta vuelve", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
    const entry = sampleEntry(1);
    await seedHistory(page, [entry]);
    const { requests } = await mockAsk(page, (route) =>
      fulfillError(route, 429, "rate_limited", {
        "Access-Control-Expose-Headers": "Retry-After",
        "Retry-After": "18750",
      }),
    );
    await page.goto("/es");
    const box = page.getByRole("textbox", { name: "Tu pregunta" });
    await ask(page, languages[0], "¿Qué es Depends?");
    await expect(page.getByTestId("ask-error")).toHaveAttribute("data-kind", "rate_limited");
    await expect(box).toBeDisabled();

    await openEntry(page, "es", entry.question, "click");

    await expectEntryShown(page, "es", entry);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
    await expect(box).toBeEnabled();
    await expect(page.getByRole("button", { name: "Preguntar" })).toBeEnabled();
    expect(requests).toHaveLength(1);

    await box.fill("Otra pregunta");
    await page.getByRole("button", { name: "Preguntar" }).click();
    await expect(page.getByTestId("ask-error")).toHaveAttribute("data-kind", "rate_limited");
    await expect(page.getByTestId("rate-limit-countdown")).toBeVisible();
    await expect(box).toBeDisabled();
    expect(requests).toHaveLength(2);
  });
});

// T5: el panel abierto mientras llega una respuesta.

const busyTexts = {
  es: "Podrás abrir una cuando termine la respuesta en curso.",
  en: "You can open one when the current answer finishes.",
} as const;

// El foco está en algún elemento dentro del panel.
const focusInside = (panel: ReturnType<typeof historyPanel>) =>
  panel.evaluate((el) => el.contains(document.activeElement) && el !== document.activeElement);

async function expectEntriesDisabled(panel: ReturnType<typeof historyPanel>, count: number) {
  const entries = panel.getByTestId("history-entry");
  await expect(entries).toHaveCount(count);
  for (let i = 0; i < count; i++) {
    await expect(entries.nth(i).getByRole("button").first()).toBeDisabled();
  }
}

async function expectEntriesEnabled(panel: ReturnType<typeof historyPanel>, count: number) {
  const entries = panel.getByTestId("history-entry");
  await expect(entries).toHaveCount(count);
  for (let i = 0; i < count; i++) {
    await expect(entries.nth(i).getByRole("button").first()).toBeEnabled();
  }
}

const doneEvent = ["done", { retrieval_ms: 40, llm_called: true, model: "m" }] as [string, unknown];

for (const t of languages) {
  test(`CA-7: en /${t.lang} con el panel abierto las entradas esperan y se habilitan solas al terminar`, async ({
    page,
  }) => {
    const seeded = [1, 2].map(sampleEntry);
    await seedHistory(page, seeded);
    const hand = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);
    const question = "Una pregunta en curso";
    await ask(page, t, question);
    await hand.push(sse([["sources", sampleSources], ["delta", { text: "Empieza " }]]));

    await historyButton(page, t.lang).click();
    const panel = historyPanel(page, t.lang);
    await expect(panel).toBeVisible();
    await expectEntriesDisabled(panel, 2);
    await expect(panel.getByTestId("history-busy")).toHaveText(busyTexts[t.lang]);

    await hand.push(sse([["delta", { text: "y termina [1]." }], doneEvent]));

    await expect(panel.getByTestId("history-entry")).toHaveCount(3);
    await expect(panel.getByTestId("history-entry").nth(0)).toContainText(question);
    await expect(panel.getByTestId("history-entry").nth(1)).toContainText(seeded[0].question);
    await expectEntriesEnabled(panel, 3);
    await expect(panel.getByTestId("history-busy")).toHaveCount(0);
    await expect(panel).toBeVisible();
    await expect.poll(() => focusInside(panel)).toBe(true);

    await panel.getByRole("button", { name: panelTexts[t.lang].close }).click();
    await expect(panel).toBeHidden();
    await expect(historyButton(page, t.lang)).toBeFocused();
  });
}

async function expectPanelFullyOpen(panel: ReturnType<typeof historyPanel>) {
  // Antes de que empiece la transición, getAnimations() también puede estar vacío.
  await expect
    .poll(() =>
      panel.evaluate((el) => ({
        starting: el.hasAttribute("data-starting-style"),
        finiteAnimations: el
          .getAnimations({ subtree: true })
          .filter(
            (a) => a.playState !== "finished" && a.effect?.getComputedTiming().iterations !== Infinity,
          ).length,
        // El documento reserva espacio para la barra de desplazamiento.
        rightOffset:
          el.getBoundingClientRect().right - document.documentElement.getBoundingClientRect().right,
      })),
    )
    .toEqual({ starting: false, finiteAnimations: 0, rightOffset: 0 });
}

test.describe("CA-7 con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-7: entre done y el final del revelado la nueva ya está en la lista pero todas siguen deshabilitadas", async ({
    page,
  }) => {
    const seeded = [1, 2].map(sampleEntry);
    await seedHistory(page, seeded);
    const hand = await streamAskByHand(page);
    await page.clock.install({ time: NOW });
    await page.goto("/es");
    await ask(page, languages[0], "¿Qué es Depends?");
    await hand.push(sse([["sources", sampleSources]]));

    await historyButton(page, "es").click();
    const panel = historyPanel(page, "es");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("history-busy")).toBeVisible();
    await expectPanelFullyOpen(panel);

    await page.clock.pauseAt(new Date(NOW.getTime() + 120_000));
    await hand.push(
      sse([...longDeltas.map((text): [string, unknown] => ["delta", { text }]), doneEvent]),
    );

    await expect(panel.getByTestId("history-entry")).toHaveCount(3);
    await expect(panel.getByTestId("history-entry").nth(0)).toContainText("¿Qué es Depends?");
    await expectEntriesDisabled(panel, 3);
    await expect(panel.getByTestId("history-busy")).toBeVisible();

    await page.clock.resume();
    await expect(panel.getByTestId("history-busy")).toHaveCount(0, { timeout: 30_000 });
    await expectEntriesEnabled(panel, 3);
    await expect.poll(() => focusInside(panel)).toBe(true);
  });
});

test("CA-7: si la respuesta falla las entradas se habilitan, sin ninguna nueva", async ({ page }) => {
  const seeded = [1, 2].map(sampleEntry);
  await seedHistory(page, seeded);
  const hand = await streamAskByHand(page);
  await page.goto("/es");
  await ask(page, languages[0], "¿Qué es Depends?");
  await hand.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial" }]]));

  await historyButton(page, "es").click();
  const panel = historyPanel(page, "es");
  await expectEntriesDisabled(panel, 2);
  await expect(panel.getByTestId("history-busy")).toBeVisible();

  await hand.push(sse([["error", { code: "unavailable", message: "mensaje-interno-api" }]]));

  await expect(panel.getByTestId("history-busy")).toHaveCount(0);
  await expectEntriesEnabled(panel, 2);
  expect(await storedHistory(page)).toEqual(seeded);
  await expect(panel).toBeVisible();
  await expect.poll(() => focusInside(panel)).toBe(true);

  await panel.getByRole("button", { name: "Cerrar historial" }).click();
  await expect(panel).toBeHidden();
  await expect(historyButton(page, "es")).toBeFocused();
});

// T6: borrar una entrada o todo el historial.

const removeTexts = {
  es: {
    remove: (question: string) => `Borrar: ${question}`,
    clear: "Borrar todo",
    confirm: "¿Borrar todo el historial?",
    yes: "Sí, borrar",
    cancel: "Cancelar",
  },
  en: {
    remove: (question: string) => `Delete: ${question}`,
    clear: "Delete all",
    confirm: "Delete the whole history?",
    yes: "Yes, delete",
    cancel: "Cancel",
  },
} as const;

const removeButton = (panel: ReturnType<typeof historyPanel>, lang: "es" | "en", question: string) =>
  panel.getByRole("button", { name: removeTexts[lang].remove(question), exact: true });

test("CA-9: borrar una entrada la quita en el acto, mueve el foco y no toca la respuesta en pantalla", async ({
  page,
}) => {
  const seeded = [1, 2, 3].map(sampleEntry);
  await seedHistory(page, seeded);
  await page.goto("/es");
  await openEntry(page, "es", seeded[1].question, "click");
  await expectEntryShown(page, "es", seeded[1]);

  await historyButton(page, "es").click();
  const panel = historyPanel(page, "es");
  const entries = panel.getByTestId("history-entry");
  await expect(entries).toHaveCount(3);

  // La del medio: el foco pasa a la que ocupa su lugar.
  await removeButton(panel, "es", seeded[1].question).click();
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText(seeded[0].question);
  await expect(entries.nth(1)).toContainText(seeded[2].question);
  await expect(panel.getByText(seeded[1].question)).toHaveCount(0);
  await expect(removeButton(panel, "es", seeded[2].question)).toBeFocused();
  expect((await storedHistory(page)).map((e) => e.question)).toEqual([
    seeded[0].question,
    seeded[2].question,
  ]);

  // La última: el foco pasa a la anterior.
  await removeButton(panel, "es", seeded[2].question).click();
  await expect(entries).toHaveCount(1);
  await expect(entries.nth(0)).toContainText(seeded[0].question);
  await expect(removeButton(panel, "es", seeded[0].question)).toBeFocused();

  // La que queda: el foco pasa a "Cerrar historial".
  await removeButton(panel, "es", seeded[0].question).click();
  await expect(entries).toHaveCount(0);
  await expect(panel.getByTestId("history-empty")).toHaveText(panelTexts.es.empty);
  await expect(panel.getByRole("button", { name: "Borrar todo" })).toHaveCount(0);
  await expect(panel.getByRole("button", { name: panelTexts.es.close })).toBeFocused();
  expect(await storedHistory(page)).toEqual([]);

  // La respuesta que estaba en pantalla sigue ahí.
  await panel.getByRole("button", { name: panelTexts.es.close }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: seeded[1].question })).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText(seeded[1].text.replace(" [1].", ""));
  await expect(page.getByTestId("saved-note")).toBeVisible();

  await page.reload();
  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-empty")).toBeVisible();
  await expect(historyPanel(page, "es").getByTestId("history-entry")).toHaveCount(0);
});

for (const t of languages) {
  const r = removeTexts[t.lang];

  test(`CA-9: en /${t.lang} "${r.clear}" pide confirmación en el panel y se puede cancelar, cerrar o confirmar`, async ({
    page,
  }) => {
    const seeded = [1, 2, 3].map(sampleEntry);
    await seedHistory(page, seeded);
    await page.goto(`/${t.lang}`);
    await historyButton(page, t.lang).click();
    const panel = historyPanel(page, t.lang);
    const entries = panel.getByTestId("history-entry");
    const confirm = panel.getByTestId("history-confirm");
    const clear = panel.getByRole("button", { name: r.clear });
    await expect(entries).toHaveCount(3);
    await expect(confirm).toHaveCount(0);

    // Cancelar: no cambia nada y el foco vuelve a "Borrar todo".
    await clear.click();
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText(r.confirm);
    await expect(confirm.getByRole("button", { name: r.yes })).toBeVisible();
    await expect(confirm.getByRole("button", { name: r.cancel })).toBeFocused();
    await expect(entries).toHaveCount(3);
    expect(await storedHistory(page)).toEqual(seeded);
    await confirm.getByRole("button", { name: r.cancel }).click();
    await expect(confirm).toHaveCount(0);
    await expect(entries).toHaveCount(3);
    await expect(clear).toBeFocused();
    expect(await storedHistory(page)).toEqual(seeded);

    // Escape: cierra el panel, no borra y descarta la confirmación pendiente.
    await clear.click();
    await expect(confirm).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    expect(await storedHistory(page)).toEqual(seeded);
    await historyButton(page, t.lang).click();
    await expect(panel).toBeVisible();
    await expect(entries).toHaveCount(3);
    await expect(confirm).toHaveCount(0);

    // Confirmar: el historial queda vacío, también tras recargar.
    await clear.click();
    await confirm.getByRole("button", { name: r.yes }).click();
    await expect(confirm).toHaveCount(0);
    await expect(entries).toHaveCount(0);
    await expect(panel.getByTestId("history-empty")).toHaveText(panelTexts[t.lang].empty);
    await expect(panel.getByRole("button", { name: r.clear })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: panelTexts[t.lang].close })).toBeFocused();
    expect(await storedHistory(page)).toEqual([]);

    await page.reload();
    await historyButton(page, t.lang).click();
    await expect(historyPanel(page, t.lang).getByTestId("history-empty")).toBeVisible();
    await expect(historyPanel(page, t.lang).getByTestId("history-entry")).toHaveCount(0);
  });
}

test("CA-10: si el navegador no deja borrar la lista queda igual, sin error y con el foco en el panel", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const seeded = [1, 2, 3].map(sampleEntry);
  await seedHistory(page, seeded);
  await page.goto("/es");
  await historyButton(page, "es").click();
  const panel = historyPanel(page, "es");
  const entries = panel.getByTestId("history-entry");
  await expect(entries).toHaveCount(3);

  await page.evaluate(() => {
    for (const method of ["setItem", "removeItem"] as const) {
      Storage.prototype[method] = function () {
        throw new Error("bloqueado");
      };
    }
  });

  await removeButton(panel, "es", seeded[1].question).click();
  await expect(entries).toHaveCount(3);
  for (const [i, entry] of seeded.entries()) {
    await expect(entries.nth(i)).toContainText(entry.question);
  }
  await expect(removeButton(panel, "es", seeded[1].question)).toBeFocused();

  await panel.getByRole("button", { name: "Borrar todo" }).click();
  await panel.getByTestId("history-confirm").getByRole("button", { name: "Sí, borrar" }).click();
  await expect(panel.getByTestId("history-confirm")).toHaveCount(0);
  await expect(entries).toHaveCount(3);
  await expect(panel.getByRole("button", { name: "Borrar todo" })).toBeFocused();
  await expect(panel).toBeVisible();

  await page.reload();
  expect(await storedHistory(page)).toEqual(seeded);
  await historyButton(page, "es").click();
  await expect(historyPanel(page, "es").getByTestId("history-entry")).toHaveCount(3);
  expect(errors).toEqual([]);
});

// T7: arreglos de la auditoría de la rama.

const completeToast = /^Respuesta completa en \d+ s$/;

test.describe("CA-7: el aviso final y el panel, a 360×640", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("CA-7: si la respuesta termina con el panel abierto, \"Respuesta completa\" no sale, ni después de cerrarlo, y la siguiente sí lo muestra", async ({
    page,
  }) => {
    const seeded = [1, 2].map(sampleEntry);
    await seedHistory(page, seeded);
    const hand = await streamAskByHand(page);
    await page.goto("/es");
    await ask(page, languages[0], "Una pregunta en curso");
    await hand.push(sse([["sources", sampleSources], ["delta", { text: "Empieza " }]]));

    await historyButton(page, "es").click();
    const panel = historyPanel(page, "es");
    await expect(panel).toBeVisible();
    await expectEntriesDisabled(panel, 2);
    const complete = await watchForText(page, "Respuesta completa");

    await hand.push(sse([["delta", { text: "y termina [1]." }], doneEvent]));
    await expectEntriesEnabled(panel, 3);
    await page.waitForTimeout(1_000);
    expect(await complete.seen()).toBe(false);

    await panel.getByRole("button", { name: panelTexts.es.close }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await page.waitForTimeout(1_000);
    expect(await complete.seen()).toBe(false);
    await expect(page.getByText(completeToast)).toHaveCount(0);

    // Con el panel cerrado, la respuesta siguiente lo muestra como siempre.
    await ask(page, languages[0], "Otra pregunta");
    await hand.push(sse([["sources", sampleSources], ["delta", { text: "Otra [1]." }], doneEvent]));
    await expect(page.getByText(completeToast)).toBeVisible();
  });

  test("CA-7: si el aviso ya estaba a la vista, abrir el panel lo cierra en menos de 1 s", async ({
    page,
  }) => {
    await seedHistory(page, [sampleEntry(1)]);
    await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
    await page.goto("/es");
    await ask(page, languages[0], "¿Qué es Depends?");
    await expect(page.getByText(completeToast)).toBeVisible();

    await historyButton(page, "es").click();
    await expect(historyPanel(page, "es")).toBeVisible();
    await expect(page.getByText(completeToast)).toBeHidden({ timeout: 1_000 });

    // Al cerrar el panel no vuelve.
    await historyPanel(page, "es").getByRole("button", { name: panelTexts.es.close }).click();
    await expect(historyPanel(page, "es")).toBeHidden();
    await page.waitForTimeout(500);
    await expect(page.getByText(completeToast)).toHaveCount(0);
  });
});

// La región `role="status"` de la conversación, cuando anuncia una respuesta guardada.
const savedAnnouncement = (page: Page) =>
  page.getByRole("status").filter({ hasText: /^(Respuesta guardada el|Saved answer from) / });

test("CA-5: elegir una entrada anuncia la nota y la pregunta, y dos del mismo día quedan distintas", async ({
  page,
}) => {
  const a = { ...sampleEntry(1), savedAt: "2026-12-18" };
  const b = { ...sampleEntry(2), savedAt: "2026-12-18" };
  await seedHistory(page, [a, b]);
  await page.goto("/es");

  await openEntry(page, "es", a.question, "click");
  await expectEntryShown(page, "es", a);
  const first = `Respuesta guardada el 18 de diciembre de 2026: ${a.question}`;
  await expect(savedAnnouncement(page)).toHaveText(first);

  await openEntry(page, "es", b.question, "click");
  await expectEntryShown(page, "es", b);
  const second = `Respuesta guardada el 18 de diciembre de 2026: ${b.question}`;
  expect(second).not.toBe(first);
  await expect(savedAnnouncement(page)).toHaveText(second);
  // Lo que se ve no cambia: solo la nota.
  await expect(page.getByTestId("saved-note")).toHaveText(shownTexts.es.note(b.savedAt));
});

test("CA-12: al cambiar de idioma cambia la nota anunciada y la pregunta queda igual", async ({
  page,
}) => {
  const entry = { ...sampleEntry(1), savedAt: "2026-12-18" };
  await seedHistory(page, [entry]);
  await page.goto("/es");
  await openEntry(page, "es", entry.question, "click");
  await expectEntryShown(page, "es", entry);
  await expect(savedAnnouncement(page)).toHaveText(
    `${shownTexts.es.note(entry.savedAt)}: ${entry.question}`,
  );

  await page
    .getByRole("group", { name: shownTexts.es.language.group })
    .getByRole("button", { name: shownTexts.en.language.name })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await expect(savedAnnouncement(page)).toHaveText(
    `${shownTexts.en.note(entry.savedAt)}: ${entry.question}`,
  );
  await expect(page.getByTestId("saved-note")).toHaveText(shownTexts.en.note(entry.savedAt));
});

test("CA-5: un ejemplo guardado anuncia solo la nota, sin pregunta", async ({ page }) => {
  const examples = await mockExamples(page, "es", [SAVED_ANSWER, null, null]);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("button", { name: QUESTIONS.es[0] }).click();

  await expect(page.getByTestId("saved-note")).toHaveText(shownTexts.es.note(SAVED_ANSWER.savedAt));
  await expect(savedAnnouncement(page)).toHaveText(shownTexts.es.note(SAVED_ANSWER.savedAt));
});

test.describe("CA-1: una respuesta en blanco", () => {
  test("CA-1: una respuesta de solo espacios no se guarda y la entrada que había queda igual", async ({
    page,
  }) => {
    const seeded = [1, 2].map(sampleEntry);
    await seedHistory(page, seeded);
    const { requests } = await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["   ", "\n\n"])),
    );
    await page.goto("/es");

    // Es la misma pregunta que la segunda entrada, con otras mayúsculas.
    await ask(page, languages[0], seeded[1].question.toUpperCase());
    await expect.poll(() => requests.length).toBe(1);
    await expect(page.getByRole("textbox", { name: "Tu pregunta" })).toBeEnabled();
    await page.waitForTimeout(500);

    expect(await storedHistory(page)).toEqual(seeded);
  });

  test("CA-1: un texto que sirve se guarda tal cual llegó, sin recortarlo", async ({ page }) => {
    const text = "  Con espacios al principio [1].\n\n";
    await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, [text])));
    await page.goto("/es");

    await ask(page, languages[0], "¿Qué es Depends?");

    await expect.poll(() => storedHistory(page)).toHaveLength(1);
    expect((await storedHistory(page))[0].text).toBe(text);
  });
});
