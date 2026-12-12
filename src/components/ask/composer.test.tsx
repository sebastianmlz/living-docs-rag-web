import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";

import { Composer } from "./composer";

const texts = {
  label: "Tu pregunta",
  placeholder: "Pregunta algo sobre FastAPI…",
  submit: "Preguntar",
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

test("#18: lo escrito antes de hidratar llega al estado, habilita el botón y se envía", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const onSubmit = vi.fn();
  const element = <Composer texts={texts} busy={false} onSubmit={onSubmit} />;

  // HTML del servidor, con texto escrito antes de que React tome la página.
  container = document.createElement("div");
  container.innerHTML = renderToString(element);
  document.body.append(container);
  const textarea = container.querySelector("textarea")!;
  textarea.value = "  ¿Qué es Depends?  ";

  await act(async () => {
    root = hydrateRoot(container!, element);
  });

  const button = container.querySelector<HTMLButtonElement>("button[type=submit]")!;
  expect(textarea.value).toBe("  ¿Qué es Depends?  ");
  expect(button.disabled).toBe(false);

  await act(async () => button.click());
  expect(onSubmit).toHaveBeenCalledWith("¿Qué es Depends?");
});
