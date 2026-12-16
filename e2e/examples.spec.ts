import { expect, test, type Locator, type Page } from "@playwright/test";

import { deferred, fulfillSse, happyBody, mockAsk } from "./support/ask";
import { composerTop } from "./support/composer";
import { holdHealth, mockHealth } from "./support/health";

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

  test(`CA-6: en /${t.lang} un clic en un ejemplo envía esa pregunta una sola vez`, async ({
    page,
  }) => {
    await mockHealth(page);
    const { requests } = await answering(page);
    await page.goto(`/${t.lang}`);

    await page.getByRole("button", { name: t.questions[1] }).click();

    await expectSent(page, t, requests, t.questions[1]);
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

test("CA-6: un ejemplo se activa con el teclado y el foco no se pierde", async ({ page }) => {
  await mockHealth(page);
  const hold = deferred();
  const { requests } = await mockAsk(page, async (route) => {
    await hold.promise;
    await fulfillSse(route, happyBody);
  });
  await page.goto("/es");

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

test("CA-6: con texto en la caja se envía el ejemplo y la caja queda vacía", async ({ page }) => {
  await mockHealth(page);
  const { requests } = await answering(page);
  await page.goto("/es");

  await page.getByRole("textbox", { name: es.box }).fill("borrador");
  await page.getByRole("button", { name: es.questions[2] }).click();

  await expectSent(page, es, requests, es.questions[2]);
});

for (const t of languages) {
  test(`CA-5: en /${t.lang} a 360x640 las tres preguntas se ven enteras sobre la caja al cargar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await mockHealth(page);
    await page.goto(`/${t.lang}`);
    await expect(page.getByRole("contentinfo").getByTestId("api-version")).toHaveText("API: 6e6ba69");
    await page.evaluate(() => document.fonts.ready);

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
