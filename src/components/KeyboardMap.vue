<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ unlocked: string[] }>();

const ROWS: string[][] = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";"],
  ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"],
];

// Static finger assignment for QWERTY (8 fingers + thumbs).
const FINGER: Record<string, string> = {
  q: "lp", w: "lr", e: "lm", r: "li", t: "li", y: "ri", u: "ri", i: "rm", o: "rr", p: "rp",
  a: "lp", s: "lr", d: "lm", f: "li", g: "li", h: "ri", j: "ri", k: "rm", l: "rr", ";": "rp",
  z: "lp", x: "lr", c: "lm", v: "li", b: "li", n: "ri", m: "ri", ",": "rm", ".": "rr", "/": "rp",
};

const LEGEND: Array<{ cls: string; label: string }> = [
  { cls: "lp", label: "左小指" },
  { cls: "lr", label: "左无名指" },
  { cls: "lm", label: "左中指" },
  { cls: "li", label: "左食指" },
  { cls: "ri", label: "右食指" },
  { cls: "rm", label: "右中指" },
  { cls: "rr", label: "右无名指" },
  { cls: "rp", label: "右小指" },
  { cls: "thumb", label: "拇指" },
];

const unlockedSet = computed(() => new Set(props.unlocked));
</script>

<template>
  <div class="keyboard">
    <div v-for="(row, r) in ROWS" :key="r" class="row">
      <div
        v-for="k in row"
        :key="k"
        class="key"
        :class="[FINGER[k], { unlocked: unlockedSet.has(k), home: k === 'f' || k === 'j' }]"
      >
        {{ k }}
      </div>
    </div>
    <div class="row">
      <div class="key thumb" :class="{ unlocked: unlockedSet.has(' ') }">空格</div>
    </div>

    <div class="legend">
      <span v-for="f in LEGEND" :key="f.cls" class="legend-item" :class="f.cls">
        <i class="dot" />{{ f.label }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.keyboard {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
}

.row {
  display: flex;
  gap: 6px;
}

.key {
  position: relative;
  width: 40px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font-family: var(--font-type);
  font-size: 15px;
  color: var(--ink-faint);
  background: transparent;
  border: 1px solid var(--hairline);
  transition: color 0.25s ease, background 0.25s ease, border-color 0.25s ease,
    box-shadow 0.25s ease;
}

.key.thumb {
  width: 260px;
  height: 40px;
  font-family: var(--font-ui);
  font-size: 12px;
}

/* finger hues */
.lp { --f: #8a94ff; }
.lr { --f: #55c7ff; }
.lm { --f: #3edbb0; }
.li { --f: #f6c445; }
.ri { --f: #ff9c6b; }
.rm { --f: #ff7ba8; }
.rr { --f: #c48bff; }
.rp { --f: #4fd4ff; }
.thumb { --f: #9aa3c4; }

.key.unlocked {
  color: var(--f);
  background: color-mix(in srgb, var(--f) 14%, transparent);
  border-color: color-mix(in srgb, var(--f) 45%, transparent);
  box-shadow: 0 0 10px color-mix(in srgb, var(--f) 22%, transparent);
}

.key.home.unlocked::after {
  content: "";
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 5px;
  height: 3px;
  border-radius: 2px;
  background: var(--f);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 14px;
  color: var(--ink-dim);
  font-size: 12px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--f);
}
</style>
