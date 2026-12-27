<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import HomeView from "@/components/HomeView.vue";
import PracticeView from "@/components/PracticeView.vue";
import EndlessView from "@/components/EndlessView.vue";
import ChineseTest from "@/components/ChineseTest.vue";
import ProgressPanel from "@/components/ProgressPanel.vue";
import SettingsView from "@/components/SettingsView.vue";
import DonateView from "@/components/DonateView.vue";
import { useAppDataStore } from "@/stores/appData";
import { useSettingsStore } from "@/stores/settings";

const appData = useAppDataStore();
const settings = useSettingsStore();
const view = ref("home");

const TYPING_VIEWS = new Set(["practice", "endless", "chinese"]);

watch(
  () => settings.effectiveTheme,
  (theme) => {
    document.documentElement.dataset.theme = theme;
  },
  { immediate: true },
);

watch(view, (v) => {
  if (TYPING_VIEWS.has(v)) settings.startActiveTimer();
  else settings.stopActiveTimer();
});

onMounted(() => {
  void appData.init();
});
</script>

<template>
  <main class="shell">
    <HomeView v-if="view === 'home'" @navigate="(v: string) => (view = v)" />
    <PracticeView v-else-if="view === 'practice'" @back="view = 'home'" />
    <EndlessView v-else-if="view === 'endless'" @back="view = 'home'" />
    <ChineseTest v-else-if="view === 'chinese'" @back="view = 'home'" />
    <ProgressPanel v-else-if="view === 'progress'" @back="view = 'home'" />
    <SettingsView v-else-if="view === 'settings'" @back="view = 'home'" @navigate="(v: string) => (view = v)" />
    <DonateView v-else-if="view === 'donate'" @back="view = 'settings'" />

    <div v-if="settings.showReminder" class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        <h3 class="modal-title">{{ $t("settings.breakTitle") }}</h3>
        <p class="modal-body">{{ $t("settings.breakBody") }}</p>
        <button class="modal-ok" @click="settings.dismissReminder()">
          {{ $t("settings.breakOk") }}
        </button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.shell {
  min-height: 100vh;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 10, 20, 0.5);
  z-index: 100;
}

.modal {
  max-width: 360px;
  padding: 24px 28px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
}

.modal-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
}

.modal-body {
  margin: 0 0 20px;
  color: var(--ink-dim);
  font-size: 14px;
  line-height: 1.7;
}

.modal-ok {
  padding: 9px 20px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}
</style>
