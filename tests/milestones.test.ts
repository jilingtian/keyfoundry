import { describe, expect, test } from "vitest";
import { computeMilestones, estimateDaysToNext } from "@/engine/milestones";
import type { KeyStat, KeyStats, SessionResult } from "@/engine/types";

function masteredStat(count = 20): KeyStat {
  return {
    count,
    errors: 0,
    recent10: Array.from({ length: 10 }, () => ({ correct: true, reactionMs: 300 })),
    recent20: Array.from({ length: 20 }, () => ({ correct: true, reactionMs: 300 })),
    avgReactionMs: 300,
  };
}

function session(
  date: string,
  wpm: number,
  accuracy: number,
  mode: SessionResult["mode"] = "endless",
): SessionResult {
  return { date, mode, wpm, accuracy, duration: 60, errorKeys: [] };
}

const HOME_ROW = ["a", "s", "d", "f", "j", "k", "l", ";"];

describe("milestones", () => {
  test("空 keyStats → 第1级 progress 0、reached false", () => {
    const ms = computeMilestones({}, [], []);
    expect(ms[0].id).toBe(1);
    expect(ms[0].reached).toBe(false);
    expect(ms[0].progress).toBe(0);
  });

  test("基准键全 mastered → 第1级 reached", () => {
    const keyStats: KeyStats = {};
    for (const k of HOME_ROW) keyStats[k] = masteredStat();
    const ms = computeMilestones(keyStats, [], []);
    expect(ms[0].reached).toBe(true);
    expect(ms[0].progress).toBe(1);
  });

  test("estimateDaysToNext: 数据不足返回 null", () => {
    const ms = computeMilestones({}, [], []);
    expect(estimateDaysToNext(ms, [])).toBeNull();
  });

  test("estimateDaysToNext: 键里程碑无法按速度估算 → null", () => {
    const ms = [
      { id: 1, label: "", reached: false, progress: 0.5 },
      { id: 2, label: "", reached: false, progress: 0 },
      { id: 3, label: "", reached: false, progress: 0 },
    ];
    const now = Date.now();
    const history = [
      session(new Date(now - 86400000).toISOString(), 20, 0.9),
      session(new Date(now).toISOString(), 22, 0.9),
    ];
    expect(estimateDaysToNext(ms, history)).toBeNull();
  });

  test("estimateDaysToNext: 速度里程碑外推", () => {
    const ms = [
      { id: 1, label: "", reached: true, progress: 1 },
      { id: 2, label: "", reached: true, progress: 1 },
      { id: 3, label: "", reached: false, progress: 0.5 },
      { id: 4, label: "", reached: false, progress: 0 },
      { id: 5, label: "", reached: false, progress: 0 },
    ];
    const now = Date.now();
    const history = [
      session(new Date(now - 3 * 86400000).toISOString(), 10, 0.9),
      session(new Date(now).toISOString(), 16, 0.9),
    ];
    // rate = 2 wpm/day; remaining = 25 - 16 = 9 → ceil(4.5) = 5
    expect(estimateDaysToNext(ms, history)).toBe(5);
  });
});
