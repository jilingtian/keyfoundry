import type { KeyStat, KeyStats } from "./types";
import { isKeyMastered } from "./adaptive";

export function canType(text: string, unlocked: string[]): boolean {
  const set = new Set(unlocked);
  for (const ch of text) {
    if (!set.has(ch)) return false;
  }
  return true;
}

export function filterWords(words: string[], unlocked: string[]): string[] {
  return words.filter((w) => canType(w, unlocked));
}

function errorRate(stat: KeyStat | undefined): number {
  if (!stat || stat.count === 0) return 0;
  return stat.errors / stat.count;
}

function keyWeight(stat: KeyStat | undefined): number {
  let w = 1;
  if (stat) {
    w += errorRate(stat) * 20;
    if (stat.avgReactionMs > 400) {
      w += Math.min((stat.avgReactionMs - 400) / 400, 2);
    }
  }
  return w;
}

// Deterministic string hash so the same inputs produce the same segment (testable).
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rng: () => number, items: Array<{ key: string; weight: number }>): string {
  let total = 0;
  for (const it of items) total += it.weight;
  let r = rng() * total;
  for (const it of items) {
    if (r < it.weight) return it.key;
    r -= it.weight;
  }
  return items[items.length - 1].key;
}

export function generateSegment(
  unlocked: string[],
  keyStats: KeyStats,
  wordList: string[],
  length: number,
  mixMasteredRatio: number,
  seed?: number,
): string {
  if (unlocked.length === 0 || length <= 0) return "";

  const rng = mulberry32(seed ?? hashString(unlocked.join("") + "|" + JSON.stringify(keyStats)));
  const typeable = filterWords(wordList, unlocked);

  // Word path: assemble typeable words (natural for word/sentence stages).
  if (typeable.length > 0) {
    const sep = unlocked.includes(" ") ? " " : "";
    let out = "";
    while (out.length < length) {
      const word = typeable[Math.floor(rng() * typeable.length)];
      out += (out.length === 0 ? "" : sep) + word;
    }
    return out.slice(0, length);
  }

  // Char path: weighted sampling biased toward error-prone / slow keys,
  // mixing in mastered keys ~mixMasteredRatio of the time to prevent frustration.
  const mastered = unlocked.filter((k) => {
    const s = keyStats[k];
    return s !== undefined && isKeyMastered(s);
  });
  const pool = unlocked.map((k) => ({ key: k, weight: keyWeight(keyStats[k]) }));

  let out = "";
  for (let i = 0; i < length; i++) {
    if (mastered.length > 0 && rng() < mixMasteredRatio) {
      out += mastered[Math.floor(rng() * mastered.length)];
    } else {
      out += pickWeighted(rng, pool);
    }
  }
  return out;
}
