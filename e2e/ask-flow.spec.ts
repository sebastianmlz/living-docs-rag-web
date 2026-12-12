import { expect, test } from "@playwright/test";

import { deferred, fulfillSse, happyBody, mockAsk } from "./support/ask";

test.use({ reducedMotion: "reduce" });

const languages = [
  {
    lang: "es",
    label: "Tu pregunta",
    button: "Preguntar",
    welcome: "¿Qué quieres saber de FastAPI?",
    compact: "Búsqueda en la documentación de FastAPI",
    logo: "Logo de FastAPI",
  },
  {
    lang: "en",
    label: "Your question",
    button: "Ask",
    welcome: "What do you want to know about FastAPI?",
    compact: "FastAPI docs search",
    logo: "FastAPI logo",
  },
] as const;

for (const t of languages) {
  test(`CA-4: en /${t.lang} la bienvenida se reemplaza por el encabezado compacto y la pregunta`, async ({
    page,
  }) => {
    await mockAsk(page, (route) => fulfillSse(route, happyBody));
    await page.goto(`/${t.lang}`);

    const welcome = page.getByRole("heading", { level: 1, name: t.welcome });
    await expect(welcome).toBeVisible();

    await page.getByRole("textbox", { name: t.label }).fill("  ¿Qué es Depends?  ");
    await page.getByRole("button", { name: t.button }).click();

    await expect(welcome).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: t.compact }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: t.logo })).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "¿Qué es Depends?" }),
    ).toBeVisible();
  });

  test(`CA-8: en /${t.lang} la respuesta queda ocupada hasta completarse y devuelve el foco a la caja`, async ({
    page,
  }) => {
    const hold = deferred();
    await mockAsk(page, async (route) => {
      await hold.promise;
      await fulfillSse(route, happyBody);
    });
    await page.goto(`/${t.lang}`);

    const box = page.getByRole("textbox", { name: t.label });
    const button = page.getByRole("button", { name: t.button });
    const answer = page.getByTestId("answer");

    await box.fill("¿Qué es Depends?");
    await button.click();

    await expect(answer).toHaveAttribute("aria-busy", "true");

    hold.resolve();

    await expect(answer).toContainText("FastAPI usa Pydantic [1].");
    await expect(answer).toHaveAttribute("aria-busy", "false");
    await expect(box).toBeEnabled();
    await expect(button).toBeEnabled();
    await expect(box).toBeFocused();
  });
}

test("CA-9: una segunda pregunta reemplaza la pregunta y la respuesta anteriores", async ({
  page,
}) => {
  const hold = deferred();
  let calls = 0;
  await mockAsk(page, async (route) => {
    calls += 1;
    if (calls === 1) {
      await fulfillSse(route, happyBody);
      return;
    }
    await hold.promise;
    await fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  const button = page.getByRole("button", { name: "Preguntar" });
  const answer = page.getByTestId("answer");

  await box.fill("Primera pregunta");
  await button.click();
  await expect(answer).toContainText("Pydantic");
  await expect(box).toBeEnabled();

  await box.fill("Segunda pregunta");
  await button.click();

  await expect(
    page.getByRole("heading", { level: 2, name: "Primera pregunta" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { level: 2, name: "Segunda pregunta" }),
  ).toBeVisible();
  await expect(answer).not.toContainText("Pydantic");

  hold.resolve();
  await expect(answer).toContainText("Pydantic");
});
