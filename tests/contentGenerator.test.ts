import { describe, expect, test } from "vitest";
import { canType, filterWords, generateSegment } from "@/engine/contentGenerator";
import type { KeyStat } from "@/engine/types";

function makeStat(opts: { count: number; errors: number; avgMs?: number }): KeyStat {
  const count = opts.count;
  const r10len = Math.min(10, count);
  const r20len = Math.min(20, count);
  return {
    count,
    errors: opts.errors,
    recent10: Array.from({ length: r10len }, () => ({ correct: true, reactionMs: opts.avgMs ?? 300 })),
    recent20: Array.from({ length: r20len }, () => ({ correct: true, reactionMs: opts.avgMs ?? 300 })),
    avgReactionMs: opts.avgMs ?? 300,
  };
}

describe("contentGenerator", () => {
  test("canType 校验字符集合", () => {
    expect(canType("asdf", ["a", "s", "d", "f"])).toBe(true);
    expect(canType("asdfg", ["a", "s", "d", "f"])).toBe(false);
  });

  test("filterWords 只留可打词", () => {
    expect(filterWords(["as", "ask", "gas"], ["a", "s", "k"])).toEqual(["as", "ask"]);
  });

  test("generateSegment 只用已解锁键", () => {
    const seg = generateSegment(["a", "s", "d", "f"], {}, [], 100, 0.3);
    expect(seg.length).toBe(100);
    for (const ch of seg) expect(["a", "s", "d", "f"]).toContain(ch);
  });

  test("generateSegment 优先易错键", () => {
    const keyStats = {
      a: makeStat({ count: 10, errors: 10 }),
      s: makeStat({ count: 10, errors: 0 }),
      d: makeStat({ count: 10, errors: 0 }),
      f: makeStat({ count: 10, errors: 0 }),
    };
    const seg = generateSegment(["a", "s", "d", "f"], keyStats, [], 200, 0.3);
    const countOf = (ch: string) => [...seg].filter((c) => c === ch).length;
    expect(countOf("a")).toBeGreaterThan(countOf("s"));
    expect(countOf("a")).toBeGreaterThan(countOf("d"));
  });

  test("generateSegment composes typeable words when wordList is given", () => {
    const seg = generateSegment(
      ["a", "s", "d", "f", " "],
      {},
      ["as", "asdf", "dad", "sad", "fad"],
      24,
      0.3,
    );
    for (const ch of seg) expect(["a", "s", "d", "f", " "]).toContain(ch);
  });
});
