import { expect, type Page, test } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  DONE,
  fulfillError,
  fulfillSse,
  mockAsk,
  NO_ANSWER,
  sampleSources,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";
import { mockExamples, NO_ANSWERS, type Answers } from "./support/examples";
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

// T4: los demás estados al cambiar de idioma.

const states = {
  es: {
    placeholder: "Pregunta algo sobre FastAPI…",
    retry: "Reintentar",
    unavailable: [
      "El modelo no está disponible ahora",
      "El servidor respondió, pero no pudo generar la respuesta.",
      "Intenta de nuevo en un momento.",
    ],
    notFound: [
      "No encontré esto en la documentación",
      "Revisé 4 secciones de la documentación, pero ninguna responde tu pregunta.",
      "Prueba reformulando la pregunta con términos más específicos.",
    ],
    resets: (remaining: string) => `Se renueva a las 14:12 (en ${remaining}).`,
    note: "Respuesta guardada el 17 de diciembre de 2026",
    questions: [
      "¿Cómo declaro un parámetro de query opcional?",
      "¿Cómo comparto lógica entre endpoints con Depends?",
      "¿Cómo lanzo varios workers de Uvicorn?",
    ],
  },
  en: {
    placeholder: "Ask something about FastAPI…",
    retry: "Retry",
    unavailable: [
      "The model isn't available right now",
      "The server responded, but couldn't generate the answer.",
      "Try again in a moment.",
    ],
    notFound: [
      "I couldn't find this in the docs",
      "I reviewed 4 sections of the docs, but none of them answers your question.",
      "Try rephrasing the question with more specific terms.",
    ],
    resets: (remaining: string) => `It resets at 14:12 (in ${remaining}).`,
    note: "Saved answer from December 17, 2026",
    questions: [
      "How do I declare an optional query parameter?",
      "How do I share logic between endpoints with Depends?",
      "How do I run multiple Uvicorn workers?",
    ],
  },
} as const;

const SAVED = {
  savedAt: "2026-12-17",
  sources: sampleSources,
  text: citedDeltas.join(""),
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};
const ALL_SAVED: Answers = [SAVED, SAVED, SAVED];

for (const { from, to } of directions) {
  const a = texts[from];
  const b = texts[to];
  const sa = states[from];
  const sb = states[to];

  test.describe(`otros estados, de ${from} a ${to}`, () => {
    // Huso al oeste de UTC: la fecha guardada no puede correrse un día.
    test.use({ locale: from === "es" ? "es-ES" : "en-US", timezoneId: "America/Lima" });

    test(`CA-7: la tarjeta de error pasa a ${to} y "${sb.retry}" envía la misma pregunta`, async ({
      page,
    }) => {
      let calls = 0;
      const { requests } = await mockAsk(page, (route) => {
        calls += 1;
        if (calls === 1) return fulfillError(route, 503, "unavailable");
        return fulfillSse(route, answerBody(sampleSources, ["FastAPI usa Pydantic [1]."]));
      });
      await page.goto(`/${from}`);
      await submitQuestion(page, from);

      const card = page.getByTestId("ask-error");
      for (const text of sa.unavailable) await expect(card).toContainText(text);

      await switchTo(page, from, to);

      await expect(card).toHaveAttribute("data-kind", "unavailable");
      for (const text of sb.unavailable) await expect(card).toContainText(text);
      for (const text of sa.unavailable) await expect(card).not.toContainText(text);
      await expect(card.getByRole("button", { name: sa.retry })).toHaveCount(0);
      expect(requests).toHaveLength(1);

      await card.getByRole("button", { name: sb.retry }).click();

      await expect(page.getByTestId("answer")).toContainText("Pydantic");
      await expect(card).toHaveCount(0);
      expect(requests).toEqual([{ question: QUESTION }, { question: QUESTION }]);
    });

    test(`CA-7: el "no encontrado" pasa a ${to}, con la cuenta de 4 secciones`, async ({ page }) => {
      const { requests } = await mockAsk(page, (route) =>
        fulfillSse(route, answerBody(sampleSources, [NO_ANSWER])),
      );
      await page.goto(`/${from}`);
      await submitQuestion(page, from);

      const card = page.getByTestId("ask-not-found");
      for (const text of sa.notFound) await expect(card).toContainText(text);

      await switchTo(page, from, to);

      for (const text of sb.notFound) await expect(card).toContainText(text);
      for (const text of sa.notFound) await expect(card).not.toContainText(text);
      await expect(page.getByTestId("sources")).toHaveCount(0);
      expect(requests).toHaveLength(1);
    });

    test(`CA-8: el texto sin enviar sigue en la caja y cambian la ayuda y el botón a ${to}`, async ({
      page,
    }) => {
      const { requests } = await mockAsk(page, (route) =>
        fulfillSse(route, answerBody(sampleSources, ["FastAPI usa Pydantic [1]."])),
      );
      await page.goto(`/${from}`);
      const draft = "borrador sin enviar";
      await page.getByRole("textbox", { name: a.box }).fill(draft);

      await switchTo(page, from, to);

      const box = page.getByRole("textbox", { name: b.box });
      await expect(box).toHaveValue(draft);
      await expect(box).toHaveAttribute("placeholder", sb.placeholder);
      await expect(page.getByRole("textbox", { name: a.box })).toHaveCount(0);
      await expect(page.getByRole("button", { name: b.submit, exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: a.submit, exact: true })).toHaveCount(0);
      expect(requests).toHaveLength(0);
    });

    test(`CA-8: tras una falla, la pregunta repuesta y editada sigue en la caja al cambiar a ${to}`, async ({
      page,
    }) => {
      const { requests } = await mockAsk(page, (route) => fulfillError(route, 503, "unavailable"));
      await page.goto(`/${from}`);
      await submitQuestion(page, from);
      await expect(page.getByTestId("ask-error")).toBeVisible();

      const edited = `${QUESTION} (editada)`;
      await page.getByRole("textbox", { name: a.box }).fill(edited);

      await switchTo(page, from, to);

      const box = page.getByRole("textbox", { name: b.box });
      await expect(box).toHaveValue(edited);
      await expect(box).toHaveAttribute("placeholder", sb.placeholder);
      await expect(page.getByRole("button", { name: b.submit, exact: true })).toBeEnabled();
      await expect(page.getByRole("textbox", { name: a.box })).toHaveCount(0);
      expect(requests).toHaveLength(1);
    });

    test(`CA-9: un ejemplo guardado en pantalla queda en ${from} y su nota pasa a ${to}`, async ({
      page,
    }) => {
      const { requests } = await mockAsk(page, (route) =>
        fulfillSse(route, answerBody(sampleSources, ["no debería pedirse"])),
      );
      const examples = await mockExamples(page, from, ALL_SAVED);
      await mockExamples(page, to, ALL_SAVED);
      await page.goto(`/${from}`);
      await expect.poll(examples.count).toBeGreaterThan(0);

      await page.getByRole("button", { name: sa.questions[0], exact: true }).click();
      await expect(page.getByTestId("saved-note")).toHaveText(sa.note);
      const answer = page.getByTestId("answer");
      await expect(answer).toContainText("items = [1]");
      const answerBefore = await answer.innerText();

      await switchTo(page, from, to);

      await expect(page.getByTestId("saved-note")).toHaveText(sb.note);
      await expect(page.getByRole("heading", { level: 2, name: sa.questions[0] })).toBeVisible();
      expect(await answer.innerText()).toBe(answerBefore);
      await expect(page.getByRole("textbox", { name: b.box })).toBeEnabled();
      expect(requests).toHaveLength(0);
    });

    test(`CA-10: tras cambiar a ${to}, un ejemplo de ${to} muestra su respuesta guardada sin POST`, async ({
      page,
    }) => {
      const { requests } = await mockAsk(page, (route) =>
        fulfillSse(route, answerBody(sampleSources, ["no debería pedirse"])),
      );
      await mockExamples(page, from, NO_ANSWERS);
      await mockExamples(page, to, ALL_SAVED);
      await page.goto(`/${from}`);

      await switchTo(page, from, to);

      const example = page.getByTestId("examples").getByRole("button", {
        name: sb.questions[1],
        exact: true,
      });
      await expect(example).toBeVisible();
      await example.click();

      await expect(page.getByTestId("saved-note")).toHaveText(sb.note);
      await expect(page.getByRole("heading", { level: 2, name: sb.questions[1] })).toBeVisible();
      await expect(page.getByTestId("answer")).toContainText("items = [1]");
      expect(requests).toHaveLength(0);
    });
  });

  test.describe(`límite de preguntas, de ${from} a ${to}`, () => {
    test.use({ locale: from === "es" ? "es-ES" : "en-US", timezoneId: "UTC" });

    test(`CA-7: la cuenta del límite pasa a ${to} y sigue avanzando`, async ({ page }) => {
      await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
      await mockAsk(page, (route) =>
        fulfillError(route, 429, "rate_limited", {
          "Access-Control-Expose-Headers": "Retry-After",
          "Retry-After": "18750",
        }),
      );
      await page.goto(`/${from}`);
      await submitQuestion(page, from);

      const countdown = page.getByTestId("rate-limit-countdown");
      await expect(countdown).toHaveText(sa.resets("5 h 12 min"));

      await page.clock.runFor(60_000);
      await expect(countdown).toHaveText(sa.resets("5 h 11 min"));

      await switchTo(page, from, to);

      // No volvió a 12: sigue por donde iba.
      await expect(countdown).toHaveText(sb.resets("5 h 11 min"));
      await expect(page.getByTestId("rate-limit-minutes")).toHaveAttribute("data-value", "11");
      await expect(page.getByRole("textbox", { name: b.box })).toBeDisabled();
      await expect(page.getByRole("textbox", { name: b.box })).toHaveValue(QUESTION);

      await page.clock.runFor(60_000);
      await expect(countdown).toHaveText(sb.resets("5 h 10 min"));
      await expect(page.getByTestId("rate-limit-minutes")).toHaveAttribute("data-value", "10");
    });
  });
}
