import { expect, test, type Page } from "@playwright/test";

import { shareUrl } from "../src/lib/ask/share-link";

import {
  fulfillError,
  fulfillSse,
  happyBody,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
} from "./support/ask";
import { mockExamples, QUESTIONS, type Answers } from "./support/examples";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce", locale: "es-ES" });

const languages = [
  {
    locale: "es-ES",
    box: "Tu pregunta",
    ask: "Preguntar",
    title: "¿Qué quieres saber de FastAPI?",
  },
  {
    locale: "en-US",
    box: "Your question",
    ask: "Ask",
    title: "What do you want to know about FastAPI?",
  },
] as const;

const [es] = languages;

// Una pregunta con salto de línea, tildes y caracteres que el link tiene que codificar.
const SHARED = "¿Qué hace Depends(x)?\nY con __init__!";
const OTHER = "¿Cómo lanzo un worker?";

// Solo la ruta y el fragmento: el idioma sale del contexto, no de la dirección.
const link = (question: string) => shareUrl("", question);

const box = (page: Page, name: string = es.box) => page.getByRole("textbox", { name });

// Espera a que React haya tomado la caja (antes, Enter no hace nada).
async function hydrated(page: Page, name: string = es.box) {
  await box(page, name).evaluate(async (el) => {
    // `MessageChannel` y no `setTimeout`: no depende del reloj de la página.
    while (!Object.keys(el).some((key) => key.startsWith("__reactProps"))) {
      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    }
  });
}

async function send(page: Page, question: string, name: string = es.box) {
  await hydrated(page, name);
  await box(page, name).fill(question);
  await box(page, name).press("Enter");
}

// La barra de direcciones sin la pregunta: `<sitio>/`.
async function expectCleanBar(page: Page) {
  await expect
    .poll(() => {
      const url = new URL(page.url());
      return `${url.pathname}|${url.search}|${url.hash}`;
    })
    .toBe("/||");
}

const caret = (page: Page, name: string = es.box) =>
  box(page, name).evaluate((el) => {
    const textarea = el as HTMLTextAreaElement;
    return [textarea.selectionStart, textarea.selectionEnd, textarea.value.length];
  });

test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

// CA-6: la pregunta queda en la caja, sin enviarla.

for (const t of languages) {
  test.describe(`en ${t.locale}`, () => {
    test.use({ locale: t.locale });

    test(`CA-6: un link deja la pregunta en la caja, con el foco y el cursor al final, y no envía (${t.locale})`, async ({
      page,
    }) => {
      const asked = await mockAsk(page, (route) => fulfillSse(route, happyBody));
      await page.goto(link(SHARED));

      await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
      await expect(box(page, t.box)).toHaveValue(SHARED);
      await expect(box(page, t.box)).toBeFocused();
      const [start, end, length] = await caret(page, t.box);
      expect(start).toBe(length);
      expect(end).toBe(length);
      await expectCleanBar(page);
      expect(asked.requests).toEqual([]);
      await expect(page.getByTestId("answer")).toHaveCount(0);

      // Enter lo envía, una sola vez y con esa pregunta.
      await box(page, t.box).press("Enter");
      await expect(page.getByTestId("answer")).toContainText("Pydantic");
      expect(asked.requests).toEqual([{ question: SHARED }]);
    });
  });
}

const SAVED: Answers[number] = {
  savedAt: "2026-12-17",
  sources: sampleSources,
  text: "Respuesta guardada del ejemplo [1].",
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};

test("CA-6: el link de una pregunta de ejemplo no muestra su respuesta guardada, ni al enviarla", async ({
  page,
}) => {
  const examples = await mockExamples(page, "es", [SAVED, SAVED, SAVED]);
  const asked = await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await page.goto(link(QUESTIONS.es[0]));
  await expect.poll(examples.count).toBeGreaterThan(0);

  await expect(box(page)).toHaveValue(QUESTIONS.es[0]);
  await expect(page.getByTestId("examples")).toBeVisible();
  await expect(page.getByTestId("answer")).toHaveCount(0);
  await expect(page.getByTestId("saved-note")).toHaveCount(0);
  expect(asked.requests).toEqual([]);

  await box(page).press("Enter");
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("saved-note")).toHaveCount(0);
  await expect(page.getByTestId("answer")).not.toContainText("guardada del ejemplo");
  expect(asked.requests).toEqual([{ question: QUESTIONS.es[0] }]);
});

// CA-7: un link dañado en una pestaña nueva.

const damaged = [
  { name: "dañado", hash: "/#q=%" },
  { name: "de 2 caracteres", hash: "/#q=ab" },
  { name: "de 1001 caracteres", hash: `/#q=${"a".repeat(1001)}` },
];

for (const { name, hash } of damaged) {
  test(`CA-7: un link ${name} muestra la portada de siempre, con la caja vacía y sin error`, async ({
    page,
  }) => {
    const asked = await mockAsk(page, (route) => fulfillSse(route, happyBody));
    await page.goto(hash);

    await expectCleanBar(page);
    await expect(page.getByRole("heading", { level: 1, name: es.title })).toBeVisible();
    await expect(box(page)).toHaveValue("");
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
    await expect(page.getByTestId("answer")).toHaveCount(0);
    expect(asked.requests).toEqual([]);
  });
}

// CA-8: con la app ya abierta.

test("CA-8: pegar un link con una respuesta en pantalla reemplaza la caja y deja la respuesta igual", async ({
  page,
}) => {
  const asked = await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await page.goto("/");
  await send(page, es.title);
  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Pydantic");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  const before = await answer.innerText();
  await box(page).fill("borrador");

  await page.goto(link(SHARED));

  await expect(box(page)).toHaveValue(SHARED);
  await expect(box(page)).toBeFocused();
  await expectCleanBar(page);
  await expect(answer).toHaveText(before, { useInnerText: true });
  await expect(page.getByRole("heading", { level: 2, name: es.title })).toBeVisible();
  expect(asked.requests).toEqual([{ question: es.title }]);
});

test("CA-8: pegar un link tras una respuesta fallida reemplaza la pregunta que volvió a la caja", async ({
  page,
}) => {
  const asked = await mockAsk(page, (route) => fulfillError(route, 500, "otro_codigo"));
  await page.goto("/");
  await send(page, OTHER);
  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(box(page)).toHaveValue(OTHER);

  await page.goto(link(SHARED));

  await expect(box(page)).toHaveValue(SHARED);
  await expect(box(page)).toBeFocused();
  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expectCleanBar(page);
  expect(asked.requests).toEqual([{ question: OTHER }]);
});

test("CA-8: con una respuesta en curso el link se ignora y la respuesta termina bien", async ({
  page,
}) => {
  const stream = await streamAskByHand(page);
  await page.goto("/");
  await send(page, es.title);
  await stream.push(
    sse([
      ["sources", sampleSources],
      ["delta", { text: "Texto parcial [1]." }],
    ]),
  );
  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Texto parcial");
  await expect(answer).toHaveAttribute("aria-busy", "true");
  await expect(box(page)).toHaveValue("");

  await page.goto(link(SHARED));
  await expectCleanBar(page);
  await expect(box(page)).toHaveValue("");
  await expect(answer).toContainText("Texto parcial");

  await stream.push(
    sse([
      ["delta", { text: " Final." }],
      ["done", { retrieval_ms: 40, llm_called: true, model: "m", first_token_ms: 300, total_ms: 900 }],
    ]),
  );
  await expect(answer).toContainText("Texto parcial 1. Final.");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(box(page)).toHaveValue("");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
  expect(await stream.count()).toBe(1);
  await expectCleanBar(page);
});

test("CA-8: un link dañado con la app abierta no toca lo que hubiera en la caja", async ({
  page,
}) => {
  await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await page.goto("/");
  await hydrated(page);
  await box(page).fill("borrador");

  await page.goto("/#q=%");

  await expectCleanBar(page);
  await expect(box(page)).toHaveValue("borrador");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
});

test("CA-8: con el panel del historial abierto el link escribe en la caja y el foco no sale del panel", async ({
  page,
}) => {
  const asked = await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await page.goto("/");
  await send(page, es.title);
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");

  await page.getByRole("banner").getByRole("button", { name: "Historial" }).click();
  const panel = page.getByRole("dialog", { name: "Historial" });
  await expect(panel).toBeVisible();
  await expect
    .poll(() => panel.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);

  await page.goto(link(SHARED));
  await expectCleanBar(page);

  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);

  await panel.getByRole("button", { name: "Cerrar historial" }).click();
  await expect(panel).toBeHidden();
  await expect(box(page)).toHaveValue(SHARED);
  await expect(page.getByRole("heading", { level: 2, name: es.title })).toBeVisible();
  expect(asked.requests).toEqual([{ question: es.title }]);
});

test("CA-8: durante la cuenta del límite diario el link escribe en la caja sin enfocarla, y la cuenta termina enfocándola", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
  const asked = await mockAsk(page, (route) =>
    fulfillError(route, 429, "rate_limited", {
      "Access-Control-Expose-Headers": "Retry-After",
      "Retry-After": "90",
    }),
  );
  await page.goto("/");
  await send(page, OTHER);
  const countdown = page.getByTestId("rate-limit-countdown");
  await expect(countdown).toBeVisible();
  await expect(box(page)).toBeDisabled();

  await page.goto(link(SHARED));
  await expectCleanBar(page);

  await expect(box(page)).toHaveValue(SHARED);
  await expect(box(page)).toBeDisabled();
  await expect(box(page)).not.toBeFocused();

  await page.clock.runFor(91_000);
  await expect(countdown).toHaveText("Ya puedes preguntar de nuevo.");
  await expect(box(page)).toBeEnabled();
  await expect(box(page)).toHaveValue(SHARED);
  await expect(box(page)).toBeFocused();
  expect(asked.requests).toEqual([{ question: OTHER }]);
});

// CA-9: la barra queda limpia.

test("CA-9: la barra queda limpia y el mismo link, pegado otra vez, funciona igual", async ({
  page,
}) => {
  await page.goto(link(SHARED));
  await expect(box(page)).toHaveValue(SHARED);
  await expectCleanBar(page);

  await box(page).fill("");
  await page.goto(link(SHARED));

  await expect(box(page)).toHaveValue(SHARED);
  await expectCleanBar(page);
});

test("CA-9: Next no vuelve a poner la pregunta en la barra al actualizarse", async ({ page }) => {
  await page.goto(link(SHARED));
  await expect(box(page)).toHaveValue(SHARED);
  await expectCleanBar(page);

  await page.evaluate(() =>
    (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh(),
  );
  await page.waitForTimeout(1_000);

  await expectCleanBar(page);
});
