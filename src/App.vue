<script setup lang="ts">
import { onMounted, ref } from "vue";
import HomeView from "@/components/HomeView.vue";
import PracticeView from "@/components/PracticeView.vue";
import EndlessView from "@/components/EndlessView.vue";
import ChineseTest from "@/components/ChineseTest.vue";
import ProgressPanel from "@/components/ProgressPanel.vue";
import { useAppDataStore } from "@/stores/appData";

const appData = useAppDataStore();
const view = ref("home");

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
    <section v-else class="placeholder">
      <button class="ghost" @click="view = 'home'">{{ $t("practice.back") }}</button>
      <p>该模块即将加入</p>
    </section>
  </main>
</template>

<style scoped>
.shell {
  min-height: 100vh;
}

.placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  justify-content: center;
  min-height: 100vh;
  color: var(--ink-dim);
}

.ghost {
  padding: 10px 18px;
  border-radius: 10px;
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
}
</style>
