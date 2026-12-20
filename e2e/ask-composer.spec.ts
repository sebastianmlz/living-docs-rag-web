import { expect, test } from "@playwright/test";

import { deferred, fulfillSse, happyBody, mockAsk } from "./support/ask";
import { hydrated } from "./support/composer";

test.use({ reducedMotion: "reduce" });

const languages = [
  { lang: "es", label: "Tu pregunta", button: "Preguntar" },
  { lang: "en", label: "Your question", button: "Ask" },
] as const;

for (const t of languages) {
  test(`CA-1: en /${t.lang} el botón se habilita con 3 o más caracteres y Enter no envía antes`, async ({
    page,
  }) => {
    const { requests } = await mockAsk(page, (route) =>
      fulfillSse(route, happyBody),
    );
    await page.goto(`/${t.lang}`);

    const box = page.getByRole("textbox", { name: t.label });
    const button = page.getByRole("button", { name: t.button });

    await expect(box).toHaveAttribute("maxlength", "1000");
    await hydrated(box);

    await box.fill("ab");
    await expect(button).toBeDisabled();
    await box.press("Enter");

    await box.fill("  ab  ");
    await expect(button).toBeDisabled();
    await box.press("Enter");

    await page.waitForTimeout(300);
    expect(requests).toHaveLength(0);

    await box.fill("abc");
    await expect(button).toBeEnabled();
  });
}

test("CA-2: Shift+Enter agrega un salto de línea sin enviar, y Enter envía", async ({
  page,
}) => {
  const { requests } = await mockAsk(page, (route) =>
    fulfillSse(route, happyBody),
  );
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await hydrated(box);
  await box.fill("hola");
  await box.press("Shift+Enter");
  await box.pressSequentially("mundo");

  await expect(box).toHaveValue("hola\nmundo");
  await page.waitForTimeout(300);
  expect(requests).toHaveLength(0);

  await box.press("Enter");
  await expect.poll(() => requests.length).toBe(1);
});

test("CA-3: envía un solo POST con la pregunta sin espacios, vacía la caja y la bloquea", async ({
  page,
}) => {
  const hold = deferred();
  const { requests } = await mockAsk(page, async (route) => {
    await hold.promise;
    await fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  const button = page.getByRole("button", { name: "Preguntar" });

  await box.fill("  ¿Qué es Depends?  ");
  await button.click();

  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toEqual({ question: "¿Qué es Depends?" });
  await expect(box).toBeDisabled();
  await expect(button).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Detener", exact: true })).toBeVisible();
  await expect(box).toHaveValue("");

  hold.resolve();
  await expect(box).toBeEnabled();
  await expect(box).toHaveValue("");
  await expect(page.getByRole("button", { name: "Detener", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preguntar", exact: true })).toBeVisible();
  expect(requests).toHaveLength(1);
});
