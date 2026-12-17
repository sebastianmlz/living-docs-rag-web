import { expect, type Locator, type Page, test } from "@playwright/test";

import {
  answerBody,
  citedDeltas,
  DONE,
  fulfillSse,
  longDeltas,
  mockAsk,
  sampleSources,
  sse,
  streamAskByHand,
} from "./support/ask";

test.use({ reducedMotion: "reduce" });

const languages = [
  { lang: "es", label: "Tu pregunta", button: "Preguntar", name: "Fuente 1: Optional parameters" },
  { lang: "en", label: "Your question", button: "Ask", name: "Source 1: Optional parameters" },
] as const;

// Las citas pasan de texto a botón cuando aparece la lista de fuentes, y el elemento se reemplaza:
// antes de tocarlas o medirlas hay que esperar ese cambio.
async function waitForActiveCitations(page: Page) {
  await expect(page.getByTestId("sources")).toBeVisible();
}

async function ask(page: Page, body: string, lang = "es") {
  const t = languages.find((l) => l.lang === lang)!;
  await mockAsk(page, (route) => fulfillSse(route, body));
  await page.goto(`/${lang}`);
  await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: t.button }).click();
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer).toContainText("items = [1]");
  await waitForActiveCitations(page);
  return answer;
}

test("CA-4: las citas válidas se ven como cita, sin corchetes, y el resto queda como texto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await ask(page, answerBody(sampleSources, citedDeltas));

  const citations = answer.getByTestId("citation");
  await expect(citations).toHaveCount(5);
  await expect(citations).toHaveText(["1", "2", "3", "1", "2"]);
  for (const [i, id] of ["1", "2", "3", "1", "2"].entries()) {
    await expect(citations.nth(i)).toHaveAttribute("data-source-id", id);
    await expect(citations.nth(i)).toHaveAttribute("data-occurrence", String(i));
  }
  await expect(answer.getByRole("button", { name: "Fuente 1: Optional parameters" })).toHaveCount(2);
  expect(await answer.locator("p").first().textContent()).not.toContain("[");
  await expect(answer).toContainText("[7]");
  await expect(answer).toContainText("[1-3]");
  await expect(answer.locator("code", { hasText: "[2]" }).first()).toBeVisible();
  await expect(answer.getByTestId("code-block")).toContainText("items = [1]");
});

test("CA-4: cada cita mide 36px o más y no se pisa con la de al lado", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const answer = await ask(page, answerBody(sampleSources, citedDeltas));

  const a = await answer.getByTestId("citation").nth(1).boundingBox();
  const b = await answer.getByTestId("citation").nth(2).boundingBox();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  for (const box of [a!, b!]) {
    expect(box.width).toBeGreaterThanOrEqual(36);
    expect(box.height).toBeGreaterThanOrEqual(36);
  }
  // Pueden quedar en la misma línea o en líneas seguidas, pero sus áreas no se superponen.
  const apart =
    a!.x + a!.width <= b!.x + 0.5 ||
    b!.x + b!.width <= a!.x + 0.5 ||
    a!.y + a!.height <= b!.y + 0.5 ||
    b!.y + b!.height <= a!.y + 0.5;
  expect(apart).toBe(true);
});

test("CA-4: citas en líneas seguidas no se pisan en vertical", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAsk(page, (route) =>
    fulfillSse(route, answerBody(sampleSources, ["[1]  \n[2]  \n[3]"])),
  );
  await page.goto("/es");
  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await waitForActiveCitations(page);
  const citations = answer.getByTestId("citation");
  await expect(citations).toHaveCount(3);

  const boxes = [];
  for (let i = 0; i < 3; i++) boxes.push((await citations.nth(i).boundingBox())!);
  for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(36);
  for (let i = 0; i < 2; i++) {
    expect(boxes[i].y + boxes[i].height).toBeLessThanOrEqual(boxes[i + 1].y + 0.5);
  }
});

test("CA-4: en /en el nombre accesible de la cita está en inglés", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await ask(page, answerBody(sampleSources, citedDeltas), "en");
  await expect(answer.getByRole("button", { name: "Source 1: Optional parameters" })).toHaveCount(2);
});

async function askAndWait(page: Page, body: string, last: string) {
  await mockAsk(page, (route) => fulfillSse(route, body));
  await page.goto("/es");
  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer).toContainText(last);
  await waitForActiveCitations(page);
  return answer;
}

test("CA-5: el marcado une cada cita con su fuente", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await askAndWait(page, answerBody(sampleSources, citedDeltas), "items = [1]");
  const cites = answer.getByTestId("citation");
  await expect(cites).toHaveCount(5);
  const src = (id: number) => page.getByTestId(`source-${id}`);
  const on = (loc: Locator) => expect(loc).toHaveAttribute("data-marked", "true");
  const off = (loc: Locator) => expect(loc).not.toHaveAttribute("data-marked");

  // Una cita sola.
  await cites.nth(0).hover();
  await on(cites.nth(0));
  await on(src(1));
  await off(cites.nth(3));
  await off(src(2));
  await page.mouse.move(0, 0);
  await off(cites.nth(0));
  await off(src(1));

  // Desde la lista.
  await src(2).hover();
  await on(cites.nth(1));
  await on(cites.nth(4));
  await off(cites.nth(0));
  await src(1).hover();
  await on(cites.nth(0));
  await on(cites.nth(3));
  await page.mouse.move(0, 0);

  // Teclado.
  await page.getByRole("heading", { level: 2, name: "¿Qué es Depends?" }).click();
  await page.keyboard.press("Tab");
  await expect(cites.nth(0)).toBeFocused();
  await on(cites.nth(0));
  await on(src(1));
  await off(cites.nth(3));
  await page.keyboard.press("Tab");
  await expect(cites.nth(1)).toBeFocused();
  await on(cites.nth(1));
  await off(cites.nth(0));

  // El puntero manda sobre el foco.
  await cites.nth(2).hover();
  await on(cites.nth(2));
  await on(src(3));
  await off(cites.nth(1));
  await off(src(2));
  await page.mouse.move(0, 0);
  await on(cites.nth(1));
  await on(src(2));
});

test("CA-5: el foco en el link de una fuente marca la fuente y todas sus citas", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await askAndWait(page, answerBody(sampleSources, citedDeltas), "items = [1]");
  const sources = page.getByTestId("sources");
  await sources.getByRole("heading", { level: 3, name: "Fuentes" }).click();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("source-1").getByRole("link")).toBeFocused();
  await expect(page.getByTestId("source-1")).toHaveAttribute("data-marked", "true");
  await expect(answer.getByTestId("citation").nth(0)).toHaveAttribute("data-marked", "true");
  await expect(answer.getByTestId("citation").nth(3)).toHaveAttribute("data-marked", "true");
  await expect(answer.getByTestId("citation").nth(1)).not.toHaveAttribute("data-marked");
});

test("CA-6: el clic en una cita baja hasta su fuente, la marca 2 s y cierra el aviso", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const answer = await askAndWait(page, answerBody(sampleSources, longDeltas), "Final");
  await expect(page.getByText(/^Respuesta completa en \d+ s$/)).toBeVisible();
  const url = page.url();

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("1\n2\n3\n4\n5\n6\n7\n8");
  await page.evaluate(() => window.scrollTo(0, 0));
  await answer.getByTestId("citation").first().click();

  await expect(page.getByText(/^Respuesta completa en \d+ s$/)).toBeHidden();
  const source = page.getByTestId("source-1");
  await expect(source).toBeInViewport();
  await expect(source).toHaveAttribute("data-marked", "true");
  const sBox = (await source.boundingBox())!;
  const bBox = (await box.boundingBox())!;
  expect(sBox.y + sBox.height).toBeLessThanOrEqual(bBox.y);

  await page.mouse.move(0, 0);
  await page.waitForTimeout(1000);
  await expect(source).toHaveAttribute("data-marked", "true");
  await expect(source).not.toHaveAttribute("data-marked", { timeout: 3000 });
  expect(page.url()).toBe(url);
  expect(page.context().pages()).toHaveLength(1);
});

test("CA-6: el clic cae en la cita que se toca, también entre citas seguidas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const answer = await askAndWait(page, answerBody(sampleSources, citedDeltas), "items = [1]");
  const cites = answer.getByTestId("citation");
  const source2 = page.getByTestId("source-2");
  const source3 = page.getByTestId("source-3");

  const clickCenter = async (index: number) => {
    await cites.nth(index).scrollIntoViewIfNeeded();
    const b = (await cites.nth(index).boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    // Sin el puntero encima, solo el clic puede marcar la fuente.
    await page.mouse.move(0, 0);
  };

  await clickCenter(1);
  await expect(source2).toHaveAttribute("data-marked", "true");
  await expect(source3).not.toHaveAttribute("data-marked");

  await page.waitForTimeout(1200);
  await clickCenter(2);
  await expect(source3).toHaveAttribute("data-marked", "true");
  await expect(source2).not.toHaveAttribute("data-marked");

  // Pasaron más de 2 s desde el primer clic: la marca nueva sigue porque el temporizador se reinició.
  await page.waitForTimeout(1200);
  await expect(source3).toHaveAttribute("data-marked", "true");
  await expect(source3).not.toHaveAttribute("data-marked", { timeout: 3000 });
});

test("CA-5: el tooltip de la cita muestra el título y la ruta de su fuente", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await askAndWait(page, answerBody(sampleSources, citedDeltas), "items = [1]");
  const cites = answer.getByTestId("citation");
  const tooltip = page.getByTestId("citation-tooltip");
  await expect(cites).toHaveCount(5);

  await cites.nth(0).hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText("Optional parameters");
  await expect(tooltip).toContainText("Query Parameters");

  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();

  await page.getByRole("heading", { level: 2, name: "¿Qué es Depends?" }).click();
  await page.keyboard.press("Tab");
  await expect(cites.nth(0)).toBeFocused();
  await expect(tooltip).toBeVisible();

  await cites.nth(2).hover();
  await expect(tooltip).toContainText("Features");
});

test("CA-5: con movimiento reducido el tooltip no se anima, ni la primera vez", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 768 });
  const answer = await askAndWait(page, answerBody(sampleSources, citedDeltas), "items = [1]");
  const tooltip = page.getByTestId("citation-tooltip");

  await answer.getByTestId("citation").nth(0).hover();
  await expect(tooltip).toBeVisible();
  expect(await tooltip.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");

  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
});

// El teal de DESIGN.md marca lo que se puede tocar.
const TEAL = "rgb(0, 121, 107)";

// Posición en la página (no en la ventana) y tamaño.
const pageBox = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
  });

async function askByHand(page: Page, lang: (typeof languages)[number]) {
  const stream = await streamAskByHand(page);
  await page.goto(`/${lang.lang}`);
  await page.getByRole("textbox", { name: lang.label }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: lang.button }).click();
  return stream;
}

async function finish(stream: Awaited<ReturnType<typeof streamAskByHand>>) {
  await stream.push(sse([["done", DONE]]));
  await stream.close();
}

const partial = sse([
  ["sources", sampleSources],
  ["delta", { text: "Usa Depends [1]." }],
]);

for (const t of languages) {
  test(`CA-4: en /${t.lang} la cita no hace nada hasta que aparecen las fuentes, y entonces funciona sin moverse`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1360, height: 768 });
    const stream = await askByHand(page, t);
    await stream.push(partial);

    const answer = page.getByTestId("answer");
    const cite = answer.getByTestId("citation");
    const button = page.getByRole("button", { name: t.name });
    const tooltip = page.getByTestId("citation-tooltip");
    const marked = page.locator("[data-marked]");
    await expect(answer).toContainText("Usa Depends");
    await expect(cite).toHaveText("1");
    await expect(cite).toHaveAttribute("data-source-id", "1");
    await expect(cite).toHaveAttribute("data-occurrence", "0");
    await expect(button).toHaveCount(0);
    await expect(answer.getByRole("button")).toHaveCount(0);

    // La pastilla, con su fondo, y el número sin teal.
    const number = cite.getByText("1", { exact: true });
    await expect(number).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(number).not.toHaveCSS("color", TEAL);
    const background = await number.evaluate((el) => getComputedStyle(el).backgroundColor);
    // La entrada del bloque de la respuesta mueve el texto: se mide cuando terminó.
    await page.waitForTimeout(800);
    const before = await pageBox(cite);

    await page.getByRole("heading", { level: 2, name: "¿Qué es Depends?" }).click();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      await expect(cite).not.toBeFocused();
    }

    await cite.hover();
    // Más que la demora del tooltip.
    await page.waitForTimeout(800);
    await expect(tooltip).toHaveCount(0);
    await expect(marked).toHaveCount(0);
    await cite.click();
    await expect(cite).not.toBeFocused();
    await page.waitForTimeout(400);
    await expect(tooltip).toHaveCount(0);
    await expect(marked).toHaveCount(0);
    await page.mouse.move(0, 0);

    await finish(stream);
    await expect(page.getByTestId("source-1")).toBeVisible();
    await expect(button).toHaveCount(1);
    // El clic de antes no quedó pendiente.
    await expect(marked).toHaveCount(0);
    await expect(number).toHaveCSS("color", TEAL);
    await expect(number).toHaveCSS("background-color", background);

    const after = await pageBox(cite);
    for (const key of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(after[key] - before[key]), key).toBeLessThanOrEqual(1);
    }

    await button.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText("Optional parameters");
    await expect(button).toHaveAttribute("data-marked", "true");
    await expect(page.getByTestId("source-1")).toHaveAttribute("data-marked", "true");
    await page.mouse.move(0, 0);
    await expect(marked).toHaveCount(0);
    await button.click();
    await page.mouse.move(0, 0);
    await expect(page.getByTestId("source-1")).toHaveAttribute("data-marked", "true");
  });
}

// El Chromium sin ventana oculta las barras de scroll, así que el corrimiento del texto no se puede
// medir: se comprueba que el espacio de la barra ya está reservado antes de que aparezcan las fuentes.
for (const t of languages) {
  test(`CA-4: en /${t.lang} a 1024px el espacio de la barra de scroll está reservado antes y después de las fuentes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const stream = await askByHand(page, t);
    await stream.push(partial);

    const root = page.locator("html");
    await expect(page.getByTestId("answer")).toContainText("Usa Depends");
    await expect(page.getByTestId("sources")).toHaveCount(0);
    await expect(root).toHaveCSS("scrollbar-gutter", "stable");

    await finish(stream);
    await expect(page.getByTestId("sources")).toBeVisible();
    await expect(root).toHaveCSS("scrollbar-gutter", "stable");
  });
}

test.describe("con movimiento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("CA-4: al activarse, la cita no repite el fundido", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 768 });
    const stream = await askByHand(page, languages[0]);
    // Cuenta los fundidos que arrancan en una cita.
    await page.evaluate(() => {
      const w = window as unknown as { __fades: number };
      w.__fades = 0;
      const citation = '[data-testid="citation"]';
      document.addEventListener("animationstart", (event) => {
        const el = event.target as Element;
        if (el.closest(citation) || (el.matches(".word") && el.querySelector(citation))) w.__fades += 1;
      });
    });
    const fades = () => page.evaluate(() => (window as unknown as { __fades: number }).__fades);

    await stream.push(partial);
    await expect(page.getByTestId("answer")).toContainText("Usa Depends");
    await expect.poll(fades).toBe(1);

    await finish(stream);
    await expect(page.getByRole("button", { name: "Fuente 1: Optional parameters" })).toBeVisible();
    await page.waitForTimeout(800);
    expect(await fades()).toBe(1);
  });
});
