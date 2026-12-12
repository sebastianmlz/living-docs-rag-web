import { describe, expect, it } from "vitest";

import { AskFailure } from "./client";
import { parseAskEvent } from "./events";

function invalidEvent(event: string | undefined, data: string) {
  try {
    parseAskEvent({ event, data });
  } catch (error) {
    return error;
  }
  return null;
}

describe("parseAskEvent", () => {
  it("CA-10: entrega sources con su lista", () => {
    const sources = [
      { id: 1, section: "Depends", url: "https://x.dev/a", path: "a.md" },
    ];
    expect(
      parseAskEvent({ event: "sources", data: JSON.stringify(sources) }),
    ).toEqual({ type: "sources", data: sources });
  });

  it("CA-10: acepta sources vacío", () => {
    expect(parseAskEvent({ event: "sources", data: "[]" })).toEqual({
      type: "sources",
      data: [],
    });
  });

  it("CA-10: entrega delta con su texto", () => {
    expect(
      parseAskEvent({ event: "delta", data: JSON.stringify({ text: "hola" }) }),
    ).toEqual({ type: "delta", data: { text: "hola" } });
  });

  it("CA-10: entrega done con métricas completas", () => {
    const data = {
      retrieval_ms: 40,
      llm_called: true,
      model: "m",
      first_token_ms: 300,
      total_ms: 900,
      input_tokens: 10,
      output_tokens: 5,
    };
    expect(parseAskEvent({ event: "done", data: JSON.stringify(data) })).toEqual(
      { type: "done", data },
    );
  });

  it("CA-10: entrega done con llm_called false y sin métricas", () => {
    const data = { retrieval_ms: 12, llm_called: false };
    expect(parseAskEvent({ event: "done", data: JSON.stringify(data) })).toEqual(
      { type: "done", data },
    );
  });

  it("CA-10: acepta null en first_token_ms y tokens", () => {
    const data = {
      retrieval_ms: 1,
      llm_called: true,
      model: "m",
      first_token_ms: null,
      total_ms: 5,
      input_tokens: null,
      output_tokens: null,
    };
    expect(parseAskEvent({ event: "done", data: JSON.stringify(data) })).toEqual(
      { type: "done", data },
    );
  });

  it("CA-10: entrega error con code y message", () => {
    const data = { code: "unavailable", message: "x" };
    expect(
      parseAskEvent({ event: "error", data: JSON.stringify(data) }),
    ).toEqual({ type: "error", data });
  });

  it("CA-10: no se rompe con claves de más", () => {
    const result = parseAskEvent({
      event: "delta",
      data: JSON.stringify({ text: "a", extra: 1 }),
    });
    expect(result?.type).toBe("delta");
  });

  it("CA-11: un nombre desconocido da null", () => {
    expect(parseAskEvent({ event: "metrics", data: "{}" })).toBeNull();
  });

  it("CA-11: un mensaje sin línea event da null", () => {
    expect(parseAskEvent({ event: undefined, data: "{}" })).toBeNull();
  });

  it("CA-10: delta sin text lanza invalid_event", () => {
    const error = invalidEvent("delta", "{}");
    expect(error).toBeInstanceOf(AskFailure);
    expect((error as AskFailure).kind).toBe("invalid_event");
  });

  it("CA-10: data que no es JSON lanza invalid_event", () => {
    const error = invalidEvent("delta", "{no es json");
    expect(error).toBeInstanceOf(AskFailure);
    expect((error as AskFailure).kind).toBe("invalid_event");
  });

  it("CA-10: sources que no es lista lanza invalid_event", () => {
    const error = invalidEvent("sources", JSON.stringify({ id: 1 }));
    expect(error).toBeInstanceOf(AskFailure);
    expect((error as AskFailure).kind).toBe("invalid_event");
  });

  it("CA-10: done sin llm_called lanza invalid_event", () => {
    const error = invalidEvent("done", JSON.stringify({ retrieval_ms: 1 }));
    expect(error).toBeInstanceOf(AskFailure);
    expect((error as AskFailure).kind).toBe("invalid_event");
  });

  it("CA-11: un nombre desconocido no valida su data", () => {
    expect(parseAskEvent({ event: "metrics", data: "{no es json" })).toBeNull();
  });
});
