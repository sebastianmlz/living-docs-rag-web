import { expect, type Page, test } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  deferred,
  DONE,
  fulfillSse,
  holdMarkdown,
  happyBody,
  longDeltas,
  longSources,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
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
    await expect(page.getByTestId("sources")).toBeVisible();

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
    await expect(page.getByTestId("sources")).toBeVisible();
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
    await expect(page.getByTestId("sources")).toBeVisible();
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
    await expect(page.getByTestId("sources")).toBeVisible();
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
    await expect(page.getByTestId("sources")).toBeVisible();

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


// Orden distinto al de los ids: la lista respeta el orden recibido.
const receivedOrder = [sampleSources[1], sampleSources[0], sampleSources[2], sampleSources[3]];

type FirstSources = { text: string; busy: string | null } | null;

// Anota cómo estaba la respuesta la primera vez que hubo lista de fuentes. Se llama antes de preguntar.
async function watchFirstSources(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __first: FirstSources };
    w.__first = null;
    new MutationObserver(() => {
      if (w.__first || !document.querySelector('[data-testid="sources"]')) return;
      const answer = document.querySelector('[data-testid="answer"]');
      w.__first = {
        text: answer?.textContent ?? "",
        busy: answer?.getAttribute("aria-busy") ?? null,
      };
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  return () => page.evaluate(() => (window as unknown as { __first: FirstSources }).__first);
}

async function submit(page: Page) {
  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
}

test.describe("con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-2: la lista aparece recién con la respuesta terminada, en el orden recibido", async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    const firstSources = await watchFirstSources(page);
    await submit(page);

    await stream.push(
      sse([
        ["sources", receivedOrder],
        ["delta", { text: "Usa Depends [1].\n\n" }],
      ]),
    );
    const answer = page.getByTestId("answer");
    await expect(answer).toContainText("Usa Depends");
    await expect(page.getByTestId("sources")).toHaveCount(0);

    await stream.push(
      sse([
        ["delta", { text: longDeltas.join("") }],
        ["done", DONE],
      ]),
    );
    await stream.close();

    const items = page.getByTestId("sources").getByRole("listitem");
    await expect(items).toHaveCount(4);
    for (const [i, source] of receivedOrder.entries()) {
      await expect(items.nth(i)).toHaveAttribute("data-testid", `source-${source.id}`);
    }
    const first = await firstSources();
    expect(first?.text).toContain("Final");
    expect(first?.busy).toBe("false");
  });
});

test("CA-2: con el Markdown todavía cargando las fuentes esperan al texto de la respuesta", async ({
  page,
}) => {
  const markdown = await holdMarkdown(page);
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  const firstSources = await watchFirstSources(page);
  await submit(page);

  await stream.push(answerBody(sampleSources, ["Usa Depends [1]."]));
  await stream.close();
  await expect.poll(markdown.held).toBeGreaterThan(0);
  // Tiempo de sobra para que un texto tan corto termine de revelarse.
  await page.waitForTimeout(1_500);
  await expect(page.getByTestId("answer")).toHaveText("");
  await expect(page.getByTestId("sources")).toHaveCount(0);

  markdown.release();
  await expect(page.getByTestId("sources")).toBeVisible();
  expect((await firstSources())?.text).toContain("Usa Depends");
});

test("CA-5: tras una falla con texto aparecen las fuentes, sin atenuar, y sus citas funcionan", async ({
  page,
}) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      sse([
        ["sources", sampleSources],
        ["delta", { text: "Texto parcial [1]" }],
        ["error", { code: "unavailable", message: "x" }],
      ]),
    ),
  );
  await ask(page);

  await expect(page.getByTestId("ask-error")).toBeVisible();
  const sources = page.getByTestId("sources");
  await expect(sources.getByRole("listitem")).toHaveCount(4);
  await expect(sources.locator("[data-cited]")).toHaveCount(0);

  const cite = page.getByTestId("answer").getByRole("button", { name: "Fuente 1: Optional parameters" });
  await cite.click();
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("source-1")).toHaveAttribute("data-marked", "true");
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

type FirstList = { id: string | null; cited: string | null; opacity: string }[] | null;

// Anota cómo estaba cada fuente la primera vez que hubo lista. Se llama antes de preguntar.
async function watchFirstList(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __list: FirstList };
    w.__list = null;
    new MutationObserver(() => {
      const list = document.querySelector('[data-testid="sources"]');
      if (w.__list || !list) return;
      w.__list = [...list.querySelectorAll("li")].map((li) => ({
        id: li.getAttribute("data-testid"),
        cited: li.getAttribute("data-cited"),
        opacity: getComputedStyle(li).opacity,
      }));
    }).observe(document.body, { subtree: true, childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { __list: FirstList }).__list);
}

// La animación de cada fuente, leída en el elemento `source-<id>`.
function animationOf(page: Page, id: number) {
  return page.getByTestId(`source-${id}`).evaluate((el) => {
    const style = getComputedStyle(el);
    // La opacidad inicial sale de los `@keyframes`: una animación ya terminada puede no estar en el elemento.
    const rules: CSSRule[] = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
    let startOpacity: string | null = null;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (rule instanceof CSSKeyframesRule) {
        if (rule.name === style.animationName) {
          startOpacity = (rule.findRule("0%") ?? rule.findRule("from"))?.style.opacity ?? null;
        }
      } else if (rule instanceof CSSGroupingRule) {
        rules.push(...rule.cssRules);
      }
    }
    return {
      name: style.animationName,
      delay: style.animationDelay,
      duration: style.animationDuration,
      fill: style.animationFillMode,
      startOpacity,
    };
  });
}

// El texto ya está en pantalla cuando llega `done`: así, una lista que no espera a las citadas se nota siempre.
async function askAndFinish(page: Page) {
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  const firstList = await watchFirstList(page);
  await submit(page);
  await stream.push(answerBody(sampleSources, citedDeltas, false));
  await expect(page.getByTestId("answer")).toContainText("Sin fuente");
  await stream.push(sse([["done", DONE]]));
  await stream.close();
  return firstList;
}

const CASCADE = ["0s", "0.12s", "0.24s", "0.36s"];

// Cada fuente se funde desde invisible, y se queda invisible mientras espera su turno.
async function expectCascade(page: Page, ids: number[]) {
  for (const [i, id] of ids.entries()) {
    const animation = await animationOf(page, id);
    expect(animation.name, `source-${id}`).not.toBe("none");
    expect(animation.delay, `source-${id}`).toBe(CASCADE[i]);
    expect(animation.duration, `source-${id}`).toBe("0.24s");
    expect(["both", "backwards"], `source-${id}`).toContain(animation.fill);
    expect(animation.startOpacity, `source-${id}`).toBe("0");
  }
}

const citedAtEntry = [
  ["source-1", "true"],
  ["source-2", "true"],
  ["source-3", "true"],
  ["source-4", "false"],
];

test.describe("cascada de las fuentes", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-3: las fuentes entran de a una, cada 120 ms, y la no citada ya entra atenuada", async ({
    page,
  }) => {
    const firstList = await askAndFinish(page);

    await expect(page.getByTestId("sources")).toBeVisible();
    // Las cuatro están desde el principio (la cascada es solo visual) y ya con su color final.
    expect((await firstList())?.map((s) => [s.id, s.cited])).toEqual(citedAtEntry);
    await expectCascade(page, [1, 2, 3, 4]);

    // El título entra con la primera fuente.
    const title = page.getByTestId("sources").getByRole("heading", { level: 3, name: "Fuentes" });
    await expect(title).toHaveCSS("animation-delay", "0s");
    await expect(page.getByTestId("sources")).toHaveCSS("animation-delay", "0s");
  });

  test("CA-3: la cascada sigue el orden recibido, no el número de la fuente", async ({ page }) => {
    await mockAsk(page, (route) =>
      fulfillSse(route, answerBody(receivedOrder, citedDeltas)),
    );
    await page.goto("/es");
    await submit(page);

    await expect(page.getByTestId("sources")).toBeVisible();
    await expectCascade(page, receivedOrder.map((source) => source.id));
  });

  test("CA-3: si no se puede calcular cuáles están citadas, las fuentes entran igual, sin atenuar", async ({
    page,
  }) => {
    const stream = await streamAskByHand(page);
    await page.goto("/es");
    await submit(page);

    await stream.push(answerBody(sampleSources, citedDeltas, false));
    await expect(page.getByTestId("answer")).toContainText("Sin fuente");
    await page.waitForLoadState("networkidle");

    // Desde acá falla todo código nuevo: lo único que falta pedir es el cálculo de las citadas.
    let aborted = 0;
    await page.route("**/_next/static/**/*.js", async (route) => {
      aborted += 1;
      await route.abort();
    });
    await stream.push(sse([["done", DONE]]));
    await stream.close();

    const sources = page.getByTestId("sources");
    await expect(sources.getByRole("listitem")).toHaveCount(4);
    await expect.poll(() => aborted).toBeGreaterThan(0);
    await expect(sources.locator("[data-cited]")).toHaveCount(0);
    await expectCascade(page, [1, 2, 3, 4]);
  });
});

test("CA-3: con movimiento reducido las fuentes aparecen todas juntas, sin animación", async ({
  page,
}) => {
  const firstList = await askAndFinish(page);

  await expect(page.getByTestId("sources")).toBeVisible();
  const first = await firstList();
  expect(first?.map((s) => [s.id, s.cited])).toEqual(citedAtEntry);
  expect(first?.map((s) => s.opacity)).toEqual(["1", "1", "1", "1"]);
  for (const { id } of sampleSources) {
    const source = page.getByTestId(`source-${id}`);
    await expect(source).toHaveCSS("animation-name", "none");
    await expect(source).toHaveCSS("transition-delay", "0s");
  }
  await expect(page.getByTestId("sources")).toHaveCSS("animation-name", "none");
});

test("los títulos con código se leen sin las comillas de Markdown, en la lista y en la cita", async ({
  page,
}) => {
  const source = {
    ...sampleSources[0],
    section: "Stream Data > A Custom `PNGStreamingResponse` > `APIRouter`",
  };
  await mockAsk(page, (route) => fulfillSse(route, answerBody([source], ["Texto [1]."])));
  await ask(page);

  const item = page.getByTestId("source-1");
  await expect(item.getByRole("link", { name: "APIRouter", exact: true })).toBeVisible();
  await expect(item.getByTestId("source-trail")).toHaveText(
    "Stream Data › A Custom PNGStreamingResponse",
  );
  await expect(page.getByRole("button", { name: "Fuente 1: APIRouter", exact: true })).toBeVisible();
});
