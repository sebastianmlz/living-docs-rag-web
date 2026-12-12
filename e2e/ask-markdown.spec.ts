import { expect, test } from "@playwright/test";

import { fulfillSse, mockAsk, sse } from "./support/ask";

test.use({ reducedMotion: "reduce" });

// Los `delta` parten el markdown a mitad de palabra, como llegan en un stream real.
const markdownBody = sse([
  ["sources", []],
  ["delta", { text: "## Tí" }],
  ["delta", { text: "tulo\n\n- uno\n- dos\n\n**negr" }],
  [
    "delta",
    {
      text: "ita** y `Depends`\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n[docs](https://fastapi.tiangolo.com/)\n\n![diagrama](https://example.com/x.png)\n\n<b>hola</b>",
    },
  ],
  ["done", { retrieval_ms: 40, llm_called: true }],
]);

test("CA-6: la respuesta se muestra como markdown, con links seguros, sin imágenes ni HTML", async ({
  page,
}) => {
  await mockAsk(page, (route) => fulfillSse(route, markdownBody));
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");

  await expect(answer.getByRole("heading", { name: "Título" })).toBeVisible();
  await expect(answer.getByRole("listitem")).toHaveCount(2);
  await expect(answer.locator("strong")).toHaveText("negrita");
  await expect(answer.locator("code")).toHaveText("Depends");
  await expect(answer.getByRole("table")).toBeVisible();

  const link = answer.getByRole("link", { name: "docs" });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");

  await expect(answer.locator("img")).toHaveCount(0);
  await expect(answer.getByText("diagrama")).toBeVisible();

  await expect(answer.getByText("<b>hola</b>")).toBeVisible();
  await expect(answer.locator("b")).toHaveCount(0);
});
