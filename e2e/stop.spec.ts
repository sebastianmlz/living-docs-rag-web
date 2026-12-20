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

// T3: lo que se puede hacer después de detener.

test("CA-4: una respuesta detenida con texto muestra las 4 fuentes, ninguna como no citada, y las citas funcionan", async ({
  page,
}) => {
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  await send(page, es);
  await stream.push(answerBody(sampleSources, citedDeltas, false));
  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Las dependencias se declaran con");
  await stopButton(page, es).click();
  await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);

  const sources = page.getByTestId("sources");
  await expect(sources.getByRole("listitem")).toHaveCount(4);
  await expect(sources.locator("[data-cited]")).toHaveCount(0);
  for (const id of [1, 2, 3, 4]) {
    await expect(page.getByTestId(`source-${id}`).getByRole("link")).toHaveAccessibleDescription("");
  }

  const cite = answer.getByRole("button", { name: "Fuente 1: Optional parameters" }).first();
  await cite.click();
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("source-1")).toHaveAttribute("data-marked", "true");
});

// Una respuesta con `done` ya recibido, escribiéndose con el reloj en pausa. Se detiene a mano.
async function expectCompletedOnStop(page: Page, stream: Awaited<ReturnType<typeof streamAskByHand>>) {
  const answer = page.getByTestId("answer");
  const complete = await watchForText(page, "Respuesta completa");

  // En pausa ya se ve el final: el resto aparece de una vez.
  await expect(answer).toContainText("Final");
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);

  await page.clock.resume();
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("search-time")).toBeVisible();
  await expect.poll(complete.seen).toBe(true);
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
  const box = page.getByRole("textbox", { name: es.box });
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
  await expect.poll(async () => (await storedHistory(page)).map((e) => e.question)).toEqual([QUESTION]);

  // La pregunta siguiente se envía como cualquier otra.
  await send(page, es, OTHER);
  await expect.poll(() => stream.count()).toBe(2);
  await stream.push(answerBody(sampleSources, ["Respuesta nueva [1]."]));
  await expect(answer).toContainText("Respuesta nueva");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(askButton(page, es)).toBeVisible();
  await expect.poll(async () => (await storedHistory(page)).map((e) => e.question)).toEqual([OTHER, QUESTION]);
}

test.describe("con movimiento (T3)", () => {
  test.use({ reducedMotion: "no-preference" });

  const T0 = new Date("2026-12-15T09:00:00Z");
  const withDone = sse([
    ["sources", sampleSources],
    ...longDeltas.map((text): [string, unknown] => ["delta", { text }]),
    ["done", DONE],
  ]);

  test("CA-5: con `done` recibido y la respuesta a medio escribir, detener la completa de una vez", async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.clock.install({ time: T0 });
    await page.clock.pauseAt(new Date(T0.getTime() + 1_000));
    await page.goto("/es");

    await send(page, es);
    await stream.push(withDone);
    const answer = page.getByTestId("answer");
    await expect
      .poll(async () => {
        await page.clock.runFor(200);
        return (await answer.innerText()).length;
      })
      .toBeGreaterThan(0);
    expect(await answer.innerText()).not.toContain("Final");
    await stopButton(page, es).click();

    await expectCompletedOnStop(page, stream);
  });

  test("CA-5: aunque todavía no se vea ni la primera palabra, nunca aparece la marca", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.clock.install({ time: T0 });
    await page.goto("/es");

    // Una primera respuesta completa, para que Markdown ya esté cargado.
    await send(page, es, "Primera pregunta");
    await stream.push(answerBody(sampleSources, ["Primera respuesta [1]."]));
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("answer")).toContainText("Primera respuesta");

    await page.clock.pauseAt(new Date(T0.getTime() + 3_600_000));
    await send(page, es);
    await expect.poll(() => stream.count()).toBe(2);
    await stream.push(withDone);
    await expect(page.getByTestId("answer")).toHaveText("");
    // Se vigila desde antes del clic: la marca no puede verse ni un instante.
    const marca = await watchForText(page, es.stopped);
    await stopButton(page, es).click();

    const answer = page.getByTestId("answer");
    const complete = await watchForText(page, "Respuesta completa");
    await expect(answer).toContainText("Final");
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);

    await page.clock.resume();
    await expect(answer).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expect.poll(complete.seen).toBe(true);
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    const box = page.getByRole("textbox", { name: es.box });
    await expect(box).toHaveValue("");
    await expect(box).toBeFocused();
    await expect
      .poll(async () => (await storedHistory(page)).map((e) => e.question))
      .toEqual([QUESTION, "Primera pregunta"]);

    await send(page, es, OTHER);
    await expect.poll(() => stream.count()).toBe(3);
    await stream.push(answerBody(sampleSources, ["Respuesta nueva [1]."]));
    await expect(answer).toContainText("Respuesta nueva");
    await expect(answer).toHaveAttribute("aria-busy", "false");
    await expect(askButton(page, es)).toBeVisible();
    expect(await marca.seen()).toBe(false);
  });
});

// La caja, tras detener: habilitada, con el foco y la pregunta seleccionada entera.
async function expectQuestionSelected(page: Page, t: Texts, question: string) {
  const box = page.getByRole("textbox", { name: t.box });
  await expect(box).toBeEnabled();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(question);
  const selection = await box.evaluate((el: HTMLTextAreaElement) => ({
    start: el.selectionStart,
    end: el.selectionEnd,
    length: el.value.length,
  }));
  expect(selection).toEqual({ start: 0, end: question.length, length: question.length });
  return box;
}

for (const t of languages) {
  test(`CA-7: en /${t.lang} sin texto, la pregunta vuelve a la caja seleccionada y escribir la reemplaza`, async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    await send(page, t);
    await expect(page.getByTestId("ask-status")).toContainText(t.searching);
    await stopButton(page, t).click();
    await expect(page.getByTestId("stopped-note")).toHaveText(t.stopped);

    const box = await expectQuestionSelected(page, t, QUESTION);
    await page.keyboard.type("Otra cosa");
    await expect(box).toHaveValue("Otra cosa");
    expect(await stream.count()).toBe(1);
  });

  test(`CA-7: en /${t.lang} con texto, Enter vuelve a enviar la pregunta`, async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    await send(page, t);
    await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
    await expect(page.getByTestId("answer")).toContainText("Texto parcial");
    await stopButton(page, t).click();
    await expect(page.getByTestId("stopped-note")).toHaveText(t.stopped);

    await expectQuestionSelected(page, t, QUESTION);
    await page.keyboard.press("Enter");

    await expect.poll(() => stream.count()).toBe(2);
    // Las dos peticiones llevan la misma pregunta.
    expect(await stream.bodyAt(0)).toEqual({ question: QUESTION });
    expect(await stream.bodyAt(1)).toEqual({ question: QUESTION });
    await expect(stopButton(page, t)).toBeVisible();
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await stream.push(answerBody(sampleSources, ["Respuesta nueva [1]."]));
    await expect(page.getByTestId("answer")).toContainText("Respuesta nueva");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  });
}

test("CA-7 y CA-9: tras detener, el historial se puede abrir y una entrada elegida no recibe nada tardío", async ({
  page,
}) => {
  const entries = [sampleEntry(1), sampleEntry(2)];
  await seedHistory(page, entries);
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  await send(page, es);
  await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await stopButton(page, es).click();
  await expect(page.getByTestId("stopped-note")).toBeVisible();

  await page.getByRole("banner").getByRole("button", { name: "Historial" }).click();
  const panel = page.getByRole("dialog", { name: "Historial" });
  const items = panel.getByTestId("history-entry");
  await expect(items).toHaveCount(2);
  for (const entry of entries) {
    await expect(items.getByRole("button", { name: entry.question, exact: true })).toBeEnabled();
  }
  await items.getByRole("button", { name: entries[1].question, exact: true }).click();

  await expect(panel).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: entries[1].question })).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText("Texto de la respuesta 2");
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);

  const late = await watchForText(page, "TEXTO-TARDIO");
  await stream.pushTo(0, sse([["delta", { text: "TEXTO-TARDIO [1]." }], ["done", DONE]]));
  await page.waitForTimeout(500);

  expect(await late.seen()).toBe(false);
  await expect(page.getByRole("heading", { level: 2, name: entries[1].question })).toBeVisible();
  await expect(page.getByTestId("answer")).toContainText("Texto de la respuesta 2");
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: es.box })).toHaveValue(QUESTION);
  expect(await storedHistory(page)).toEqual(entries);
});

for (const [from, to, group, button] of [
  [languages[0], languages[1], "Idioma", "English"],
  [languages[1], languages[0], "Language", "Español"],
] as const) {
  test(`CA-11: la marca se anuncia y pasa de ${from.lang} a ${to.lang} sin tocar la pregunta ni el texto`, async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${from.lang}`);

    await send(page, from);
    await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
    await expect(page.getByTestId("answer")).toContainText("Texto parcial");
    await stopButton(page, from).click();

    await expect(page.getByRole("status").filter({ hasText: from.stopped })).toHaveCount(1);
    await expect(page.getByTestId("stopped-note")).toHaveText(from.stopped);
    const textBefore = await page.getByTestId("answer").innerText();

    await page.getByRole("group", { name: group }).getByRole("button", { name: button }).click();

    await expect(page.getByTestId("stopped-note")).toHaveText(to.stopped);
    await expect(page.getByRole("status").filter({ hasText: to.stopped })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: QUESTION })).toBeVisible();
    expect(await page.getByTestId("answer").innerText()).toBe(textBefore);
    const box = page.getByRole("textbox", { name: to.box });
    await expect(box).toBeEnabled();
    await expect(box).toHaveValue(QUESTION);
    await expect(askButton(page, to)).toBeVisible();
  });
}

// T4: Escape, y que un gesto repetido no haga dos cosas.

const themeButton = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: /^(Cambiar a modo|Switch to .* mode)/ });

for (const t of languages) {
  test(`CA-6: en /${t.lang} Escape buscando detiene igual que el botón`, async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    await send(page, t);
    await expect(page.getByTestId("ask-status")).toContainText(t.searching);
    await page.keyboard.press("Escape");

    await expectStoppedEmpty(page, t);
    expect(await stream.aborted(0)).toBe(true);
    await expectQuestionSelected(page, t, QUESTION);
  });

  test(`CA-6: en /${t.lang} Escape con texto y el foco en el botón de tema detiene`, async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto(`/${t.lang}`);

    await send(page, t);
    await stream.push(sse([["sources", sampleSources], ["delta", { text: "Texto parcial " }]]));
    await expect(page.getByTestId("answer")).toContainText("Texto parcial");
    await themeButton(page).focus();
    await expect(themeButton(page)).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(page.getByTestId("stopped-note")).toHaveText(t.stopped);
    await expect(page.getByTestId("answer")).toContainText("Texto parcial");
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("search-time")).toHaveCount(0);
    await expect(askButton(page, t)).toBeVisible();
    expect(await stream.aborted(0)).toBe(true);
    await expectQuestionSelected(page, t, QUESTION);
  });
}

test("CA-6: con el panel del historial abierto, Escape solo lo cierra y la respuesta sigue", async ({
  page,
}) => {
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  await send(page, es);
  await stream.push(sse([["sources", sampleSources], ["delta", { text: "Primer texto " }]]));
  await expect(page.getByTestId("answer")).toContainText("Primer texto");

  await page.getByRole("banner").getByRole("button", { name: "Historial" }).click();
  const panel = page.getByRole("dialog", { name: "Historial" });
  await expect(panel).toBeVisible();

  // Escape apretado: el primero cierra el panel, las repeticiones no cuentan.
  await page.keyboard.down("Escape");
  await page.keyboard.down("Escape");
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await expect(panel).toBeHidden();
  await page.waitForTimeout(300);

  await expect(page.getByTestId("stopped-note")).toHaveCount(0);
  await expect(stopButton(page, es)).toBeVisible();
  expect(await stream.aborted(0)).toBe(false);

  await stream.push(sse([["delta", { text: "segundo texto" }]]));
  await expect(page.getByTestId("answer")).toContainText("segundo texto");
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);

  // Con el panel ya cerrado, el siguiente Escape sí detiene.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);
  await expect(page.getByTestId("answer")).toContainText("segundo texto");
  expect(await stream.aborted(0)).toBe(true);
});

test("CA-6: Escape sin respuesta en curso no cambia nada", async ({ page }) => {
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  // En la portada.
  const box = page.getByRole("textbox", { name: es.box });
  await box.fill("Algo a medio escribir");
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("Algo a medio escribir");
  await expect(page.getByTestId("stopped-note")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
  expect(await stream.count()).toBe(0);

  // Con una respuesta completa.
  await send(page, es);
  await stream.push(answerBody(sampleSources, ["Usa Depends [1]."]));
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("search-time")).toBeVisible();
  const before = await answer.innerText();

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  await expect(page.getByTestId("stopped-note")).toHaveCount(0);
  await expect(page.getByTestId("search-time")).toBeVisible();
  await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
  expect(await answer.innerText()).toBe(before);
  await expect(askButton(page, es)).toBeVisible();
});

test.describe("CA-10: un gesto repetido no hace dos cosas", () => {
  // Con 1280px o más la caja se corre al enviar desde la portada: el segundo clic caería fuera del botón.
  test.use({ viewport: { width: 1024, height: 768 } });

  // Centro de un botón, en coordenadas de la página.
  async function centerOf(button: ReturnType<typeof stopButton>) {
    const rect = (await button.boundingBox())!;
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }

  // Si el elemento que hay en ese punto está dentro del botón (o es el botón).
  function isAt(button: ReturnType<typeof stopButton>, point: { x: number; y: number }) {
    return button.evaluate(
      (el, p) => el.contains(document.elementFromPoint(p.x, p.y)),
      point,
    );
  }

  test("doble clic en Preguntar envía una sola vez y no detiene", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    const box = page.getByRole("textbox", { name: es.box });
    await box.evaluate(async (el) => {
      while (!Object.keys(el).some((key) => key.startsWith("__reactProps"))) {
        await new Promise<void>((resolve) => setTimeout(resolve, 20));
      }
    });
    await box.fill(QUESTION);

    const ask = askButton(page, es);
    const point = await centerOf(ask);
    await ask.click();
    await expect(stopButton(page, es)).toBeVisible();
    expect(await isAt(stopButton(page, es), point)).toBe(true);

    await page.mouse.move(point.x, point.y);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await page.waitForTimeout(300);

    expect(await stream.count()).toBe(1);
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await expect(stopButton(page, es)).toBeVisible();
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);
    expect(await stream.aborted(0)).toBe(false);
  });

  test("Enter apretado en la caja envía una sola vez y no detiene", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    const box = page.getByRole("textbox", { name: es.box });
    await box.evaluate(async (el) => {
      while (!Object.keys(el).some((key) => key.startsWith("__reactProps"))) {
        await new Promise<void>((resolve) => setTimeout(resolve, 20));
      }
    });
    await box.fill(QUESTION);

    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await page.waitForTimeout(300);

    expect(await stream.count()).toBe(1);
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await expect(stopButton(page, es)).toBeVisible();
    expect(await stream.aborted(0)).toBe(false);
  });

  test("doble clic en Detener detiene y no vuelve a enviar", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    await send(page, es);
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);

    const stop = stopButton(page, es);
    const point = await centerOf(stop);
    await stop.click();
    await expect(askButton(page, es)).toBeVisible();
    expect(await isAt(askButton(page, es), point)).toBe(true);

    await page.mouse.move(point.x, point.y);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await page.waitForTimeout(300);

    expect(await stream.count()).toBe(1);
    await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);
    await expect(askButton(page, es)).toBeVisible();
    await expect(stopButton(page, es)).toHaveCount(0);
    expect(await stream.aborted(0)).toBe(true);
  });

  test("Enter apretado sobre Detener detiene y no vuelve a enviar", async ({ page }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    await send(page, es);
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);
    await page.keyboard.press("Tab");
    await expect(stopButton(page, es)).toBeFocused();

    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await page.waitForTimeout(300);

    expect(await stream.count()).toBe(1);
    await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);
    await expect(askButton(page, es)).toBeVisible();
    expect(await stream.aborted(0)).toBe(true);
  });
});

// T5: arreglos de la auditoría de la rama.

test.describe("CA-1 y CA-5: con `done` recibido y el Markdown sin cargar", () => {
  // La primera respuesta de la página, entera pero sin poder mostrarse todavía.
  async function startHeld(page: Page) {
    const markdown = await holdMarkdown(page);
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    const marca = await watchForText(page, es.stopped);
    const complete = await watchForText(page, "Respuesta completa");

    await send(page, es);
    await stream.push(answerBody(sampleSources, citedDeltas));
    await expect.poll(markdown.held).toBeGreaterThan(0);
    // Tiempo de sobra para que el texto termine de contarse como revelado.
    await page.waitForTimeout(1_500);
    await expect(page.getByTestId("answer")).toHaveText("");
    return { markdown, marca, complete };
  }

  // Lo que se ve cuando la respuesta ya terminó y el texto se muestra entero.
  async function expectFinished(page: Page) {
    const answer = page.getByTestId("answer");
    await expect(answer).toContainText("Las dependencias se declaran con");
    await expect(answer).toContainText("items = [1]");
    await expect(answer).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("sources").getByRole("listitem")).toHaveCount(4);
    await expect(page.getByTestId("search-time")).toBeVisible();
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);
    await expect(askButton(page, es)).toBeVisible();
    await expect(stopButton(page, es)).toHaveCount(0);
    const box = page.getByRole("textbox", { name: es.box });
    await expect(box).toHaveValue("");
    await expect(box).toBeFocused();
    await expect
      .poll(async () => (await storedHistory(page)).map((e) => e.question))
      .toEqual([QUESTION]);
  }

  test("CA-1: sigue en curso (se ve Detener, sin Respuesta completa) y al cargar termina sola", async ({
    page,
  }) => {
    const { markdown, marca, complete } = await startHeld(page);

    await expect(stopButton(page, es)).toBeVisible();
    await expect(askButton(page, es)).toHaveCount(0);
    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "true");
    await expect(page.getByTestId("sources")).toHaveCount(0);
    await expect(page.getByTestId("search-time")).toHaveCount(0);
    expect(await complete.seen()).toBe(false);

    markdown.release();
    await expectFinished(page);
    await expect.poll(complete.seen).toBe(true);
    expect(await marca.seen()).toBe(false);
  });

  test("CA-5: si se detiene en ese momento termina como completa, sin la marca, y al cargar se ve el texto entero", async ({
    page,
  }) => {
    const { markdown, marca, complete } = await startHeld(page);

    await stopButton(page, es).click();
    await expect(page.getByTestId("stopped-note")).toHaveCount(0);
    await expect(askButton(page, es)).toBeVisible();
    await expect(stopButton(page, es)).toHaveCount(0);
    await expect(page.getByTestId("ask-error")).toHaveCount(0);

    markdown.release();
    await expectFinished(page);
    await expect.poll(complete.seen).toBe(true);
    expect(await marca.seen()).toBe(false);
  });
});

test.describe("CA-10: doble clic en Detener, a 1024×768", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("la caja conserva el foco y la pregunta seleccionada entera, y escribir la reemplaza", async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    await send(page, es);
    await expect(page.getByTestId("ask-status")).toContainText(es.searching);

    const stop = stopButton(page, es);
    const rect = (await stop.boundingBox())!;
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await stop.click();
    await expect(askButton(page, es)).toBeVisible();
    expect(
      await askButton(page, es).evaluate(
        (el, p) => el.contains(document.elementFromPoint(p.x, p.y)),
        point,
      ),
    ).toBe(true);

    await page.mouse.move(point.x, point.y);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await page.waitForTimeout(300);

    expect(await stream.count()).toBe(1);
    await expect(page.getByTestId("stopped-note")).toHaveText(es.stopped);
    const box = await expectQuestionSelected(page, es, QUESTION);
    await page.keyboard.type("Otra cosa");
    await expect(box).toHaveValue("Otra cosa");
  });
});
