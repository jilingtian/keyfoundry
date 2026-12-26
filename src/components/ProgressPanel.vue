<script setup lang="ts">
import { computed } from "vue";
import { useProgressStore } from "@/stores/progress";

const emit = defineEmits<{ (e: "back"): void }>();

const progress = useProgressStore();

const currentMilestoneId = computed(
  () => progress.milestones.find((m) => !m.reached)?.id ?? null,
);

const allReached = computed(() => progress.milestones.every((m) => m.reached));

const chineseSessions = computed(() =>
  progress.history.filter((s) => s.mode === "chinese"),
);

// Chronological English WPM series for the sparkline.
const englishWpm = computed(() =>
  [...progress.history].reverse().filter((s) => s.mode !== "chinese").map((s) => s.wpm),
);

const CHART_W = 560;
const CHART_H = 120;
const PAD = 8;

const linePoints = computed(() => {
  const vals = englishWpm.value;
  if (vals.length === 0) return "";
  const max = Math.max(...vals, 1);
  const x = (i: number) =>
    vals.length === 1 ? PAD : PAD + (i * (CHART_W - 2 * PAD)) / (vals.length - 1);
  const y = (v: number) => CHART_H - PAD - (v / max) * (CHART_H - 2 * PAD);
  return vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
});

function modeLabel(mode: string): string {
  return `progress.mode.${mode}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
</script>

<template>
  <section class="panel">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("progress.back") }}</button>
      <h2 class="title">{{ $t("progress.title") }}</h2>
    </header>

    <div class="grid">
      <div class="col">
        <h3 class="section-title">{{ $t("progress.milestones") }}</h3>
        <div class="milestones">
          <div
            v-for="m in progress.milestones"
            :key="m.id"
            class="milestone"
            :class="{ reached: m.reached, current: m.id === currentMilestoneId }"
          >
            <span class="m-label">{{ $t(m.label) }}</span>
            <div class="m-bar">
              <div class="m-fill" :style="{ width: `${m.progress * 100}%` }"></div>
            </div>
            <span class="m-pct">{{ Math.round(m.progress * 100) }}%</span>
            <span v-if="m.reached" class="m-badge">{{ $t("progress.reached") }}</span>
            <span v-else-if="m.id === currentMilestoneId" class="m-badge current-badge">
              {{ $t("progress.current") }}
            </span>
          </div>
        </div>

        <p v-if="allReached" class="estimate">{{ $t("progress.allDone") }}</p>
        <p v-else-if="progress.estimatedDays !== null" class="estimate">
          {{ $t("progress.estimate", { n: progress.estimatedDays }) }}
        </p>
        <p v-else class="estimate dim">{{ $t("progress.noEstimate") }}</p>

        <h3 class="section-title">{{ $t("progress.weakKeys") }}</h3>
        <ul v-if="progress.errorKeys.length" class="weak-keys">
          <li v-for="k in progress.errorKeys" :key="k.key" class="weak-key">
            <span class="key-badge">{{ k.key }}</span>
            <span class="key-rate">{{ Math.round(k.errorRate * 100) }}%</span>
            <span class="key-count">{{ k.errors }}/{{ k.count }}</span>
          </li>
        </ul>
        <p v-else class="empty">{{ $t("progress.weakKeysEmpty") }}</p>
      </div>

      <div class="col">
        <h3 class="section-title">{{ $t("progress.chart") }}</h3>
        <div v-if="englishWpm.length >= 2" class="chart">
          <svg :viewBox="`0 0 ${CHART_W} ${CHART_H}`" preserveAspectRatio="none">
            <line
              :x1="PAD"
              :y1="CHART_H - PAD"
              :x2="CHART_W - PAD"
              :y2="CHART_H - PAD"
              class="axis"
            />
            <polyline :points="linePoints" class="line" />
          </svg>
        </div>
        <p v-else class="empty">{{ $t("progress.chartEmpty") }}</p>

        <h3 class="section-title">{{ $t("progress.chineseColumn") }}</h3>
        <ul v-if="chineseSessions.length" class="sessions">
          <li v-for="(s, i) in chineseSessions.slice(0, 6)" :key="i" class="session">
            <span>{{ formatDate(s.date) }}</span>
            <strong>{{ s.wpm }} {{ $t("chinese.cpm") }}</strong>
            <span>{{ Math.round(s.accuracy * 100) }}%</span>
          </li>
        </ul>
        <p v-else class="empty">{{ $t("progress.chineseEmpty") }}</p>
      </div>
    </div>

    <h3 class="section-title">{{ $t("progress.history") }}</h3>
    <ul v-if="progress.history.length" class="history">
      <li v-for="(s, i) in progress.history.slice(0, 20)" :key="i" class="h-row">
        <span class="h-date">{{ formatDate(s.date) }}</span>
        <span class="h-mode">{{ $t(modeLabel(s.mode)) }}</span>
        <span class="h-wpm">{{ s.wpm }}</span>
        <span class="h-acc">{{ Math.round(s.accuracy * 100) }}%</span>
        <span class="h-dur">{{ $t("progress.duration", { n: s.duration }) }}</span>
      </li>
    </ul>
    <p v-else class="empty">{{ $t("progress.historyEmpty") }}</p>
  </section>
</template>

<style scoped>
.panel {
  max-width: 900px;
  margin: 0 auto;
  min-height: 100vh;
  padding: 24px 28px 48px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px;
}

.section-title {
  margin: 24px 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-dim);
}

.milestones {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.milestone {
  display: flex;
  align-items: center;
  gap: 10px;
}

.m-label {
  flex: 0 0 140px;
  font-size: 13px;
  color: var(--ink-dim);
}

.milestone.current .m-label {
  color: var(--ink);
  font-weight: 600;
}

.m-bar {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: var(--surface-2);
  overflow: hidden;
}

.m-fill {
  height: 100%;
  background: var(--accent);
  transition: width 0.3s ease;
}

.milestone.reached .m-fill {
  background: var(--correct);
}

.m-pct {
  flex: 0 0 40px;
  text-align: right;
  font-size: 12px;
  color: var(--ink-faint);
  font-variant-numeric: tabular-nums;
}

.m-badge {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  background: color-mix(in srgb, var(--correct) 18%, transparent);
  color: var(--correct);
}

.current-badge {
  background: color-mix(in srgb, var(--accent) 18%, transparent);
  color: var(--accent);
}

.estimate {
  margin: 16px 0 0;
  font-size: 13px;
  color: var(--accent);
}

.estimate.dim {
  color: var(--ink-faint);
}

.weak-keys {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.weak-key {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  font-size: 13px;
}

.key-badge {
  font-family: var(--font-type);
  color: var(--error);
  font-weight: 600;
}

.key-rate {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.key-count {
  color: var(--ink-faint);
  font-size: 12px;
}

.chart {
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
  background: var(--surface);
  padding: 8px;
}

.chart svg {
  width: 100%;
  height: 120px;
  display: block;
}

.axis {
  stroke: var(--hairline);
  stroke-width: 1;
}

.line {
  fill: none;
  stroke: var(--correct);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.sessions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.session {
  display: flex;
  gap: 12px;
  font-size: 13px;
  color: var(--ink-dim);
}

.session strong {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.history {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.h-row {
  display: flex;
  gap: 16px;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: 13px;
  color: var(--ink-dim);
}

.h-date {
  flex: 0 0 56px;
  color: var(--ink-faint);
}

.h-mode {
  flex: 0 0 56px;
}

.h-wpm {
  flex: 0 0 48px;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.h-acc {
  flex: 0 0 48px;
}

.h-dur {
  margin-left: auto;
  color: var(--ink-faint);
}

.empty {
  color: var(--ink-faint);
  font-size: 13px;
}

.ghost {
  padding: 8px 16px;
  border-radius: 10px;
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
}

.ghost:hover {
  border-color: var(--ink-dim);
  color: var(--ink);
}

@media (max-width: 720px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
