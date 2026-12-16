import { describe, expect, test } from "vitest";

import { describeRemaining, formatClock, remainingParts } from "./countdown";

const texts = {
  resetsAt: "Se renueva a las {time} (en {remaining}).",
  hoursMinutes: "{hours} h {minutes} min",
  hours: "{hours} h",
  minutes: "{minutes} min",
  lessThanMinute: "menos de 1 min",
  expired: "Ya puedes preguntar de nuevo.",
};

describe("remainingParts", () => {
  test("CA-5: cero o negativo da expired", () => {
    expect(remainingParts(0)).toEqual({ kind: "expired" });
    expect(remainingParts(-5)).toEqual({ kind: "expired" });
  });

  test("CA-4: menos de un minuto da lessThanMinute", () => {
    expect(remainingParts(59_999)).toEqual({ kind: "lessThanMinute" });
  });

  test("CA-4: separa horas y minutos", () => {
    expect(remainingParts(60_000)).toEqual({
      kind: "time",
      hours: 0,
      minutes: 1,
    });
    expect(remainingParts(3_600_000)).toEqual({
      kind: "time",
      hours: 1,
      minutes: 0,
    });
    expect(remainingParts(3_660_000)).toEqual({
      kind: "time",
      hours: 1,
      minutes: 1,
    });
    expect(remainingParts(18_750_000)).toEqual({
      kind: "time",
      hours: 5,
      minutes: 12,
    });
  });
});

describe("formatClock", () => {
  test("CA-4: da HH:MM de 24 h con ceros a la izquierda", () => {
    expect(formatClock(new Date(2026, 11, 15, 3, 5))).toBe("03:05");
    expect(formatClock(new Date(2026, 11, 15, 14, 12))).toBe("14:12");
  });
});

describe("describeRemaining", () => {
  test("CA-4: horas y minutos", () => {
    expect(
      describeRemaining({ kind: "time", hours: 5, minutes: 12 }, texts),
    ).toBe("5 h 12 min");
  });

  test("CA-4: solo minutos con menos de una hora", () => {
    expect(
      describeRemaining({ kind: "time", hours: 0, minutes: 12 }, texts),
    ).toBe("12 min");
  });

  test("CA-4: solo horas con minutos en cero", () => {
    expect(
      describeRemaining({ kind: "time", hours: 1, minutes: 0 }, texts),
    ).toBe("1 h");
  });

  test("CA-4: menos de un minuto", () => {
    expect(describeRemaining({ kind: "lessThanMinute" }, texts)).toBe(
      "menos de 1 min",
    );
  });

  test("CA-5: expired", () => {
    expect(describeRemaining({ kind: "expired" }, texts)).toBe(
      "Ya puedes preguntar de nuevo.",
    );
  });
});
