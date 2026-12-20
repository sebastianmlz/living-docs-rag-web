import { expect, test, type Page } from "@playwright/test";

import { shareUrl } from "../src/lib/ask/share-link";

import {
  answerBody,
  citedDeltas,
  DONE_NO_LLM,
  fulfillSse,
  longDeltas,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  sse,
  streamAskByHand,
} from "./support/ask";
import { stubClipboard, type ClipboardMode } from "./support/clipboard";
import { mockExamples, QUESTIONS, type Answers } from "./support/examples";
import { mockHealth } from "./support/health";
import { sampleEntry, seedHistory } from "./support/history";

test.use({ reducedMotion: "reduce" });

const languages = [
  {
    lang: "es",
    box: "Tu pregunta",
    ask: "Preguntar",
    stop: "Detener",
    answer: "Copiar respuesta",
    link: "Copiar enlace",
    copied: "Copiado",
    failed: "No se pudo copiar",
    sources: "Fuentes",
    question: "¿Qué es Depends?",
    history: "Historial",
  },
  {
    lang: "en",
    box: "Your question",
    ask: "Ask",
    stop: "Stop",
    answer: "Copy answer",
    link: "Copy link",
    copied: "Copied",
    failed: "Couldn't copy",
    sources: "Sources",
    question: "What is Depends?",
    history: "History",
  },
] as const;

type Texts = (typeof languages)[number];
const [es] = languages;

const copyAnswer = (page: Page) => page.getByTestId("copy-answer");
const copyLink = (page: Page) => page.getByTestId("copy-link");

test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

// Espera a que React haya tomado la página (antes, Enter no hace nada), escribe y envía con Enter.
async function send(page: Page, t: Texts, question: string = t.question) {
  const box = page.getByRole("textbox", { name: t.box });
  await box.evaluate(async (el) => {
    // `MessageChannel` y no `setTimeout`: el reloj falso de algunos tests no lo detiene.
    while (!Object.keys(el).some((key) => key.startsWith("__reactProps"))) {
      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    }
  });
  await box.fill(question);
  await box.press("Enter");
}

// Una respuesta completa simulada con `mockAsk`.
async function answered(page: Page, t: Texts, deltas: string[], sources: unknown[] = sampleSources) {
  await mockAsk(page, (route) => fulfillSse(route, answerBody(sources, deltas)));
  await page.goto(`/${t.lang}`);
  await send(page, t);
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(copyAnswer(page)).toBeVisible();
}

const URLS = {
  1: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
  2: "https://fastapi.tiangolo.com/tutorial/dependencies/#first-steps",
  3: "https://fastapi.tiangolo.com/features/",
} as const;

function citedMarkdown(t: Texts) {
  return [
    `## ${t.question}`,
    citedDeltas.join("").trimEnd(),
    `### ${t.sources}\n\n- [1] [Query Parameters › Optional parameters](${URLS[1]})\n- [2] [Tutorial - User Guide › Dependencies › First Steps](${URLS[2]})\n- [3] [Features](${URLS[3]})`,
  ].join("\n\n");
}

// CA-1: cuándo están los botones.

test("CA-1: no están en la portada ni con la respuesta en curso, y aparecen al recibir done", async ({
  page,
}) => {
  await stubClipboard(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  await expect(page.getByRole("textbox", { name: es.box })).toBeVisible();
  await expect(copyAnswer(page)).toHaveCount(0);
  await expect(copyLink(page)).toHaveCount(0);

  await send(page, es);
  await stream.push(
    sse([
      ["sources", sampleSources],
      ["delta", { text: "Texto parcial [1]." }],
    ]),
  );
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "true");
  await expect(copyAnswer(page)).toHaveCount(0);
  await expect(copyLink(page)).toHaveCount(0);

  await stream.push(
    sse([
      [
        "done",
        { retrieval_ms: 40, llm_called: true, model: "m", first_token_ms: 300, total_ms: 900 },
      ],
    ]),
  );
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(copyAnswer(page)).toBeVisible();
  await expect(copyLink(page)).toBeVisible();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.answer);
  await expect(copyLink(page)).toHaveAccessibleName(es.link);
});

test("CA-1: una respuesta detenida con texto no los lleva", async ({ page }) => {
  await stubClipboard(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  await send(page, es);
  await stream.push(
    sse([
      ["sources", sampleSources],
      ["delta", { text: "Texto parcial [1]." }],
    ]),
  );
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await page.getByRole("button", { name: es.stop, exact: true }).click();
  await expect(page.getByTestId("stopped-note")).toBeVisible();
  await expect(copyAnswer(page)).toHaveCount(0);
  await expect(copyLink(page)).toHaveCount(0);
});

test("CA-1: una respuesta que falló con texto no los lleva", async ({ page }) => {
  await stubClipboard(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  await send(page, es);
  await stream.push(
    sse([
      ["sources", sampleSources],
      ["delta", { text: "Texto parcial [1]." }],
    ]),
  );
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await stream.fail();
  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(copyAnswer(page)).toHaveCount(0);
  await expect(copyLink(page)).toHaveCount(0);
});

test("CA-1: un 'no encontrado' no los lleva", async ({ page }) => {
  await stubClipboard(page);
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody([], [NO_ANSWER], true, DONE_NO_LLM)),
  );
  await page.goto("/es");
  await send(page, es);
  await expect(page.getByTestId("ask-not-found")).toBeVisible();
  await expect(copyAnswer(page)).toHaveCount(0);
  await expect(copyLink(page)).toHaveCount(0);
});

test.describe("con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-1: con done recibido y la respuesta a medio escribir no están, y aparecen al terminar", async ({
    page,
  }) => {
    await stubClipboard(page);
    const stream = await streamAskByHand(page);
    const T0 = new Date("2026-12-15T09:00:00Z");
    await page.clock.install({ time: T0 });
    await page.clock.pauseAt(new Date(T0.getTime() + 1_000));
    await page.goto("/es");

    await send(page, es);
    await stream.push(
      sse([
        ["sources", sampleSources],
        ...longDeltas.map((text): [string, unknown] => ["delta", { text }]),
        [
          "done",
          { retrieval_ms: 40, llm_called: true, model: "m", first_token_ms: 300, total_ms: 900 },
        ],
      ]),
    );

    const answer = page.getByTestId("answer");
    await expect
      .poll(async () => {
        await page.clock.runFor(200);
        return (await answer.innerText()).length;
      })
      .toBeGreaterThan(0);
    expect(await answer.innerText()).not.toContain("Final");
    await expect(copyAnswer(page)).toHaveCount(0);
    await expect(copyLink(page)).toHaveCount(0);

    await page.clock.resume();
    await expect(answer).toContainText("Final");
    await expect(copyAnswer(page)).toBeVisible();
    await expect(copyLink(page)).toBeVisible();
  });
});

// CA-1 y CA-2: respuestas guardadas.

const SAVED_TEXT = "Respuesta guardada del ejemplo [1].";
const SAVED: Answers[number] = {
  savedAt: "2026-12-17",
  sources: sampleSources,
  text: SAVED_TEXT,
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};

const savedMarkdown = (question: string, text: string) =>
  `## ${question}\n\n${text}\n\n### Fuentes\n\n- [1] [Query Parameters › Optional parameters](${URLS[1]})`;

test("CA-1: un ejemplo con respuesta guardada lleva los botones y copia esa respuesta", async ({
  page,
}) => {
  const clipboard = await stubClipboard(page);
  const examples = await mockExamples(page, "es", [SAVED, null, null]);
  await page.goto("/es");
  await expect.poll(examples.count).toBeGreaterThan(0);

  await page.getByRole("button", { name: QUESTIONS.es[0] }).click();
  await expect(page.getByTestId("saved-note")).toBeVisible();
  await expect(copyAnswer(page)).toBeVisible();
  await expect(copyLink(page)).toBeVisible();

  await copyAnswer(page).click();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  expect(await clipboard.texts()).toEqual([savedMarkdown(QUESTIONS.es[0], SAVED_TEXT)]);
});

test("CA-1: una entrada del historial lleva los botones y copia esa respuesta", async ({ page }) => {
  const clipboard = await stubClipboard(page);
  const entry = sampleEntry(1);
  await seedHistory(page, [entry]);
  await page.goto("/es");

  await page.getByRole("banner").getByRole("button", { name: es.history }).click();
  await page
    .getByRole("dialog", { name: es.history })
    .getByTestId("history-entry")
    .getByRole("button", { name: entry.question, exact: true })
    .click();
  await expect(page.getByTestId("saved-note")).toBeVisible();
  await expect(copyAnswer(page)).toBeVisible();
  await expect(copyLink(page)).toBeVisible();

  await copyAnswer(page).click();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  expect(await clipboard.texts()).toEqual([savedMarkdown(entry.question, entry.text)]);
});

// CA-2, CA-3 y CA-4: lo que se copia.

for (const t of languages) {
  test(`CA-2: en /${t.lang} copia el Markdown con solo las fuentes citadas, con su número original`, async ({
    page,
  }) => {
    const clipboard = await stubClipboard(page);
    await answered(page, t, citedDeltas);

    await copyAnswer(page).click();
    await expect(copyAnswer(page)).toHaveAccessibleName(t.copied);

    expect(await clipboard.texts()).toEqual([citedMarkdown(t)]);
  });
}

test("CA-3: una respuesta que no cita ninguna fuente copia solo la pregunta y el texto", async ({
  page,
}) => {
  const clipboard = await stubClipboard(page);
  const text = "Es una función que se declara como parámetro.";
  await answered(page, es, [text]);
  await expect(copyLink(page)).toBeVisible();

  await copyAnswer(page).click();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  expect(await clipboard.texts()).toEqual([`## ${es.question}\n\n${text}`]);
});

test("CA-3: una respuesta completa sin fuentes lleva los botones y copia solo la pregunta y el texto", async ({
  page,
}) => {
  const clipboard = await stubClipboard(page);
  const text = "Respuesta sin fuentes.";
  await answered(page, es, [text], []);
  await expect(page.getByTestId("sources")).toHaveCount(0);
  await expect(copyLink(page)).toBeVisible();

  await copyAnswer(page).click();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  expect(await clipboard.texts()).toEqual([`## ${es.question}\n\n${text}`]);
});

for (const t of languages) {
  test(`CA-4: en /${t.lang} "${t.link}" copia el link de la pregunta, sin el idioma`, async ({
    page,
  }) => {
    const clipboard = await stubClipboard(page);
    const question = "¿Qué hace Depends(x)?";
    await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])));
    await page.goto(`/${t.lang}`);
    await send(page, t, question);
    await expect(copyLink(page)).toBeVisible();

    await copyLink(page).click();
    await expect(copyLink(page)).toHaveAccessibleName(t.copied);

    const origin = new URL(page.url()).origin;
    const [copied, ...rest] = await clipboard.texts();
    expect(rest).toEqual([]);
    expect(copied).toBe(shareUrl(origin, question));
    expect(copied.startsWith(`${origin}/#q=`)).toBe(true);
    expect(copied).not.toContain("/es");
    expect(copied).not.toContain("/en");
    await expect(copyAnswer(page)).toHaveAccessibleName(t.answer);
  });
}

// CA-5: el resultado de cada copia.

// Marca las regiones `status` que ya estaban montadas, antes de copiar.
async function markStatusRegions(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __preStatus?: Element[] };
    w.__preStatus = Array.from(document.querySelectorAll('[role="status"]'));
  });
}

const announcement = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

async function width(page: Page, id: "copy-answer" | "copy-link") {
  const box = await page.getByTestId(id).boundingBox();
  if (!box) throw new Error("El botón no tiene caja");
  return box.width;
}

async function installClock(page: Page) {
  const T0 = new Date("2026-12-15T09:00:00Z");
  await page.clock.install({ time: T0 });
  return T0;
}

for (const t of languages) {
  test(`CA-5: en /${t.lang} cada botón dice "${t.copied}" por 2 segundos, se anuncia y no cambia de tamaño`, async ({
    page,
  }) => {
    const clipboard = await stubClipboard(page);
    const T0 = await installClock(page);
    await answered(page, t, citedDeltas);
    await page.clock.pauseAt(new Date(T0.getTime() + 60_000));

    const buttons = [
      { id: "copy-answer", own: t.answer, other: "copy-link", otherName: t.link },
      { id: "copy-link", own: t.link, other: "copy-answer", otherName: t.answer },
    ] as const;

    let copies = 0;
    for (const b of buttons) {
      const button = page.getByTestId(b.id);
      await expect(button).toHaveAccessibleName(b.own);
      await markStatusRegions(page);
      const before = await width(page, b.id);

      await button.click();
      copies += 1;

      await expect(button).toHaveAccessibleName(t.copied);
      await expect(page.getByTestId(b.other)).toHaveAccessibleName(b.otherName);
      const region = announcement(page, t.copied);
      await expect(region).toHaveCount(1);
      expect(
        await region.evaluate((el) =>
          (window as unknown as { __preStatus: Element[] }).__preStatus.includes(el),
        ),
      ).toBe(true);
      await expect(button).toBeFocused();
      expect(Math.abs((await width(page, b.id)) - before)).toBeLessThanOrEqual(1);
      expect(await clipboard.texts()).toHaveLength(copies);

      await page.clock.runFor(1_500);
      await expect(button).toHaveAccessibleName(t.copied);
      await page.clock.runFor(1_000);
      await expect(button).toHaveAccessibleName(b.own);
      await expect(button).toBeFocused();
      expect(Math.abs((await width(page, b.id)) - before)).toBeLessThanOrEqual(1);
    }
  });
}

test("CA-5: dos copias seguidas reinician los 2 segundos y se anuncian las dos", async ({ page }) => {
  const clipboard = await stubClipboard(page);
  const T0 = await installClock(page);
  await answered(page, es, citedDeltas);
  await page.clock.pauseAt(new Date(T0.getTime() + 60_000));

  // Cuenta las veces que una región pasa de no decir "Copiado" a decirlo.
  await page.evaluate((word) => {
    const w = window as unknown as { __announced?: number };
    w.__announced = 0;
    const last = new Map<Element, string>();
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('[role="status"]')) {
        const text = el.textContent ?? "";
        const prev = last.get(el) ?? "";
        if (text.includes(word) && !prev.includes(word)) w.__announced = (w.__announced ?? 0) + 1;
        last.set(el, text);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  }, es.copied);

  await copyAnswer(page).click();
  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  await page.clock.runFor(1_000);
  await copyAnswer(page).click();
  await page.clock.runFor(250);
  await page.clock.runFor(1_250);

  await expect(copyAnswer(page)).toHaveAccessibleName(es.copied);
  await page.clock.runFor(1_000);
  await expect(copyAnswer(page)).toHaveAccessibleName(es.answer);

  expect(await clipboard.texts()).toEqual([citedMarkdown(es), citedMarkdown(es)]);
  expect(
    await page.evaluate(() => (window as unknown as { __announced: number }).__announced),
  ).toBe(2);
});

const failures: { mode: ClipboardMode; id: "copy-answer" | "copy-link"; own: string }[] = [
  { mode: "reject", id: "copy-answer", own: es.answer },
  { mode: "missing", id: "copy-link", own: es.link },
  { mode: "reject", id: "copy-link", own: es.link },
  { mode: "missing", id: "copy-answer", own: es.answer },
];

for (const f of failures) {
  test(`CA-5: con el portapapeles en "${f.mode}", "${f.own}" dice "${es.failed}" por 2 segundos`, async ({
    page,
  }) => {
    const clipboard = await stubClipboard(page, f.mode);
    const T0 = await installClock(page);
    await answered(page, es, citedDeltas);
    await page.clock.pauseAt(new Date(T0.getTime() + 60_000));

    const button = page.getByTestId(f.id);
    await markStatusRegions(page);
    const before = await width(page, f.id);
    await button.click();

    await expect(button).toHaveAccessibleName(es.failed);
    await expect(announcement(page, es.failed)).toHaveCount(1);
    await expect(announcement(page, es.copied)).toHaveCount(0);
    await expect(button).toBeFocused();
    expect(Math.abs((await width(page, f.id)) - before)).toBeLessThanOrEqual(1);
    expect(await clipboard.texts()).toEqual([]);

    await page.clock.runFor(1_500);
    await expect(button).toHaveAccessibleName(es.failed);
    await page.clock.runFor(1_000);
    await expect(button).toHaveAccessibleName(f.own);
  });
}

// CA-10: pantalla de 360px.

for (const t of languages) {
  test(`CA-10: en /${t.lang} a 360px los botones se ven enteros, miden 36px o más y no hay scroll horizontal`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await stubClipboard(page);
    await answered(page, t, citedDeltas);

    for (const id of ["copy-answer", "copy-link"] as const) {
      const button = page.getByTestId(id);
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      if (!box) throw new Error("El botón no tiene caja");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
      expect(box.height).toBeGreaterThanOrEqual(36);
      // El texto no se corta: nada del contenido queda fuera de la caja del botón.
      expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });

  test(`CA-10: en /${t.lang} a 360px, con el aviso de respuesta completa a la vista, nada tapa los botones`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await stubClipboard(page);
    await answered(page, t, citedDeltas);
    const toast = page.getByText(
      t.lang === "es" ? /^Respuesta completa en \d+ s$/ : /^Answer complete in \d+ s$/,
    );

    for (const id of ["copy-answer", "copy-link"] as const) {
      const button = page.getByTestId(id);
      await button.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(toast).toBeVisible();
      const uncovered = await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        return [r.top + 2, r.top + r.height / 2, r.bottom - 2].every((y) =>
          el.contains(document.elementFromPoint(x, y)),
        );
      });
      expect(uncovered).toBe(true);
      await expect(toast).toBeVisible();
    }
  });
}
