import type { KeyStat, KeyStats } from "./types";
import { HOME_ROW } from "./types";

// Ordered learning path: home row first, then one key at a time outward to punctuation.
export const KEY_ORDER: string[] = [
  ...HOME_ROW,
  "g", "h", "e", "i", "r", "u", "t", "y", "w", "o", "q", "p",
  "z", "x", "c", "v", "b", "n", "m", ",", ".", "/",
];

export function isKeyMastered(stat: KeyStat): boolean {
  if (stat.count < 20) return false;
  if (stat.recent10.length === 0) return false;
  let correct = 0;
  for (const r of stat.recent10) if (r.correct) correct += 1;
  return correct / stat.recent10.length >= 0.95 && stat.avgReactionMs <= 400;
}

export function shouldStay(keyStats: KeyStats, active: string[]): boolean {
  for (const key of active) {
    const stat = keyStats[key];
    if (!stat || stat.recent20.length < 20) continue;
    let correct = 0;
    for (const r of stat.recent20) if (r.correct) correct += 1;
    if (correct / stat.recent20.length < 0.8) return true;
  }
  return false;
}

export function nextUnlockKey(unlocked: string[]): string | null {
  const set = new Set(unlocked);
  for (const key of KEY_ORDER) {
    if (!set.has(key)) return key;
  }
  return null;
}
