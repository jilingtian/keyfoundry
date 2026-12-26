import { computed, ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import { createEngine } from "@/engine/typingEngine";
import type { EngineState } from "@/engine/typingEngine";
import { isKeyMastered, nextUnlockKey } from "@/engine/adaptive";
import { filterWords, generateSegment } from "@/engine/contentGenerator";
import { HOME_ROW } from "@/engine/types";
import type { KeyStats, SessionResult } from "@/engine/types";
import { useAppDataStore } from "@/stores/appData";
import { playHit, playMiss, playUnlock } from "@/lib/sounds";

type Stage = "home" | "combo" | "word" | "sentence" | "paragraph";

const ALL_LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const COMMON_PUNCT = [",", ".", "/", ";"];

// Minimal bundled vocabulary for the word/sentence stages (expanded in the
// corpus packaging task). Words outside the unlocked set are filtered out.
const WORD_LIST = [
  "as", "ask", "dad", "sad", "fad", "add", "all", "lad", "fall", "hall",
  "shall", "slash", "flag", "flask", "jazz", "lass", "sash", "dash", "gas",
  "had", "has", "and", "the", "for", "you", "can", "not", "but", "are", "was",
  "have", "from", "they", "this", "that", "with", "will", "your", "what", "when",
  "make", "like", "time", "just", "know", "take", "into", "good", "some", "them",
  "see", "work", "look", "word", "more", "come", "over", "think", "also", "back",
];

const SEGMENT_LENGTH: Record<Stage, number> = {
  home: 14,
  combo: 22,
  word: 0, // single word, length driven by the picked word
  sentence: 30,
  paragraph: 52,
};

function mergeKeyStats(target: KeyStats, source: KeyStats): void {
  for (const [key, stat] of Object.entries(source)) {
    const t = target[key];
    if (!t) {
      target[key] = {
        count: stat.count,
        errors: stat.errors,
        recent10: [...stat.recent10],
        recent20: [...stat.recent20],
        avgReactionMs: stat.avgReactionMs,
      };
    } else {
      t.count += stat.count;
      t.errors += stat.errors;
      t.recent10 = [...t.recent10, ...stat.recent10].slice(-10);
      t.recent20 = [...t.recent20, ...stat.recent20].slice(-20);
      let sum = 0;
      for (const r of t.recent10) sum += r.reactionMs;
      t.avgReactionMs = t.recent10.length ? sum / t.recent10.length : 0;
    }
  }
}

export const usePracticeStore = defineStore("practice", () => {
  const appData = useAppDataStore();

  const target = ref("");
  const engine = shallowRef<ReturnType<typeof createEngine> | null>(null);
  const state = ref<EngineState | null>(null);
  const startedAt = ref(0);
  const lastWasMiss = ref(false);

  const unlocked = computed(() => appData.data.progress.unlocked);
  const stage = computed<Stage>(() => currentStage());

  const wpm = computed(() => {
    if (!startedAt.value) return 0;
    const mins = Math.max(performance.now() - startedAt.value, 1000) / 60000;
    return Math.round((state.value?.correctCount ?? 0) / 5 / mins);
  });

  const accuracy = computed(() => {
    const c = state.value?.correctCount ?? 0;
    const e = state.value?.errorCount ?? 0;
    return c + e === 0 ? 1 : c / (c + e);
  });

  const combo = computed(() => state.value?.combo ?? 0);

  function currentStage(): Stage {
    const set = new Set(unlocked.value);
    const hasAllLetters = ALL_LETTERS.every((k) => set.has(k));
    const hasPunct = COMMON_PUNCT.every((k) => set.has(k));
    const hasHome = HOME_ROW.every((k) => set.has(k));
    if (hasAllLetters && hasPunct) return "paragraph";
    if (hasHome && set.has(" ")) return "sentence";
    if (hasHome) return "word";
    if (set.size >= 4) return "combo";
    return "home";
  }

  function randomSeed(): number {
    return Math.floor(Math.random() * 0x7fffffff);
  }

  function pickWord(): string {
    const typeable = filterWords(WORD_LIST, unlocked.value);
    if (typeable.length === 0) {
      return generateSegment(unlocked.value, appData.data.keyStats, [], 4, 0.3, randomSeed());
    }
    return typeable[Math.floor(Math.random() * typeable.length)];
  }

  function startSegment(): void {
    let text: string;
    if (stage.value === "word") {
      text = pickWord();
    } else if (stage.value === "sentence" || stage.value === "paragraph") {
      text = generateSegment(
        unlocked.value,
        appData.data.keyStats,
        WORD_LIST,
        SEGMENT_LENGTH[stage.value],
        0.3,
        randomSeed(),
      );
    } else {
      text = generateSegment(
        unlocked.value,
        appData.data.keyStats,
        [],
        SEGMENT_LENGTH[stage.value],
        0.3,
        randomSeed(),
      );
    }
    target.value = text;
    engine.value = createEngine(text);
    startedAt.value = performance.now();
    lastWasMiss.value = false;
    syncState();
  }

  function syncState(): void {
    state.value = engine.value?.getState() ?? null;
  }

  async function init(): Promise<void> {
    if (!appData.loaded) await appData.init();
    startSegment();
  }

  function onKey(e: KeyboardEvent): void {
    if (!engine.value) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      engine.value.backspace();
      syncState();
      return;
    }
    const result = engine.value.handleKey(
      { key: e.key, isComposing: e.isComposing },
      performance.now(),
    );
    if (!result) return;
    e.preventDefault();
    lastWasMiss.value = !result.correct;
    if (result.correct) playHit();
    else playMiss();
    syncState();
    if (state.value && state.value.index >= target.value.length) finalize();
  }

  function finalize(): void {
    const st = engine.value?.getState();
    if (!st) return;

    mergeKeyStats(appData.data.keyStats, st.keyStats);

    const elapsedMs = Math.max(performance.now() - startedAt.value, 1000);
    const mins = elapsedMs / 60000;
    const total = st.correctCount + st.errorCount;
    const result: SessionResult = {
      date: new Date().toISOString(),
      mode: "practice",
      wpm: Math.round(st.correctCount / 5 / mins),
      accuracy: total === 0 ? 0 : st.correctCount / total,
      duration: Math.round(elapsedMs / 1000),
      errorKeys: Object.entries(st.keyStats)
        .filter(([, v]) => v.errors > 0)
        .map(([k]) => k),
    };
    appData.data.history.push(result);

    checkMasteryUnlock();
    startSegment();
  }

  // Unlock one new key when the frontier (most recently unlocked) key is mastered.
  function checkMasteryUnlock(): void {
    const frontier = unlocked.value[unlocked.value.length - 1];
    if (!frontier) return;
    const stat = appData.data.keyStats[frontier];
    if (!stat || !isKeyMastered(stat)) return;
    const next = nextUnlockKey(unlocked.value);
    if (next) {
      appData.data.progress.unlocked.push(next);
      playUnlock();
    }
  }

  function skipKey(): void {
    const next = nextUnlockKey(unlocked.value);
    if (next) {
      appData.data.progress.unlocked.push(next);
      playUnlock();
      startSegment();
    }
  }

  function retrySet(): void {
    startSegment();
  }

  return {
    target,
    state,
    unlocked,
    stage,
    wpm,
    accuracy,
    combo,
    lastWasMiss,
    init,
    onKey,
    skipKey,
    retrySet,
  };
});
