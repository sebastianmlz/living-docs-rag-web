export const WAKE_DELAY_MS = 2000;

export type HealthStatus =
  | { kind: "pending" }
  | { kind: "waking" }
  | { kind: "ready"; version: string }
  | { kind: "unavailable" };

export type HealthStore = {
  getSnapshot(): HealthStatus;
  subscribe(listener: () => void): () => void;
  start(): void;
};

// Store de estado para un único pedido a GET /health con umbral de carga.
export function createHealthStore(
  load: () => Promise<string | null>,
  delayMs: number = WAKE_DELAY_MS,
): HealthStore {
  let state: HealthStatus = { kind: "pending" };
  let started = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();

  function update(next: HealthStatus) {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function settle(next: HealthStatus) {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    update(next);
  }

  return {
    getSnapshot() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      if (started) {
        return;
      }
      started = true;

      timer = setTimeout(() => {
        timer = null;
        if (state.kind === "pending") {
          update({ kind: "waking" });
        }
      }, delayMs);

      void load().then(
        (version) =>
          settle(
            version !== null
              ? { kind: "ready", version }
              : { kind: "unavailable" },
          ),
        () => settle({ kind: "unavailable" }),
      );
    },
  };
}
