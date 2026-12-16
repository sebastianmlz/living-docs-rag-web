import { expect, test } from "@playwright/test";

import { deferred, fulfillSse, happyBody, mockAsk } from "./support/ask";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

// Sin esto, `/health` depende del DNS y podría aparecer el estado de la carga.
test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

const languages = [
  {
    lang: "es",
    label: "Tu pregunta",
    button: "Preguntar",
    welcome: "¿Qué quieres saber de FastAPI?",
    compact: "Búsqueda en la documentación de FastAPI",
    logo: "Logo de FastAPI",
    searching: "Buscando en la documentación…",
    complete: /^Respuesta completa en \d+ s$/,
    notifications: /^Notificaciones\b/,
    dismiss: "Cerrar aviso",
  },
  {
    lang: "en",
    label: "Your question",
    button: "Ask",
    welcome: "What do you want to know about FastAPI?",
    compact: "FastAPI docs search",
    logo: "FastAPI logo",
    searching: "Searching the docs…",
    complete: /^Answer complete in \d+ s$/,
    notifications: /^Notifications\b/,
    dismiss: "Dismiss",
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

  test(`CA-5: en /${t.lang} el estado muestra la búsqueda con los segundos y desaparece al responder`, async ({
    page,
  }) => {
    const hold = deferred();
    await mockAsk(page, async (route) => {
      await hold.promise;
      await fulfillSse(route, happyBody);
    });
    await page.goto(`/${t.lang}`);

    await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
    await page.getByRole("button", { name: t.button }).click();

    const status = page.getByTestId("ask-status");
    await expect(status).toContainText(t.searching);
    await expect(status).toContainText(/\d+ s/);

    hold.resolve();

    const answer = page.getByTestId("answer");
    await expect(answer).toContainText("FastAPI usa Pydantic 1.");
    await expect(answer.getByTestId("citation")).toHaveCount(1);
    await expect(status).toHaveCount(0);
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

    await expect(answer).toContainText("FastAPI usa Pydantic 1.");
    await expect(answer.getByTestId("citation")).toHaveCount(1);
    await expect(answer).toHaveAttribute("aria-busy", "false");
    await expect(box).toBeEnabled();
    await expect(box).toBeFocused();
    // #22: la caja queda vacía para la próxima pregunta, así que el botón espera texto (CA-1).
    await expect(box).toHaveValue("");
    await expect(button).toBeDisabled();
    await expect(page.getByText(t.complete)).toBeVisible();
  });

  test(`#17: en /${t.lang} el área de avisos y su botón de cerrar están en el idioma de la página`, async ({
    page,
  }) => {
    await mockAsk(page, (route) => fulfillSse(route, happyBody));
    await page.goto(`/${t.lang}`);

    await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
    await page.getByRole("button", { name: t.button }).click();
    await expect(page.getByText(t.complete)).toBeVisible();

    await expect(
      page.getByRole("region", { name: t.notifications }),
    ).toBeAttached();
    await expect(
      page.getByRole("button", { name: t.dismiss, exact: true }),
    ).toBeAttached();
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
  await expect(page.getByTestId("ask-status")).toBeVisible();

  hold.resolve();
  await expect(answer).toContainText("Pydantic");
});
