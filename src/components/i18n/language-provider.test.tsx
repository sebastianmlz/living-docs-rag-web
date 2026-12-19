import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/get-dictionary";

import { LanguageProvider, useLanguage } from "./language-provider";
import { SwapText } from "./swap-text";

const es = getDictionary("es");
const en = getDictionary("en");

function Probe() {
  // `switching` todavía no está en el tipo de `useLanguage` (lo suma T6).
  const { lang, dict, selectLanguage, switching } = useLanguage() as ReturnType<
    typeof useLanguage
  > & { switching?: boolean };
  return (
    <div>
      <p data-testid="lang">{lang}</p>
      <p data-testid="switching">{String(switching)}</p>
      <h1>{dict.welcome.title}</h1>
      <button type="button" onClick={() => selectLanguage("en")}>
        a-en
      </button>
      <button type="button" onClick={() => selectLanguage("es")}>
        a-es
      </button>
    </div>
  );
}

function cookieValue() {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith("lang="))
    ?.slice("lang=".length);
}

function clearCookie() {
  document.cookie = "lang=; path=/; max-age=0";
}

beforeEach(() => {
  clearCookie();
  document.documentElement.lang = "es";
  document.documentElement.className = "dark";
  document.title = es.meta.title;
  document.head.innerHTML = `<meta name="description" content="${es.meta.description}">`;
});

afterEach(() => {
  cleanup();
  clearCookie();
  vi.useRealTimers();
  // @ts-expect-error: jsdom no trae matchMedia, se deja como estaba
  delete window.matchMedia;
});

function stubMatchMedia(reduce: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }),
  });
}

const leaving = () => document.documentElement.hasAttribute("data-lang-leaving");
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

const description = () =>
  document.head.querySelector('meta[name="description"]')?.getAttribute("content");

test("CA-2: con initialLocale es, los componentes ven el diccionario en español", () => {
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(es.welcome.title);
});

test("CA-2: con initialLocale en, los componentes ven el diccionario en inglés", () => {
  render(
    <LanguageProvider initialLocale="en">
      <Probe />
    </LanguageProvider>,
  );

  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en.welcome.title);
});

test("CA-2: selectLanguage cambia lang, dict, html lang, título, descripción y cookie, sin tocar el tema", () => {
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());

  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en.welcome.title);
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe(en.meta.title);
  expect(description()).toBe(en.meta.description);
  expect(cookieValue()).toBe("en");
  expect(document.documentElement.classList.contains("dark")).toBe(true);

  act(() => screen.getByRole("button", { name: "a-es" }).click());

  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(document.documentElement.lang).toBe("es");
  expect(document.title).toBe(es.meta.title);
  expect(description()).toBe(es.meta.description);
  expect(cookieValue()).toBe("es");
});

test("CA-2: selectLanguage con el idioma actual guarda la cookie y no cambia nada más", () => {
  document.documentElement.lang = "es";
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );
  expect(cookieValue()).toBeUndefined();

  act(() => screen.getByRole("button", { name: "a-es" }).click());

  expect(cookieValue()).toBe("es");
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(es.welcome.title);
  expect(document.documentElement.lang).toBe("es");
  expect(document.title).toBe(es.meta.title);
  expect(description()).toBe(es.meta.description);
});

test("CA-12: con movimiento, al elegir hay data-lang-leaving y el idioma cambia a los 120 ms", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());

  expect(leaving()).toBe(true);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(heading()).toBe(es.welcome.title);
  expect(document.documentElement.lang).toBe("es");
  expect(cookieValue()).toBe("en");

  act(() => {
    vi.advanceTimersByTime(100);
  });
  expect(leaving()).toBe(true);
  expect(screen.getByTestId("lang").textContent).toBe("es");

  act(() => {
    vi.advanceTimersByTime(20);
  });
  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(heading()).toBe(en.welcome.title);
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe(en.meta.title);
});

test("CA-12: elegir en y volver a es antes de los 120 ms no cambia nada y quita data-lang-leaving", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());
  act(() => {
    vi.advanceTimersByTime(50);
  });
  expect(leaving()).toBe(true);
  act(() => screen.getByRole("button", { name: "a-es" }).click());

  expect(leaving()).toBe(false);

  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(heading()).toBe(es.welcome.title);
  expect(document.documentElement.lang).toBe("es");
  expect(document.title).toBe(es.meta.title);
  expect(cookieValue()).toBe("es");
});

test("CA-12: elegir otro idioma durante el borrado reemplaza el destino", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="en">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-es" }).click());
  act(() => {
    vi.advanceTimersByTime(50);
  });
  act(() => screen.getByRole("button", { name: "a-en" }).click());
  act(() => screen.getByRole("button", { name: "a-es" }).click());
  act(() => {
    vi.advanceTimersByTime(500);
  });

  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(cookieValue()).toBe("es");
});

test("CA-12: con movimiento reducido el idioma cambia en el acto y sin data-lang-leaving", () => {
  vi.useFakeTimers();
  stubMatchMedia(true);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());

  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(heading()).toBe(en.welcome.title);
  expect(document.documentElement.lang).toBe("en");
});

const switching = () => screen.getByTestId("switching").textContent;

test("CA-6: switching es true durante el borrado y false al cambiar", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );
  expect(switching()).toBe("false");

  act(() => screen.getByRole("button", { name: "a-en" }).click());
  expect(switching()).toBe("true");

  act(() => {
    vi.advanceTimersByTime(100);
  });
  expect(switching()).toBe("true");

  act(() => {
    vi.advanceTimersByTime(20);
  });
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(switching()).toBe("false");
});

test("CA-6: switching vuelve a false si se cancela el cambio antes de los 120 ms", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());
  expect(switching()).toBe("true");
  act(() => {
    vi.advanceTimersByTime(50);
  });
  act(() => screen.getByRole("button", { name: "a-es" }).click());

  expect(switching()).toBe("false");
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(switching()).toBe("false");
  expect(screen.getByTestId("lang").textContent).toBe("es");
});

test("CA-6: elegir el idioma actual sin borrado en curso no deja switching en true", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-es" }).click());
  expect(switching()).toBe("false");
});

test("CA-6: con movimiento reducido switching nunca es true", () => {
  vi.useFakeTimers();
  stubMatchMedia(true);
  render(
    <LanguageProvider initialLocale="es">
      <Probe />
    </LanguageProvider>,
  );

  act(() => screen.getByRole("button", { name: "a-en" }).click());
  expect(switching()).toBe("false");
  expect(screen.getByTestId("lang").textContent).toBe("en");
});

// Lo que hace el navegador al volver con Atrás y restaurar la página entera.
function pageshow(persisted: boolean) {
  const event = new Event("pageshow");
  Object.defineProperty(event, "persisted", { value: persisted });
  act(() => {
    window.dispatchEvent(event);
  });
}

function renderWithText() {
  return render(
    <LanguageProvider initialLocale="es">
      <Probe />
      <SwapText text="hola mundo" />
    </LanguageProvider>,
  );
}

const words = () => document.querySelectorAll(".word").length;

test("CA-3: pageshow persistido con otra cookie válida pasa a ese idioma en el acto, sin borrado ni palabras", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderWithText();
  expect(heading()).toBe(es.welcome.title);

  // Otra pestaña (o el historial) dejó la cookie en inglés mientras esta página estaba guardada.
  document.cookie = "lang=en; path=/";
  pageshow(true);

  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(switching()).toBe("false");
  expect(heading()).toBe(en.welcome.title);
  expect(document.documentElement.lang).toBe("en");
  expect(document.title).toBe(en.meta.title);
  expect(description()).toBe(en.meta.description);
  expect(words()).toBe(0);

  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(words()).toBe(0);
});

test("CA-3: pageshow persistido cancela un borrado en curso y deja el idioma de la cookie", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderWithText();

  act(() => screen.getByRole("button", { name: "a-en" }).click());
  expect(leaving()).toBe(true);
  expect(switching()).toBe("true");
  act(() => {
    vi.advanceTimersByTime(50);
  });
  // La cookie ya dice "en" por el clic, pero lo que se ve sigue en "es".
  expect(cookieValue()).toBe("en");
  pageshow(true);

  expect(leaving()).toBe(false);
  expect(switching()).toBe("false");
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(heading()).toBe(en.welcome.title);
  expect(words()).toBe(0);

  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("en");
  expect(words()).toBe(0);
});

test("CA-3: pageshow sin persistir no cambia nada aunque la cookie diga otro idioma", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderWithText();
  document.cookie = "lang=en; path=/";

  pageshow(false);

  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(heading()).toBe(es.welcome.title);
  expect(document.documentElement.lang).toBe("es");
  expect(words()).toBe(0);
});

test("CA-3: pageshow persistido sin cookie, o con una cookie no válida, no cambia nada", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderWithText();

  pageshow(true);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(heading()).toBe(es.welcome.title);

  document.cookie = "lang=fr; path=/";
  pageshow(true);
  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(heading()).toBe(es.welcome.title);
  expect(document.documentElement.lang).toBe("es");
});

test("CA-3: pageshow persistido con la cookie igual al idioma que se ve no cambia nada", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderWithText();
  document.cookie = "lang=es; path=/";

  pageshow(true);

  expect(leaving()).toBe(false);
  expect(screen.getByTestId("lang").textContent).toBe("es");
  expect(words()).toBe(0);
});
