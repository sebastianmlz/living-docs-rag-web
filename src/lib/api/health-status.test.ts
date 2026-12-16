import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createHealthStore, WAKE_DELAY_MS } from "./health-status";

// Un `load` que cada test resuelve o rechaza a mano.
function manualLoad() {
  let resolve!: (version: string | null) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<string | null>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { load: vi.fn(() => promise), resolve, reject };
}

// Avanza el reloj falso y deja correr las promesas pendientes.
async function advance(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

const failures = [
  {
    name: "load devuelve null",
    fail: (api: ReturnType<typeof manualLoad>) => api.resolve(null),
  },
  {
    name: "load rechaza",
    fail: (api: ReturnType<typeof manualLoad>) =>
      api.reject(new Error("sin red")),
  },
];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createHealthStore", () => {
  test("CA-1: empieza en pending y no pide nada ni cuenta el tiempo hasta start()", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);

    await advance(5_000);

    expect(store.getSnapshot()).toEqual({ kind: "pending" });
    expect(api.load).not.toHaveBeenCalled();
  });

  test("CA-1: varios start() llaman a load una sola vez, también después de la respuesta", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);

    store.start();
    store.start();
    expect(api.load).toHaveBeenCalledTimes(1);

    api.resolve("6e6ba69");
    await advance(0);
    store.start();
    await advance(3_000);

    expect(api.load).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).toEqual({ kind: "ready", version: "6e6ba69" });
  });

  test("CA-1: sigue en pending a los 1999 ms y pasa a waking a los 2000 ms", async () => {
    const store = createHealthStore(manualLoad().load);
    store.start();

    await advance(1_999);
    expect(store.getSnapshot()).toEqual({ kind: "pending" });

    await advance(1);
    expect(store.getSnapshot()).toEqual({ kind: "waking" });
    expect(WAKE_DELAY_MS).toBe(2_000);
  });

  test("CA-1: un segundo start() no reinicia la cuenta de los 2 s", async () => {
    const store = createHealthStore(manualLoad().load);
    store.start();

    await advance(1_500);
    store.start();
    await advance(500);

    expect(store.getSnapshot()).toEqual({ kind: "waking" });
  });

  test("CA-1: usa el delayMs que recibe", async () => {
    const store = createHealthStore(manualLoad().load, 300);
    store.start();

    await advance(299);
    expect(store.getSnapshot()).toEqual({ kind: "pending" });

    await advance(1);
    expect(store.getSnapshot()).toEqual({ kind: "waking" });
  });

  test("CA-3: estando en waking, una respuesta con versión pasa a ready", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);
    store.start();
    await advance(2_000);

    api.resolve("6e6ba69");
    await advance(0);

    expect(store.getSnapshot()).toEqual({ kind: "ready", version: "6e6ba69" });
  });

  for (const { name, fail } of failures) {
    test(`CA-3: estando en waking, si ${name} pasa a unavailable`, async () => {
      const api = manualLoad();
      const store = createHealthStore(api.load);
      store.start();
      await advance(2_000);

      fail(api);
      await advance(0);

      expect(store.getSnapshot()).toEqual({ kind: "unavailable" });
    });

    test(`CA-3: si ${name} antes de los 2 s, queda en unavailable y nunca pasa por waking`, async () => {
      const api = manualLoad();
      const store = createHealthStore(api.load);
      const seen: string[] = [];
      store.subscribe(() => seen.push(store.getSnapshot().kind));
      store.start();
      await advance(500);

      fail(api);
      await advance(3_000);

      expect(store.getSnapshot()).toEqual({ kind: "unavailable" });
      expect(seen).toEqual(["unavailable"]);
    });
  }

  test("CA-1: una respuesta a los 500 ms da ready y sigue ready después de los 2 s", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);
    const seen: string[] = [];
    store.subscribe(() => seen.push(store.getSnapshot().kind));
    store.start();
    await advance(500);

    api.resolve("6e6ba69");
    await advance(3_000);

    expect(store.getSnapshot()).toEqual({ kind: "ready", version: "6e6ba69" });
    expect(seen).toEqual(["ready"]);
  });

  test("CA-3: cada cambio avisa a todos los suscritos, y ya no al que se desuscribió", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);
    const staying: string[] = [];
    const leaving: string[] = [];
    store.subscribe(() => staying.push(store.getSnapshot().kind));
    const unsubscribe = store.subscribe(() =>
      leaving.push(store.getSnapshot().kind),
    );
    store.start();

    await advance(2_000);
    expect(staying).toEqual(["waking"]);
    expect(leaving).toEqual(["waking"]);

    unsubscribe();
    api.resolve("6e6ba69");
    await advance(0);

    expect(staying).toEqual(["waking", "ready"]);
    expect(leaving).toEqual(["waking"]);
  });

  test("CA-1: getSnapshot devuelve el mismo objeto mientras el estado no cambie", async () => {
    const api = manualLoad();
    const store = createHealthStore(api.load);

    const pending = store.getSnapshot();
    store.start();
    await advance(1_000);
    expect(store.getSnapshot()).toBe(pending);

    await advance(1_000);
    const waking = store.getSnapshot();
    expect(waking).not.toBe(pending);
    expect(store.getSnapshot()).toBe(waking);

    api.resolve("6e6ba69");
    await advance(0);
    const ready = store.getSnapshot();
    expect(ready).not.toBe(waking);
    expect(store.getSnapshot()).toBe(ready);
  });
});
