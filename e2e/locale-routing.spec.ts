import { expect, test, type Page } from "@playwright/test";

// Lo que entrega el servidor se prueba sin JavaScript: con JavaScript, el provider corrige
// el idioma al montar y taparía un HTML equivocado.
test.use({ javaScriptEnabled: false });

const texts = {
  es: {
    title: "living-docs-rag: pregúntale a la documentación de FastAPI",
    description:
      "Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.",
    heading: "¿Qué quieres saber de FastAPI?",
  },
  en: {
    title: "living-docs-rag: ask the FastAPI docs",
    description:
      "Ask questions about the FastAPI documentation and get answers that cite their sources.",
    heading: "What do you want to know about FastAPI?",
  },
} as const;

type Lang = keyof typeof texts;

async function expectServedIn(page: Page, lang: Lang) {
  const t = texts[lang];
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
  await expect(page).toHaveTitle(t.title);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    t.description,
  );
  await expect(page.getByRole("heading", { level: 1, name: t.heading })).toBeVisible();
}

const preferences = [
  { locale: "es-ES", lang: "es" },
  { locale: "en-US", lang: "en" },
  { locale: "pt-BR", lang: "en" },
] as const;

for (const { locale, lang } of preferences) {
  test.describe(`navegador en ${locale}`, () => {
    test.use({ locale });

    test(`CA-1: / se sirve en ${lang} sin redirigir (${locale})`, async ({ page }) => {
      const res = await page.goto("/");

      expect(res?.status()).toBe(200);
      expect(res?.request().redirectedFrom()).toBeNull();
      expect(new URL(page.url()).pathname).toBe("/");
      await expectServedIn(page, lang);
    });
  });
}

const cookieDirections = [
  { browser: "es-ES", cookie: "en" },
  { browser: "en-US", cookie: "es" },
] as const;

for (const { browser, cookie } of cookieDirections) {
  test.describe(`navegador ${browser} con la cookie lang=${cookie}`, () => {
    test.use({ locale: browser });

    test(`CA-3: / llega del servidor en el idioma de la cookie (${cookie})`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: "lang", value: cookie, url: baseURL! }]);

      const res = await page.goto("/");

      expect(res?.request().redirectedFrom()).toBeNull();
      expect(new URL(page.url()).pathname).toBe("/");
      await expectServedIn(page, cookie);
    });
  });
}

const linkDirections = [
  { browser: "en-US", cookie: "en", link: "es" },
  { browser: "es-ES", cookie: "es", link: "en" },
] as const;

for (const { browser, cookie, link } of linkDirections) {
  test.describe(`navegador ${browser} y cookie ${cookie}`, () => {
    test.use({ locale: browser });

    test(`CA-4: /${link}?x=1 termina en /?x=1 en ${link} y lo deja elegido`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: "lang", value: cookie, url: baseURL! }]);

      await page.goto(`/${link}?x=1`);

      expect(page.url()).toBe(`${baseURL}/?x=1`);
      await expectServedIn(page, link);

      // El idioma del link quedó elegido: otra entrada a / lo conserva.
      await page.goto("/");
      expect(new URL(page.url()).pathname).toBe("/");
      await expectServedIn(page, link);
    });

    test(`CA-4: /${link} sin query termina en / en ${link}`, async ({ page, baseURL }) => {
      await page.goto(`/${link}`);

      expect(page.url()).toBe(`${baseURL}/`);
      await expectServedIn(page, link);
    });
  });
}

for (const path of ["/fr", "/fr/foo", "/es/otra-cosa", "/en/otra-cosa"]) {
  test(`CA-4: ${path} responde la página 404`, async ({ page }) => {
    const res = await page.goto(path);

    expect(res?.status()).toBe(404);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página no encontrada" }),
    ).toBeVisible();
  });
}
