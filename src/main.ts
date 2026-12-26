import { createApp } from "vue";
import { createPinia } from "pinia";
import { invoke } from "@tauri-apps/api/core";
import { load } from "@tauri-apps/plugin-store";
import App from "./App.vue";
import i18n from "./i18n";
import { flush, initRepository } from "./data/repository";
import "./assets/styles.css";

async function bootstrap(): Promise<void> {
  try {
    const store = await load("app-data.json", { autoSave: false });
    // Atomic persistence via a Rust temp+rename command (plugin save() is non-atomic).
    initRepository(store, async (json: string) => {
      await invoke("persist_app_data", { contents: json });
    });
  } catch {
    // Not running inside Tauri (e.g. plain `vite dev`): the data store is left
    // uninitialized and the app falls back to in-memory defaults.
  }

  // Best-effort flush of the debounced save on exit.
  window.addEventListener("beforeunload", () => {
    void flush();
  });

  createApp(App).use(createPinia()).use(i18n).mount("#app");
}

void bootstrap();
