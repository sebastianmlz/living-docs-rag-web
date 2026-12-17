import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/get-dictionary";

import { AskPanel } from "./ask-panel";

const sources = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
  {
    id: 2,
    section: "Tutorial - User Guide > Dependencies > First Steps",
    url: "https://fastapi.tiangolo.com/tutorial/dependencies/#first-steps",
    path: "tutorial/dependencies/index.md",
  },
  {
    id: 3,
    section: "Features",
    url: "https://fastapi.tiangolo.com/features/",
    path: "features.md",
  },
  {
    id: 4,
    section: "Deployment > Docker",
    url: "https://fastapi.tiangolo.com/deployment/docker/",
    path: "deployment/docker.md",
  },
];

// El stream entrega `sources` y se queda esperando: ni `delta` ni `done` llegan nunca.
vi.mock("@/lib/ask/client", () => ({
  streamAsk: async function* () {
    yield { type: "sources", data: sources };
    await new Promise<never>(() => {});
  },
}));

// Montar el panel nunca tiene que pedir `/health`.
vi.mock("@/components/health/use-health", () => ({
  useHealth: () => ({ kind: "unavailable" }),
}));

// El aviso se carga con import() al montar: sin este mock, el import termina después del cierre de jsdom.
vi.mock("@/components/ui/toast", () => ({
  Toaster: () => null,
  toast: { dismiss() {}, custom() {}, success() {} },
}));

// El estado, el aviso y el markdown no se dibujan.
vi.mock("next/dynamic", () => ({ default: () => () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("CA-2: con `sources` recibido y sin texto, la respuesta sigue generándose y no hay fuentes", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal("scrollTo", () => {});

  render(
    <AskPanel
      texts={getDictionary("es").ask}
      lang="es"
      welcome={<p>w</p>}
      compactHeader={<p>c</p>}
    />,
  );

  fireEvent.change(screen.getByRole("textbox", { name: "Tu pregunta" }), {
    target: { value: "¿Qué es Depends?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Preguntar" }));

  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toBe("Generando respuesta…"),
  );
  expect(screen.queryByTestId("sources")).toBeNull();
  expect(screen.getByTestId("answer").textContent).toBe("");
});
