import { describe, expect, test } from "vitest";
import {
  isKeyMastered,
  KEY_ORDER,
  nextUnlockKey,
  shouldStay,
  shouldUnlockNext,
} from "@/engine/adaptive";
import type { KeyStat } from "@/engine/types";
import { HOME_ROW } from "@/engine/types";

function makeStat(opts: {
  count: number;
  errors?: number;
  recent10Correct?: number;
  recent20Correct?: number;
  avgMs?: number;
}): KeyStat {
  const count = opts.count;
  const r10len = Math.min(10, count);
  const r20len = Math.min(20, count);
  const recent10 = Array.from({ length: r10len }, (_, i) => ({
    correct: i < (opts.recent10Correct ?? r10len),
    reactionMs: opts.avgMs ?? 300,
  }));
  const recent20 = Array.from({ length: r20len }, (_, i) => ({
    correct: i < (opts.recent20Correct ?? r20len),
    reactionMs: opts.avgMs ?? 300,
  }));
  return {
    count,
    errors: opts.errors ?? 0,
    recent10,
    recent20,
    avgReactionMs: opts.avgMs ?? 300,
  };
}

describe("adaptive", () => {
  test("isKeyMastered: 样本不足 false", () => {
    expect(isKeyMastered(makeStat({ count: 10, recent10Correct: 10 }))).toBe(false);
  });

  test("isKeyMastered: 正确率不足 false", () => {
    expect(isKeyMastered(makeStat({ count: 20, recent10Correct: 8 }))).toBe(false);
  });

  test("isKeyMastered: 全达标 true", () => {
    expect(isKeyMastered(makeStat({ count: 20, recent10Correct: 10, avgMs: 300 }))).toBe(true);
  });

  test("shouldStay: 最近20次正确率<0.8 → true", () => {
    const keyStats = { a: makeStat({ count: 20, recent20Correct: 15 }) };
    expect(shouldStay(keyStats, ["a"])).toBe(true);
  });

  test("shouldStay: 正确率达标不触发", () => {
    const keyStats = { a: makeStat({ count: 20, recent20Correct: 18 }) };
    expect(shouldStay(keyStats, ["a"])).toBe(false);
  });

  test("shouldStay: 样本不足 20 不触发", () => {
    const keyStats = { a: makeStat({ count: 5, recent20Correct: 1 }) };
    expect(shouldStay(keyStats, ["a"])).toBe(false);
  });

  test("nextUnlockKey 顺序正确", () => {
    expect(KEY_ORDER[0]).toBe("a");
    expect(KEY_ORDER[7]).toBe(";");
    expect(nextUnlockKey(["a", "s"])).toBe("d");
    expect(nextUnlockKey(KEY_ORDER)).toBeNull();
  });

  test("KEY_ORDER 含空格，且在所有字母之后、标点之前", () => {
    expect(KEY_ORDER.indexOf(" ")).toBe(27);
    expect(KEY_ORDER[27]).toBe(" ");
    expect(KEY_ORDER[28]).toBe(",");
  });

  test("shouldUnlockNext: frontier 达标且无挣扎 → true", () => {
    const keyStats = { ";": makeStat({ count: 20, recent10Correct: 10 }) };
    expect(shouldUnlockNext(keyStats, HOME_ROW)).toBe(true);
  });

  test("shouldUnlockNext: frontier 未达标 → false", () => {
    const keyStats = { ";": makeStat({ count: 10, recent10Correct: 10 }) };
    expect(shouldUnlockNext(keyStats, HOME_ROW)).toBe(false);
  });

  test("shouldUnlockNext: 任一键挣扎(最近20次<80%) → false", () => {
    const keyStats = {
      ";": makeStat({ count: 20, recent10Correct: 10 }),
      a: makeStat({ count: 20, recent20Correct: 15 }),
    };
    expect(shouldUnlockNext(keyStats, HOME_ROW)).toBe(false);
  });
});
