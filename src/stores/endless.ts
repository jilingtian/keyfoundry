import { computed, ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import { createEngine } from "@/engine/typingEngine";
import type { EngineState } from "@/engine/typingEngine";
import type { SessionResult } from "@/engine/types";
import { useAppDataStore } from "@/stores/appData";
import { playHit, playMiss, playUnlock } from "@/lib/sounds";
import { ENDLESS_TEXTS } from "@/data/corpus";
import { flush } from "@/data/repository";

interface TierDef {
  wpmGate: number;
  accGate: number;
  texts: string[];
}

// Three English difficulty tiers. Content gets longer/harder; the merit gate
// (25 WPM / 92%) stays as the spec's starting threshold across tiers.
const TIERS: TierDef[] = [
  { wpmGate: 25, accGate: 0.92, texts: ENDLESS_TEXTS[0] },
  { wpmGate: 25, accGate: 0.92, texts: ENDLESS_TEXTS[1] },
  { wpmGate: 25, accGate: 0.92, texts: ENDLESS_TEXTS[2] },
];

export const useEndlessStore = defineStore("endless", () => {
  const appData = useAppDataStore();

  const target = ref("");
  const engine = shallowRef<ReturnType<typeof createEngine> | null>(null);
  const state = ref<EngineState | null>(null);
  const startedAt = ref(0);
  const lastWasMiss = ref(false);
  const result = ref<SessionResult | null>(null);
  const passed = ref(false);

  const tier = computed(() => Math.min(appData.data.progress.endlessTier, TIERS.length - 1));
  const tierDef = computed(() => TIERS[tier.value]);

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

  function start(): void {
    result.value = null;
    passed.value = false;
    const texts = tierDef.value.texts;
    target.value = texts[Math.floor(Math.random() * texts.length)];
    engine.value = createEngine(target.value);
    startedAt.value = performance.now();
    lastWasMiss.value = false;
    sync();
  }

  function sync(): void {
    state.value = engine.value?.getState() ?? null;
  }

  function onKey(e: KeyboardEvent): void {
    if (!engine.value || result.value) return;
    if (e.key === "Backspace" && !e.isComposing) {
      e.preventDefault();
      engine.value.backspace();
      sync();
      return;
    }
    const r = engine.value.handleKey(
      { key: e.key, isComposing: e.isComposing },
      performance.now(),
    );
    if (!r) return;
    e.preventDefault();
    lastWasMiss.value = !r.correct;
    if (r.correct) playHit();
    else playMiss();
    sync();
    if (state.value && state.value.index >= target.value.length) finish();
  }

  function finish(): void {
    const st = engine.value?.getState();
    if (!st) return;
    const elapsedMs = Math.max(performance.now() - startedAt.value, 1000);
    const mins = elapsedMs / 60000;
    const total = st.correctCount + st.errorCount;
    const res: SessionResult = {
      date: new Date().toISOString(),
      mode: "endless",
      wpm: Math.round(st.correctCount / 5 / mins),
      accuracy: total === 0 ? 0 : st.correctCount / total,
      duration: Math.round(elapsedMs / 1000),
      errorKeys: Object.entries(st.keyStats)
        .filter(([, v]) => v.errors > 0)
        .map(([k]) => k),
    };
    result.value = res;
    passed.value = res.wpm >= tierDef.value.wpmGate && res.accuracy >= tierDef.value.accGate;
    appData.data.history.push(res);
    void flush();
    if (passed.value && tier.value < TIERS.length - 1) {
      appData.data.progress.endlessTier = tier.value + 1;
      playUnlock();
    }
  }

  return {
    target,
    state,
    tier,
    tierDef,
    wpm,
    accuracy,
    combo,
    lastWasMiss,
    result,
    passed,
    start,
    onKey,
  };
});
