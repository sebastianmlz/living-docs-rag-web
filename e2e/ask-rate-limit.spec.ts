import { expect, test, type Page } from "@playwright/test";

import { fulfillError, mockAsk } from "./support/ask";

test.use({ reducedMotion: "reduce" });

const QUESTION = "¿Qué es Depends?";

const texts = {
  es: {
    label: "Tu pregunta",
    button: "Preguntar",
    retry: "Reintentar",
    title: "Llegaste al límite de preguntas de hoy",
    body: "Esta demo tiene un límite diario de preguntas por visitante.",
    hint: "Vuelve más tarde.",
    resetsAt: (time: string, remaining: string) => `Se renueva a las ${time} (en ${remaining}).`,
    resetsAtStart: (time: string) => `Se renueva a las ${time}`,
    lessThanMinute: "menos de 1 min",
    expired: "Ya puedes preguntar de nuevo.",
  },
  en: {
    label: "Your question",
    button: "Ask",
    retry: "Retry",
    title: "You've reached today's question limit",
    body: "This demo has a daily question limit per visitor.",
    hint: "Come back later.",
    resetsAt: (time: string, remaining: string) => `It resets at ${time} (in ${remaining}).`,
    resetsAtStart: (time: string) => `It resets at ${time}`,
    lessThanMinute: "less than 1 min",
    expired: "You can ask again now.",
  },
} as const;

type Lang = keyof typeof texts;

const exposeHeaders = {
  "Access-Control-Expose-Headers": "Retry-After",
};

async function mockRateLimit(page: Page, retryAfter: string | null) {
  await mockAsk(page, (route) =>
    fulfillError(route, 429, "rate_limited", retryAfter === null ? {} : { ...exposeHeaders, "Retry-After": retryAfter }),
  );
}

async function ask(page: Page, lang: Lang) {
  const t = texts[lang];
  const box = page.getByRole("textbox", { name: t.label });
  await box.fill(QUESTION);
  await page.getByRole("button", { name: t.button }).click();
  return box;
}

test.describe("cuenta en UTC", () => {
  test.use({ timezoneId: "UTC" });

  for (const lang of ["es", "en"] as const) {
    const t = texts[lang];
    test(`CA-4: en /${lang} el 429 muestra la cuenta y bloquea la caja`, async ({ page }) => {
      await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
      await mockRateLimit(page, "18750");
      await page.goto(`/${lang}`);
      const box = await ask(page, lang);

      const card = page.getByTestId("ask-error");
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("data-kind", "rate_limited");
      await expect(card).toContainText(t.title);
      await expect(card).toContainText(t.body);

      const countdown = page.getByTestId("rate-limit-countdown");
      await expect(countdown).toHaveText(t.resetsAt("14:12", "5 h 12 min"));
      await expect(box).toBeDisabled();
      await expect(box).toHaveValue(QUESTION);
      await expect(page.getByRole("button", { name: t.button })).toBeDisabled();
      await expect(card.getByRole("button", { name: t.retry })).toHaveCount(0);

      const visible = page.getByTestId("rate-limit-visible");
      await expect(visible).toBeVisible();
      await expect(visible).toContainText(t.resetsAtStart("14:12"));
      await expect(page.getByTestId("rate-limit-hours")).toHaveAttribute("data-value", "5");
      await expect(page.getByTestId("rate-limit-minutes")).toHaveAttribute("data-value", "12");

      await page.clock.runFor(60_000);
      await expect(countdown).toHaveText(t.resetsAt("14:12", "5 h 11 min"));
      await expect(page.getByTestId("rate-limit-minutes")).toHaveAttribute("data-value", "11");
    });
  }

  test("CA-4 y CA-5: la cuenta llega a cero y la caja se habilita", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
    await mockRateLimit(page, "90");
    await page.goto("/es");
    const box = await ask(page, "es");

    const t = texts.es;
    const countdown = page.getByTestId("rate-limit-countdown");
    const visible = page.getByTestId("rate-limit-visible");
    await expect(countdown).toHaveText(t.resetsAt("09:01", "1 min"));
    await expect(page.getByTestId("rate-limit-minutes")).toHaveAttribute("data-value", "1");
    await expect(page.getByTestId("rate-limit-hours")).toHaveCount(0);

    await page.clock.runFor(31_000);
    await expect(countdown).toHaveText(t.resetsAt("09:01", t.lessThanMinute));
    await expect(visible).toContainText(t.lessThanMinute);
    await expect(page.getByTestId("rate-limit-minutes")).toHaveCount(0);

    await page.clock.runFor(60_000);
    await expect(countdown).toHaveText(t.expired);
    await expect(visible).toContainText(t.expired);
    await expect(box).toBeEnabled();
    await expect(page.getByRole("button", { name: t.button })).toBeEnabled();
    await expect(box).toHaveValue(QUESTION);
  });
});

test.describe("cuenta en hora local", () => {
  test.use({ timezoneId: "America/La_Paz" });

  test("CA-4: la hora de renovación es la local del visitante", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
    await mockRateLimit(page, "18750");
    await page.goto("/es");
    await ask(page, "es");

    await expect(page.getByTestId("rate-limit-countdown")).toHaveText(
      texts.es.resetsAt("10:12", "5 h 12 min"),
    );
    await expect(page.getByTestId("rate-limit-visible")).toContainText(texts.es.resetsAtStart("10:12"));
  });
});

test.describe("aviso y foco al desbloquear", () => {
  test.use({ timezoneId: "UTC" });

  test("CA-5: al llegar a cero se anuncia una sola vez y el foco pasa a la caja", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-15T09:00:00Z") });
    await mockRateLimit(page, "150");
    await page.goto("/es");
    const box = await ask(page, "es");
    const t = texts.es;

    const card = page.getByTestId("ask-error");
    await expect(page.getByTestId("rate-limit-countdown")).toHaveText(t.resetsAt("09:02", "2 min"));

    // La región ya está montada y vacía mientras corre la cuenta.
    const region = card.getByRole("status");
    await expect(region).toHaveCount(1);
    await expect(region).toHaveText("");

    // Un cambio de minuto no se anuncia.
    await page.clock.runFor(60_000);
    await expect(page.getByTestId("rate-limit-countdown")).toHaveText(t.resetsAt("09:02", "1 min"));
    await expect(region).toHaveText("");
    await expect(box).toBeDisabled();

    await page.clock.runFor(95_000);
    await expect(page.getByTestId("rate-limit-countdown")).toHaveText(t.expired);
    await expect(region).toHaveText(t.expired);
    await expect(page.getByRole("status").filter({ hasText: t.expired })).toHaveCount(1);
    await expect(box).toBeEnabled();
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(QUESTION);
  });
});

for (const [name, header] of [
  ["sin Retry-After", null],
  ["con Retry-After inválido", "abc"],
  ["con Retry-After que no es entero seguro", "99999999999999999"],
  ["con Retry-After de 400 dígitos", "9".repeat(400)],
  ["con Retry-After fuera del rango de fechas", "10000000000000"],
] as const) {
  test(`CA-5: ${name} la tarjeta sale sin cuenta y la caja queda habilitada`, async ({ page }) => {
    await mockRateLimit(page, header);
    await page.goto("/es");
    const box = await ask(page, "es");

    const card = page.getByTestId("ask-error");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-kind", "rate_limited");
    await expect(card).toContainText(texts.es.hint);
    await expect(page.getByTestId("rate-limit-countdown")).toHaveCount(0);
    await expect(card).not.toContainText("NaN");
    await expect(box).toBeEnabled();
    await expect(page.getByRole("button", { name: texts.es.button })).toBeEnabled();
  });
}
