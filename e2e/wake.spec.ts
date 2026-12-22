import { expect, test, type Page } from "@playwright/test";

import {
  deferred,
  fulfillSse,
  happyBody,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";
import { holdHealth, mockHealth, trackHealth, type HealthReply } from "./support/health";
import { recordNotice } from "./support/notice-record";

test.use({ reducedMotion: "reduce" });

const T0 = new Date("2026-01-15T12:00:00Z").getTime();

const languages = [
  {
    lang: "es",
    label: "Tu pregunta",
    button: "Preguntar",
    notice: "Preparando el buscador… La primera pregunta del día puede tardar hasta un minuto.",
    waking: "Preparando el buscador…",
    searching: "Buscando en la documentación…",
  },
  {
    lang: "en",
    label: "Your question",
    button: "Ask",
    notice: "Getting the search ready… The first question of the day can take up to a minute.",
    waking: "Getting the search ready…",
    searching: "Searching the docs…",
  },
] as const;

const [es, en] = languages;

// Con el reloj pausado, el tiempo de la página solo avanza con `runFor`.
async function gotoPaused(page: Page, path: string) {
  await page.clock.install({ time: T0 });
  await page.clock.pauseAt(T0 + 1_000);
  await page.goto(path);
}

async function ask(page: Page, t: (typeof languages)[number]) {
  await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: t.button }).click();
}

// La región `role="status"` que anuncia la carga.
const announced = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

for (const t of languages) {
  test(`CA-1: en /${t.lang} el aviso de carga aparece recién a los 2 s, encima de la caja`, async ({
    page,
  }) => {
    const health = await holdHealth(page);
    await gotoPaused(page, `/${t.lang}`);
    await health.requested;

    const notice = page.getByTestId("wake-notice");
    const box = page.getByRole("textbox", { name: t.label });
    await expect(box).toBeVisible();
    await expect(notice).toHaveCount(0);

    await page.clock.runFor(1_900);
    await expect(notice).toHaveCount(0);

    await page.clock.runFor(100);
    await expect(notice).toHaveText(t.notice);
    await expect(notice.getByTestId("wake-bar")).toBeVisible();
    await expect(announced(page, t.waking)).toHaveText(t.notice);
    await expect(box).toBeEnabled();
    const noticeBox = (await notice.boundingBox())!;
    const textBox = (await box.boundingBox())!;
    expect(noticeBox.y + noticeBox.height).toBeLessThanOrEqual(textBox.y);
    expect(health.count()).toBe(1);
  });

  test(`CA-4: en /${t.lang} al preguntar durante la carga el estado dice que el buscador se prepara`, async ({
    page,
  }) => {
    const health = await holdHealth(page);
    const hold = deferred();
    await mockAsk(page, async (route) => {
      await hold.promise;
      await fulfillSse(route, happyBody);
    });
    await gotoPaused(page, `/${t.lang}`);
    await health.requested;
    await page.clock.runFor(2_000);
    await expect(page.getByTestId("wake-notice")).toBeVisible();

    await ask(page, t);

    const status = page.getByTestId("ask-status");
    await expect(page.getByTestId("wake-notice")).toHaveCount(0);
    await expect(status).toContainText(t.waking);
    await expect(announced(page, t.waking)).toHaveText(t.waking);

    await page.clock.resume();
    await health.release("ok");
    await expect(status).toContainText(t.searching);
    await expect(status).not.toContainText(t.waking);

    hold.resolve();
    await expect(page.getByTestId("answer")).toContainText("Pydantic");
  });
}

test("CA-1: el aviso de carga aparece y se va con un solo GET /health", async ({ page }) => {
  const health = await holdHealth(page);
  await gotoPaused(page, "/es");
  await health.requested;
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toBeVisible();

  await health.release("ok");

  await expect(page.getByTestId("wake-notice")).toHaveCount(0);
  expect(health.count()).toBe(1);
});

test("CA-1: al cambiar de idioma durante la carga el aviso sigue, sin otro GET /health", async ({
  page,
}) => {
  const health = await holdHealth(page);
  await gotoPaused(page, "/es");
  await health.requested;
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toHaveText(es.notice);

  // Desde acá el tiempo ya no cambia nada, y la navegación no depende del reloj.
  await page.clock.resume();
  await page
    .getByRole("group", { name: "Idioma" })
    .getByRole("button", { name: "English" })
    .click();

  const notice = page.getByTestId("wake-notice");
  await expect(notice).toHaveText(en.notice);
  await expect(announced(page, en.waking)).toHaveText(en.notice);
  expect(health.count()).toBe(1);

  await health.release("ok");
  await expect(notice).toHaveCount(0);
  expect(health.count()).toBe(1);
});

test("CA-2: si /health responde antes de 2 s el aviso nunca aparece", async ({ page }) => {
  await mockHealth(page, "ok");
  const processed = await trackHealth(page);
  await gotoPaused(page, "/es");
  await processed();
  const watch = await watchForText(page, "Preparando el buscador");

  await page.clock.runFor(3_000);

  await expect(page.getByTestId("wake-notice")).toHaveCount(0);
  expect(await watch.seen()).toBe(false);
});

const replies: HealthReply[] = ["ok", "503", "abort", "invalid"];

for (const reply of replies) {
  test(`CA-3: el aviso desaparece cuando /health responde (${reply})`, async ({ page }) => {
    const health = await holdHealth(page);
    await gotoPaused(page, "/es");
    await health.requested;
    await page.clock.runFor(2_000);
    await expect(page.getByTestId("wake-notice")).toBeVisible();

    await page.clock.resume();
    await health.release(reply);

    await expect(page.getByTestId("wake-notice")).toHaveCount(0);
    await expect(announced(page, "Preparando el buscador")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveText(
      /^Proyecto independiente, no afiliado a FastAPI\.\s*Código en GitHub$/,
      { useInnerText: true },
    );
  });
}

test("CA-4: si las fuentes llegan antes que /health el estado sigue como hoy", async ({ page }) => {
  const health = await holdHealth(page);
  const stream = await streamAskByHand(page);
  await gotoPaused(page, "/es");
  await health.requested;
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toBeVisible();
  await ask(page, es);
  const status = page.getByTestId("ask-status");
  await expect(status).toContainText(es.waking);

  await page.clock.resume();
  await stream.push(sse([["sources", sampleSources]]));

  await expect(status).toContainText("Generando respuesta…");
  await expect(status).not.toContainText(es.waking);
  await expect(announced(page, "Generando respuesta…")).toHaveText("Generando respuesta…");
  expect(health.count()).toBe(1);
});

test("CA-4: si llega texto sin fuentes antes que /health se muestra el texto", async ({ page }) => {
  const health = await holdHealth(page);
  const stream = await streamAskByHand(page);
  await gotoPaused(page, "/es");
  await health.requested;
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toBeVisible();
  await ask(page, es);
  await expect(page.getByTestId("ask-status")).toContainText(es.waking);

  await page.clock.resume();
  await stream.push(sse([["delta", { text: "Usa Depends para eso." }]]));

  await expect(page.getByTestId("answer")).toContainText("Usa Depends para eso.");
  await expect(page.getByTestId("ask-status")).toHaveCount(0);
  await expect(page.getByText("Preparando el buscador")).toHaveCount(0);
  expect(health.count()).toBe(1);
});

test("CA-4: al preguntar antes de los 2 s el estado cambia recién cuando empieza la carga", async ({
  page,
}) => {
  const health = await holdHealth(page);
  const hold = deferred();
  await mockAsk(page, async (route) => {
    await hold.promise;
    await fulfillSse(route, happyBody);
  });
  await gotoPaused(page, "/es");
  await health.requested;

  await ask(page, es);

  const status = page.getByTestId("ask-status");
  await expect(status).toContainText(es.searching);

  await page.clock.runFor(1_900);
  await expect(status).toContainText(es.searching);
  await expect(status).not.toContainText(es.waking);

  await page.clock.runFor(100);
  await expect(status).toContainText(es.waking);
  await expect(announced(page, es.waking)).toHaveText(es.waking);
  await expect(page.getByTestId("wake-notice")).toHaveCount(0);
  hold.resolve();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 360, height: 640 },
]) {
  test(`CA-1: a ${viewport.width}x${viewport.height} la caja no se mueve cuando el aviso aparece ni cuando se va`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const health = await holdHealth(page);
    await gotoPaused(page, "/es");
    await health.requested;
    await page.evaluate(() => document.fonts.ready);
    const box = page.getByRole("textbox", { name: es.label });
    await expect(box).toBeInViewport({ ratio: 1 });
    const boxY = async () => (await box.boundingBox())!.y;
    const notice = page.getByTestId("wake-notice");
    await expect(notice).toHaveCount(0);
    const before = await boxY();

    await page.clock.runFor(2_000);
    await expect(notice).toBeVisible();
    await page.clock.resume();
    expect(Math.abs((await boxY()) - before)).toBeLessThanOrEqual(1);
    await expect(notice).toBeInViewport({ ratio: 1 });

    await health.release("ok");
    await expect(notice).toHaveCount(0);
    expect(Math.abs((await boxY()) - before)).toBeLessThanOrEqual(1);
  });
}

// El fundido solo existe sin movimiento reducido.
test.describe("salida del aviso", () => {
  test.use({ reducedMotion: "no-preference" });

  async function submitDuringWake(page: Page) {
    await holdHealth(page);
    const hold = deferred();
    await mockAsk(page, async (route) => {
      await hold.promise;
      await fulfillSse(route, happyBody);
    });
    await page.goto("/es");
    const notice = page.getByTestId("wake-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toHaveCSS("opacity", "1");
    await page.getByRole("textbox", { name: es.label }).fill("¿Qué es Depends?");
    const read = await recordNotice(page);

    await page.getByRole("button", { name: es.button }).click();

    await expect(page.getByTestId("ask-status")).toContainText(es.waking);
    // Margen de sobra para la salida: después no puede quedar ni volver.
    await page.waitForTimeout(800);
    await expect(notice).toHaveCount(0);
    const { sentAt, samples, fades } = await read();
    expect(sentAt).not.toBeNull();
    const after = samples.filter((sample) => sample.at > sentAt!);
    const exitFades = fades.filter((fade) => fade.at > sentAt! && fade.exiting);
    hold.resolve();
    return { after, exitFades };
  }

  test("CA-4: al preguntar durante la carga el aviso se desvanece antes de irse", async ({ page }) => {
    const { after, exitFades } = await submitDuringWake(page);

    // Al salir empieza un fundido de opacidad, en vez de quitarse de golpe.
    expect(exitFades).toHaveLength(1);
    // Solo baja, y una vez que se fue no vuelve.
    const gone = after.findIndex((sample) => sample.opacity === null);
    expect(gone).toBeGreaterThanOrEqual(0);
    const opacities = after.slice(0, gone).map((sample) => sample.opacity!);
    expect(opacities).toEqual([...opacities].sort((a, b) => b - a));
    expect(after.slice(gone).every((sample) => sample.opacity === null)).toBe(true);
  });

  test("CA-4: con movimiento reducido el aviso se va enseguida al preguntar", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { after, exitFades } = await submitDuringWake(page);

    expect(exitFades).toEqual([]);
    // Se va en el mismo cuadro en que aparece la pregunta, y nunca se lo ve a medio desvanecer.
    expect(after.some((sample) => sample.asked)).toBe(true);
    expect(after.filter((sample) => sample.asked && sample.opacity !== null)).toEqual([]);
    expect(after.every((sample) => sample.opacity === null || sample.opacity === 1)).toBe(true);
  });

  test("CA-11: con el aviso ya resuelto, cambiar de idioma no lo hace reaparecer", async ({ page }) => {
    const health = await holdHealth(page);
    await page.goto("/es");
    const notice = page.getByTestId("wake-notice");
    await expect(notice).toHaveText(es.notice);
    const html = page.locator("html");
    const language = (name: string, button: string) =>
      page.getByRole("group", { name }).getByRole("button", { name: button });

    await language("Idioma", "English").click();
    await expect(html).toHaveAttribute("lang", "en");
    await expect(notice).toHaveText(en.notice);
    await health.release("ok");
    await expect(notice).toHaveCount(0);

    const read = await recordNotice(page);
    await language("Language", "Español").click();
    await expect(html).toHaveAttribute("lang", "es");
    await expect(page.getByRole("textbox", { name: es.label })).toBeVisible();
    await page.waitForTimeout(800);

    const { samples } = await read();
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.filter((sample) => sample.opacity !== null)).toEqual([]);
    expect(health.count()).toBe(1);
  });
});
