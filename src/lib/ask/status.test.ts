import { describe, expect, test } from "vitest";

import { initialAskState, type AskPhase, type AskState } from "./state";
import { statusPhase } from "./status";

const at = (phase: AskPhase, text = ""): AskState => ({
  ...initialAskState,
  phase,
  id: phase === "idle" ? 0 : 1,
  text,
});

describe("statusPhase", () => {
  for (const phase of ["idle", "complete", "not_found", "failed"] as const) {
    test(`CA-4: en ${phase} no hay estado, con o sin carga`, () => {
      expect(statusPhase(at(phase), "", false)).toBeNull();
      expect(statusPhase(at(phase), "", true)).toBeNull();
    });
  }

  test("CA-4: en searching sin carga es searching", () => {
    expect(statusPhase(at("searching"), "", false)).toBe("searching");
  });

  test("CA-4: en searching durante la carga es waking", () => {
    expect(statusPhase(at("searching"), "", true)).toBe("waking");
  });

  test("CA-4: con las fuentes ya recibidas es generating, haya o no carga", () => {
    expect(statusPhase(at("generating"), "", true)).toBe("generating");
    expect(statusPhase(at("generating"), "", false)).toBe("generating");
  });

  test("CA-4: en writing sin texto visible es generating, haya o no carga", () => {
    expect(statusPhase(at("writing", "No enc"), "", true)).toBe("generating");
    expect(statusPhase(at("writing", "No enc"), "", false)).toBe("generating");
  });

  test("CA-4: en writing con texto visible no hay estado, haya o no carga", () => {
    expect(statusPhase(at("writing", "Usa"), "Usa", true)).toBeNull();
    expect(statusPhase(at("writing", "Usa"), "Usa", false)).toBeNull();
  });
});
