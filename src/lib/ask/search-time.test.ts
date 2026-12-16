import { describe, expect, test } from "vitest";

import { formatSearchSeconds } from "./search-time";

describe("formatSearchSeconds", () => {
  test.each([
    [712, "0,7", "0.7"],
    [750, "0,8", "0.8"],
    [1000, "1,0", "1.0"],
    [1500, "1,5", "1.5"],
    [12345, "12,3", "12.3"],
    [40, "0,1", "0.1"],
    [0, "0,1", "0.1"],
  ])("CA-7: %i ms da %s en es y %s en en", (ms, es, en) => {
    expect(formatSearchSeconds(ms, "es")).toBe(es);
    expect(formatSearchSeconds(ms, "en")).toBe(en);
  });
});
