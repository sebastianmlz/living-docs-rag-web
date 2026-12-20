import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";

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

const control = vi.hoisted(() => ({
  // El módulo del aviso no termina de cargar hasta que se abra.
  toastGate: null as Promise<void> | null,
  success: vi.fn(),
  // Si hay un guion, la próxima llamada a `streamAsk` lo sigue en vez de quedarse esperando.
  scripts: [] as Array<() => AsyncGenerator<unknown>>,
}));

// Por defecto, el stream entrega `sources` y se queda esperando: ni `delta` ni `done` llegan nunca.
vi.mock("@/lib/ask/client", () => ({
  streamAsk: async function* () {
    const script = control.scripts.shift();
    if (script) {
      yield* script();
      return;
    }
    yield { type: "sources", data: sources };
    await new Promise<never>(() => {});
  },
}));

// Montar el panel nunca tiene que pedir `/health`.
vi.mock("@/components/health/use-health", () => ({
  useHealth: () => ({ kind: "unavailable" }),
}));

// El aviso se carga con import() al montar: sin este mock, el import termina después del cierre de jsdom.
const toastModule = () => ({
  Toaster: () => null,
  toast: { dismiss() {}, custom() {}, success: control.success },
});
vi.mock("@/components/ui/toast", () => toastModule());

// El estado, el aviso y el markdown no se dibujan. El markdown avisa que ya está listo, como el real.
vi.mock("next/dynamic", async () => {
  const { useLayoutEffect } = await import("react");
  return {
    default: () =>
      function Stub({ onReady }: { onReady?: () => void }) {
        useLayoutEffect(() => {
          onReady?.();
        }, [onReady]);
        return null;
      },
  };
});

// El panel carga estos módulos en diferido. La primera vez tardan segundos con la máquina ocupada, y ese
// tiempo contaría para el límite del primer test que los pide.
beforeAll(async () => {
  await Promise.all([
    import("@/lib/markdown/cited-ids"),
    import("react-markdown"),
    import("remark-gfm"),
    import("./markdown-components"),
  ]);
}, 60_000);

beforeEach(() => {
  control.success.mockClear();
});

afterEach(() => {
  control.toastGate = null;
  control.scripts.length = 0;
  vi.doMock("@/components/ui/toast", () => toastModule());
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

// El aviso final cuando el módulo del aviso tarda en cargar.

function stubBrowser() {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // Con movimiento reducido la respuesta se muestra entera y de una vez.
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: media.includes("prefers-reduced-motion"),
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal("scrollTo", () => {});
}

const SUBMITTED_AT = 1_000_000;
const FINISHED_AT = SUBMITTED_AT + 7_000;

// Monta el panel con el módulo del aviso sin cargar, envía una pregunta y deja la respuesta completa.
async function completeAnswerBeforeToastLoads() {
  stubBrowser();
  let openToast!: () => void;
  control.toastGate = new Promise<void>((resolve) => {
    openToast = resolve;
  });
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  control.scripts.push(async function* () {
    yield { type: "sources", data: sources };
    yield { type: "delta", data: { text: "Se usa Depends [1]." } };
    await finished;
    yield { type: "done", data: { llm_called: true, retrieval_ms: 700, model: "m" } };
  });

  // Mismo módulo falso, pero que no termina de cargar hasta que se abra la puerta.
  vi.doMock("@/components/ui/toast", async () => {
    await control.toastGate;
    return toastModule();
  });
  vi.resetModules();
  const { AskPanel } = await import("./ask-panel");
  const panel = (lang: "es" | "en", switchingLanguage: boolean) => (
    <AskPanel
      texts={getDictionary(lang).ask}
      lang={lang}
      welcome={<p>w</p>}
      compactHeader={<p>c</p>}
      switchingLanguage={switchingLanguage}
    />
  );

  const now = vi.spyOn(Date, "now").mockReturnValue(SUBMITTED_AT);
  const view = render(panel("es", false));
  fireEvent.change(screen.getByRole("textbox", { name: "Tu pregunta" }), {
    target: { value: "¿Qué es Depends?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Preguntar" }));
  await screen.findByRole("heading", { level: 2, name: "¿Qué es Depends?" });
  await settle();

  now.mockReturnValue(FINISHED_AT);
  finish();
  await waitFor(() =>
    expect(screen.getByTestId("answer").getAttribute("aria-busy")).toBe("false"),
  );

  const rerender = (lang: "es" | "en", switchingLanguage: boolean) =>
    view.rerender(panel(lang, switchingLanguage));
  return { openToast, rerender };
}

// Da tiempo a que corran las promesas pendientes.
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

test("CA-6: si el módulo del aviso carga después de terminar la respuesta, el aviso sale una vez", async () => {
  const { openToast } = await completeAnswerBeforeToastLoads();
  expect(control.success).not.toHaveBeenCalled();

  openToast();
  await waitFor(() => expect(control.success).toHaveBeenCalledTimes(1));
  await settle();

  expect(control.success).toHaveBeenCalledTimes(1);
  expect(control.success.mock.calls[0][0]).toBe("Respuesta completa en 7 s");
});

test("CA-6: si el idioma cambia antes de que cargue el módulo del aviso, sale una vez, en el idioma nuevo y con los segundos de la respuesta", async () => {
  const { openToast, rerender } = await completeAnswerBeforeToastLoads();

  rerender("es", true);
  rerender("en", false);
  expect(control.success).not.toHaveBeenCalled();

  openToast();
  await waitFor(() => expect(control.success).toHaveBeenCalled());
  await settle();

  expect(control.success).toHaveBeenCalledTimes(1);
  expect(control.success.mock.calls[0][0]).toBe("Answer complete in 7 s");
});

test("CA-6: si el módulo del aviso carga durante el borrado, el aviso espera a que termine", async () => {
  const { openToast, rerender } = await completeAnswerBeforeToastLoads();

  rerender("es", true);
  openToast();
  await settle();
  expect(control.success).not.toHaveBeenCalled();

  rerender("en", false);
  await waitFor(() => expect(control.success).toHaveBeenCalled());
  await settle();

  expect(control.success).toHaveBeenCalledTimes(1);
  expect(control.success.mock.calls[0][0]).toBe("Answer complete in 7 s");
});

test("CA-6: si el módulo del aviso carga durante un borrado que se cancela, el aviso sale una vez en el idioma que queda", async () => {
  const { openToast, rerender } = await completeAnswerBeforeToastLoads();

  rerender("es", true);
  openToast();
  await settle();
  expect(control.success).not.toHaveBeenCalled();

  rerender("es", false);
  await waitFor(() => expect(control.success).toHaveBeenCalled());
  await settle();

  expect(control.success).toHaveBeenCalledTimes(1);
  expect(control.success.mock.calls[0][0]).toBe("Respuesta completa en 7 s");
});

test("CA-6: si antes de que cargue el módulo del aviso se envía otra pregunta, el aviso de la anterior no sale", async () => {
  const { openToast } = await completeAnswerBeforeToastLoads();

  fireEvent.change(screen.getByRole("textbox", { name: "Tu pregunta" }), {
    target: { value: "¿Y los workers?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Preguntar" }));
  await waitFor(() =>
    expect(screen.getByTestId("answer").getAttribute("aria-busy")).toBe("true"),
  );

  openToast();
  await settle();

  expect(control.success).not.toHaveBeenCalled();
});
