import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";

import { getDictionary } from "@/lib/i18n/get-dictionary";

import { LanguageProvider, useLanguage } from "./language-provider";

const es = getDictionary("es");
const en = getDictionary("en");

function Probe() {
  const { lang, dict, selectLanguage } = useLanguage();
  return (
    <div>
      <p data-testid="lang">{lang}</p>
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
});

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
