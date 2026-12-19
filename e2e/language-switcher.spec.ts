import { expect, test } from "@playwright/test";

import { mockHealth } from "./support/health";

type Marked = Window & { __sinRecarga?: boolean };

test.use({ reducedMotion: "reduce" });

const texts = {
  es: {
    name: "Español",
    group: "Idioma",
    title: "living-docs-rag: pregúntale a la documentación de FastAPI",
    description:
      "Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.",
    heading: "¿Qué quieres saber de FastAPI?",
    subtitle: "Las respuestas salen de la documentación oficial y citan sus fuentes.",
    examplesLabel: "Pregunta con un clic:",
    examples: [
      "¿Cómo declaro un parámetro de query opcional?",
      "¿Cómo comparto lógica entre endpoints con Depends?",
      "¿Cómo lanzo varios workers de Uvicorn?",
    ],
    box: "Tu pregunta",
    placeholder: "Pregunta algo sobre FastAPI…",
    submit: "Preguntar",
    disclaimer: "Proyecto independiente, no afiliado a FastAPI.",
    toDark: "Cambiar a modo oscuro",
  },
  en: {
    name: "English",
    group: "Language",
    title: "living-docs-rag: ask the FastAPI docs",
    description:
      "Ask questions about the FastAPI documentation and get answers that cite their sources.",
    heading: "What do you want to know about FastAPI?",
    subtitle: "Answers come from the official documentation and cite their sources.",
    examplesLabel: "Ask with one click:",
    examples: [
      "How do I declare an optional query parameter?",
      "How do I share logic between endpoints with Depends?",
      "How do I run multiple Uvicorn workers?",
    ],
    box: "Your question",
    placeholder: "Ask something about FastAPI…",
    submit: "Ask",
    disclaimer: "Independent project, not affiliated with FastAPI.",
    toDark: "Switch to dark mode",
  },
} as const;

const directions = [
  { from: "es", to: "en" },
  { from: "en", to: "es" },
] as const;

for (const { from, to } of directions) {
  const a = texts[from];
  const b = texts[to];

  test.describe(`de ${from} a ${to}`, () => {
    test.use({ locale: from === "es" ? "es-ES" : "en-US" });

    test(`CA-2: elegir ${b.name} cambia toda la interfaz sin navegar, sin recargar y sin sumar historial`, async ({
      page,
    }) => {
      await mockHealth(page);
      await page.goto(`/${from}`);
      await page.evaluate(() => {
        (window as Marked).__sinRecarga = true;
      });
      const url = page.url();
      const history = await page.evaluate(() => window.history.length);

      const group = page.getByRole("group", { name: a.group });
      await expect(group.getByRole("button", { name: a.name })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(group.getByRole("button", { name: b.name })).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      await group.getByRole("button", { name: b.name }).click();
      await expect(page.locator("html")).toHaveAttribute("lang", to);

      // La interfaz, en el idioma nuevo.
      await expect(page).toHaveTitle(b.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        b.description,
      );
      await expect(page.getByRole("heading", { level: 1, name: b.heading })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: a.heading })).toHaveCount(0);
      await expect(page.getByText(b.subtitle)).toBeVisible();
      await expect(page.getByText(a.subtitle)).toHaveCount(0);
      const examples = page.getByTestId("examples");
      await expect(examples.getByText(b.examplesLabel, { exact: true })).toBeVisible();
      await expect(examples.getByRole("button")).toHaveText([...b.examples]);
      const box = page.getByRole("textbox", { name: b.box });
      await expect(box).toBeVisible();
      await expect(box).toHaveAttribute("placeholder", b.placeholder);
      await expect(page.getByRole("button", { name: b.submit, exact: true })).toBeVisible();
      await expect(page.getByTestId("disclaimer")).toHaveText(b.disclaimer);
      await expect(page.getByRole("banner").getByRole("button", { name: b.toDark })).toBeVisible();

      // El selector, en el idioma nuevo, con el foco en el botón elegido.
      const groupNow = page.getByRole("group", { name: b.group });
      const chosen = groupNow.getByRole("button", { name: b.name });
      await expect(chosen).toHaveAttribute("aria-pressed", "true");
      await expect(groupNow.getByRole("button", { name: a.name })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect(chosen).toBeFocused();

      // La página es la misma: sin recarga, sin navegar y sin un paso más en el historial.
      expect(await page.evaluate(() => (window as Marked).__sinRecarga)).toBe(true);
      expect(page.url()).toBe(url);
      expect(await page.evaluate(() => window.history.length)).toBe(history);
    });

    test(`CA-2: elegir ${a.name}, el idioma actual, no cambia nada`, async ({ page }) => {
      await mockHealth(page);
      await page.goto(`/${from}`);
      await page.evaluate(() => {
        (window as Marked).__sinRecarga = true;
      });
      const url = page.url();
      const history = await page.evaluate(() => window.history.length);

      const current = page.getByRole("group", { name: a.group }).getByRole("button", {
        name: a.name,
      });
      await current.click();

      await expect(page.locator("html")).toHaveAttribute("lang", from);
      await expect(page).toHaveTitle(a.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        a.description,
      );
      await expect(page.getByRole("heading", { level: 1, name: a.heading })).toBeVisible();
      await expect(page.getByTestId("examples").getByRole("button")).toHaveText([...a.examples]);
      await expect(page.getByRole("textbox", { name: a.box })).toBeVisible();
      await expect(current).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => (window as Marked).__sinRecarga)).toBe(true);
      expect(page.url()).toBe(url);
      expect(await page.evaluate(() => window.history.length)).toBe(history);
    });
  });
}

for (const { from, to } of directions) {
  const a = texts[from];
  const b = texts[to];

  test.describe(`recordar el idioma, de ${from} a ${to}`, () => {
    test.use({ locale: from === "es" ? "es-ES" : "en-US" });

    test(`CA-3: el idioma elegido (${to}) sobrevive a recargar, a volver a entrar y a Atrás`, async ({
      page,
      baseURL,
    }) => {
      await mockHealth(page);
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("lang", from);

      await page
        .getByRole("group", { name: a.group })
        .getByRole("button", { name: b.name })
        .click();
      await expect(page.locator("html")).toHaveAttribute("lang", to);

      const expectChosen = async () => {
        expect(page.url()).toBe(`${baseURL}/`);
        await expect(page.locator("html")).toHaveAttribute("lang", to);
        await expect(page).toHaveTitle(b.title);
        await expect(
          page.getByRole("heading", { level: 1, name: b.heading }),
        ).toBeVisible();
      };

      await page.reload();
      await expectChosen();

      await page.goto("/");
      await expectChosen();

      // Ir a otra página del mismo sitio y volver con Atrás.
      await page.goto("/fr");
      await page.goBack();
      await page.waitForURL(`${baseURL}/`);
      await expectChosen();
    });
  });
}
