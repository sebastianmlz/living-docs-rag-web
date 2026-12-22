import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { stubMatchMedia } from "@/lib/testing/match-media";

import { LanguageProvider } from "./language-provider";
import { LanguageSwitcher } from "./language-switcher";

function clearCookie() {
  document.cookie = "lang=; path=/; max-age=0";
}

beforeEach(() => {
  clearCookie();
  // Sin borrado: el idioma cambia en el acto, con o sin `matchMedia` en el entorno.
  stubMatchMedia(true);
});

afterEach(() => {
  cleanup();
  clearCookie();
  vi.useRealTimers();
  vi.restoreAllMocks();
  // @ts-expect-error: jsdom no trae matchMedia, se deja como estaba
  delete window.matchMedia;
});

function renderSwitcher(initialLocale: "es" | "en") {
  return render(
    <LanguageProvider initialLocale={initialLocale}>
      <button type="button">otro control</button>
      <LanguageSwitcher />
    </LanguageProvider>,
  );
}

test("CA-2: al elegir un idioma, el botón elegido queda con el foco aunque el clic no lo enfoque", () => {
  renderSwitcher("es");
  const other = screen.getByRole("button", { name: "otro control" });
  other.focus();
  expect(document.activeElement).toBe(other);

  fireEvent.click(screen.getByRole("button", { name: "EN, English" }));

  expect(document.activeElement).toBe(screen.getByRole("button", { name: "EN, English" }));
  expect(screen.getByRole("button", { name: "EN, English" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
});

test("CA-2: elegir el idioma actual también deja el foco en su botón", () => {
  renderSwitcher("es");
  expect(document.activeElement).toBe(document.body);

  fireEvent.click(screen.getByRole("button", { name: "ES, Español" }));

  expect(document.activeElement).toBe(screen.getByRole("button", { name: "ES, Español" }));
});

test("CA-2: el foco al elegir no desplaza la página (preventScroll)", () => {
  renderSwitcher("es");
  const focus = vi.spyOn(HTMLElement.prototype, "focus");

  fireEvent.click(screen.getByRole("button", { name: "EN, English" }));

  const english = screen.getByRole("button", { name: "EN, English" });
  const calls = focus.mock.contexts
    .map((context, index) => ({ context, args: focus.mock.calls[index] }))
    .filter(({ context }) => context === english);
  expect(calls.length).toBeGreaterThan(0);
  for (const { args } of calls) {
    expect(args[0]).toEqual({ preventScroll: true });
  }
});

test("CA-12: con movimiento, el botón elegido tiene el foco desde el clic y lo conserva tras el borrado", () => {
  vi.useFakeTimers();
  stubMatchMedia(false);
  renderSwitcher("es");

  fireEvent.click(screen.getByRole("button", { name: "EN, English" }));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "EN, English" }));

  act(() => {
    vi.advanceTimersByTime(200);
  });
  expect(screen.getByRole("button", { name: "EN, English" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "EN, English" }));
});

test("el nombre de cada botón empieza con su texto visible", () => {
  renderSwitcher("es");

  for (const text of ["ES", "EN"]) {
    const button = screen.getByText(text);
    expect(button.getAttribute("aria-label")?.startsWith(text)).toBe(true);
  }
});
