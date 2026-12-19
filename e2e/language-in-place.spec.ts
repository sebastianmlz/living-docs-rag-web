import { expect, type Page, test } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  DONE,
  fulfillSse,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

// Sin esto, `/health` depende del DNS y podría aparecer el aviso de carga.
test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

const QUESTION = "¿Qué es Depends?";

const texts = {
  es: {
    name: "Español",
    group: "Idioma",
    box: "Tu pregunta",
    submit: "Preguntar",
    compact: "Búsqueda en la documentación de FastAPI",
    sources: "Fuentes",
    citation: "Fuente 1: Optional parameters",
    uncited: "no citada",
    copy: "Copiar código",
    metric: "Búsqueda: 0,7 s",
    generating: "Generando respuesta…",
    complete: /^Respuesta completa en \d+ s$/,
    completeStart: "Respuesta completa",
  },
  en: {
    name: "English",
    group: "Language",
    box: "Your question",
    submit: "Ask",
    compact: "FastAPI docs search",
    sources: "Sources",
    citation: "Source 1: Optional parameters",
    uncited: "not cited",
    copy: "Copy code",
    metric: "Search: 0.7 s",
    generating: "Generating the answer…",
    complete: /^Answer complete in \d+ s$/,
    completeStart: "Answer complete",
  },
} as const;

type Lang = keyof typeof texts;

const directions = [
  { from: "es", to: "en" },
  { from: "en", to: "es" },
] as const;

// Cambiar de idioma: un clic en el botón del otro idioma y esperar el `lang` nuevo.
async function switchTo(page: Page, from: Lang, to: Lang) {
  await page
    .getByRole("group", { name: texts[from].group })
    .getByRole("button", { name: texts[to].name })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", to);
}

async function submitQuestion(page: Page, lang: Lang) {
  await page.getByRole("textbox", { name: texts[lang].box }).fill(QUESTION);
  await page.getByRole("button", { name: texts[lang].submit, exact: true }).click();
}

const body = answerBody(sampleSources, citedDeltas, true, { ...DONE, retrieval_ms: 700 });

async function askAndComplete(page: Page, from: Lang) {
  const { requests } = await mockAsk(page, (route) => fulfillSse(route, body));
  await page.goto(`/${from}`);
  await submitQuestion(page, from);
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("answer")).toContainText("items = [1]");
  await expect(page.getByTestId("sources")).toBeVisible();
  await expect(page.getByTestId("search-time")).toHaveText(texts[from].metric);
  return requests;
}

for (const { from, to } of directions) {
  const a = texts[from];
  const b = texts[to];

  test.describe(`de ${from} a ${to}`, () => {
    test.use({ locale: from === "es" ? "es-ES" : "en-US" });

    test(`CA-5: al cambiar a ${to}, la respuesta queda igual y la interfaz que la rodea cambia, sin otro POST`, async ({
      page,
    }) => {
      const requests = await askAndComplete(page, from);
      const answer = page.getByTestId("answer");
      const sourceIds = [1, 2, 3, 4];

      const answerBefore = await answer.innerText();
      const sourcesBefore = await Promise.all(
        sourceIds.map((id) => page.getByTestId(`source-${id}`).innerText()),
      );
      await page.getByTestId("code-block").evaluate((el) => {
        (el as HTMLElement & { __mark?: boolean }).__mark = true;
      });
      await expect(page.getByRole("heading", { level: 1, name: a.compact })).toBeVisible();

      await switchTo(page, from, to);

      // El contenido, igual.
      expect(await answer.innerText()).toBe(answerBefore);
      await expect(page.getByText(QUESTION, { exact: true }).first()).toBeVisible();
      for (const id of sourceIds) {
        expect(await page.getByTestId(`source-${id}`).innerText()).toBe(sourcesBefore[id - 1]);
      }
      await expect(page.getByTestId("source-1").getByRole("link")).toHaveAttribute(
        "href",
        sampleSources[0].url,
      );

      // La interfaz, en el idioma nuevo.
      await expect(page.getByRole("heading", { level: 1, name: b.compact })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: a.compact })).toHaveCount(0);
      await expect(page.getByTestId("sources").getByRole("heading", { name: b.sources })).toBeVisible();
      await expect(page.getByRole("heading", { name: a.sources, exact: true })).toHaveCount(0);
      await expect(answer.getByRole("button", { name: b.citation })).toHaveCount(2);
      await expect(answer.getByRole("button", { name: a.citation })).toHaveCount(0);
      await expect(page.getByTestId("source-4").getByRole("link")).toHaveAccessibleDescription(
        b.uncited,
      );
      await expect(page.getByRole("button", { name: b.copy })).toBeVisible();
      await expect(page.getByRole("button", { name: a.copy })).toHaveCount(0);
      await expect(page.getByTestId("search-time")).toHaveText(b.metric);

      // El bloque de código no se volvió a montar.
      const kept = await page
        .getByTestId("code-block")
        .evaluate((el) => (el as HTMLElement & { __mark?: boolean }).__mark === true);
      expect(kept).toBe(true);

      expect(requests).toHaveLength(1);
    });

    test(`CA-5: el aviso "Respuesta completa" a la vista se cierra al cambiar a ${to} y no vuelve a salir`, async ({
      page,
    }) => {
      await mockAsk(page, (route) => fulfillSse(route, body));
      await page.goto(`/${from}`);
      await submitQuestion(page, from);
      await expect(page.getByText(a.complete)).toBeVisible();

      const watcher = await watchForText(page, b.completeStart);
      await switchTo(page, from, to);

      // Solo dura 3 s: si se cierra antes de 1,5 s, lo cerró el cambio.
      await expect(page.getByText(a.complete)).toBeHidden({ timeout: 1500 });
      await expect(page.getByText(b.complete)).toHaveCount(0);
      expect(await watcher.seen()).toBe(false);
    });

    test(`CA-6: una respuesta en curso sigue llegando al cambiar a ${to}, sin repetir el POST`, async ({
      page,
    }) => {
      const stream = await streamAskByHand(page);
      await page.goto(`/${from}`);
      await submitQuestion(page, from);
      await stream.push(sse([["sources", sampleSources]]));

      const status = page.getByTestId("ask-status");
      await expect(status).toContainText(a.generating);
      await expect(status).toContainText(/\b[1-9]\d* s/);
      const secondsBefore = Number(/(\d+) s/.exec(await status.innerText())![1]);

      await switchTo(page, from, to);

      await expect(status).toContainText(b.generating);
      await expect(status).not.toContainText(a.generating);
      const secondsAfter = Number(/(\d+) s/.exec(await status.innerText())![1]);
      expect(secondsAfter).toBeGreaterThanOrEqual(secondsBefore);

      const watcher = await watchForText(page, a.completeStart);
      await stream.push(sse([["delta", { text: "Uno dos " }]]));
      await stream.push(sse([["delta", { text: "tres cuatro." }]]));
      await stream.push(sse([["done", DONE]]));
      await stream.close();

      const answer = page.getByTestId("answer");
      await expect(answer).toHaveAttribute("aria-busy", "false");
      await expect(answer).toHaveText("Uno dos tres cuatro.");
      await expect(page.getByText(b.complete)).toBeVisible();
      expect(await watcher.seen()).toBe(false);
      expect(await stream.count()).toBe(1);
    });

    test(`CA-6: con un cambio a ${to} y otro de vuelta, la respuesta llega completa y el aviso sale en ${from}`, async ({
      page,
    }) => {
      const stream = await streamAskByHand(page);
      await page.goto(`/${from}`);
      await submitQuestion(page, from);
      await stream.push(sse([["sources", sampleSources]]));
      await expect(page.getByTestId("ask-status")).toContainText(a.generating);

      await switchTo(page, from, to);
      await expect(page.getByTestId("ask-status")).toContainText(b.generating);
      await stream.push(sse([["delta", { text: "Uno dos " }]]));
      await expect(page.getByTestId("answer")).toContainText("Uno dos");

      await switchTo(page, to, from);

      const watcher = await watchForText(page, b.completeStart);
      await stream.push(sse([["delta", { text: "tres cuatro." }]]));
      await stream.push(sse([["done", DONE]]));
      await stream.close();

      const answer = page.getByTestId("answer");
      await expect(answer).toHaveAttribute("aria-busy", "false");
      await expect(answer).toHaveText("Uno dos tres cuatro.");
      await expect(page.getByText(a.complete)).toBeVisible();
      expect(await watcher.seen()).toBe(false);
      expect(await stream.count()).toBe(1);
    });
  });
}
