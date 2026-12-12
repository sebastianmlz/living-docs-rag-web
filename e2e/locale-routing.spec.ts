import { expect, test } from "@playwright/test";

test.describe("navegador en español", () => {
  test.use({ locale: "es-ES" });

  test("CA-1: / termina en /es con la interfaz en español", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/es$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page).toHaveTitle(
      "living-docs-rag: pregúntale a la documentación de FastAPI",
    );
  });
});

for (const locale of ["en-US", "pt-BR"]) {
  test.describe(`navegador en ${locale}`, () => {
    test.use({ locale });

    test(`CA-2: / termina en /en con la interfaz en inglés (${locale})`, async ({
      page,
    }) => {
      await page.goto("/");

      await expect(page).toHaveURL(/\/en$/);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page).toHaveTitle("living-docs-rag: ask the FastAPI docs");
    });
  });
}

for (const path of ["/fr", "/fr/foo"]) {
  test(`CA-4: ${path} responde la página 404`, async ({ page }) => {
    const res = await page.goto(path);

    expect(res?.status()).toBe(404);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página no encontrada" }),
    ).toBeVisible();
  });
}
