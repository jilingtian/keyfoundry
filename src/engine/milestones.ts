import type { KeyStats, SessionResult } from "./types";
import { HOME_ROW } from "./types";
import { isKeyMastered, KEY_ORDER } from "./adaptive";

export interface Milestone {
  id: number;
  label: string;
  reached: boolean;
  progress: number; // 0..1
}

interface SpeedGoal {
  wpm: number;
  accuracy: number;
}

// `label` holds an i18n key; the UI resolves it to a locale string.
const MILESTONE_DEFS: Array<{ id: number; label: string; goal?: SpeedGoal }> = [
  { id: 1, label: "progress.m1" },
  { id: 2, label: "progress.m2" },
  { id: 3, label: "progress.m3", goal: { wpm: 25, accuracy: 0.92 } },
  { id: 4, label: "progress.m4", goal: { wpm: 40, accuracy: 0.95 } },
  { id: 5, label: "progress.m5", goal: { wpm: 60, accuracy: 0.97 } },
];

const DAY_MS = 86400000;

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function isEnglish(s: SessionResult): boolean {
  return s.mode !== "chinese";
}

function bestEnglish(history: SessionResult[]): { wpm: number; accuracy: number } | null {
  let best: { wpm: number; accuracy: number } | null = null;
  for (const s of history) {
    if (s.mode === "chinese") continue;
    if (!best || s.wpm > best.wpm) best = { wpm: s.wpm, accuracy: s.accuracy };
  }
  return best;
}

export function computeMilestones(
  keyStats: KeyStats,
  unlocked: string[],
  history: SessionResult[],
): Milestone[] {
  const homeMasteredCount = HOME_ROW.filter((k) => {
    const s = keyStats[k];
    return s !== undefined && isKeyMastered(s);
  }).length;

  const unlockedSet = new Set(unlocked);
  const unlockedCount = KEY_ORDER.filter((k) => unlockedSet.has(k)).length;

  const best = bestEnglish(history);

  return MILESTONE_DEFS.map((def) => {
    let reached = false;
    let progress = 0;

    if (def.id === 1) {
      reached = homeMasteredCount === HOME_ROW.length;
      progress = HOME_ROW.length ? homeMasteredCount / HOME_ROW.length : 0;
    } else if (def.id === 2) {
      reached = unlockedCount === KEY_ORDER.length;
      progress = KEY_ORDER.length ? unlockedCount / KEY_ORDER.length : 0;
    } else if (best) {
      const goal = def.goal!;
      progress = Math.min(clamp01(best.wpm / goal.wpm), clamp01(best.accuracy / goal.accuracy));
      reached = best.wpm >= goal.wpm && best.accuracy >= goal.accuracy;
    }

    return { id: def.id, label: def.label, reached, progress };
  });
}

// 按最近 7 天英文测速的平均每日进步速率，外推到下一个「速度」里程碑。
// 键类里程碑（1、2）无速度速率可外推，返回 null；数据不足也返回 null。
export function estimateDaysToNext(milestones: Milestone[], history: SessionResult[]): number | null {
  const target = milestones.find((m) => !m.reached);
  if (!target) return null;
  const def = MILESTONE_DEFS.find((d) => d.id === target.id);
  if (!def || !def.goal) return null;

  const cutoff = Date.now() - 7 * DAY_MS;
  const recent = history
    .filter((s) => isEnglish(s) && new Date(s.date).getTime() >= cutoff)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (recent.length < 2) return null;

  const first = recent[0];
  const last = recent[recent.length - 1];
  const days = (new Date(last.date).getTime() - new Date(first.date).getTime()) / DAY_MS;
  if (days <= 0) return null;

  const rate = (last.wpm - first.wpm) / days;
  if (rate <= 0) return null;

  const remaining = def.goal.wpm - last.wpm;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / rate);
}
