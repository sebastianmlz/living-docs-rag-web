import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/get-dictionary";

import { LanguageProvider, useLanguage } from "./language-provider";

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
