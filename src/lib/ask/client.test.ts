// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AskFailure, parseRetryAfter, streamAsk } from "./client";

const BASE = "http://api.test";

const DONE = { retrieval_ms: 40, llm_called: true, model: "m", total_ms: 9 };

function frame(name: string, data: unknown): string {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  return `event: ${name}\ndata: ${payload}\n\n`;
}

// Parte el texto en pedazos de `size` bytes, incluso a mitad de un evento.
function chunked(text: string, size: number): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) {
        controller.enqueue(bytes.slice(i, i + size));
      }
      controller.close();
    },
  });
}

function sseResponse(text: string, size = 7): Response {
  return new Response(chunked(text, size), {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

async function collect(question = "¿Qué es Depends?") {
  const events = [];
  for await (const event of streamAsk(question)) {
    events.push(event);
  }
  return events;
}

async function failureOf(run: () => Promise<unknown>): Promise<AskFailure> {
  try {
    await run();
  } catch (error) {
    expect(error).toBeInstanceOf(AskFailure);
    return error as AskFailure;
  }
  throw new Error("se esperaba que lanzara AskFailure");
}

describe("streamAsk", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("CA-3: hace POST /ask con el cuerpo { question } y nada más", async () => {
    fetchMock.mockResolvedValue(
      sseResponse(frame("sources", []) + frame("done", DONE)),
    );
    await collect("¿Qué es Depends?");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/ask`);
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Content-Type")).toBe(
      "application/json",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      question: "¿Qué es Depends?",
    });
  });

  it("CA-3: quita la barra final de la URL base", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", `${BASE}/`);
    fetchMock.mockResolvedValue(sseResponse(frame("done", DONE)));
    await collect();
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/ask`);
  });

  it("CA-8: entrega sources, delta y done en orden, con pedazos arbitrarios", async () => {
    const sources = [
      { id: 1, section: "Depends", url: "https://x.dev/a", path: "a.md" },
    ];
    const body =
      frame("sources", sources) +
      frame("delta", { text: "FastAPI usa " }) +
      frame("delta", { text: "Pydantic [1]." }) +
      frame("done", DONE);

    for (const size of [1, 3, 7, 50, 10_000]) {
      fetchMock.mockResolvedValueOnce(sseResponse(body, size));
      expect(await collect()).toEqual([
        { type: "sources", data: sources },
        { type: "delta", data: { text: "FastAPI usa " } },
        { type: "delta", data: { text: "Pydantic [1]." } },
        { type: "done", data: DONE },
      ]);
    }
  });

  it("CA-11: ignora comentarios ping y eventos desconocidos", async () => {
    const body =
      frame("sources", []) +
      ": ping\n\n" +
      frame("delta", { text: "Hola " }) +
      frame("metrics", {}) +
      "data: {}\n\n" +
      frame("delta", { text: "mundo" }) +
      frame("done", DONE);
    fetchMock.mockResolvedValue(sseResponse(body));

    expect(await collect()).toEqual([
      { type: "sources", data: [] },
      { type: "delta", data: { text: "Hola " } },
      { type: "delta", data: { text: "mundo" } },
      { type: "done", data: DONE },
    ]);
  });

  it("CA-8: termina en done sin leer lo que venga después", async () => {
    const body =
      frame("done", DONE) + frame("delta", { text: "tarde" });
    fetchMock.mockResolvedValue(sseResponse(body));

    expect(await collect()).toEqual([{ type: "done", data: DONE }]);
  });

  it("CA-10: un fetch que rechaza da network", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("network");
  });

  it("CA-10: sin URL de la API da network", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("network");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("CA-10: un 503 con detail.code da http con status y code", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ detail: { code: "unavailable", message: "x" } }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("http");
    expect(failure.status).toBe(503);
    expect(failure.code).toBe("unavailable");
  });

  it("CA-10: un 422 con detail en lista da http sin code", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: [] }), {
        status: 422,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("http");
    expect(failure.status).toBe(422);
    expect(failure.code).toBeUndefined();
  });

  it("CA-10: un HTTP no ok con cuerpo que no es JSON da http sin code", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("http");
    expect(failure.status).toBe(502);
    expect(failure.code).toBeUndefined();
  });

  it("CA-10: un evento error da api_error con su code", async () => {
    const body =
      frame("sources", []) +
      frame("delta", { text: "Texto parcial" }) +
      frame("error", { code: "unavailable", message: "x" });
    fetchMock.mockResolvedValue(sseResponse(body));

    const seen: string[] = [];
    const failure = await failureOf(async () => {
      for await (const event of streamAsk("pregunta")) {
        seen.push(event.type);
      }
    });
    expect(seen).toEqual(["sources", "delta"]);
    expect(failure.kind).toBe("api_error");
    expect(failure.code).toBe("unavailable");
  });

  it("CA-10: un evento conocido con datos inválidos da invalid_event", async () => {
    const body = frame("sources", []) + frame("delta", "{no es json");
    fetchMock.mockResolvedValue(sseResponse(body));
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("invalid_event");
  });

  it("CA-10: un stream que termina sin done da incomplete", async () => {
    const body = frame("sources", []) + frame("delta", { text: "Texto parcial" });
    fetchMock.mockResolvedValue(sseResponse(body));
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("incomplete");
  });

  it("CA-10: una respuesta 200 sin cuerpo da incomplete", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("incomplete");
  });

  it("CA-10: una lectura que falla a mitad de camino da incomplete", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(frame("sources", [])));
        controller.error(new TypeError("network error"));
      },
    });
    fetchMock.mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("incomplete");
  });

  it("CA-4: un 429 con Retry-After da http con retryAfter", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ detail: { code: "rate_limited", message: "x" } }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "60",
          },
        },
      ),
    );
    const failure = await failureOf(collect);
    expect(failure.kind).toBe("http");
    expect(failure.status).toBe(429);
    expect(failure.code).toBe("rate_limited");
    expect(failure.retryAfter).toBe(60);
  });

  it("CA-5: un 429 sin Retry-After deja retryAfter sin definir", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ detail: { code: "rate_limited", message: "x" } }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      ),
    );
    const failure = await failureOf(collect);
    expect(failure.status).toBe(429);
    expect(failure.retryAfter).toBeUndefined();
  });
});

describe("streamAsk con señal", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NEXT_PUBLIC_API_URL", BASE);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const abortError = () => new DOMException("The operation was aborted.", "AbortError");

  // Un cuerpo que, como el de un fetch real, falla al cancelar la señal.
  function bodyThatErrorsOnAbort(
    signal: AbortSignal,
    first?: string,
  ): { body: ReadableStream<Uint8Array>; push: (text: string) => void } {
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
        if (first) c.enqueue(encoder.encode(first));
        signal.addEventListener("abort", () => {
          try {
            c.error(abortError());
          } catch {
            // ya estaba cerrado
          }
        });
      },
    });
    return {
      body,
      push: (text) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          // ya estaba cerrado
        }
      },
    };
  }

  it("CA-8: pasa la señal a fetch", async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValue(sseResponse(frame("done", DONE)));
    for await (const event of streamAsk("pregunta", controller.signal)) {
      void event;
    }
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.signal).toBe(controller.signal);
  });

  it("CA-8: con una señal que no se cancela entrega todo como siempre", async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValue(
      sseResponse(frame("sources", []) + frame("delta", { text: "a" }) + frame("done", DONE)),
    );
    const types: string[] = [];
    for await (const event of streamAsk("pregunta", controller.signal)) {
      types.push(event.type);
    }
    expect(types).toEqual(["sources", "delta", "done"]);
  });

  it("CA-8: con el fetch pendiente que rechaza con AbortError termina sin lanzar", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(abortError()));
        }),
    );
    const pending = (async () => {
      const events = [];
      for await (const event of streamAsk("pregunta", controller.signal)) {
        events.push(event);
      }
      return events;
    })();
    controller.abort();
    expect(await pending).toEqual([]);
  });

  it("CA-8: con la señal ya cancelada antes de empezar termina sin lanzar ni entregar", async () => {
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValue(abortError());
    const events = [];
    for await (const event of streamAsk("pregunta", controller.signal)) {
      events.push(event);
    }
    expect(events).toEqual([]);
  });

  it("CA-8: con un 503 cuyo cuerpo no terminó de llegar termina sin lanzar", async () => {
    const controller = new AbortController();
    const { body } = bodyThatErrorsOnAbort(controller.signal);
    fetchMock.mockResolvedValue(
      new Response(body, {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const pending = (async () => {
      const events = [];
      for await (const event of streamAsk("pregunta", controller.signal)) {
        events.push(event);
      }
      return events;
    })();
    await new Promise((resolve) => setTimeout(resolve, 20));
    controller.abort();
    expect(await pending).toEqual([]);
  });

  it("CA-8: cancelar entre dos eventos, con la lectura pendiente, termina sin lanzar", async () => {
    const controller = new AbortController();
    const { body } = bodyThatErrorsOnAbort(
      controller.signal,
      frame("sources", []),
    );
    fetchMock.mockResolvedValue(
      new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );
    const generator = streamAsk("pregunta", controller.signal);
    const first = await generator.next();
    expect(first.value).toEqual({ type: "sources", data: [] });

    const second = generator.next();
    controller.abort();
    expect(await second).toEqual({ done: true, value: undefined });
  });

  it("CA-8: un evento que llega después de cancelar no se entrega", async () => {
    const controller = new AbortController();
    const { body, push } = bodyThatErrorsOnAbort(
      controller.signal,
      frame("sources", []),
    );
    fetchMock.mockResolvedValue(
      new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );
    const generator = streamAsk("pregunta", controller.signal);
    await generator.next();

    controller.abort();
    push(frame("delta", { text: "tarde" }));
    expect(await generator.next()).toEqual({ done: true, value: undefined });
  });

  it("CA-8: con tres eventos en el mismo pedazo y la señal cancelada tras el primero, entrega solo el primero", async () => {
    const controller = new AbortController();
    const text =
      frame("sources", []) +
      frame("delta", { text: "dos" }) +
      frame("delta", { text: "tres" });
    fetchMock.mockResolvedValue(sseResponse(text, 10_000));

    const seen: unknown[] = [];
    for await (const event of streamAsk("pregunta", controller.signal)) {
      seen.push(event);
      controller.abort();
    }
    expect(seen).toEqual([{ type: "sources", data: [] }]);
  });
});

describe("parseRetryAfter", () => {
  it("CA-4: acepta enteros de segundos", () => {
    expect(parseRetryAfter("60")).toBe(60);
    expect(parseRetryAfter("0")).toBe(0);
  });

  it("CA-5: da null con valores que no son enteros", () => {
    for (const value of [
      null,
      "",
      "abc",
      "-5",
      "1.5",
      "Wed, 21 Oct 2026 07:28:00 GMT",
    ]) {
      expect(parseRetryAfter(value)).toBeNull();
    }
  });

  it("CA-5: da null si el número no es un entero seguro", () => {
    expect(parseRetryAfter("99999999999999999")).toBeNull();
    expect(parseRetryAfter("9".repeat(400))).toBeNull();
  });

  it("CA-5: un entero seguro todavía se acepta", () => {
    expect(parseRetryAfter("10000000000000")).toBe(10_000_000_000_000);
  });
});
