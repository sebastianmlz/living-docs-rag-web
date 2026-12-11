import { expect, test } from "@playwright/test";

type Marked = Window & { __sinRecarga?: boolean };

test.use({ reducedMotion: "reduce" });

test.describe("desde un navegador en español", () => {
  test.use({ locale: "es-ES" });

  test("CA-3: elegir English pasa a /en sin recargar y /en queda como idioma recordado", async ({
    page,
  }) => {
    await page.goto("/es");
    await page.evaluate(() => {
      (window as Marked).__sinRecarga = true;
    });

    const nav = page.getByRole("navigation", { name: "Idioma" });
    await expect(nav.getByRole("link", { name: "Español" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await nav.getByRole("link", { name: "English" }).click();

    await expect(page).toHaveURL(/\/en$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "What do you want to know about FastAPI?",
      }),
    ).toBeVisible();
    expect(await page.evaluate(() => (window as Marked).__sinRecarga)).toBe(
      true,
    );

    const navEn = page.getByRole("navigation", { name: "Language" });
    await expect(navEn.getByRole("link", { name: "English" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
  });
});

test.describe("desde un navegador en inglés", () => {
  test.use({ locale: "en-US" });

  test("CA-3: elegir Español pasa a /es sin recargar y /es queda como idioma recordado", async ({
    page,
  }) => {
    await page.goto("/en");
    await page.evaluate(() => {
      (window as Marked).__sinRecarga = true;
    });

    const nav = page.getByRole("navigation", { name: "Language" });
    await expect(nav.getByRole("link", { name: "English" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await nav.getByRole("link", { name: "Español" }).click();

    await expect(page).toHaveURL(/\/es$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "¿Qué quieres saber de FastAPI?",
      }),
    ).toBeVisible();
    expect(await page.evaluate(() => (window as Marked).__sinRecarga)).toBe(
      true,
    );

    const navEs = page.getByRole("navigation", { name: "Idioma" });
    await expect(navEs.getByRole("link", { name: "Español" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.goto("/");
    await expect(page).toHaveURL(/\/es$/);
  });
});
