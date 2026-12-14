import { expect, type Page, test } from "@playwright/test";

import { answerBody, fulfillSse, mockAsk, sampleSources, citedDeltas } from "./support/ask";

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
