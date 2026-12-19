import { afterEach, describe, expect, it, vi } from "vitest";

import { formatSavedDate, localDate } from "./saved-date";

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

describe("localDate", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("CA-2: completa con ceros el mes y el día", () => {
    expect(localDate(new Date(2027, 0, 5, 12))).toBe("2027-01-05");
    expect(localDate(new Date(2026, 11, 19, 12))).toBe("2026-12-19");
  });

  it("CA-2: usa la fecha local y no la UTC", () => {
    // Las 02:00 UTC del 20 son todavía el 19 en América/La_Paz (UTC-4)...
    vi.stubEnv("TZ", "America/La_Paz");
    expect(localDate(new Date("2026-12-20T02:00:00Z"))).toBe("2026-12-19");
    // ...y las 23:30 UTC del 19 ya son el 20 en UTC+14.
    vi.stubEnv("TZ", "Pacific/Kiritimati");
    expect(localDate(new Date("2026-12-19T23:30:00Z"))).toBe("2026-12-20");
  });
});
