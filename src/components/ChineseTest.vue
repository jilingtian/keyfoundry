<script setup lang="ts">
import { ref } from "vue";
import { useAppDataStore } from "@/stores/appData";
import { chineseAccuracy } from "@/engine/chineseAccuracy";
import type { SessionResult } from "@/engine/types";

const emit = defineEmits<{ (e: "back"): void }>();

const appData = useAppDataStore();

// Self-written neutral passages (public-domain style); the packaged corpus task
// will expand these with sourced material.
const TEXTS = [
  "盲打是一项值得慢慢练习的技能。开始时不要着急，把手指放在基准键上，眼睛看着屏幕，让每一个字母都落得准确。速度会在准确的基础上自然增长。",
  "每天练习十分钟，胜过偶尔练一小时。手指会记住每一个键的位置，直到你不再需要低头寻找。坚持是最简单的秘诀，也是最难做到的事。",
  "学会盲打之后，写作和回复消息都会变得轻松许多。你的注意力不再被键盘分散，而是可以完全放在想表达的内容上。",
];

const target = ref("");
const input = ref("");
const startedAt = ref<number | null>(null);
const result = ref<{ accuracy: number; cpm: number; duration: number } | null>(null);

function pickText(): void {
  target.value = TEXTS[Math.floor(Math.random() * TEXTS.length)];
  input.value = "";
  startedAt.value = null;
  result.value = null;
}

function onInput(): void {
  if (startedAt.value === null) startedAt.value = performance.now();
}

function submit(): void {
  if (startedAt.value === null) startedAt.value = performance.now();
  const elapsedMs = Math.max(performance.now() - startedAt.value, 1000);
  const mins = elapsedMs / 60000;
  const accuracy = chineseAccuracy(target.value, input.value);
  const cpm = Math.round(target.value.length / mins);

  result.value = { accuracy, cpm, duration: Math.round(elapsedMs / 1000) };

  const res: SessionResult = {
    date: new Date().toISOString(),
    mode: "chinese",
    wpm: cpm, // 字/分 stored in the shared numeric field
    accuracy,
    duration: Math.round(elapsedMs / 1000),
    errorKeys: [],
  };
  appData.data.history.push(res);
}

pickText();
</script>

<template>
  <section class="chinese">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("chinese.back") }}</button>
      <h2 class="title">{{ $t("chinese.title") }}</h2>
    </header>

    <div class="target">{{ target }}</div>

    <textarea
      v-model="input"
      class="input"
      :placeholder="$t('chinese.placeholder')"
      :disabled="!!result"
      rows="5"
      @input="onInput"
    ></textarea>

    <div class="meta">
      {{ $t("chinese.typed", { n: input.length, m: target.length }) }}
    </div>

    <button v-if="!result" class="submit" :disabled="input.length === 0" @click="submit">
      {{ $t("chinese.submit") }}
    </button>

    <div v-else class="result">
      <div class="result-row">
        <span>{{ $t("chinese.accuracy") }} <strong>{{ Math.round(result.accuracy * 100) }}%</strong></span>
        <span>{{ $t("chinese.cpm") }} <strong>{{ result.cpm }}</strong></span>
        <span>{{ $t("chinese.duration") }} <strong>{{ result.duration }}s</strong></span>
      </div>
      <button class="again" @click="pickText">{{ $t("chinese.again") }}</button>
    </div>
  </section>
</template>

<style scoped>
.chinese {
  display: flex;
  flex-direction: column;
  max-width: 760px;
  margin: 0 auto;
  min-height: 100vh;
  padding: 24px 28px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.target {
  font-family: var(--font-ui);
  font-size: 20px;
  line-height: 1.9;
  color: var(--ink);
  padding: 20px 22px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
}

.input {
  margin-top: 16px;
  padding: 16px 18px;
  font-family: var(--font-ui);
  font-size: 18px;
  line-height: 1.9;
  color: var(--ink);
  background: var(--bg-soft);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
  resize: vertical;
}

.input:focus {
  outline: none;
  border-color: var(--accent);
}

.input:disabled {
  opacity: 0.7;
}

.meta {
  margin-top: 10px;
  color: var(--ink-faint);
  font-size: 13px;
}

.submit {
  align-self: flex-start;
  margin-top: 16px;
  padding: 10px 24px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}

.submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.result {
  margin-top: 20px;
  padding: 18px 22px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.result-row {
  display: flex;
  gap: 22px;
  color: var(--ink-dim);
  font-size: 14px;
}

.result-row strong {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.again {
  padding: 8px 16px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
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
</style>
