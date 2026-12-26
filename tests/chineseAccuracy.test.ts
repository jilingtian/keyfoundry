import { describe, expect, test } from "vitest";
import { chineseAccuracy, levenshtein } from "@/engine/chineseAccuracy";

describe("chineseAccuracy", () => {
  test("levenshtein: kitten/sitting = 3", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });

  test("chineseAccuracy 完全一致 = 1", () => {
    expect(chineseAccuracy("你好世界", "你好世界")).toBe(1);
  });

  test("chineseAccuracy 漏字夹在 [0,1]", () => {
    expect(chineseAccuracy("你好世界", "你好")).toBeCloseTo(0.5);
    expect(chineseAccuracy("你好世界", "你好世界!")).toBeCloseTo(0.8);
  });

  test("chineseAccuracy 空串边界", () => {
    expect(chineseAccuracy("", "")).toBe(1);
    expect(chineseAccuracy("你好", "")).toBe(0);
  });
});
