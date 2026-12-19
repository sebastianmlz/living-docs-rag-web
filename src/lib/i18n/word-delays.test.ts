import { expect, test } from "vitest";

import { wordDelays } from "./word-delays";

test("CA-12: sin palabras no hay demoras", () => {
  expect(wordDelays(0)).toEqual([]);
});

test("CA-12: una sola palabra empieza en 0", () => {
  expect(wordDelays(1)).toEqual([0]);
});

test("CA-12: con pocas palabras hay 30 ms entre una y otra", () => {
  expect(wordDelays(3)).toEqual([0, 30, 60]);
});

test("CA-12: con 17 palabras la última empieza en 480 ms, sin achicar el paso", () => {
  const delays = wordDelays(17);
  expect(delays).toHaveLength(17);
  expect(delays[0]).toBe(0);
  expect(delays[1]).toBeCloseTo(30, 6);
  expect(delays[16]).toBeCloseTo(480, 6);
});

test("CA-12: con 51 palabras el paso se achica a 10 ms y la última empieza en 500 ms", () => {
  const delays = wordDelays(51);
  expect(delays).toHaveLength(51);
  delays.forEach((delay, index) => expect(delay).toBeCloseTo(index * 10, 6));
  expect(delays[50]).toBeCloseTo(500, 6);
});

test("CA-12: con 18 palabras, que a 30 ms pasarían de 500, la última empieza justo en 500", () => {
  const delays = wordDelays(18);
  expect(delays).toHaveLength(18);
  expect(delays[0]).toBe(0);
  expect(delays[17]).toBeCloseTo(500, 6);
  expect(delays[1]).toBeLessThan(30);
});

test("CA-12: con muchas palabras las demoras no bajan y ninguna pasa de 500 ms", () => {
  const delays = wordDelays(300);
  expect(delays).toHaveLength(300);
  expect(Math.max(...delays)).toBeCloseTo(500, 6);
  for (let i = 1; i < delays.length; i++) {
    expect(delays[i]).toBeGreaterThanOrEqual(delays[i - 1]);
  }
});
