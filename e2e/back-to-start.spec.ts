import { expect, test } from "@playwright/test";

import { fulfillSse, happyBody, mockAsk } from "./support/ask";
import { hydrated } from "./support/composer";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

const languages = [
  {
    lang: "es",
    label: "Tu pregunta",
    button: "Preguntar",
    heading: "¿Qué quieres saber de FastAPI?",
    site: "living-docs-rag, ir al inicio",
    compact: "Búsqueda en la documentación de FastAPI, ir al inicio",
    history: "Historial",
  },
  {
    lang: "en",
    label: "Your question",
    button: "Ask",
    heading: "What do you want to know about FastAPI?",
    site: "living-docs-rag, go to the start page",
    compact: "FastAPI docs search, go to the start page",
    history: "History",
  },
] as const;

for (const t of languages) {
  for (const { link, width } of [
    { link: t.site, width: 1360 },
    { link: t.compact, width: 390 },
  ]) {
    test(`en /${t.lang} a ${width}px "${link}" vuelve a la portada y la respuesta queda en el historial`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await mockHealth(page);
      const ask = await mockAsk(page, (route) => fulfillSse(route, happyBody));
      await page.goto(`/${t.lang}`);
      await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
      await page.getByRole("button", { name: t.button }).click();
      await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");

      const home = page.getByRole("link", { name: link, exact: true });
      expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(36);
      await home.click();

      await expect(page.getByRole("heading", { level: 1, name: t.heading })).toBeVisible();
      await expect(page.getByTestId("answer")).toHaveCount(0);
      await expect(page.locator("html")).toHaveAttribute("lang", t.lang);
      // Volver es una carga nueva: antes de hidratar, el botón se ve pero el clic se pierde.
      const history = page.getByRole("button", { name: t.history, exact: true });
      await hydrated(history);
      await history.click();
      await expect(page.getByRole("dialog").getByText("¿Qué es Depends?").first()).toBeVisible();
      expect(ask.requests).toHaveLength(1);
    });
  }
}
