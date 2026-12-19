import { expect, type Locator, type Page, test } from "@playwright/test";

import { fulfillSse, happyBody, mockAsk } from "./support/ask";

// #22: con una pregunta en pantalla, la conversación va centrada y el encabezado
// compacto sube a la fila del encabezado del sitio. La bienvenida no cambia.

test.use({ reducedMotion: "reduce" });

async function box(locator: Locator) {
  const rect = await locator.boundingBox();
  expect(rect).not.toBeNull();
  return rect!;
}

const centerX = (r: { x: number; width: number }) => r.x + r.width / 2;
const centerY = (r: { y: number; height: number }) => r.y + r.height / 2;

async function ask(page: Page) {
  await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await page.goto("/es");
  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
}

test.describe("pantalla ancha", () => {
  test.use({ viewport: { width: 1360, height: 768 } });

  test("#22: la bienvenida sigue alineada con el nombre del sitio", async ({ page }) => {
    await page.goto("/es");
    const siteName = await box(
      page.getByRole("banner").getByText("living-docs-rag", { exact: true }),
    );
    const welcome = await box(
      page.getByRole("heading", { level: 1, name: "¿Qué quieres saber de FastAPI?" }),
    );
    expect(Math.abs(welcome.x - siteName.x)).toBeLessThanOrEqual(2);
  });

  test("#22: la conversación va centrada y el encabezado compacto, en la fila del sitio", async ({
    page,
  }) => {
    await ask(page);
    // El ancho disponible: scrollbar-gutter le resta al viewport el espacio de la barra de scroll.
    // Con las barras ocultas, Chromium no lo descuenta de clientWidth, pero sí del ancho de html.
    const width = await page.evaluate(
      () => document.documentElement.getBoundingClientRect().width,
    );

    const siteName = page.getByRole("banner").getByText("living-docs-rag", { exact: true });
    await expect(siteName).toBeVisible();

    const compact = await box(
      page.getByRole("heading", { level: 1, name: "Búsqueda en la documentación de FastAPI" }),
    );
    const logo = await box(page.getByRole("img", { name: "Logo de FastAPI" }));
    const compactRow = { x: logo.x, width: compact.x + compact.width - logo.x };
    expect(Math.abs(centerX(compactRow) - width / 2)).toBeLessThanOrEqual(4);
    expect(Math.abs(centerY(compact) - centerY(await box(siteName)))).toBeLessThanOrEqual(4);

    const question = await box(
      page.getByRole("heading", { level: 2, name: "¿Qué es Depends?" }),
    );
    expect(Math.abs(centerX(question) - width / 2)).toBeLessThanOrEqual(4);

    const answer = await box(page.getByTestId("answer"));
    expect(Math.abs(centerX(answer) - width / 2)).toBeLessThanOrEqual(4);
  });
});

test.describe("celular", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("#22: el encabezado compacto reemplaza al nombre del sitio", async ({ page }) => {
    await ask(page);

    const banner = page.getByRole("banner");
    await expect(banner.getByText("living-docs-rag", { exact: true })).toBeHidden();

    const compact = await box(
      page.getByRole("heading", { level: 1, name: "Búsqueda en la documentación de FastAPI" }),
    );
    const languages = await box(banner.getByRole("group", { name: "Idioma" }));
    expect(compact.x + compact.width).toBeLessThanOrEqual(languages.x);
    expect(Math.abs(centerY(compact) - centerY(languages))).toBeLessThanOrEqual(6);
  });

  test("#22: sin pregunta, el nombre del sitio sigue a la vista", async ({ page }) => {
    await page.goto("/es");
    await expect(
      page.getByRole("banner").getByText("living-docs-rag", { exact: true }),
    ).toBeVisible();
  });
});
