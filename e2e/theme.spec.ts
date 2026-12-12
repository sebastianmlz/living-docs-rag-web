import { expect, test } from "@playwright/test";

type Marked = Window & { __claseAlLlegarElBody?: string };

const dark = /\bdark\b/;

async function recordClassAtBody(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.body) {
        (window as Marked).__claseAlLlegarElBody =
          document.documentElement.className;
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
}

test.describe("sistema en modo oscuro", () => {
  test.use({ colorScheme: "dark" });

  test("CA-7: sin tema elegido, la página llega en oscuro desde el primer pintado", async ({
    page,
  }) => {
    await recordClassAtBody(page);
    await page.goto("/es");

    const clase = await page.evaluate(
      () => (window as Marked).__claseAlLlegarElBody,
    );
    expect(clase).toMatch(dark);
    await expect(page.locator("html")).toHaveClass(dark);
  });
});

test.describe("sistema en modo claro", () => {
  test.use({ colorScheme: "light" });

  test("CA-7: sin tema elegido, la página llega en claro desde el primer pintado", async ({
    page,
  }) => {
    await recordClassAtBody(page);
    await page.goto("/es");

    const clase = await page.evaluate(
      () => (window as Marked).__claseAlLlegarElBody,
    );
    expect(clase).toBeDefined();
    expect(clase).not.toMatch(dark);
    await expect(page.locator("html")).not.toHaveClass(dark);
  });
});

test.describe("botón de tema", () => {
  test.use({ colorScheme: "light", reducedMotion: "reduce" });

  const idiomas = [
    { lang: "es", toDark: "Cambiar a modo oscuro", toLight: "Cambiar a modo claro" },
    { lang: "en", toDark: "Switch to dark mode", toLight: "Switch to light mode" },
  ] as const;

  for (const t of idiomas) {
    test(`CA-8: en /${t.lang} el botón alterna el tema y cambia su nombre`, async ({
      page,
    }) => {
      await page.goto(`/${t.lang}`);
      const banner = page.getByRole("banner");

      await banner.getByRole("button", { name: t.toDark }).click();
      await expect(page.locator("html")).toHaveClass(dark);
      await expect(
        banner.getByRole("button", { name: t.toLight }),
      ).toBeVisible();

      await banner.getByRole("button", { name: t.toLight }).click();
      await expect(page.locator("html")).not.toHaveClass(dark);
      await expect(
        banner.getByRole("button", { name: t.toDark }),
      ).toBeVisible();
    });
  }

  test("CA-9: el tema elegido sobrevive a recargar, al sistema y al cambio de idioma", async ({
    page,
  }) => {
    await page.goto("/es");
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Cambiar a modo oscuro" })
      .click();
    await expect(page.locator("html")).toHaveClass(dark);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(dark);

    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    await expect(page.locator("html")).toHaveClass(dark);

    await page
      .getByRole("navigation", { name: "Idioma" })
      .getByRole("link", { name: "English" })
      .click();
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveClass(dark);
    await expect(
      page
        .getByRole("banner")
        .getByRole("button", { name: "Switch to light mode" }),
    ).toBeVisible();
  });
});
