// Core domain types shared by the typing engine, data layer, and stores.

export interface KeyStat {
  count: number;
  errors: number;
  recent10: Array<{ correct: boolean; reactionMs: number }>;
  recent20: Array<{ correct: boolean; reactionMs: number }>;
  avgReactionMs: number;
}

export type KeyStats = Record<string, KeyStat>;

export interface SessionResult {
  date: string;
  mode: "practice" | "endless" | "chinese";
  wpm: number;
  accuracy: number;
  duration: number;
  errorKeys: string[];
}

export type ThemeMode = "system" | "light" | "dark";

export type LocalePreference = "system" | "zh-CN" | "en-US";

export interface AppData {
  progress: { unlocked: string[]; endlessTier: number };
  keyStats: KeyStats;
  history: SessionResult[];
  settings: {
    sound: boolean;
    darkMode: ThemeMode;
    locale: LocalePreference;
    breakReminder: boolean;
    breakMinutes: number;
  };
}

// The eight home-row keys are the starting position: available from the start,
// with every subsequent key unlocked one at a time on top of them.
export const HOME_ROW = ["a", "s", "d", "f", "j", "k", "l", ";"];

export const DEFAULT_DATA: AppData = {
  progress: { unlocked: [...HOME_ROW], endlessTier: 0 },
  keyStats: {},
  history: [],
  settings: { sound: true, darkMode: "system", locale: "system", breakReminder: true, breakMinutes: 30 },
};
