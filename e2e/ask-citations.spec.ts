import { expect, type Locator, type Page, test } from "@playwright/test";

import { answerBody, citedDeltas, fulfillSse, longDeltas, mockAsk, sampleSources } from "./support/ask";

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
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + 0.5);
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

  const b1 = (await cites.nth(1).boundingBox())!;
  await page.mouse.click(b1.x + b1.width / 2, b1.y + b1.height / 2);
  await expect(page.getByTestId("source-2")).toHaveAttribute("data-marked", "true");
  await expect(page.getByTestId("source-3")).not.toHaveAttribute("data-marked");

  const b2 = (await cites.nth(2).boundingBox())!;
  await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await expect(page.getByTestId("source-3")).toHaveAttribute("data-marked", "true");
  await expect(page.getByTestId("source-2")).not.toHaveAttribute("data-marked");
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
