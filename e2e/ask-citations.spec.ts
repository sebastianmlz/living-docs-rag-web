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

async function ask(page: Page, body: string, lang = "es") {
  const t = languages.find((l) => l.lang === lang)!;
  await mockAsk(page, (route) => fulfillSse(route, body));
  await page.goto(`/${lang}`);
  await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: t.button }).click();
  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer).toContainText("items = [1]");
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

test("CA-6: un clic antes de done deja la fuente a la vista aunque sigan llegando deltas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const stream = await streamAskByHand(page);
  await page.goto("/es");
  const textbox = page.getByRole("textbox", { name: "Tu pregunta" });
  await textbox.fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const filler = "Párrafo de relleno para alargar la respuesta.\n\n";
  const delta = (text: string) => sse([["delta", { text }]]);
  await stream.push(sse([["sources", sampleSources]]));
  await stream.push(delta("Primero [1].\n\n" + filler.repeat(40)));
  const answer = page.getByTestId("answer");
  await expect(answer.getByTestId("citation")).toHaveCount(1);
  await expect(answer).toContainText("relleno");

  await page.evaluate(() => window.scrollTo(0, 0));
  await answer.getByTestId("citation").first().click();
  await page.mouse.move(0, 0);

  const source = page.getByTestId("source-1");
  await expect(source).toBeInViewport();
  await expect(source).toHaveAttribute("data-marked", "true");

  // Siguen llegando deltas, y luego done, dentro de los 2 s de la marca.
  await stream.push(delta(filler.repeat(40) + "Final."));
  await expect(answer).toContainText("Final");
  await expect(source).toBeInViewport();
  await expect(source).toHaveAttribute("data-marked", "true");
  await stream.push(sse([["done", DONE]]));
  await stream.close();
  await expect(answer).toHaveAttribute("aria-busy", "false");

  await expect(source).toBeInViewport();
  const toast = page.getByText(/^Respuesta completa en \d+ s$/);
  if (await toast.isVisible()) {
    const t = (await toast.boundingBox())!;
    const s = (await source.boundingBox())!;
    expect(s.y + s.height <= t.y || t.y + t.height <= s.y).toBe(true);
  }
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
