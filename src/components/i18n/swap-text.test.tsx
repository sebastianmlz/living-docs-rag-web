import { act, cleanup, render } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/get-dictionary";
import { stubMatchMedia } from "@/lib/testing/match-media";

import { LanguageProvider, useLanguage } from "./language-provider";
import { SwapText } from "./swap-text";

const es = getDictionary("es");
const en = getDictionary("en");

function Subtitle() {
  const { dict } = useLanguage();
  return <SwapText text={dict.welcome.subtitle} />;
}

function Controls() {
  const { selectLanguage } = useLanguage();
  const [late, setLate] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => selectLanguage("en")}>
        a-en
      </button>
      <button type="button" onClick={() => selectLanguage("es")}>
        a-es
      </button>
      <button type="button" onClick={() => setLate(true)}>
        montar
      </button>
      {late ? (
        <div data-testid="late">
          <Subtitle />
        </div>
      ) : null}
    </div>
  );
}

function App({ children }: { children?: ReactNode }) {
  return (
    <LanguageProvider initialLocale="es">
      <div data-testid="main">
        <Subtitle />
      </div>
      <Controls />
      {children}
    </LanguageProvider>
  );
}

function click(name: string) {
  const button = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent === name,
  );
  act(() => button?.click());
}

function settle() {
  act(() => {
    vi.advanceTimersByTime(1000);
  });
}

const textIn = (testId: string) =>
  document.querySelector(`[data-testid="${testId}"] [data-lang-text]`);

beforeEach(() => {
  document.cookie = "lang=; path=/; max-age=0";
  document.documentElement.lang = "es";
  vi.useFakeTimers();
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.cookie = "lang=; path=/; max-age=0";
  // @ts-expect-error: jsdom no trae matchMedia, se deja como estaba
  delete window.matchMedia;
});

test("CA-12: al montar, el texto va directo, sin palabras", () => {
  render(<App />);

  const text = textIn("main");
  expect(text).not.toBeNull();
  expect(text?.textContent).toBe(es.welcome.subtitle);
  expect(text?.querySelectorAll(".word")).toHaveLength(0);
});

test("CA-12: sin provider muestra el texto directo", () => {
  const { container } = render(<SwapText text="Hola mundo de prueba" />);

  const text = container.querySelector("[data-lang-text]");
  expect(text?.textContent).toBe("Hola mundo de prueba");
  expect(container.querySelectorAll(".word")).toHaveLength(0);
});

test("CA-12: si el texto cambia sin cambio de idioma, va directo", () => {
  const { container, rerender } = render(
    <LanguageProvider initialLocale="es">
      <SwapText text="uno dos tres" />
    </LanguageProvider>,
  );

  rerender(
    <LanguageProvider initialLocale="es">
      <SwapText text="cuatro cinco seis siete" />
    </LanguageProvider>,
  );
  settle();

  const text = container.querySelector("[data-lang-text]");
  expect(text?.textContent).toBe("cuatro cinco seis siete");
  expect(container.querySelectorAll(".word")).toHaveLength(0);
});

test("CA-12: tras un cambio de idioma, cada palabra va en un .word y el texto queda entero", () => {
  render(<App />);

  click("a-en");
  settle();

  const text = textIn("main");
  expect(text?.textContent).toBe(en.welcome.subtitle);
  const words = en.welcome.subtitle.split(" ");
  const spans = Array.from(text?.querySelectorAll(".word") ?? []);
  expect(spans.map((span) => span.textContent)).toEqual(words);

  click("a-es");
  settle();

  expect(textIn("main")?.textContent).toBe(es.welcome.subtitle);
  expect(
    Array.from(textIn("main")?.querySelectorAll(".word") ?? []).map((s) => s.textContent),
  ).toEqual(es.welcome.subtitle.split(" "));
});

test("CA-12: un texto que se monta después del cambio va directo", () => {
  render(<App />);

  click("a-en");
  settle();
  click("montar");
  settle();

  const late = textIn("late");
  expect(late?.textContent).toBe(en.welcome.subtitle);
  expect(late?.querySelectorAll(".word")).toHaveLength(0);
});

test("CA-12: con movimiento reducido el cambio no pone palabras", () => {
  stubMatchMedia(true);
  render(<App />);

  click("a-en");
  settle();

  expect(textIn("main")?.textContent).toBe(en.welcome.subtitle);
  expect(textIn("main")?.querySelectorAll(".word")).toHaveLength(0);
});

test("CA-12: un texto ya partido en palabras que cambia por otra razón se muestra directo", () => {
  function Changing() {
    const { dict } = useLanguage();
    const [other, setOther] = useState(false);
    return (
      <div data-testid="changing">
        <SwapText text={other ? "texto nuevo sin relación alguna" : dict.welcome.subtitle} />
        <button type="button" onClick={() => setOther(true)}>
          cambiar-texto
        </button>
      </div>
    );
  }
  render(
    <LanguageProvider initialLocale="es">
      <Controls />
      <Changing />
    </LanguageProvider>,
  );

  click("a-en");
  settle();
  expect(textIn("changing")?.textContent).toBe(en.welcome.subtitle);
  expect(textIn("changing")?.querySelectorAll(".word").length).toBeGreaterThan(0);

  click("cambiar-texto");
  settle();

  const text = textIn("changing");
  expect(text?.textContent).toBe("texto nuevo sin relación alguna");
  expect(text?.querySelectorAll(".word")).toHaveLength(0);
});
