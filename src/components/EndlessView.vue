<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { useEndlessStore } from "@/stores/endless";

const emit = defineEmits<{ (e: "back"): void }>();

const endless = useEndlessStore();

function onKey(e: KeyboardEvent): void {
  endless.onKey(e);
}

function charClass(i: number): string {
  const idx = endless.state?.index ?? 0;
  if (i < idx) return "ch done";
  if (i === idx) return endless.lastWasMiss ? "ch current miss" : "ch current";
  return "ch";
}

function displayChar(ch: string): string {
  return ch === " " ? "·" : ch;
}

onMounted(() => {
  endless.start();
  window.addEventListener("keydown", onKey);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
});
</script>

<template>
  <section class="endless">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("endless.back") }}</button>
      <div class="tier-pill">{{ $t(`endless.tiers.${endless.tier}`) }}</div>
      <div class="stats">
        <span class="stat">{{ $t("endless.wpm") }} <strong>{{ endless.wpm }}</strong></span>
        <span class="stat">
          {{ $t("endless.accuracy") }}
          <strong>{{ Math.round(endless.accuracy * 100) }}%</strong>
        </span>
        <span class="stat combo">×{{ endless.combo }}</span>
      </div>
    </header>

    <div class="gate">
      {{ $t("endless.gate", { wpm: endless.tierDef.wpmGate, acc: Math.round(endless.tierDef.accGate * 100) }) }}
    </div>

    <div class="typing-surface">
      <span v-for="(ch, i) in endless.target" :key="i" :class="charClass(i)">
        {{ displayChar(ch) }}
      </span>
    </div>

    <div v-if="endless.result" class="result" :class="endless.passed ? 'pass' : 'fail'">
      <p class="result-title">{{ endless.passed ? $t("endless.passed") : $t("endless.failed") }}</p>
      <p class="result-meta">
        {{ endless.result.wpm }} WPM · {{ Math.round(endless.result.accuracy * 100) }}%
      </p>
      <button class="again" @click="endless.start()">{{ $t("endless.again") }}</button>
    </div>

    <footer v-else class="actions">
      <span class="tip">{{ $t("endless.tip") }}</span>
    </footer>
  </section>
</template>

<style scoped>
.endless {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 24px 28px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
}

.tier-pill {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  color: var(--accent);
  font-size: 13px;
  font-weight: 600;
}

.stats {
  margin-left: auto;
  display: flex;
  gap: 18px;
  font-size: 13px;
  color: var(--ink-dim);
}

.stats strong {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.stat.combo {
  color: var(--accent);
  font-weight: 600;
}

.gate {
  text-align: center;
  color: var(--ink-faint);
  font-size: 13px;
  margin-top: 16px;
}

.typing-surface {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 40px 16px;
  font-family: var(--font-type);
  font-size: clamp(20px, 4vw, 30px);
  line-height: 1.6;
  user-select: none;
  text-align: center;
}

.ch {
  color: var(--ink-faint);
  transition: color 0.08s ease;
}

.ch.done {
  color: var(--correct);
}

.ch.current {
  color: var(--accent);
  border-bottom: 2px solid var(--accent);
}

.ch.current.miss {
  color: var(--error);
  border-bottom-color: var(--error);
  animation: shake 0.18s ease;
}

.result {
  margin: 0 auto 24px;
  padding: 24px 32px;
  border-radius: var(--radius);
  text-align: center;
  border: 1px solid var(--hairline);
}

.result.pass {
  border-color: color-mix(in srgb, var(--correct) 50%, transparent);
}

.result.fail {
  border-color: color-mix(in srgb, var(--error) 40%, transparent);
}

.result-title {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 600;
}

.result.pass .result-title {
  color: var(--correct);
}

.result.fail .result-title {
  color: var(--error);
}

.result-meta {
  margin: 0 0 16px;
  color: var(--ink-dim);
}

.again {
  padding: 10px 20px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}

.actions {
  display: flex;
  justify-content: center;
  padding-bottom: 24px;
}

.tip {
  color: var(--ink-faint);
  font-size: 13px;
}

.ghost {
  padding: 10px 18px;
  border-radius: 10px;
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
}

.ghost:hover {
  border-color: var(--ink-dim);
  color: var(--ink);
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  30% {
    transform: translateX(-4px);
  }
  60% {
    transform: translateX(4px);
  }
}
</style>
