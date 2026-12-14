import { expect, type Page, test } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  deferred,
  fulfillSse,
  happyBody,
  longDeltas,
  longSources,
  mockAsk,
  sampleSources,
  sse,
} from "./support/ask";

test.use({ reducedMotion: "reduce" });

const languages = [
  { lang: "es", label: "Tu pregunta", button: "Preguntar", title: "Fuentes" },
  { lang: "en", label: "Your question", button: "Ask", title: "Sources" },
] as const;

async function ask(page: Page, lang = "es") {
  const t = languages.find((l) => l.lang === lang)!;
  await page.goto(`/${lang}`);
  await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: t.button }).click();
}

const box = async (page: Page, testId: string) => {
  const rect = await page.getByTestId(testId).boundingBox();
  expect(rect).not.toBeNull();
  return rect!;
};

for (const t of languages) {
  test(`CA-1: en /${t.lang} las fuentes se muestran con número, título como link y ruta`, async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])),
    );
    await ask(page, t.lang);

    const sources = page.getByTestId("sources");
    await expect(sources).toBeVisible();
    await expect(
      sources.getByRole("heading", { level: 3, name: t.title }),
    ).toBeVisible();
    await expect(sources.getByRole("listitem")).toHaveCount(4);
    for (let i = 1; i <= 4; i++) {
      await expect(
        sources.getByRole("listitem").nth(i - 1),
      ).toHaveAttribute("data-testid", `source-${i}`);
    }

    const first = page.getByTestId("source-1");
    const link = first.getByRole("link", { name: "Optional parameters" });
    await expect(link).toHaveAttribute("href", sampleSources[0].url);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(first.getByTestId("source-trail")).toContainText("Query Parameters");

    await expect(page.getByTestId("source-2").getByTestId("source-trail")).toContainText(
      "Tutorial - User Guide › Dependencies",
    );

    const third = page.getByTestId("source-3");
    await expect(third.getByRole("link", { name: "Features" })).toBeVisible();
    await expect(third.getByTestId("source-trail")).toHaveCount(0);
  });
}

test("CA-1: una fuente sin ruta muestra solo el link", async ({ page }) => {
  await mockAsk(page, (route) => fulfillSse(route, happyBody));
  await ask(page);

  const first = page.getByTestId("source-1");
  await expect(first.getByRole("link", { name: "Depends" })).toBeVisible();
  await expect(first.getByTestId("source-trail")).toHaveCount(0);
});

test("CA-2: con sources vacío no hay sección de fuentes", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      sse([
        ["sources", []],
        ["delta", { text: "No encontré esto en la documentación de FastAPI que tengo indexada." }],
        ["done", { retrieval_ms: 40, llm_called: false }],
      ]),
    ),
  );
  await ask(page);

  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("sources")).toHaveCount(0);
});

test.describe("pantalla ancha", () => {
  test.use({ viewport: { width: 1360, height: 768 } });

  test("CA-3: desde 1280px las fuentes van en el margen derecho y siguen a la vista al bajar", async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, longDeltas)),
    );
    await ask(page);

    const answer = page.getByTestId("answer");
    await expect(answer).toContainText("Final");

    const answerBox = await box(page, "answer");
    const sourcesBox = await box(page, "sources");
    expect(sourcesBox.x).toBeGreaterThanOrEqual(answerBox.x + answerBox.width);
    expect(sourcesBox.x + sourcesBox.width).toBeLessThanOrEqual(1360);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    const sources = page.getByTestId("sources");
    await expect(sources.getByRole("heading", { level: 3, name: "Fuentes" })).toBeInViewport();
    await expect(page.getByTestId("source-1")).toBeInViewport();
  });

  test("CA-3: con lista y respuesta largas, la lista se desplaza por dentro", async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(longSources, longDeltas)),
    );
    await ask(page);

    await expect(page.getByTestId("answer")).toContainText("Final");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    const title = page.getByTestId("sources").getByRole("heading", { level: 3, name: "Fuentes" });
    await expect(title).toBeInViewport();
    await expect(page.getByTestId("source-1")).toBeInViewport();

    await page.getByTestId("sources-list").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(page.getByTestId("source-5")).toBeInViewport();
    await expect(title).toBeInViewport();
  });

  test("CA-3: con respuesta corta y lista alta no se superpone con el pie", async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(longSources, ["Corta [1]."])),
    );
    await ask(page);

    await expect(page.getByTestId("answer")).toContainText("Corta");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    const sourcesBox = await box(page, "sources");
    const footer = await page.getByRole("contentinfo").boundingBox();
    expect(footer).not.toBeNull();
    expect(sourcesBox.y + sourcesBox.height).toBeLessThanOrEqual(footer!.y);
  });
});

test.describe("pantalla ancha y baja", () => {
  test.use({ viewport: { width: 1280, height: 360 } });

  test("CA-3: con la ventana baja y la caja crecida, el título y la primera fuente siguen alcanzables", async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(longSources, longDeltas)),
    );
    await ask(page);

    await expect(page.getByTestId("answer")).toContainText("Final");
    const textbox = page.getByRole("textbox", { name: "Tu pregunta" });
    await textbox.fill("1\n2\n3\n4\n5\n6\n7\n8");
    // Se baja por la respuesta, no hasta el fondo de la página.
    await page.evaluate(() => window.scrollTo(0, 600));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    const title = page.getByTestId("sources").getByRole("heading", { level: 3, name: "Fuentes" });
    const first = page.getByTestId("source-1");
    await expect(title).toBeInViewport({ ratio: 1 });
    await expect(first).toBeInViewport({ ratio: 1 });

    // La lista se desplaza por dentro y el título se queda a la vista.
    const list = page.getByTestId("sources-list");
    expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await list.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(page.getByTestId("source-5")).toBeInViewport();
    await expect(title).toBeInViewport({ ratio: 1 });
  });
});

test.describe("pantalla chica", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("CA-3: con menos de 1280px las fuentes van debajo de la respuesta y arriba de la caja", async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, ["Texto [1]."])),
    );
    await ask(page);

    await expect(page.getByTestId("answer")).toContainText("Texto");

    const answerBox = await box(page, "answer");
    const sourcesBox = await box(page, "sources");
    expect(sourcesBox.y).toBeGreaterThanOrEqual(answerBox.y + answerBox.height);
    expect(Math.abs(sourcesBox.x - answerBox.x)).toBeLessThanOrEqual(2);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const composer = await page.getByRole("textbox", { name: "Tu pregunta" }).boundingBox();
    expect(composer).not.toBeNull();
    const after = await box(page, "sources");
    expect(composer!.y).toBeGreaterThanOrEqual(after.y + after.height);
  });
});

test("CA-8: si la respuesta falla las fuentes siguen y al enviar otra pregunta desaparecen", async ({
  page,
}) => {
  const hold = deferred();
  let calls = 0;
  await mockAsk(page, async (route) => {
    calls += 1;
    if (calls === 1) {
      await fulfillSse(route, answerBody(sampleSources, ["Texto parcial [1]"], false));
      return;
    }
    await hold.promise;
    await fulfillSse(
      route,
      answerBody(
        [
          {
            id: 1,
            section: "Security > OAuth2",
            url: "https://fastapi.tiangolo.com/tutorial/security/",
            path: "tutorial/security/index.md",
          },
        ],
        ["Ok [1]."],
      ),
    );
  });
  await ask(page);

  const sources = page.getByTestId("sources");
  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(sources.getByRole("listitem")).toHaveCount(4);

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("Otra pregunta");
  await page.getByRole("button", { name: "Preguntar" }).click();

  await expect(sources).toHaveCount(0);
  hold.resolve();
  await expect(sources.getByRole("listitem")).toHaveCount(1);
  await expect(sources.getByRole("link", { name: "OAuth2" })).toBeVisible();
});


for (const t of languages) {
  const uncited = t.lang === "es" ? "no citada" : "not cited";

  test(`CA-7: en /${t.lang} las fuentes no citadas se marcan al completarse`, async ({
    page,
  }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(sampleSources, citedDeltas)),
    );
    await ask(page, t.lang);

    await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
    for (const id of [1, 2, 3]) {
      const source = page.getByTestId(`source-${id}`);
      await expect(source).toHaveAttribute("data-cited", "true");
      await expect(source.getByRole("link")).toHaveAccessibleDescription("");
    }
    const fourth = page.getByTestId("source-4");
    await expect(fourth).toHaveAttribute("data-cited", "false");
    await expect(fourth.getByRole("link")).toHaveAccessibleDescription(uncited);
  });
}

test("CA-7: una cita dentro de un link no cuenta como cita", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      answerBody(sampleSources.slice(0, 2), [
        "Ver [la guía [2]](https://fastapi.tiangolo.com/) y [1].",
      ]),
    ),
  );
  await ask(page);

  await expect(page.getByTestId("answer")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("answer").getByTestId("citation")).toHaveCount(1);
  await expect(page.getByTestId("source-1")).toHaveAttribute("data-cited", "true");
  await expect(page.getByTestId("source-2")).toHaveAttribute("data-cited", "false");
});

test("CA-7: si la respuesta falla ninguna fuente se atenúa", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody(sampleSources, citedDeltas, false)),
  );
  await ask(page);

  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(page.getByTestId("sources").locator("[data-cited]")).toHaveCount(0);
});
