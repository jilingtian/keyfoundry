<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { usePracticeStore } from "@/stores/practice";
import KeyboardMap from "@/components/KeyboardMap.vue";

const emit = defineEmits<{ (e: "back"): void }>();

const practice = usePracticeStore();

function onKey(e: KeyboardEvent): void {
  practice.onKey(e);
}

function charClass(i: number): string {
  const idx = practice.state?.index ?? 0;
  if (i < idx) return "ch done";
  if (i === idx) return practice.lastWasMiss ? "ch current miss" : "ch current";
  return "ch";
}

function displayChar(ch: string): string {
  return ch === " " ? "·" : ch;
}

onMounted(async () => {
  await practice.init();
  window.addEventListener("keydown", onKey);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
});
</script>

<template>
  <section class="practice">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("practice.back") }}</button>
      <div class="stage-pill">{{ $t(`practice.stage.${practice.stage}`) }}</div>
      <div class="stats">
        <span class="stat">{{ $t("practice.wpm") }} <strong>{{ practice.wpm }}</strong></span>
        <span class="stat">
          {{ $t("practice.accuracy") }}
          <strong>{{ Math.round(practice.accuracy * 100) }}%</strong>
        </span>
        <span class="stat combo"><span :key="practice.combo" class="combo-pop">×{{ practice.combo }}</span></span>
      </div>
    </header>

    <div class="typing-surface" :aria-label="$t('practice.text')">
      <span v-for="(ch, i) in practice.target" :key="i" :class="charClass(i)">
        {{ displayChar(ch) }}
      </span>
    </div>

    <div class="hint">
      {{ $t("practice.unlockedCount", { count: practice.unlocked.length }) }}
    </div>

    <KeyboardMap :unlocked="practice.unlocked" />

    <footer class="actions">
      <button class="ghost" @click="practice.retrySet()">{{ $t("practice.retry") }}</button>
      <button class="skip" @click="practice.skipKey()">{{ $t("practice.skip") }}</button>
    </footer>
  </section>
</template>

<style scoped>
.practice {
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

.stage-pill {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
  font-size: 13px;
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

.typing-surface {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 48px 16px;
  font-family: var(--font-type);
  font-size: clamp(28px, 6vw, 44px);
  line-height: 1.4;
  user-select: none;
}

.ch {
  color: var(--ink-faint);
  border-radius: 4px;
  transition: color 0.08s ease;
}

.ch.done {
  color: var(--correct);
}

.ch.current {
  color: var(--accent);
  border-bottom: 3px solid var(--accent);
}

.ch.current.miss {
  color: var(--error);
  border-bottom-color: var(--error);
  animation: shake 0.18s ease;
}

.combo-pop {
  display: inline-block;
  animation: pop 0.22s ease;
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

@keyframes pop {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.4);
  }
  100% {
    transform: scale(1);
  }
}

.hint {
  text-align: center;
  color: var(--ink-faint);
  font-size: 13px;
  margin-bottom: 16px;
}

.actions {
  display: flex;
  justify-content: center;
  gap: 14px;
}

.ghost {
  padding: 10px 18px;
  border-radius: 10px;
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
  transition: border-color 0.15s ease, color 0.15s ease;
}

.ghost:hover {
  border-color: var(--ink-dim);
  color: var(--ink);
}

.skip {
  padding: 10px 18px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}
</style>
