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
import { holdHealth, mockHealth, type HealthReply } from "./support/health";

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

const apiVersion = (page: Page) => page.getByRole("contentinfo").getByTestId("api-version");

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

test("CA-1: la carga y la versión del pie salen de un solo GET /health", async ({ page }) => {
  const health = await holdHealth(page);
  await gotoPaused(page, "/es");
  await health.requested;
  await page.clock.runFor(2_000);
  await expect(page.getByTestId("wake-notice")).toBeVisible();

  await health.release("ok");

  await expect(apiVersion(page)).toHaveText("API: 6e6ba69");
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
    .getByRole("navigation", { name: "Idioma" })
    .getByRole("link", { name: "English" })
    .click();

  const notice = page.getByTestId("wake-notice").filter({ visible: true });
  await expect(notice).toHaveText(en.notice);
  await expect(announced(page, en.waking)).toHaveText(en.notice);
  expect(health.count()).toBe(1);

  await health.release("ok");
  await expect(notice).toHaveCount(0);
  await expect(apiVersion(page)).toHaveText("API: 6e6ba69");
  expect(health.count()).toBe(1);
});

test("CA-2: si /health responde antes de 2 s el aviso nunca aparece", async ({ page }) => {
  await mockHealth(page, "ok");
  await gotoPaused(page, "/es");
  await expect(apiVersion(page)).toHaveText("API: 6e6ba69");
  const watch = await watchForText(page, "Preparando el buscador");

  await page.clock.runFor(3_000);

  await expect(page.getByTestId("wake-notice")).toHaveCount(0);
  expect(await watch.seen()).toBe(false);
});

const replies: { reply: HealthReply; footer: string }[] = [
  { reply: "ok", footer: "API: 6e6ba69" },
  { reply: "503", footer: "API: no disponible" },
  { reply: "abort", footer: "API: no disponible" },
  { reply: "invalid", footer: "API: no disponible" },
];

for (const { reply, footer } of replies) {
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
    await expect(apiVersion(page)).toHaveText(footer);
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
