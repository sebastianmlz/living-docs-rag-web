import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

import {
  deferred,
  fulfillError,
  fulfillSse,
  happyBody,
  mockAsk,
  sse,
  streamAskByHand,
  watchForText,
} from "./support/ask";
import { hydrated } from "./support/composer";
import { mockHealth } from "./support/health";

test.use({ reducedMotion: "reduce" });

// Sin esto, `/health` depende del DNS y podría aparecer el estado de la carga.
test.beforeEach(async ({ page }) => {
  await mockHealth(page);
});

const cors = { "Access-Control-Allow-Origin": "*" };

const sources = [
  "sources",
  [{ id: 1, section: "Depends", url: "https://fastapi.tiangolo.com/", path: "tutorial/dependencies" }],
] as [string, unknown];

const base = {
  es: { label: "Tu pregunta", button: "Preguntar", retry: "Reintentar", complete: /^Respuesta completa en \d+ s$/ },
  en: { label: "Your question", button: "Ask", retry: "Retry", complete: /^Answer complete in \d+ s$/ },
} as const;

type Lang = "es" | "en";

const kinds = {
  quota_exhausted: {
    es: ["La demo agotó sus preguntas de hoy", "El modelo que responde tiene un límite diario compartido por todos los visitantes, y ya se alcanzó.", "Vuelve mañana."],
    en: ["The demo has used up today's questions", "The model behind the answers has a daily limit shared by all visitors, and it has been reached.", "Come back tomorrow."],
  },
  unavailable: {
    es: ["El modelo no está disponible ahora", "El servidor respondió, pero no pudo generar la respuesta.", "Intenta de nuevo en un momento."],
    en: ["The model isn't available right now", "The server responded, but couldn't generate the answer.", "Try again in a moment."],
  },
  network: {
    es: ["No se pudo conectar con el servidor", "La pregunta no llegó al servidor: puede ser tu conexión, o que el servidor esté arrancando.", "Intenta de nuevo en un momento."],
    en: ["Couldn't connect to the server", "The question didn't reach the server: it may be your connection, or the server may be starting up.", "Try again in a moment."],
  },
  generic: {
    es: ["No se pudo completar la respuesta", "Algo falló al consultar la documentación: puede ser la conexión o el servidor.", "Intenta de nuevo en un momento."],
    en: ["The answer couldn't be completed", "Something went wrong while querying the docs: it may be the connection or the server.", "Try again in a moment."],
  },
} as const;

type Kind = keyof typeof kinds;

type Failure = {
  ca: string;
  name: string;
  kind: Kind;
  respond: (route: Route) => Promise<void> | void;
  partial?: boolean;
  langs: Lang[];
};

const errorEvent = (code: string) =>
  sse([sources, ["delta", { text: "Texto parcial" }], ["error", { code, message: "mensaje-interno-api" }]]);

const failures: Failure[] = [
  { ca: "CA-6", name: "503 quota_exhausted", kind: "quota_exhausted", respond: (r) => fulfillError(r, 503, "quota_exhausted"), langs: ["es", "en"] },
  { ca: "CA-6", name: "evento error quota_exhausted", kind: "quota_exhausted", respond: (r) => fulfillSse(r, errorEvent("quota_exhausted")), partial: true, langs: ["es"] },
  { ca: "CA-7", name: "503 unavailable", kind: "unavailable", respond: (r) => fulfillError(r, 503, "unavailable"), langs: ["es", "en"] },
  { ca: "CA-7", name: "503 not_configured", kind: "unavailable", respond: (r) => fulfillError(r, 503, "not_configured"), langs: ["es"] },
  { ca: "CA-7", name: "evento error unavailable", kind: "unavailable", respond: (r) => fulfillSse(r, errorEvent("unavailable")), partial: true, langs: ["es"] },
  { ca: "CA-8", name: "error de red", kind: "network", respond: (r) => r.abort(), langs: ["es", "en"] },
  {
    ca: "CA-8",
    name: "422 pregunta inválida",
    kind: "generic",
    respond: (r) =>
      r.fulfill({ status: 422, contentType: "application/json", headers: cors, body: JSON.stringify({ detail: [] }) }),
    langs: ["es"],
  },
  { ca: "CA-8", name: "500 con code desconocido", kind: "generic", respond: (r) => fulfillError(r, 500, "otro_codigo"), langs: ["es"] },
  {
    ca: "CA-8",
    name: "evento conocido con datos inválidos",
    kind: "generic",
    respond: (r) => fulfillSse(r, sse([sources, ["delta", { text: "Texto parcial" }], ["delta", "{no es json"]])),
    partial: true,
    langs: ["es"],
  },
  {
    ca: "CA-8",
    name: "stream sin done",
    kind: "generic",
    respond: (r) => fulfillSse(r, sse([sources, ["delta", { text: "Texto parcial" }]])),
    partial: true,
    langs: ["es"],
  },
];

for (const failure of failures) {
  for (const lang of failure.langs) {
    const t = base[lang];
    const [title, body, hint] = kinds[failure.kind][lang];
    const retryable = failure.kind !== "quota_exhausted";
    test(`${failure.ca}: en /${lang} ${failure.name} muestra la tarjeta ${failure.kind}`, async ({ page }) => {
      await mockAsk(page, failure.respond);
      await page.goto(`/${lang}`);

      const box = page.getByRole("textbox", { name: t.label });
      await box.fill("¿Qué es Depends?");
      await page.getByRole("button", { name: t.button }).click();

      const card = page.getByTestId("ask-error");
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute("role", "alert");
      await expect(card).toHaveAttribute("data-kind", failure.kind);
      await expect(card).toContainText(title);
      await expect(card).toContainText(body);
      await expect(card).toContainText(hint);
      await expect(card).not.toContainText("mensaje-interno-api");
      await expect(page.getByText(t.complete)).toHaveCount(0);

      const retry = card.getByRole("button", { name: t.retry });
      await expect(retry).toHaveCount(retryable ? 1 : 0);

      await expect(box).toBeEnabled();
      await expect(page.getByRole("button", { name: t.button })).toBeEnabled();
      await expect(box).toBeFocused();

      if (failure.partial) {
        const answer = page.getByTestId("answer");
        await expect(answer).toContainText("Texto parcial");
        const answerBox = await answer.boundingBox();
        const cardBox = await card.boundingBox();
        expect(answerBox!.y).toBeLessThan(cardBox!.y);
      }
    });
  }
}

test("CA-8: un stream que se corta a mitad es genérico, no de red", async ({ page }) => {
  const hand = await streamAskByHand(page);
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  await hand.push(sse([sources, ["delta", { text: "Texto parcial" }]]));
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await hand.fail();

  const card = page.getByTestId("ask-error");
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("data-kind", "generic");
  await expect(card).not.toContainText("mensaje-interno-api");
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  const answerBox = await page.getByTestId("answer").boundingBox();
  const cardBox = await card.boundingBox();
  expect(answerBox!.y).toBeLessThan(cardBox!.y);
});

const retainedFailures = [
  {
    name: "un evento error",
    lang: "es",
    generating: "Generando respuesta…",
    kind: "unavailable",
    cut: (hand: Awaited<ReturnType<typeof streamAskByHand>>) =>
      hand.push(sse([["error", { code: "unavailable", message: "mensaje-interno-api" }]])),
  },
  {
    name: "un corte del stream",
    lang: "en",
    generating: "Generating the answer…",
    kind: "generic",
    cut: (hand: Awaited<ReturnType<typeof streamAskByHand>>) => hand.fail(),
  },
] as const;

for (const failure of retainedFailures) {
  test(`CA-5: en /${failure.lang} con texto retenido, ${failure.name} muestra la tarjeta, sin ese texto ni fuentes`, async ({
    page,
  }) => {
    const t = base[failure.lang];
    const hand = await streamAskByHand(page);
    await page.goto(`/${failure.lang}`);
    await page.getByRole("textbox", { name: t.label }).fill("¿Qué es Depends?");
    await page.getByRole("button", { name: t.button }).click();
    const retained = await watchForText(page, "No encontré");

    await hand.push(sse([sources, ["delta", { text: "No encontré esto" }]]));
    // El estado confirma que el stream ya se está leyendo.
    await expect(page.getByTestId("ask-status")).toContainText(failure.generating);
    await expect(page.getByTestId("sources")).toHaveCount(0);
    await expect(page.getByTestId("answer")).toHaveText("");
    await failure.cut(hand);

    const card = page.getByTestId("ask-error");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-kind", failure.kind);
    await expect(card).toContainText(kinds[failure.kind][failure.lang][0]);
    await expect(card).not.toContainText("mensaje-interno-api");
    await expect(page.getByTestId("answer")).toHaveText("");
    await expect(page.getByText(t.complete)).toHaveCount(0);
    await expect(page.getByTestId("sources")).toHaveCount(0);
    expect(await retained.seen()).toBe(false);
  });
}

test("CA-5: una falla justo después de `sources` no muestra fuentes", async ({ page }) => {
  await mockAsk(page, (route) =>
    fulfillSse(route, sse([sources, ["error", { code: "unavailable", message: "x" }]])),
  );
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  await expect(page.getByTestId("ask-error")).toBeVisible();
  await expect(page.getByTestId("sources")).toHaveCount(0);
});

test("CA-9: Reintentar manda un solo POST más, con la misma pregunta", async ({ page }) => {
  const gate = deferred();
  let calls = 0;
  const { requests } = await mockAsk(page, async (route) => {
    calls += 1;
    if (calls === 1) return fulfillSse(route, errorEvent("unavailable"));
    await gate.promise;
    return fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const card = page.getByTestId("ask-error");
  await expect(page.getByTestId("answer")).toContainText("Texto parcial");
  await card.getByRole("button", { name: "Reintentar" }).click();

  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("answer")).not.toContainText("Texto parcial");
  await expect(page.getByTestId("ask-status")).toContainText("Buscando en la documentación…");
  await expect(box).toHaveValue("");
  await expect(box).toBeDisabled();
  expect(requests).toEqual([{ question: "¿Qué es Depends?" }, { question: "¿Qué es Depends?" }]);

  gate.resolve();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  expect(requests).toHaveLength(2);
});

test("CA-9: tras Reintentar el foco no queda en body y al terminar vuelve a la caja", async ({ page }) => {
  const gate = deferred();
  let calls = 0;
  await mockAsk(page, async (route) => {
    calls += 1;
    if (calls === 1) return fulfillSse(route, errorEvent("unavailable"));
    await gate.promise;
    return fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const card = page.getByTestId("ask-error");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Reintentar" }).click();

  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("ask-status")).toContainText("Buscando en la documentación…");
  await expect(page.locator("body")).not.toBeFocused();

  gate.resolve();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(box).toBeEnabled();
  await expect(box).toBeFocused();
});

test("CA-11: un evento de nombre desconocido se ignora y la respuesta termina", async ({
  page,
}) => {
  await mockAsk(page, (route) =>
    fulfillSse(
      route,
      sse([
        sources,
        ["delta", { text: "Hola " }],
        ["metrics", {}],
        ["delta", { text: "mundo" }],
        [
          "done",
          { retrieval_ms: 40, llm_called: true, model: "m", total_ms: 900 },
        ],
      ]),
    ),
  );
  await page.goto("/es");

  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();

  const answer = page.getByTestId("answer");
  await expect(answer).toContainText("Hola mundo");
  await expect(answer).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
});

test("CA-10: tras una falla se puede preguntar de nuevo", async ({ page }) => {
  let calls = 0;
  await mockAsk(page, (route) => {
    calls += 1;
    return calls === 1 ? route.abort() : fulfillSse(route, happyBody);
  });
  await page.goto("/es");

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await box.fill("¿Qué es Depends?");
  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect(page.getByTestId("ask-error")).toBeVisible();
  // #22: al fallar, la pregunta vuelve a la caja para reintentar con un clic.
  await expect(box).toHaveValue("¿Qué es Depends?");

  await page.getByRole("button", { name: "Preguntar" }).click();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(page.getByTestId("ask-error")).toHaveCount(0);
});

// El anillo de DESIGN.md: 2px de teal con 2px de separación, sin el anillo (box-shadow) de shadcn.
const TEAL = "rgb(0, 121, 107)";

// Algún tramo de `box-shadow` con una medida distinta de cero se ve como un anillo.
const hasShadowRing = (boxShadow: string) => (boxShadow.match(/-?[\d.]+px/g) ?? []).some((px) => parseFloat(px) !== 0);

// `Button` anima todos sus estilos: sin transiciones se lee el valor final y no uno intermedio.
const noTransitions = "*, *::before, *::after { transition: none !important; }";

async function shiftTabTo(page: Page, target: Locator) {
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Shift+Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  await expect(target).toBeFocused();
}

async function expectDesignRing(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toHaveCSS("outline-style", "solid");
  await expect(target).toHaveCSS("outline-width", "2px");
  await expect(target).toHaveCSS("outline-offset", "2px");
  await expect(target).toHaveCSS("outline-color", TEAL);
  expect(hasShadowRing(await target.evaluate((el) => getComputedStyle(el).boxShadow))).toBe(false);
}

test("CA-9: con el teclado, Reintentar muestra el mismo anillo que Preguntar y el botón de tema", async ({ page }) => {
  await mockAsk(page, (route) => fulfillError(route, 503, "unavailable"));
  await page.goto("/es");
  await page.addStyleTag({ content: noTransitions });

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await hydrated(box);
  await box.fill("¿Qué es Depends?");
  await box.press("Enter");

  const retry = page.getByTestId("ask-error").getByRole("button", { name: "Reintentar" });
  await expect(retry).toBeVisible();
  await expect(box).toBeFocused();

  const ask = page.getByRole("button", { name: "Preguntar" });
  await page.keyboard.press("Tab");
  await expectDesignRing(ask);

  await box.focus();
  await shiftTabTo(page, retry);
  await expectDesignRing(retry);
  // El borde sigue siendo el de regla: un borde teal pegado al anillo lo engrosa.
  await expect(retry).not.toHaveCSS("border-top-color", TEAL);

  const theme = page.getByRole("banner").getByRole("button", { name: "Cambiar a modo oscuro" });
  await shiftTabTo(page, theme);
  await expectDesignRing(theme);
});

test("CA-9: tras Reintentar con el teclado ningún anillo envuelve la caja", async ({ page }) => {
  const gate = deferred();
  let calls = 0;
  await mockAsk(page, async (route) => {
    calls += 1;
    if (calls === 1) return fulfillError(route, 503, "unavailable");
    await gate.promise;
    return fulfillSse(route, happyBody);
  });
  await page.goto("/es");
  await page.addStyleTag({ content: noTransitions });

  const box = page.getByRole("textbox", { name: "Tu pregunta" });
  await hydrated(box);
  await box.fill("¿Qué es Depends?");
  await box.press("Enter");

  const card = page.getByTestId("ask-error");
  const retry = card.getByRole("button", { name: "Reintentar" });
  await expect(retry).toBeVisible();
  await expect(box).toBeFocused();
  await shiftTabTo(page, retry);
  await page.keyboard.press("Enter");

  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("ask-status")).toContainText("Buscando en la documentación…");
  await expect(box).toBeDisabled();
  await expect(page.locator("body")).not.toBeFocused();

  // Se miran los contenedores de la caja y, si no es interactivo, el elemento con el foco.
  const ringed = await box.evaluate((textarea) => {
    const interactive = "a[href], button, input, textarea, select, summary, [tabindex]:not([tabindex='-1'])";
    const candidates: Element[] = [];
    for (let el = textarea.parentElement; el; el = el.parentElement) candidates.push(el);
    const active = document.activeElement;
    if (active && !active.matches(interactive) && !candidates.includes(active)) candidates.push(active);
    return candidates.map((el) => {
      const style = getComputedStyle(el);
      return {
        element: `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""}`,
        outline: style.outlineStyle === "none" ? 0 : parseFloat(style.outlineWidth),
        boxShadow: style.boxShadow,
      };
    });
  });
  expect(ringed.filter((r) => r.outline > 0 || hasShadowRing(r.boxShadow))).toEqual([]);

  gate.resolve();
  await expect(page.getByTestId("answer")).toContainText("Pydantic");
  await expect(box).toBeEnabled();
  await expect(box).toBeFocused();
});
