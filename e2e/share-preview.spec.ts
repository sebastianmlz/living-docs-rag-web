import { expect, test } from "@playwright/test";

const SITE = "https://living-docs-rag-web.vercel.app";

const languages = [
  {
    lang: "es",
    locale: "es_ES",
    title: "living-docs-rag: pregúntale a la documentación de FastAPI",
  },
  { lang: "en", locale: "en_US", title: "living-docs-rag: ask the FastAPI docs" },
] as const;

for (const t of languages) {
  test(`la página en /${t.lang} trae los datos de la vista previa y su imagen existe`, async ({
    page,
    request,
  }) => {
    await page.goto(`/${t.lang}`);

    const meta = (name: string) =>
      page.locator(`meta[property="${name}"], meta[name="${name}"]`);
    await expect(meta("og:title")).toHaveAttribute("content", t.title);
    await expect(meta("og:locale")).toHaveAttribute("content", t.locale);
    await expect(meta("og:url")).toHaveAttribute("content", SITE);
    await expect(meta("twitter:card")).toHaveAttribute("content", "summary_large_image");
    await expect(meta("og:image:width")).toHaveAttribute("content", "1200");
    await expect(meta("og:image:height")).toHaveAttribute("content", "630");
    await expect(meta("og:image:alt")).toHaveAttribute("content", /FastAPI/);

    const image = (await meta("og:image").getAttribute("content"))!;
    expect(image.startsWith(`${SITE}/`)).toBe(true);
    const response = await request.get(image.slice(SITE.length));
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  });
}
