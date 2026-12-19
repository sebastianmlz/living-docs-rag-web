import { expect, type Page, test } from "@playwright/test";

import { wordDelays } from "../src/lib/i18n/word-delays";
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

// CA-12: la reescritura de la portada.

type Leaving = Window & { __leaving?: boolean };

async function readWords(page: Page) {
  return page.$$eval("[data-lang-text] .word", (nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      return {
        name: style.animationName,
        delay: style.animationDelay,
        drawn: node.getClientRects().length > 0,
      };
    }),
  );
}

function toMs(delay: string) {
  return delay.endsWith("ms") ? parseFloat(delay) : parseFloat(delay) * 1000;
}

// Devuelve "ok" o qué falló, para que `expect.poll` espere a que el provider asigne las demoras.
async function checkWords(page: Page) {
  const words = await readWords(page);
  if (words.length === 0) return "no hay palabras";
  const notAnimated = words.filter((word) => word.name !== "word-in");
  if (notAnimated.length > 0) return `${notAnimated.length} palabras sin word-in`;
  const drawn = words.filter((word) => word.drawn);
  const expected = wordDelays(drawn.length);
  const wrong = drawn.findIndex((word, i) => Math.abs(toMs(word.delay) - expected[i]) > 1);
  if (wrong !== -1) {
    return `la palabra ${wrong} de ${drawn.length} tiene demora ${drawn[wrong].delay}, esperaba ${expected[wrong]} ms`;
  }
  return "ok";
}

test.describe("reescritura por palabras, con movimiento", () => {
  test.use({ locale: "es-ES", reducedMotion: "no-preference" });

  test("CA-12: la portada se reescribe palabra por palabra, de arriba hacia abajo, en los dos sentidos", async ({
    page,
  }) => {
    await mockHealth(page);
    await page.goto("/es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    // Antes del cambio hay textos marcados, pero ninguno va por palabras.
    expect(await page.locator("[data-lang-text]").count()).toBeGreaterThan(0);
    await expect(page.locator("[data-lang-text] .word")).toHaveCount(0);

    for (const { from, to } of directions) {
      const a = texts[from];
      const b = texts[to];

      await page
        .getByRole("group", { name: a.group })
        .getByRole("button", { name: b.name })
        .click();
      await expect(page.locator("html")).toHaveAttribute("lang", to);

      await expect.poll(() => checkWords(page)).toBe("ok");

      // Cada texto sigue entero para quien lo lee.
      await expect(page.getByRole("heading", { level: 1, name: b.heading })).toBeVisible();
      for (const example of b.examples) {
        await expect(
          page.getByTestId("examples").getByRole("button", { name: example, exact: true }),
        ).toBeVisible();
      }
      await expect(page.getByRole("textbox", { name: b.box })).toBeVisible();
      await expect(page.getByRole("button", { name: b.submit, exact: true })).toBeVisible();
      await expect(page.getByTestId("disclaimer")).toHaveText(b.disclaimer);
      await expect(page.locator("p").filter({ hasText: b.subtitle })).toMatchAriaSnapshot(
        `- paragraph: ${JSON.stringify(b.subtitle)}`,
      );

      // Las palabras cubren la portada, la caja y el pie.
      const covered = await page.$$eval("[data-lang-text] .word", (nodes) =>
        nodes.map((node) => node.closest("[data-lang-text]")?.textContent ?? ""),
      );
      for (const piece of [b.heading, b.subtitle, b.examples[0], b.submit, b.disclaimer]) {
        expect(covered.some((text) => text.includes(piece)), `sin palabras en: ${piece}`).toBe(
          true,
        );
      }
    }
  });
});

test.describe("reescritura por palabras, con movimiento reducido", () => {
  test.use({ locale: "es-ES", reducedMotion: "reduce" });

  test("CA-12: con movimiento reducido el cambio es instantáneo: sin borrado y sin palabras", async ({
    page,
  }) => {
    await mockHealth(page);
    await page.goto("/es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.evaluate(() => {
      (window as Leaving).__leaving = false;
      new MutationObserver(() => {
        if (document.documentElement.hasAttribute("data-lang-leaving")) {
          (window as Leaving).__leaving = true;
        }
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-lang-leaving"],
      });
    });

    for (const { from, to } of directions) {
      await page
        .getByRole("group", { name: texts[from].group })
        .getByRole("button", { name: texts[to].name })
        .click();
      await expect(page.locator("html")).toHaveAttribute("lang", to);
      await expect(
        page.getByRole("heading", { level: 1, name: texts[to].heading }),
      ).toBeVisible();

      expect(await page.locator("[data-lang-text]").count()).toBeGreaterThan(0);
      await expect(page.locator("[data-lang-text] .word")).toHaveCount(0);
      expect(await page.evaluate(() => (window as Leaving).__leaving)).toBe(false);
    }
  });
});

test.describe("transición de los botones de idioma", () => {
  test.use({ locale: "es-ES" });

  test("CA-12: con movimiento reducido, los botones de idioma no tienen transición", async ({
    page,
  }) => {
    await mockHealth(page);
    await page.goto("/es");
    const group = page.getByRole("group", { name: texts.es.group });

    for (const name of [texts.es.name, texts.en.name]) {
      await expect(group.getByRole("button", { name })).toHaveCSS("transition-property", "none");
    }
  });

  test.describe("con movimiento", () => {
    test.use({ reducedMotion: "no-preference" });

    test("CA-12: sin la preferencia, los botones de idioma sí transicionan el color", async ({
      page,
    }) => {
      await mockHealth(page);
      await page.goto("/es");
      const group = page.getByRole("group", { name: texts.es.group });

      for (const name of [texts.es.name, texts.en.name]) {
        await expect(group.getByRole("button", { name })).toHaveCSS(
          "transition-property",
          /(^|, )color(,|$)/,
        );
      }
    });
  });
});
