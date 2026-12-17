// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { captureExamples } from "./capture-examples";
import { AskFailure, type AskStreamEvent, streamAsk } from "./client";
import { NO_ANSWER } from "./no-answer";
import type { SavedAnswer, SavedExample } from "./saved-examples";

const TODAY = "2026-12-17";

// Mediodía local: da `TODAY` en cualquier zona horaria.
const NOON = new Date(2026, 11, 17, 12, 0);

const sources = [
  {
    id: 1,
    section: "Query Parameters > Optional parameters",
    url: "https://fastapi.tiangolo.com/tutorial/query-params/#optional-parameters",
    path: "tutorial/query-params.md",
  },
];

const done = { retrieval_ms: 712, llm_called: true, model: "gemini-flash" };

const sourcesEvent: AskStreamEvent = { type: "sources", data: sources };
const doneEvent: AskStreamEvent = { type: "done", data: done };

function delta(text: string): AskStreamEvent {
  return { type: "delta", data: { text } };
}

// La cita llega partida entre dos `delta`: solo se ve si se unen todos.
function goodStream(question: string): AskStreamEvent[] {
  return [
    sourcesEvent,
    delta(`Respuesta a ${question} [`),
    delta("1]."),
    doneEvent,
  ];
}

function goodAnswer(question: string): SavedAnswer {
  return {
    savedAt: TODAY,
    sources,
    text: `Respuesta a ${question} [1].`,
    done,
  };
}

function pending(...questions: string[]): SavedExample[] {
  return questions.map((question) => ({ question, answer: null }));
}

function answered(question: string): SavedExample {
  return { question, answer: { ...goodAnswer(question), savedAt: "2026-01-01" } };
}

// Termina en otra vuelta del bucle de eventos: si no se espera, se nota en el orden.
function later(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// `reply` decide qué contesta la API a cada pregunta: eventos, o un error que lanza.
function harness(
  reply: (question: string) => (AskStreamEvent | Error)[] = goodStream,
) {
  const log: string[] = [];
  const saved: [number, SavedAnswer][] = [];
  const options = {
    now: () => NOON,
    async *ask(question: string) {
      log.push(`ask ${question}`);
      for (const item of reply(question)) {
        await later();
        if (item instanceof Error) throw item;
        yield item;
      }
    },
    async wait(ms: number) {
      log.push(`wait ${ms}`);
      await later();
      log.push("waited");
    },
    async save(index: number, answer: SavedAnswer) {
      saved.push([index, answer]);
      log.push(`save ${index}`);
      await later();
      log.push(`saved ${index}`);
    },
  };
  return { log, saved, options };
}

describe("captureExamples", () => {
  it("CA-10: pide solo los ejemplos sin respuesta y guarda cada una en su lugar", async () => {
    const { log, saved, options } = harness();

    const result = await captureExamples({
      ...options,
      examples: [
        answered("uno"),
        ...pending("dos"),
        answered("tres"),
        ...pending("cuatro"),
        answered("cinco"),
      ],
    });

    expect(log.filter((line) => line.startsWith("ask"))).toEqual([
      "ask dos",
      "ask cuatro",
    ]);
    expect(saved).toEqual([
      [1, goodAnswer("dos")],
      [3, goodAnswer("cuatro")],
    ]);
    expect(result).toEqual({
      saved: ["dos", "cuatro"],
      skipped: ["uno", "tres", "cinco"],
      rejected: [],
      stopped: null,
    });
  });

  it("CA-10: va de a uno, guarda antes de seguir y espera 15 s solo entre pedidos", async () => {
    const { log, options } = harness();

    await captureExamples({
      ...options,
      examples: [
        answered("antes"),
        ...pending("uno", "dos"),
        answered("medio"),
        ...pending("tres"),
        answered("después"),
      ],
    });

    expect(log).toEqual([
      "ask uno",
      "save 1",
      "saved 1",
      "wait 15000",
      "waited",
      "ask dos",
      "save 2",
      "saved 2",
      "wait 15000",
      "waited",
      "ask tres",
      "save 4",
      "saved 4",
    ]);
  });

  it("CA-10: sin ejemplos pendientes no pide, no espera y no guarda", async () => {
    const { log, options } = harness();

    const result = await captureExamples({
      ...options,
      examples: [answered("uno"), answered("dos")],
    });

    expect(log).toEqual([]);
    expect(result).toEqual({
      saved: [],
      skipped: ["uno", "dos"],
      rejected: [],
      stopped: null,
    });
  });

  it.each([
    ["es la frase de no encontrado", NO_ANSWER, done, "not_found"],
    [
      "llega con llm_called false",
      "Así [1].",
      { ...done, llm_called: false },
      "not_found",
    ],
    ["no cita nada", "Sin citas.", done, "no_citations"],
    [
      "solo tiene [1] dentro de código",
      "Escribe `items[1]`.",
      done,
      "no_citations",
    ],
  ])(
    "CA-10: no guarda una respuesta que %s, avisa y sigue",
    async (_label, text, doneData, reason) => {
      const { log, saved, options } = harness((question) =>
        question === "mala"
          ? [sourcesEvent, delta(text), { type: "done", data: doneData }]
          : goodStream(question),
      );

      const result = await captureExamples({
        ...options,
        examples: pending("mala", "buena"),
      });

      expect(log).toEqual([
        "ask mala",
        "wait 15000",
        "waited",
        "ask buena",
        "save 1",
        "saved 1",
      ]);
      expect(saved).toEqual([[1, goodAnswer("buena")]]);
      expect(result).toEqual({
        saved: ["buena"],
        skipped: [],
        rejected: [{ question: "mala", reason }],
        stopped: null,
      });
    },
  );

  const failure = new AskFailure({ kind: "api_error", code: "unavailable" });
  const broken = new Error("se rompió");

  it.each<[string, (AskStreamEvent | Error)[], Error | null]>([
    ["falla antes del primer evento", [failure], failure],
    [
      "falla a mitad de la respuesta",
      [sourcesEvent, delta("Texto [1]"), failure],
      failure,
    ],
    ["lanza un error que no es AskFailure", [broken], broken],
    ["termina sin sources", [delta("Texto [1]."), doneEvent], null],
    ["termina sin done", [sourcesEvent, delta("Texto [1].")], null],
  ])(
    "CA-10: si el pedido %s, se detiene sin reintentar y conserva lo guardado",
    async (_label, events, error) => {
      const { log, saved, options } = harness((question) =>
        question === "dos" ? events : goodStream(question),
      );

      const result = await captureExamples({
        ...options,
        examples: pending("uno", "dos", "tres"),
      });

      expect(log).toEqual([
        "ask uno",
        "save 0",
        "saved 0",
        "wait 15000",
        "waited",
        "ask dos",
      ]);
      expect(saved).toEqual([[0, goodAnswer("uno")]]);
      expect(result).toMatchObject({
        saved: ["uno"],
        skipped: [],
        rejected: [],
        stopped: { question: "dos" },
      });
      if (error !== null) expect(result.stopped?.error).toBe(error);
    },
  );
});

describe("captureExamples: la fecha de cada respuesta", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("CA-8: cada respuesta lleva la fecha del día en que terminó de llegar", async () => {
    let clock = new Date(2026, 11, 17, 23, 59);
    // Cada pedido sale un día y su `done` llega al siguiente: no sirve leer el
    // reloj al arrancar, al pedir ni con el primer evento.
    const arrival: Record<string, Date> = {
      uno: new Date(2026, 11, 18, 0, 1),
      dos: new Date(2026, 11, 19, 0, 1),
    };
    const { saved, options } = harness();

    await captureExamples({
      ...options,
      now: () => clock,
      async *ask(question: string) {
        for (const event of goodStream(question)) {
          await later();
          if (event.type === "done") clock = arrival[question];
          yield event;
        }
      },
      examples: pending("uno", "dos"),
    });

    expect(saved.map(([, answer]) => answer.savedAt)).toEqual([
      "2026-12-18",
      "2026-12-19",
    ]);
  });

  // La zona se fija acá para que la fecha UTC difiera de la local también en el CI.
  it.each<{
    zone: string;
    local: [number, number, number, number, number];
    utcDay: string;
    savedAt: string;
  }>([
    {
      zone: "America/Lima",
      local: [2026, 11, 17, 21, 0],
      utcDay: "2026-12-18",
      savedAt: "2026-12-17",
    },
    {
      zone: "Asia/Tokyo",
      local: [2027, 0, 5, 0, 30],
      utcDay: "2027-01-04",
      savedAt: "2027-01-05",
    },
  ])(
    "CA-8: guarda la fecha local y no la UTC ($zone, $savedAt)",
    async ({ zone, local, utcDay, savedAt }) => {
      vi.stubEnv("TZ", zone);
      const date = new Date(...local);
      // Si la zona no se aplicara, el test no distinguiría la fecha UTC.
      expect(date.toISOString().slice(0, 10)).toBe(utcDay);
      const { saved, options } = harness();

      await captureExamples({
        ...options,
        now: () => date,
        examples: pending("uno"),
      });

      expect(saved).toEqual([[0, { ...goodAnswer("uno"), savedAt }]]);
    },
  );
});

describe("captureExamples con streamAsk", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function frame(name: string, data: unknown): string {
    return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  }

  function sse(...frames: string[]): () => Promise<Response> {
    return async () =>
      new Response(frames.join(""), {
        headers: { "Content-Type": "text/event-stream" },
      });
  }

  // Los streams traen una cita y un `done` después de la falla: quien la ignore guarda.
  it.each<[string, () => Promise<Response>, Partial<AskFailure>]>([
    [
      "un delta que no cumple su esquema",
      sse(
        frame("sources", sources),
        frame("delta", { text: "Texto [1]." }),
        frame("delta", { text: 7 }),
        frame("done", done),
      ),
      { kind: "invalid_event" },
    ],
    [
      "un evento error",
      sse(
        frame("sources", sources),
        frame("delta", { text: "Texto [1]." }),
        frame("error", { code: "unavailable", message: "x" }),
        frame("done", done),
      ),
      { kind: "api_error", code: "unavailable" },
    ],
    [
      "un HTTP 429",
      async () => new Response("{}", { status: 429 }),
      { kind: "http", status: 429 },
    ],
    [
      "una falla de red",
      async () => {
        throw new TypeError("fetch failed");
      },
      { kind: "network" },
    ],
  ])(
    "CA-10: %s detiene la captura con un solo pedido",
    async (_label, respond, expected) => {
      const fetchMock = vi.fn(respond);
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
      const { saved, options } = harness();

      const result = await captureExamples({
        ...options,
        ask: streamAsk,
        examples: pending("uno", "dos"),
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(saved).toEqual([]);
      expect(result).toMatchObject({
        saved: [],
        rejected: [],
        stopped: { question: "uno" },
      });
      expect(result.stopped?.error).toBeInstanceOf(AskFailure);
      expect(result.stopped?.error).toMatchObject(expected);
    },
  );
});
