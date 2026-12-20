import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";

import { Composer } from "./composer";

const texts = {
  label: "Tu pregunta",
  placeholder: "Pregunta algo sobre FastAPI…",
  submit: "Preguntar",
  stop: "Detener",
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

test("#22: la caja se vacía al enviar y recupera la pregunta si la respuesta falla", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const onSubmit = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  const { createRoot } = await import("react-dom/client");
  root = createRoot(container);
  const render = (restore: { id: number; text: string } | null) =>
    act(async () => {
      root!.render(
        <Composer texts={texts} busy={false} onSubmit={onSubmit} restore={restore} />,
      );
    });

  await render(null);
  const textarea = container.querySelector("textarea")!;
  const button = container.querySelector<HTMLButtonElement>("button[type=submit]")!;

  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(textarea, "¿Qué es Depends?");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button.click());
  expect(onSubmit).toHaveBeenCalledWith("¿Qué es Depends?");
  expect(textarea.value).toBe("");

  await render({ id: 1, text: "¿Qué es Depends?" });
  expect(textarea.value).toBe("¿Qué es Depends?");

  // Lo que se escriba después no se pisa al volver a renderizar con la misma falla.
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(textarea, "otra pregunta");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await render({ id: 1, text: "¿Qué es Depends?" });
  expect(textarea.value).toBe("otra pregunta");
});

test("CA-1: con `onStop`, \"Detener\" ocupa el lugar de \"Preguntar\", está habilitado y no envía", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const onSubmit = vi.fn();
  const onStop = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  const { createRoot } = await import("react-dom/client");
  root = createRoot(container);
  await act(async () => {
    root!.render(<Composer texts={texts} busy onSubmit={onSubmit} onStop={onStop} />);
  });

  const buttons = Array.from(container.querySelectorAll("button"));
  expect(buttons.map((button) => button.textContent)).toEqual(["Detener"]);
  const stop = buttons[0];
  expect(stop.disabled).toBe(false);
  expect(stop.type).toBe("button");
  expect(container.querySelector("textarea")!.disabled).toBe(true);

  await act(async () => stop.click());
  expect(onStop).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
});

test("CA-1: ocupado y sin `onStop` se ve \"Preguntar\" deshabilitado, sin \"Detener\"", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  const { createRoot } = await import("react-dom/client");
  root = createRoot(container);
  await act(async () => {
    root!.render(<Composer texts={texts} busy onSubmit={vi.fn()} />);
  });

  const buttons = Array.from(container.querySelectorAll("button"));
  expect(buttons.map((button) => button.textContent)).toEqual(["Preguntar"]);
  expect(buttons[0].disabled).toBe(true);
});
