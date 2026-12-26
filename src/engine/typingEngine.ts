import type { KeyStat, KeyStats } from "./types";

export interface EngineState {
  index: number;
  correctCount: number;
  errorCount: number;
  combo: number;
  keyStats: KeyStats;
}

export interface KeyInput {
  key: string;
  isComposing?: boolean;
}

export interface KeyResult {
  expected: string;
  correct: boolean;
}

function ensureStat(keyStats: KeyStats, key: string): KeyStat {
  let stat = keyStats[key];
  if (!stat) {
    stat = { count: 0, errors: 0, recent10: [], recent20: [], avgReactionMs: 0 };
    keyStats[key] = stat;
  }
  return stat;
}

export function createEngine(target: string) {
  const keyStats: KeyStats = {};
  let index = 0;
  let correctCount = 0;
  let errorCount = 0;
  let combo = 0;
  let shownAtMs: number | null = null;

  function currentExpected(): string | null {
    return index < target.length ? target[index] : null;
  }

  function record(stat: KeyStat, correct: boolean, reactionMs: number): void {
    stat.count += 1;
    if (!correct) stat.errors += 1;
    stat.recent10.push({ correct, reactionMs });
    if (stat.recent10.length > 10) stat.recent10.shift();
    stat.recent20.push({ correct, reactionMs });
    if (stat.recent20.length > 20) stat.recent20.shift();
    let total = 0;
    for (const r of stat.recent10) total += r.reactionMs;
    stat.avgReactionMs = stat.recent10.length ? total / stat.recent10.length : 0;
  }

  function getState(): EngineState {
    return { index, correctCount, errorCount, combo, keyStats };
  }

  function handleKey(e: KeyInput, nowMs: number): KeyResult | null {
    if (e.isComposing) return null;
    if (e.key.length !== 1) return null;
    const expected = currentExpected();
    if (expected === null) return null;
    if (shownAtMs === null) shownAtMs = nowMs;

    const stat = ensureStat(keyStats, expected);
    const reactionMs = nowMs - shownAtMs;
    const correct = e.key === expected;

    if (correct) {
      correctCount += 1;
      combo += 1;
      index += 1;
      shownAtMs = nowMs; // the next target key's reaction timer starts now
    } else {
      errorCount += 1;
      combo = 0;
    }

    record(stat, correct, reactionMs);
    return { expected, correct };
  }

  function backspace(): void {
    if (index > 0) {
      index -= 1;
      shownAtMs = null; // re-established on the next keydown
    }
  }

  return { getState, handleKey, backspace };
}
