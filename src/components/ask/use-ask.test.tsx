import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { AskFailure } from "@/lib/ask/client";
import type { AskStreamEvent } from "@/lib/ask/client";
import { HISTORY_KEY } from "@/lib/ask/history";
import type { SavedAnswer } from "@/lib/ask/saved-examples";

import { useAsk } from "./use-ask";

type Item =
  | { kind: "event"; event: AskStreamEvent }
  | { kind: "throw"; error: unknown }
  | { kind: "end" };

type Run = {
  question: string;
  signal: AbortSignal | undefined;
  push: (event: AskStreamEvent) => void;
  fail: (error: unknown) => void;
};

const control = vi.hoisted(() => ({
  runs: [] as Array<{
    question: string;
    signal: AbortSignal | undefined;
    push: (event: unknown) => void;
    fail: (error: unknown) => void;
  }>,
  examples: null as null | {
    promise: Promise<ReadonlyMap<string, unknown>>;
    resolve: (map: ReadonlyMap<string, unknown>) => void;
  },
}));

// Un `streamAsk` falso que IGNORA la señal: lo maneja el test a mano y puede entregar eventos tarde.
vi.mock("@/lib/ask/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ask/client")>();
  return {
    ...actual,
    streamAsk: (question: string, signal?: AbortSignal) => {
      const queue: Item[] = [];
      let wake: (() => void) | null = null;
      const send = (item: Item) => {
        queue.push(item);
        wake?.();
      };
      control.runs.push({
        question,
        signal,
        push: (event) => send({ kind: "event", event: event as AskStreamEvent }),
        fail: (error) => send({ kind: "throw", error }),
      });
      return (async function* () {
        while (true) {
          while (queue.length === 0) {
            await new Promise<void>((resolve) => {
              wake = resolve;
            });
          }
          const item = queue.shift()!;
          if (item.kind === "throw") throw item.error;
          if (item.kind === "end") return;
          yield item.event;
        }
      })();
    },
  };
});

vi.mock("@/lib/ask/saved-examples", () => ({
  loadSavedExamples: () => control.examples!.promise,
}));

const SOURCES = [
  { id: 1, section: "A", url: "https://fastapi.tiangolo.com/a/", path: "a.md" },
];
const OTHER_SOURCES = [
  { id: 9, section: "Z", url: "https://fastapi.tiangolo.com/z/", path: "z.md" },
];
const DONE = { retrieval_ms: 40, llm_called: true };

const sources = (data = SOURCES): AskStreamEvent => ({ type: "sources", data });
const delta = (text: string): AskStreamEvent => ({ type: "delta", data: { text } });
const done = (): AskStreamEvent => ({ type: "done", data: DONE });

const run = (index: number): Run => control.runs[index] as unknown as Run;

function setup() {
  const onHistorySaved = vi.fn();
  const hook = renderHook(() => useAsk("es", onHistorySaved));
  return { onHistorySaved, ...hook };
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  control.runs.length = 0;
  let resolve!: (map: ReadonlyMap<string, unknown>) => void;
  const promise = new Promise<ReadonlyMap<string, unknown>>((r) => {
    resolve = r;
  });
  control.examples = { promise, resolve };
});

afterEach(() => {
  localStorage.clear();
});

test("CA-9: lo que una pregunta detenida entrega tarde no toca a la siguiente", async () => {
  const { result, onHistorySaved } = setup();

  act(() => result.current.submit("pregunta A"));
  await act(async () => {
    run(0).push(sources());
    run(0).push(delta("Hola mundo"));
  });
  await flush();
  act(() => result.current.stop("Hola"));
  expect(result.current.state.phase).toBe("stopped");
  expect(result.current.state.text).toBe("Hola");
  expect(run(0).signal?.aborted).toBe(true);

  // Se pregunta enseguida, sin esperar a que la petición anterior se cierre.
  act(() => result.current.submit("pregunta B"));
  expect(control.runs).toHaveLength(2);
  expect(result.current.state.question).toBe("pregunta B");
  const before = result.current.state;

  await act(async () => {
    run(0).push(sources(OTHER_SOURCES));
    run(0).push(delta(" texto viejo"));
    run(0).push(done());
  });
  await flush();

  expect(result.current.state).toEqual(before);
  expect(result.current.state.phase).toBe("searching");
  expect(onHistorySaved).not.toHaveBeenCalled();
  expect(localStorage.getItem(HISTORY_KEY)).toBeNull();

  // A no soltó el bloqueo de B: otro envío no llega a `streamAsk`.
  act(() => result.current.submit("pregunta C"));
  expect(control.runs).toHaveLength(2);
  expect(result.current.state.question).toBe("pregunta B");

  // B termina con normalidad.
  await act(async () => {
    run(1).push(sources());
    run(1).push(delta("Respuesta B"));
    run(1).push(done());
  });
  await flush();
  expect(result.current.state.text).toBe("Respuesta B");
  expect(result.current.state.doneReceived).toBe(true);
  expect(onHistorySaved).toHaveBeenCalledTimes(1);
  act(() => result.current.markRevealed());
  expect(result.current.state.phase).toBe("complete");
  const stored = JSON.parse(localStorage.getItem(HISTORY_KEY)!) as Array<{ question: string }>;
  expect(stored.map((entry) => entry.question)).toEqual(["pregunta B"]);
});

test("CA-9: si la pregunta detenida falla tarde, la siguiente no se entera", async () => {
  const { result, onHistorySaved } = setup();

  act(() => result.current.submit("pregunta A"));
  await act(async () => {
    run(0).push(delta("Hola"));
  });
  await flush();
  act(() => result.current.stop("Hola"));
  act(() => result.current.submit("pregunta B"));
  const before = result.current.state;

  await act(async () => {
    run(0).fail(new AskFailure({ kind: "network" }));
  });
  await flush();

  expect(result.current.state).toEqual(before);
  expect(result.current.state.phase).toBe("searching");
  expect(onHistorySaved).not.toHaveBeenCalled();

  act(() => result.current.submit("pregunta C"));
  expect(control.runs).toHaveLength(2);

  await act(async () => {
    run(1).push(delta("Respuesta B"));
    run(1).push(done());
  });
  await flush();
  expect(result.current.state.text).toBe("Respuesta B");
  expect(result.current.state.phase).not.toBe("failed");
});

test("CA-5: con `done` recibido, detener completa la respuesta y suelta el envío siguiente", async () => {
  const { result, onHistorySaved } = setup();

  act(() => result.current.submit("pregunta A"));
  await act(async () => {
    run(0).push(sources());
    run(0).push(delta("Respuesta entera de A."));
    run(0).push(done());
  });
  await flush();
  expect(result.current.state.phase).toBe("writing");
  expect(result.current.state.doneReceived).toBe(true);

  // Sin pasar por `markRevealed`; el texto que se veía se ignora.
  act(() => result.current.stop("Resp"));
  expect(result.current.state.phase).toBe("complete");
  expect(result.current.state.text).toBe("Respuesta entera de A.");
  expect(onHistorySaved).toHaveBeenCalledTimes(1);

  act(() => result.current.submit("pregunta B"));
  expect(control.runs).toHaveLength(2);
  expect(result.current.state.question).toBe("pregunta B");
  expect(result.current.state.phase).toBe("searching");
});

test("CA-2: detener mientras espera el archivo de ejemplos no muestra la guardada ni llama a /ask", async () => {
  const saved: SavedAnswer = {
    savedAt: "2026-12-17",
    sources: SOURCES,
    text: "Respuesta guardada",
    done: DONE,
  };
  const { result } = setup();

  act(() => result.current.submitExample("¿Ejemplo?"));
  expect(result.current.waitingExamples).toBe(true);
  act(() => result.current.stop(""));
  expect(result.current.state.phase).toBe("stopped");

  await act(async () => {
    control.examples!.resolve(new Map([["¿Ejemplo?", saved]]));
  });
  await flush();

  expect(result.current.state.phase).toBe("stopped");
  expect(result.current.state.savedAt).toBeNull();
  expect(result.current.state.text).toBe("");
  expect(result.current.waitingExamples).toBe(false);
  expect(control.runs).toHaveLength(0);
});

test("CA-2: detener mientras espera el archivo, y el archivo no trae respuesta, tampoco llama a /ask", async () => {
  const { result } = setup();

  act(() => result.current.submitExample("¿Ejemplo?"));
  act(() => result.current.stop(""));
  await act(async () => {
    control.examples!.resolve(new Map());
  });
  await flush();

  expect(result.current.state.phase).toBe("stopped");
  expect(control.runs).toHaveLength(0);
  expect(result.current.waitingExamples).toBe(false);
});

test("CA-9: el archivo de ejemplos que llega tarde no toca la pregunta que se hizo después", async () => {
  const saved: SavedAnswer = {
    savedAt: "2026-12-17",
    sources: SOURCES,
    text: "Respuesta guardada",
    done: DONE,
  };
  const { result } = setup();

  act(() => result.current.submitExample("¿Ejemplo?"));
  act(() => result.current.stop(""));
  act(() => result.current.submit("pregunta B"));
  expect(control.runs).toHaveLength(1);

  await act(async () => {
    control.examples!.resolve(new Map([["¿Ejemplo?", saved]]));
  });
  await flush();

  expect(result.current.state.question).toBe("pregunta B");
  expect(result.current.state.phase).toBe("searching");
  expect(result.current.state.savedAt).toBeNull();
  expect(result.current.contentLang).toBeNull();
  expect(result.current.waitingExamples).toBe(false);
  expect(control.runs).toHaveLength(1);

  // El bloqueo de B sigue en pie.
  act(() => result.current.submit("pregunta C"));
  expect(control.runs).toHaveLength(1);

  await act(async () => {
    run(0).push(delta("Respuesta B"));
    run(0).push(done());
  });
  await flush();
  expect(result.current.state.text).toBe("Respuesta B");
});
