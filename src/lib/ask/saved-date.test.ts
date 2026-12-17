import { afterEach, describe, expect, it, vi } from "vitest";

import { formatSavedDate } from "./saved-date";

describe("formatSavedDate", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const cases = [
    ["2026-12-17", "es", "17 de diciembre de 2026"],
    ["2026-12-17", "en", "December 17, 2026"],
    ["2027-01-01", "es", "1 de enero de 2027"],
    ["2027-01-01", "en", "January 1, 2027"],
  ] as const;

  it.each(cases)("CA-8: %s en %s es «%s»", (savedAt, lang, expected) => {
    expect(formatSavedDate(savedAt, lang)).toBe(expected);
  });

  // UTC-10 y UTC+14: los dos extremos en los que una fecha puede correrse un día.
  it.each(["Pacific/Honolulu", "Pacific/Kiritimati"])(
    "CA-8: la fecha no cambia en el huso %s",
    (zone) => {
      vi.stubEnv("TZ", zone);

      for (const [savedAt, lang, expected] of cases) {
        expect(formatSavedDate(savedAt, lang)).toBe(expected);
      }
    },
  );
});
