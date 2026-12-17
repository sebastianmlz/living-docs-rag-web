import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  answerBody,
  deferred,
  fulfillSse,
  happyBody,
  longDeltas,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  watchForText,
} from "./support/ask";
import { composerTop } from "./support/composer";
import {
  failExamples,
  holdExamples,
  invalidExamples,
  mockExamples,
  NO_ANSWERS,
  type Answers,
} from "./support/examples";
import { holdHealth, mockHealth, trackHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

const T0 = new Date("2026-01-15T12:00:00Z").getTime();

const languages = [
  {
    lang: "es",
    title: "¿Qué quieres saber de FastAPI?",
    subtitle: "Las respuestas salen de la documentación oficial y citan sus fuentes.",
    box: "Tu pregunta",
    label: "Pregunta con un clic:",
    questions: [
      "¿Cómo declaro un parámetro de query opcional?",
      "¿Cómo comparto lógica entre endpoints con Depends?",
      "¿Cómo lanzo varios workers de Uvicorn?",
    ],
  },
  {
    lang: "en",
    title: "What do you want to know about FastAPI?",
    subtitle: "Answers come from the official documentation and cite their sources.",
    box: "Your question",
    label: "Ask with one click:",
    questions: [
      "How do I declare an optional query parameter?",
      "How do I share logic between endpoints with Depends?",
      "How do I run multiple Uvicorn workers?",
    ],
  },
] as const;

const [es] = languages;

type Texts = (typeof languages)[number];

// Respuesta guardada larga: una cita al principio y otra al final. Las fuentes van en un orden
// distinto al de los ids, y la 3 y la 4 quedan sin citar.
const savedSources = [sampleSources[1], sampleSources[0], sampleSources[2], sampleSources[3]];
const SAVED = {
  savedAt: "2026-12-17",
  sources: savedSources,
  text: longDeltas.join(""),
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};
const ALL_SAVED: Answers = [SAVED, SAVED, SAVED];

const savedTexts = {
  es: {
    note: "Respuesta guardada el 17 de diciembre de 2026",
    complete: "Respuesta completa",
    searchTime: "Búsqueda: ",
    searching: "Buscando en la documentación…",
    waking: "Preparando el buscador…",
  },
  en: {
    note: "Saved answer from December 17, 2026",
    complete: "Answer complete",
    searchTime: "Search: ",
    searching: "Searching the docs…",
    waking: "Getting the search ready…",
  },
} as const;

const rect = async (target: Locator) => (await target.boundingBox())!;

const answering = (page: Page) => mockAsk(page, (route) => fulfillSse(route, happyBody));

// La pregunta elegida queda igual que una escrita y enviada a mano.
async function expectSent(page: Page, t: Texts, requests: unknown[], question: string) {
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(page.getByRole("heading", { level: 2, name: question })).toBeVisible();
  await expect(page.getByRole("textbox", { name: t.box })).toHaveValue("");
  await expect(page.getByTestId("examples")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: t.title })).toHaveCount(0);
  expect(requests).toEqual([{ question }]);
}

for (const t of languages) {
  test(`CA-5: en /${t.lang} la portada muestra la etiqueta y las tres preguntas`, async ({
    page,
  }) => {
    await mockHealth(page);
    await page.goto(`/${t.lang}`);

    const examples = page.getByTestId("examples");
    const label = examples.getByText(t.label, { exact: true });
    const list = page.getByRole("list", { name: t.label });
    await expect(label).toBeVisible();
    await expect(list).toBeVisible();
    await expect(list.getByRole("listitem")).toHaveCount(3);
    await expect(list.getByRole("button")).toHaveText([...t.questions]);
    await expect(examples.getByRole("button")).toHaveText([...t.questions]);
    for (const question of t.questions) {
      await expect(page.getByRole("button", { name: question, exact: true })).toBeEnabled();
    }

    // Debajo de la bajada: bajada, etiqueta, lista y, después, la caja.
    const subtitle = await rect(page.getByText(t.subtitle));
    const labelRect = await rect(label);
    const listRect = await rect(list);
    const box = await rect(page.getByRole("textbox", { name: t.box }));
    expect(labelRect.y).toBeGreaterThanOrEqual(subtitle.y + subtitle.height);
    expect(listRect.y).toBeGreaterThanOrEqual(labelRect.y + labelRect.height);
    expect(box.y).toBeGreaterThanOrEqual(listRect.y + listRect.height);
  });

  test(`CA-5: en /${t.lang} a 320px las preguntas se parten sin salirse de la pantalla`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await mockHealth(page);
    await page.goto(`/${t.lang}`);

    const buttons = page.getByTestId("examples").getByRole("button");
    await expect(buttons).toHaveText([...t.questions]);

    for (const button of await buttons.all()) {
      const { x, width, height } = await rect(button);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(320);
      expect(height).toBeGreaterThanOrEqual(36);
      // El texto tampoco se sale del botón ni queda recortado (nowrap, alto fijo, puntos suspensivos).
      const clipped = await button.evaluate((el) =>
        [el, ...el.querySelectorAll("*")].some(
          (node) => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
        ),
      );
      expect(clipped).toBe(false);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test(`CA-9: en /${t.lang} un ejemplo sin respuesta guardada envía esa pregunta una sola vez`, async ({
    page,
  }) => {
    await mockHealth(page);
    const { requests } = await answering(page);
    // Las otras dos sí tienen respuesta: la del ejemplo elegido es la única que falta.
    const examples = await mockExamples(page, t.lang, [SAVED, null, SAVED]);
    await page.goto(`/${t.lang}`);
    await expect.poll(examples.count).toBeGreaterThan(0);

    await page.getByRole("button", { name: t.questions[1] }).click();

    await expectSent(page, t, requests, t.questions[1]);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expect(page.getByTestId("saved-note")).toHaveCount(0);
  });
}

test("CA-1: durante la carga los ejemplos siguen habilitados", async ({ page }) => {
  const health = await holdHealth(page);
  await page.clock.install({ time: T0 });
  await page.clock.pauseAt(T0 + 1_000);
  await page.goto("/es");
  await health.requested;
  await page.clock.runFor(2_000);

  await expect(page.getByTestId("wake-notice")).toBeVisible();
  const buttons = page.getByTestId("examples").getByRole("button");
  await expect(buttons).toHaveText([...es.questions]);
  for (const question of es.questions) {
    await expect(page.getByRole("button", { name: question })).toBeEnabled();
  }
});

test("CA-9: un ejemplo sin guardada se activa con el teclado y el foco no se pierde", async ({ page }) => {
  await mockHealth(page);
  const hold = deferred();
  const { requests } = await mockAsk(page, async (route) => {
    await hold.promise;
    await fulfillSse(route, happyBody);
  });
  const examples = await mockExamples(page, "es");
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  const example = page.getByRole("button", { name: es.questions[0] });
  await example.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("ask-status")).toContainText("Buscando en la documentación…");
  await expect(page.getByTestId("examples")).toHaveCount(0);
  await expect(page.locator("body")).not.toBeFocused();

  hold.resolve();
  await expectSent(page, es, requests, es.questions[0]);
  await expect(page.getByRole("textbox", { name: es.box })).toBeFocused();
});

test("CA-9: con texto en la caja se envía el ejemplo sin guardada y la caja queda vacía", async ({
  page,
}) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  const examples = await mockExamples(page, "es");
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("textbox", { name: es.box }).fill("borrador");
  await page.getByRole("button", { name: es.questions[2] }).click();

  await expectSent(page, es, requests, es.questions[2]);
});

for (const t of languages) {
  // En un navegador de escritorio, el espacio reservado para la barra de scroll angosta la página.
  test.describe("en un teléfono", () => {
    test.use({ isMobile: true, hasTouch: true });

    test(`CA-5: en /${t.lang} a 360x640 las tres preguntas se ven enteras sobre la caja al cargar`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await mockHealth(page);
      const processed = await trackHealth(page);
      await page.goto(`/${t.lang}`);
      await processed();
      await page.evaluate(() => document.fonts.ready);
      // Como en un teléfono, las barras flotan y no le quitan ancho a la página.
      expect(await page.evaluate(() => document.documentElement.getBoundingClientRect().width)).toBe(
        360,
      );

      const buttons = page.getByTestId("examples").getByRole("button");
      await expect(buttons).toHaveText([...t.questions]);
      await expect(page.getByRole("textbox", { name: t.box })).toBeInViewport({ ratio: 1 });

      const top = await composerTop(page, t.box);
      for (const button of await buttons.all()) {
        const { y, height } = await rect(button);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y + height).toBeLessThanOrEqual(top);
      }
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  });

  for (const [index, question] of t.questions.entries()) {
    test(`CA-1: en /${t.lang} a 320px el ejemplo ${index + 1} con foco queda a la vista cuando aparece el aviso`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      const health = await holdHealth(page);
      await page.clock.install({ time: T0 });
      await page.clock.pauseAt(T0 + 1_000);
      await page.goto(`/${t.lang}`);
      await health.requested;
      await page.evaluate(() => document.fonts.ready);

      // Con el teclado, como quien recorre la página con Tab.
      const example = page.getByRole("button", { name: question, exact: true });
      await expect(example).toBeVisible();
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Tab");
        if (await example.evaluate((el) => el === document.activeElement)) break;
      }
      await expect(example).toBeFocused();

      const notice = page.getByTestId("wake-notice");
      await expect(notice).toHaveCount(0);
      await page.clock.runFor(2_000);
      await expect(notice).toBeVisible();
      await page.clock.resume();

      // Cuántos píxeles del ejemplo quedan fuera de la pantalla o debajo de la caja y el aviso.
      await expect
        .poll(async () => {
          const top = await composerTop(page, t.box);
          const { y, height } = await rect(example);
          return Math.max(0, -y, y + height - top);
        })
        .toBe(0);
      // Tampoco lo tapa otra cosa (por ejemplo, el encabezado).
      const uncovered = await example.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.top + 2, r.top + r.height / 2, r.bottom - 2].every((y) =>
          el.contains(document.elementFromPoint(r.left + 4, y)),
        );
      });
      expect(uncovered).toBe(true);
      await expect(example).toBeFocused();
      await expect(notice).toBeInViewport({ ratio: 1 });
    });
  }
}

type FirstSeen = {
  answer: string | null;
  sources: { id: string | null; cited: string | null; delay: string }[] | null;
};

// Anota cómo estaban la respuesta y las fuentes la primera vez que aparecieron. Se llama antes del clic.
async function watchFirstSeen(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __firstSeen: FirstSeen };
    w.__firstSeen = { answer: null, sources: null };
    new MutationObserver(() => {
      const text = document.querySelector('[data-testid="answer"]')?.textContent;
      if (w.__firstSeen.answer === null && text) w.__firstSeen.answer = text;
      const list = document.querySelector('[data-testid="sources"]');
      if (w.__firstSeen.sources === null && list) {
        w.__firstSeen.sources = [...list.querySelectorAll("li")].map((li) => ({
          id: li.getAttribute("data-testid"),
          cited: li.getAttribute("data-cited"),
          delay: getComputedStyle(li).animationDelay,
        }));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  return () => page.evaluate(() => (window as unknown as { __firstSeen: FirstSeen }).__firstSeen);
}

test.describe("respuesta guardada", () => {
  // Huso al oeste de UTC: una fecha leída como medianoche UTC se vería un día antes.
  test.use({ reducedMotion: "no-preference", timezoneId: "America/Lima" });

  for (const t of languages) {
    const texts = savedTexts[t.lang];

    test(`CA-7: en /${t.lang} un ejemplo guardado se muestra entero, sin llamar a la API y con /health sin responder`, async ({
      page,
    }) => {
      const health = await holdHealth(page);
      const { requests } = await answering(page);
      const examples = await mockExamples(page, t.lang, [null, SAVED, null]);
      await page.goto(`/${t.lang}`);
      await health.requested;
      await expect.poll(examples.count).toBeGreaterThan(0);

      const box = page.getByRole("textbox", { name: t.box });
      await box.fill("borrador");
      const firstSeen = await watchFirstSeen(page);
      const complete = await watchForText(page, texts.complete);
      const searchTime = await watchForText(page, texts.searchTime);

      await page.getByRole("button", { name: t.questions[1] }).click();

      await expect(page.getByRole("heading", { level: 2, name: t.questions[1] })).toBeVisible();
      const answer = page.getByTestId("answer");
      await expect(answer).toContainText("Final");
      await expect(answer).toHaveAttribute("aria-busy", "false");
      const items = page.getByTestId("sources").getByRole("listitem");
      await expect(items).toHaveCount(4);
      await expect(page.getByTestId("saved-note")).toHaveText(texts.note);
      await expect(page.getByTestId("saved-note")).toBeVisible();
      const answerBox = await rect(answer);
      expect((await rect(page.getByTestId("saved-note"))).y).toBeGreaterThanOrEqual(
        answerBox.y + answerBox.height,
      );

      const seen = await firstSeen();
      expect(seen.answer).toContain("Final");
      expect(seen.sources).toEqual([
        { id: "source-2", cited: "true", delay: "0s" },
        { id: "source-1", cited: "true", delay: "0.12s" },
        { id: "source-3", cited: "false", delay: "0.24s" },
        { id: "source-4", cited: "false", delay: "0.36s" },
      ]);

      await expect(box).toHaveValue("");
      await expect(box).toBeEnabled();
      await expect(box).toBeFocused();

      // Tiempo de sobra para que un aviso cargado aparte llegue a mostrarse.
      await page.waitForTimeout(1_000);
      expect(await complete.seen()).toBe(false);
      expect(await searchTime.seen()).toBe(false);
      await expect(page.getByTestId("search-time")).toHaveCount(0);
      expect(requests).toEqual([]);
    });

    test(`CA-8: en /${t.lang} la región de estado anuncia la fecha de la respuesta guardada`, async ({
      page,
    }) => {
      await mockHealth(page);
      await mockExamples(page, t.lang, ALL_SAVED);
      await page.goto(`/${t.lang}`);

      await page.getByRole("button", { name: t.questions[0] }).click();

      await expect(page.getByRole("status").filter({ hasText: texts.note })).toHaveText(texts.note);
    });
  }
});

test("CA-7: un ejemplo guardado se activa con Enter", async ({ page }) => {
  const health = await holdHealth(page);
  const { requests } = await answering(page);
  await mockExamples(page, "es", [SAVED, null, null]);
  await page.goto("/es");
  await health.requested;

  await page.getByRole("button", { name: es.questions[0] }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("saved-note")).toHaveText(savedTexts.es.note);
  await expect(page.getByTestId("answer")).toContainText("Final");
  await expect(page.getByRole("textbox", { name: es.box })).toBeFocused();
  expect(requests).toEqual([]);
});

test("CA-7: con el archivo ya cargado no se pasa por «Buscando en la documentación…»", async ({
  page,
}) => {
  await mockHealth(page);
  const examples = await mockExamples(page, "es", ALL_SAVED);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  const searching = await watchForText(page, savedTexts.es.searching);

  await page.getByRole("button", { name: es.questions[0] }).click();

  await expect(page.getByTestId("saved-note")).toBeVisible();
  expect(await searching.seen()).toBe(false);
});

test("#67: en una respuesta guardada solo se enlaza la página web; el link relativo queda como texto", async ({
  page,
}) => {
  await mockHealth(page);
  const text =
    "Lee [la guía](https://fastapi.tiangolo.com/tutorial/) y [el **tutorial** `base`](../tutorial/) antes [1].";
  await mockExamples(page, "es", [{ ...SAVED, text }, null, null]);
  await page.goto("/es");

  await page.getByRole("button", { name: es.questions[0] }).click();

  await expect(page.getByTestId("saved-note")).toHaveText(savedTexts.es.note);
  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Lee la guía y el tutorial base antes");
  await expect(answer.locator("strong")).toHaveText("tutorial");
  await expect(answer.locator("code")).toHaveText("base");

  await expect(answer.locator("a")).toHaveCount(1);
  const link = answer.getByRole("link", { name: "la guía" });
  await expect(link).toHaveAttribute("href", "https://fastapi.tiangolo.com/tutorial/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

// Con una guardada en pantalla, escribe otra pregunta y la envía: va a la API, una sola vez.
async function expectNextSent(page: Page, requests: unknown[]) {
  const question = "¿Qué es Depends?";
  const box = page.getByRole("textbox", { name: es.box });
  await expect(page.getByTestId("saved-note")).toHaveText(savedTexts.es.note);
  expect(requests).toEqual([]);

  await box.fill(question);
  await page.getByRole("button", { name: "Preguntar" }).click();

  await expect(page.getByRole("heading", { level: 2, name: question })).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(page.getByTestId("search-time")).toBeVisible();
  await expect(page.getByTestId("saved-note")).toHaveCount(0);
  await expect(box).toHaveValue("");
  expect(requests).toEqual([{ question }]);
}

test("CA-7: con el archivo ya cargado, después de la guardada la pregunta siguiente va a la API", async ({
  page,
}) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  const examples = await mockExamples(page, "es", ALL_SAVED);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  const searching = await watchForText(page, savedTexts.es.searching);

  await page.getByRole("button", { name: es.questions[0] }).click();
  await expect(page.getByTestId("saved-note")).toBeVisible();
  // El clic encontró el archivo cargado: este es el camino sin espera.
  expect(await searching.seen()).toBe(false);

  await expectNextSent(page, requests);
});

test("CA-7: con el clic mientras carga el archivo, después de la guardada la pregunta siguiente va a la API", async ({
  page,
}) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  const examples = await holdExamples(page, "es", ALL_SAVED);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("button", { name: es.questions[0] }).click();
  // El clic está esperando el archivo: este es el camino con espera.
  await expect(page.getByTestId("ask-status")).toContainText(savedTexts.es.searching);
  examples.release();

  await expectNextSent(page, requests);
});

const unusable: { name: string; serve: (page: Page) => Promise<{ count: () => number }> }[] = [
  { name: "el archivo da 404", serve: (page) => failExamples(page, "es", ALL_SAVED) },
  { name: "el archivo no es JSON válido", serve: (page) => invalidExamples(page, "es") },
  {
    name: "la guardada es la frase de «no encontrado»",
    serve: (page) => mockExamples(page, "es", [{ ...SAVED, text: NO_ANSWER }, null, null]),
  },
  {
    name: "la guardada no llamó al LLM",
    serve: (page) =>
      mockExamples(page, "es", [
        { ...SAVED, done: { ...SAVED.done, llm_called: false } },
        null,
        null,
      ]),
  },
  {
    name: "la guardada solo cita dentro de código",
    serve: (page) =>
      mockExamples(page, "es", [{ ...SAVED, text: "Se escribe `[1]` así." }, null, null]),
  },
];

for (const c of unusable) {
  test(`CA-9: si ${c.name}, el ejemplo va a la API`, async ({ page }) => {
    await mockHealth(page);
    const { requests } = await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["FastAPI usa Pydantic [1]."])),
    );
    const examples = await c.serve(page);
    await page.goto("/es");
    await expect.poll(examples.count).toBeGreaterThan(0);
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: es.questions[0] }).click();

    await expectSent(page, es, requests, es.questions[0]);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expect(page.getByTestId("saved-note")).toHaveCount(0);
  });
}

// El aviso de carga ya está a la vista, el archivo de ejemplos no llegó y se hace clic en el primero.
async function clickWhileLoading(page: Page, t: Texts, answers: Answers) {
  const health = await holdHealth(page);
  const examples = await holdExamples(page, t.lang, answers);
  await page.clock.install({ time: T0 });
  await page.clock.pauseAt(T0 + 1_000);
  await page.goto(`/${t.lang}`);
  await health.requested;
  await expect.poll(examples.count).toBeGreaterThan(0);
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toBeVisible();
  await page.clock.resume();

  await page.getByRole("button", { name: t.questions[0] }).click();
  return examples;
}

async function expectSearching(page: Page, t: Texts, requests: unknown[]) {
  const texts = savedTexts[t.lang];
  const status = page.getByTestId("ask-status");
  await expect(status).toContainText(texts.searching);
  // Sigue esperando el archivo: ni se rinde ni pasa a preparar el buscador.
  await page.waitForTimeout(1_000);
  await expect(status).toContainText(texts.searching);
  await expect(page.getByText(texts.waking)).toHaveCount(0);
  expect(requests).toEqual([]);
}

for (const t of languages) {
  const texts = savedTexts[t.lang];

  test(`CA-9: en /${t.lang} el clic espera el archivo y después muestra la guardada`, async ({
    page,
  }) => {
    const { requests } = await answering(page);
    const examples = await clickWhileLoading(page, t, ALL_SAVED);
    await expectSearching(page, t, requests);

    examples.release();

    await expect(page.getByTestId("saved-note")).toHaveText(texts.note);
    await expect(page.getByTestId("answer")).toContainText("Final");
    await expect(page.getByTestId("ask-status")).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test(`CA-9: en /${t.lang} si el archivo llega sin guardada, el clic va a la API y recién ahí se prepara el buscador`, async ({
    page,
  }) => {
    const hold = deferred();
    const { requests } = await mockAsk(page, async (route) => {
      await hold.promise;
      await fulfillSse(route, happyBody);
    });
    const examples = await clickWhileLoading(page, t, NO_ANSWERS);
    await expectSearching(page, t, requests);

    examples.release();

    await expect(page.getByTestId("ask-status")).toContainText(texts.waking);
    await expect.poll(() => requests).toEqual([{ question: t.questions[0] }]);
    hold.resolve();
    await expect(page.getByTestId("answer")).toContainText("Pydantic");
    expect(requests).toHaveLength(1);
  });
}

test("CA-9: una pregunta escrita igual a un ejemplo va a la API", async ({ page }) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  const examples = await mockExamples(page, "es", ALL_SAVED);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");

  await page.getByRole("textbox", { name: es.box }).fill(es.questions[0]);
  await page.getByRole("button", { name: "Preguntar" }).click();

  await expectSent(page, es, requests, es.questions[0]);
  await expect(page.getByTestId("search-time")).toBeVisible();
  await expect(page.getByTestId("saved-note")).toHaveCount(0);
});

test("CA-7: si se cambia de idioma mientras llega el archivo, al volver se ve la guardada y la caja queda habilitada", async ({
  page,
}) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  const examples = await holdExamples(page, "es", ALL_SAVED);
  await mockExamples(page, "en");
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("button", { name: es.questions[0] }).click();
  await expect(page.getByTestId("ask-status")).toContainText(savedTexts.es.searching);

  await page
    .getByRole("navigation", { name: "Idioma" })
    .getByRole("link", { name: "English" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: languages[1].title })).toBeVisible();

  // El archivo llega con la página en español oculta: se le da tiempo de procesarlo antes de volver.
  const arrived = page.waitForResponse("**/examples/es.json");
  examples.release();
  await (await arrived).finished();
  await page.waitForTimeout(1_000);

  await page
    .getByRole("navigation", { name: "Language" })
    .getByRole("link", { name: "Español" })
    .click();

  await expect(page.getByRole("heading", { level: 2, name: es.questions[0] })).toBeVisible();
  await expect(page.getByTestId("saved-note")).toHaveText(savedTexts.es.note);
  await expect(page.getByTestId("answer")).toContainText("Final");
  await expect(page.getByTestId("ask-status")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: es.box })).toBeEnabled();
  expect(requests).toEqual([]);
});
