import { describe, expect, test } from "vitest";

import { AskFailure } from "./client";
import { classifyFailure } from "./failure";

const NOW = 1_000_000;

describe("classifyFailure", () => {
  test("CA-8: un error que no es AskFailure da generic", () => {
    expect(classifyFailure(new Error("x"), NOW)).toEqual({
      kind: "generic",
      retryAt: null,
    });
    expect(classifyFailure("texto", NOW).kind).toBe("generic");
  });

  test("CA-8: network da network", () => {
    expect(classifyFailure(new AskFailure({ kind: "network" }), NOW)).toEqual({
      kind: "network",
      retryAt: null,
    });
  });

  test("CA-4: 429 con retryAfter da rate_limited con retryAt absoluto", () => {
    const error = new AskFailure({
      kind: "http",
      status: 429,
      code: "rate_limited",
      retryAfter: 60,
    });
    expect(classifyFailure(error, NOW)).toEqual({
      kind: "rate_limited",
      retryAt: 1_060_000,
    });
  });

  test("CA-4: un 429 sin code da rate_limited", () => {
    const error = new AskFailure({ kind: "http", status: 429, retryAfter: 60 });
    expect(classifyFailure(error, NOW)).toEqual({
      kind: "rate_limited",
      retryAt: 1_060_000,
    });
  });

  test("CA-4: el code rate_limited sin status 429 (evento error) da rate_limited", () => {
    const error = new AskFailure({ kind: "api_error", code: "rate_limited" });
    expect(classifyFailure(error, NOW)).toEqual({
      kind: "rate_limited",
      retryAt: null,
    });
  });

  test("CA-5: 429 sin retryAfter da rate_limited con retryAt null", () => {
    const error = new AskFailure({
      kind: "http",
      status: 429,
      code: "rate_limited",
    });
    expect(classifyFailure(error, NOW)).toEqual({
      kind: "rate_limited",
      retryAt: null,
    });
  });

  test("CA-5: un retryAfter fuera del rango de Date da retryAt null", () => {
    for (const retryAfter of [10_000_000_000_000, Number.MAX_SAFE_INTEGER]) {
      const error = new AskFailure({
        kind: "http",
        status: 429,
        code: "rate_limited",
        retryAfter,
      });
      expect(classifyFailure(error, NOW)).toEqual({
        kind: "rate_limited",
        retryAt: null,
      });
    }
  });

  test("CA-4: un retryAfter de un día sigue dando retryAt", () => {
    const error = new AskFailure({
      kind: "http",
      status: 429,
      code: "rate_limited",
      retryAfter: 86_400,
    });
    expect(classifyFailure(error, NOW)).toEqual({
      kind: "rate_limited",
      retryAt: NOW + 86_400_000,
    });
  });

  test("CA-6: quota_exhausted por HTTP y por api_error", () => {
    const http = new AskFailure({
      kind: "http",
      status: 503,
      code: "quota_exhausted",
    });
    const api = new AskFailure({ kind: "api_error", code: "quota_exhausted" });
    expect(classifyFailure(http, NOW)).toEqual({
      kind: "quota_exhausted",
      retryAt: null,
    });
    expect(classifyFailure(api, NOW)).toEqual({
      kind: "quota_exhausted",
      retryAt: null,
    });
  });

  test("CA-7: unavailable y not_configured dan unavailable", () => {
    for (const code of ["unavailable", "not_configured"]) {
      const error = new AskFailure({ kind: "http", status: 503, code });
      expect(classifyFailure(error, NOW)).toEqual({
        kind: "unavailable",
        retryAt: null,
      });
    }
    const api = new AskFailure({ kind: "api_error", code: "unavailable" });
    expect(classifyFailure(api, NOW).kind).toBe("unavailable");
  });

  test("CA-8: lo demás da generic", () => {
    const cases = [
      new AskFailure({ kind: "http", status: 422 }),
      new AskFailure({ kind: "invalid_event" }),
      new AskFailure({ kind: "incomplete" }),
      new AskFailure({ kind: "http", status: 500, code: "otro" }),
    ];
    for (const error of cases) {
      expect(classifyFailure(error, NOW)).toEqual({
        kind: "generic",
        retryAt: null,
      });
    }
  });
});
