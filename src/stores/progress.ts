import { computed } from "vue";
import { defineStore } from "pinia";
import { computeMilestones, estimateDaysToNext } from "@/engine/milestones";
import { useAppDataStore } from "@/stores/appData";

export const useProgressStore = defineStore("progress", () => {
  const appData = useAppDataStore();

  const milestones = computed(() =>
    computeMilestones(
      appData.data.keyStats,
      appData.data.progress.unlocked,
      appData.data.history,
    ),
  );

  const estimatedDays = computed(() =>
    estimateDaysToNext(milestones.value, appData.data.history),
  );

  // Newest first, for the history list.
  const history = computed(() => [...appData.data.history].reverse());

  const errorKeys = computed(() =>
    Object.entries(appData.data.keyStats)
      .filter(([, s]) => s.count >= 5 && s.errors > 0)
      .map(([key, s]) => ({ key, errorRate: s.errors / s.count, errors: s.errors, count: s.count }))
      .sort((a, b) => b.errorRate - a.errorRate)
      .slice(0, 8),
  );

  return { milestones, estimatedDays, history, errorKeys };
});
