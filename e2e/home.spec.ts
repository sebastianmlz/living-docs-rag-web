import { expect, test } from "@playwright/test";

import { API_URL } from "./support/api";
import { holdHealth, mockHealth, trackHealth } from "./support/health";

const cors = { "Access-Control-Allow-Origin": "*" };

const languages = [
  {
    lang: "es",
    title: "living-docs-rag: pregúntale a la documentación de FastAPI",
    description:
      "Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.",
    languageNav: "Idioma",
    toDark: "Cambiar a modo oscuro",
    logo: "Logo de FastAPI",
    heading: "¿Qué quieres saber de FastAPI?",
    subtitle:
      "Las respuestas salen de la documentación oficial y citan sus fuentes.",
    disclaimer: "Proyecto independiente, no afiliado a FastAPI.",
    sourceCode: "Código en GitHub",
  },
  {
    lang: "en",
    title: "living-docs-rag: ask the FastAPI docs",
    description:
      "Ask questions about the FastAPI documentation and get answers that cite their sources.",
    languageNav: "Language",
    toDark: "Switch to dark mode",
    logo: "FastAPI logo",
    heading: "What do you want to know about FastAPI?",
    subtitle: "Answers come from the official documentation and cite their sources.",
    disclaimer: "Independent project, not affiliated with FastAPI.",
    sourceCode: "Code on GitHub",
  },
] as const;

for (const t of languages) {
  test(`CA-5: la página en /${t.lang} muestra encabezado, bienvenida, pie y metadatos en ese idioma`, async ({
    page,
  }) => {
    await page.route(`${API_URL}/health`, (route) =>
      route.fulfill({
        status: 200,
        json: { status: "ok", version: "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d" },
        headers: cors,
      }),
    );

    await page.goto(`/${t.lang}`);

    await expect(page.locator("html")).toHaveAttribute("lang", t.lang);
    await expect(page).toHaveTitle(t.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      t.description,
    );

    const banner = page.getByRole("banner");
    await expect(
      banner.getByText("living-docs-rag", { exact: true }),
    ).toBeVisible();

    const nav = banner.getByRole("group", { name: t.languageNav });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("button", { name: "Español" })).toHaveText("ES");
    await expect(nav.getByRole("button", { name: "English" })).toHaveText("EN");
    await expect(
      nav.getByRole("button", {
        name: t.lang === "es" ? "Español" : "English",
      }),
    ).toHaveAttribute("aria-pressed", "true");

    await expect(
      banner.getByRole("button", { name: t.toDark }),
    ).toBeVisible();

    await expect(page.getByRole("img", { name: t.logo })).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: t.heading }),
    ).toBeVisible();
    await expect(page.getByText(t.subtitle)).toBeVisible();

    const footer = page.getByRole("contentinfo");
    await expect(footer.getByTestId("disclaimer")).toHaveText(t.disclaimer);
  });
}

for (const t of languages) {
  for (const reply of ["ok", "503"] as const) {
    test(`CA-1: en /${t.lang} el pie muestra solo la aclaración y el link al código cuando /health responde (${reply}), con un solo GET`, async ({
      page,
    }) => {
      const health = await mockHealth(page, reply);
      const processed = await trackHealth(page);

      await page.goto(`/${t.lang}`);
      await processed();

      const footer = page.getByRole("contentinfo");
      await expect(footer).toHaveText(new RegExp(`^${t.disclaimer}\\s*${t.sourceCode}$`), { useInnerText: true });
      await expect(footer.getByTestId("disclaimer")).toHaveText(t.disclaimer);
      expect(health.count()).toBe(1);
    });
  }

  test(`CA-1: en /${t.lang} el pie muestra solo la aclaración y el link al código mientras /health no responde`, async ({
    page,
  }) => {
    const health = await holdHealth(page);
    await page.goto(`/${t.lang}`);
    await health.requested;

    // El aviso de carga ya salió: la espera no agrega nada al pie.
    await expect(page.getByTestId("wake-notice")).toBeVisible();

    const footer = page.getByRole("contentinfo");
    await expect(footer).toHaveText(new RegExp(`^${t.disclaimer}\\s*${t.sourceCode}$`), { useInnerText: true });
    expect(health.count()).toBe(1);
  });
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 360, height: 640 },
]) {
  test(`CA-1: a ${viewport.width}x${viewport.height} la aclaración queda alineada a la izquierda con el nombre del sitio`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await mockHealth(page);
    const processed = await trackHealth(page);
    await page.goto("/es");
    await processed();
    await page.evaluate(() => document.fonts.ready);

    const name = page.getByRole("banner").getByText("living-docs-rag", { exact: true });
    const disclaimer = page.getByRole("contentinfo").getByTestId("disclaimer");
    const left = async () => (await disclaimer.boundingBox())!.x - (await name.boundingBox())!.x;

    expect(Math.abs(await left())).toBeLessThanOrEqual(1);
    await expect(disclaimer).toHaveCSS("text-align", /^(start|left)$/);
  });
}

for (const t of languages) {
  test(`en /${t.lang} el pie lleva al código en GitHub, también a 360px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await mockHealth(page);
    await page.goto(`/${t.lang}`);

    const link = page.getByRole("contentinfo").getByRole("link", { name: t.sourceCode });
    await expect(link).toHaveAttribute("href", "https://github.com/sebastianmlz/living-docs-rag-web");
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}
