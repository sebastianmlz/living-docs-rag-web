import { expect, test, type Page } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  DONE,
  fulfillSse,
  happyBody,
  holdMarkdown,
  longDeltas,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";
import { holdExamples, NO_ANSWERS, QUESTIONS, type Answers } from "./support/examples";
import { holdHealth, mockHealth } from "./support/health";
import { sampleEntry, seedHistory, storedHistory } from "./support/history";

test.use({ reducedMotion: "reduce" });

const QUESTION = "¿Qué es Depends?";
const OTHER = "¿Y qué son los routers?";

const languages = [
  {
    lang: "es",
    box: "Tu pregunta",
    ask: "Preguntar",
    stop: "Detener",
    stopped: "Respuesta detenida",
    searching: "Buscando en la documentación…",
    generating: "Generando respuesta…",
  },
  {
    lang: "en",
    box: "Your question",
    ask: "Ask",
    stop: "Stop",
    stopped: "Answer stopped",
    searching: "Searching the docs…",
    generating: "Generating answer…",
  },
] as const;

type Texts = (typeof languages)[number];
const [es] = languages;

test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

const stopButton = (page: Page, t: Texts) => page.getByRole("button", { name: t.stop, exact: true });
const askButton = (page: Page, t: Texts) => page.getByRole("button", { name: t.ask, exact: true });

// Envía con Enter desde la caja. Espera a que React haya tomado la página: antes, Enter no hace nada.
async function send(page: Page, t: Texts, question = QUESTION) {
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

// Lo que queda al detener una respuesta sin texto: la pregunta como título y la marca, nada más.
async function expectStoppedEmpty(page: Page, t: Texts, question = QUESTION) {
  await expect(page.getByRole("heading", { level: 2, name: question })).toBeVisible();
  await expect(page.getByTestId("stopped-note")).toHaveText(t.stopped);
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("ask-status")).toHaveCount(0);
  await expect(page.getByTestId("sources")).toHaveCount(0);
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
  await expect(page.getByTestId("search-time")).toHaveCount(0);
  await expect(askButton(page, t)).toBeVisible();
  await expect(stopButton(page, t)).toHaveCount(0);
}

for (const t of languages) {
  test(`CA-1: en /${t.lang} "${t.stop}" ocupa el lugar de "${t.ask}" y se llega con Tab`, async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    await send(page, t);

    await expect(stopButton(page, t)).toBeVisible();
    await expect(stopButton(page, t)).toBeEnabled();
    await expect(askButton(page, t)).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(stopButton(page, t)).toBeFocused();

    // Termina: vuelve "Preguntar".
    await stream.push(answerBody(sampleSources, ["Usa Depends [1]."]));
    await expect(page.getByTestId("answer")).toContainText("Usa Depends");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await expect(askButton(page, t)).toBeVisible();
    await expect(stopButton(page, t)).toHaveCount(0);

    // Falla: también vuelve "Preguntar".
    await send(page, t, OTHER);
    await expect(stopButton(page, t)).toBeVisible();
    await expect(askButton(page, t)).toHaveCount(0);
    await stream.push(sse([["error", { code: "unavailable", message: "x" }]]));
    await expect(page.getByTestId("ask-error")).toBeVisible();
    await expect(askButton(page, t)).toBeVisible();
    await expect(stopButton(page, t)).toHaveCount(0);
  });
}

test.describe("CA-2: sin texto en pantalla", () => {
  test('en "Preparando el buscador…" detener deja la pregunta y la marca', async ({ page }) => {
    // El `/health` que no responde: a los 2 s pasa a "Preparando el buscador…".
    await holdHealth(page);
    const stream = await streamAskByHand(page);
    await page.goto("/es");

    await send(page, es);
    await expect(page.getByTestId("ask-status")).toContainText("Preparando el buscador…", {
      timeout: 10_000,
    });
    await stopButton(page, es).click();

    await expectStoppedEmpty(page, es);
    expect(await stream.aborted(0)).toBe(true);
  });

  for (const t of languages) {
    test(`buscando, en /${t.lang}`, async ({ page }) => {
      const stream = await streamAskByHand(page);
      await page.goto(`/${t.lang}`);

      await send(page, t);
      await expect(page.getByTestId("ask-status")).toContainText(t.searching);
      await stopButton(page, t).click();

      await expectStoppedEmpty(page, t);
      expect(await stream.aborted(0)).toBe(true);
    });
  }

  test("generando, con `sources` recibido", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");

    await send(page, es);
    await stream.push(sse([["sources", sampleSources]]));
    await expect(page.getByTestId("ask-status")).toContainText(es.generating);
    await stopButton(page, es).click();

    await expectStoppedEmpty(page, es);
    expect(await stream.aborted(0)).toBe(true);
  });

  test('con `sources` y un delta retenido ("No enc"), no aparece ni ese texto', async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");

    await send(page, es);
    await stream.push(sse([["sources", sampleSources], ["delta", { text: "No enc" }]]));
    await expect(page.getByTestId("ask-status")).toContainText(es.generating);
    await stopButton(page, es).click();

    await expectStoppedEmpty(page, es);
    await expect(page.getByTestId("answer")).not.toContainText("No enc");
  });
});

test("CA-2: con el Markdown sin cargar, detener no deja ver texto ni fuentes, ni antes ni después de cargar", async ({
  page,
}) => {
  const markdown = await holdMarkdown(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  await send(page, es);
  await stream.push(answerBody(sampleSources, citedDeltas, false));
  await expect.poll(markdown.held).toBeGreaterThan(0);
  // Tiempo de sobra para que el texto termine de contarse como revelado.
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId("answer")).toHaveText("");
  await stopButton(page, es).click();

  await expectStoppedEmpty(page, es);

  markdown.release();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  await expectStoppedEmpty(page, es);
});

// Una respuesta guardada para el primer ejemplo, distinta de lo que devolvería la API.
const SAVED = {
  savedAt: "2026-12-17",
  sources: sampleSources,
  text: "Respuesta guardada del ejemplo [1].",
  done: { retrieval_ms: 712, llm_called: true, model: "m" },
};
const WITH_ANSWERS: Answers = [SAVED, SAVED, SAVED];

// Hace clic en el primer ejemplo con el archivo sostenido y detiene.
async function stopWhileWaitingExamples(page: Page, answers: Answers) {
  const examples = await holdExamples(page, "es", answers);
  await page.goto("/es");
  // El archivo se pide al hidratar: con el pedido hecho, el clic ya tiene quien lo atienda.
  await expect.poll(examples.count).toBeGreaterThan(0);
  const question = QUESTIONS.es[0];
  await page.getByRole("button", { name: question }).click();
  await expect(page.getByTestId("ask-status")).toContainText(es.searching);
  return { examples, question };
}

// Libera el archivo y espera a que la página lo haya recibido, más un margen.
async function releaseAndSettle(page: Page, release: () => void) {
  const received = page.waitForResponse("**/examples/es.json");
  release();
  await received;
  await page.waitForTimeout(300);
}

for (const [name, answers] of [
  ["con respuestas guardadas", WITH_ANSWERS],
  ["sin respuestas guardadas", NO_ANSWERS],
] as const) {
  test(`CA-2: detener mientras espera el archivo de ejemplos (${name}) no muestra la guardada ni llama a /ask`, async ({
    page,
  }) => {
    const { requests } = await mockAsk(page, (route) => fulfillSse(route, happyBody));
    const { examples, question } = await stopWhileWaitingExamples(page, answers);

    await stopButton(page, es).click();
    await expectStoppedEmpty(page, es, question);

    await releaseAndSettle(page, examples.release);

    expect(requests).toEqual([]);
    await expect(page.getByTestId("saved-note")).toHaveCount(0);
    await expectStoppedEmpty(page, es, question);
  });

  test(`CA-9: la pregunta de después no se ve afectada por el ejemplo detenido (${name})`, async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    const { examples, question } = await stopWhileWaitingExamples(page, answers);

    await stopButton(page, es).click();
    await expect(page.getByTestId("stopped-note")).toBeVisible();
    await send(page, es, OTHER);
    await expect(page.getByRole("heading", { level: 2, name: OTHER })).toBeVisible();
    await expect.poll(() => stream.count()).toBe(1);

    await releaseAndSettle(page, examples.release);

    await expect(page.getByRole("heading", { level: 2, name: OTHER })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: question })).toHaveCount(0);
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);
    await expect(page.getByTestId("saved-note")).toHaveCount(0);
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    expect(await stream.count()).toBe(1);

    await stream.push(answerBody(sampleSources, ["Respuesta nueva [1]."]));
    await expect(page.getByTestId("answer")).toContainText("Respuesta nueva");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("saved-note")).toHaveCount(0);
    expect(await stream.count()).toBe(1);
  });
}

test.describe("con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-3: al detener queda exactamente el texto que se veía, sin cursor y con la marca", async ({
    page,
  }) => {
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
      ]),
    );

    const answer = page.getByTestId("answer");
    // Avanza el reloj de a poco hasta que haya texto parcial.
    await expect
      .poll(async () => {
        await page.clock.runFor(200);
        return (await answer.innerText()).length;
      })
      .toBeGreaterThan(0);
    await expect(answer).toHaveAttribute("aria-busy", "true");

    const before = await answer.innerText();
    expect(before).not.toContain("Final");
    await stopButton(page, es).click();
    await page.clock.resume();

    await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);
    await expect(answer).toHaveAttribute("aria-busy", "false");
    expect(await answer.innerText()).toBe(before);
    await page.waitForTimeout(500);
    expect(await answer.innerText()).toBe(before);
    await expect(page.getByTestId("search-time")).toHaveCount(0);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
  });
});

test("CA-8: la petición queda cancelada y nada de lo que llega tarde cambia lo detenido ni el historial", async ({
  page,
}) => {
  const seeded = [{ ...sampleEntry(1), question: QUESTION, text: "Respuesta guardada antes." }];
  await seedHistory(page, seeded);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  const complete = await watchForText(page, "Respuesta completa");
  const metric = await watchForText(page, "Búsqueda:");

  await send(page, es);
  await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await stopButton(page, es).click();
  await expect(page.getByTestId("stopped-note")).toBeVisible();
  const before = await page.getByTestId("answer").innerText();

  expect(await stream.aborted(0)).toBe(true);

  await stream.pushTo(0, sse([["delta", { text: "más texto tardío" }], ["done", DONE]]));
  await page.waitForTimeout(500);

  await expect(page.getByTestId("ask-error")).toHaveCount(0);
  await expect(page.getByTestId("search-time")).toHaveCount(0);
  expect(await complete.seen()).toBe(false);
  expect(await metric.seen()).toBe(false);
  expect(await page.getByTestId("answer").innerText()).toBe(before);
  expect(before).not.toContain("tardío");
  expect(await storedHistory(page)).toEqual(seeded);
});

for (const [name, late] of [
  ["con texto y `done` tardíos", "push"],
  ["con una falla tardía", "fail"],
] as const) {
  test(`CA-9: detenida con texto y preguntando otra cosa, ${name} no aparecen en la nueva`, async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");

    await send(page, es);
    await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
    await expect(page.getByTestId("answer")).toContainText("Texto parcial");
    await stopButton(page, es).click();
    await expect(page.getByTestId("stopped-note")).toBeVisible();

    await send(page, es, OTHER);
    await expect.poll(() => stream.count()).toBe(2);
    await expect(page.getByRole("heading", { level: 2, name: OTHER })).toBeVisible();
    const oldText = await watchForText(page, "TEXTO-VIEJO");

    if (late === "push") {
      await stream.pushTo(
        0,
        sse([["sources", sampleSources], ["delta", { text: "TEXTO-VIEJO [1]." }], ["done", DONE]]),
      );
    } else {
      await stream.failAt(0);
    }
    await page.waitForTimeout(500);

    expect(await oldText.seen()).toBe(false);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);
    await expect(stopButton(page, es)).toBeVisible();

    // La nueva termina con normalidad y se guarda.
    await stream.push(answerBody(sampleSources, ["Respuesta nueva [1]."]));
    await expect(page.getByTestId("answer")).toContainText("Respuesta nueva");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await expect(askButton(page, es)).toBeVisible();
    await expect.poll(async () => (await storedHistory(page)).map((e) => e.question)).toEqual([OTHER]);
    expect(await oldText.seen()).toBe(false);
  });
}

for (const t of languages) {
  test(`CA-12: en /${t.lang} a 360px "${t.stop}" se ve entero, mide 36px o más y no hay scroll horizontal`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    const textarea = page.getByRole("textbox", { name: t.box });
    await textarea.fill(QUESTION);
    const idleBox = (await textarea.boundingBox())!;

    await textarea.press("Enter");
    await expect(stopButton(page, t)).toBeVisible();
    await expect.poll(() => stream.count()).toBe(1);

    const stop = (await stopButton(page, t).boundingBox())!;
    expect(stop.x).toBeGreaterThanOrEqual(0);
    expect(stop.x + stop.width).toBeLessThanOrEqual(360);
    expect(stop.y).toBeGreaterThanOrEqual(0);
    expect(stop.y + stop.height).toBeLessThanOrEqual(640);
    expect(stop.height).toBeGreaterThanOrEqual(36);

    const scroll = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.clientWidth);

    // La caja no cambia de tamaño al cambiar un botón por el otro.
    const busyBox = (await textarea.boundingBox())!;
    expect(Math.abs(busyBox.width - idleBox.width)).toBeLessThanOrEqual(1);
  });
}
