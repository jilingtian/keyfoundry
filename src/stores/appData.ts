import { ref, toRaw, watch } from "vue";
import { defineStore } from "pinia";
import type { AppData } from "@/engine/types";
import { DEFAULT_DATA } from "@/engine/types";
import { loadData, scheduleSave } from "@/data/repository";

// Single source of truth for the persisted AppData, shared by all feature stores.
// Loads once from the repository and deep-watches for changes → debounced save.
export const useAppDataStore = defineStore("appData", () => {
  const data = ref<AppData>(structuredClone(DEFAULT_DATA));
  const loaded = ref(false);
  const persistable = ref(false);

  async function init(): Promise<void> {
    if (loaded.value) return;
    try {
      const d = await loadData();
      persistable.value = true;
      data.value = d;
    } catch {
      // Repository not initialized (e.g. running outside Tauri): use defaults.
      data.value = structuredClone(DEFAULT_DATA);
    }
    loaded.value = true;
  }

  watch(
    data,
    () => {
      if (persistable.value) scheduleSave(toRaw(data.value));
    },
    { deep: true },
  );

  function reset(): void {
    data.value = structuredClone(DEFAULT_DATA);
  }

  return { data, loaded, init, reset };
});
