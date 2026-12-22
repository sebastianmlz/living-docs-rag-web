import { expect, test } from "@playwright/test";

import { answerBody, fulfillSse, mockAsk, sampleSources, sse, streamAskByHand } from "./support/ask";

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

const codeBody = sse([
  ["sources", []],
  ["delta", { text: "```python\nfrom fastapi import FastAPI\napp = FastAPI()\n```" }],
  ["done", { retrieval_ms: 40, llm_called: true }],
]);

test("CA-7: el bloque de código muestra su lenguaje y copia el código", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockAsk(page, (route) => fulfillSse(route, codeBody));
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Cómo creo la app?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");

  const block = answer.getByTestId("code-block");
  await expect(block).toContainText("python");
  await expect(block).toContainText("app = FastAPI()");

  await answer.getByRole("button", { name: "Copiar código" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // Chromium en Windows agrega "\r" al leer el portapapeles.
  expect(copied.replace(/\r\n/g, "\n")).toBe("from fastapi import FastAPI\napp = FastAPI()");
});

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

// Así cierra a veces el modelo un bloque de código. Va en partes, con la cita cortada entre dos deltas.
const citedCodeDeltas = [
  "Declara una lista [1]:\n\n```python\nfiles: list[UploadFile]\n``` [",
  "1]\n\nTambién puedes usar `File()`:\n\n```python\nfiles: list[bytes]\n``` [2]",
];

test("una cita pegada al cierre de un bloque de código no mete el resto de la respuesta en el código", async ({
  page,
}) => {
  await mockAsk(page, (route) => fulfillSse(route, answerBody(sampleSources, citedCodeDeltas)));
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Cómo subo varios archivos?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const answer = page.getByTestId("answer");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(answer.getByTestId("code-block")).toHaveCount(2);
  await expect(answer).not.toContainText("```");
  await expect(answer.getByRole("paragraph").filter({ hasText: "También puedes usar" })).toBeVisible();
  await expect(answer.getByTestId("citation")).toHaveText(["1", "1", "2"]);
  await expect(page.getByTestId("source-2")).toHaveAttribute("data-cited", "true");
});

test("mientras se escribe, la cita a medio llegar tampoco entra en el código", async ({ page }) => {
  const stream = await streamAskByHand(page);
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Cómo subo varios archivos?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect.poll(stream.count).toBe(1);

  await stream.push(sse([["sources", sampleSources], ["delta", { text: citedCodeDeltas[0] }]]));
  const block = page.getByTestId("answer").getByTestId("code-block");
  await expect(block).toContainText("files: list[UploadFile]");
  await expect(block).not.toContainText("```");
});
