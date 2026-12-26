import { createApp } from "vue";
import { createPinia } from "pinia";
import { load } from "@tauri-apps/plugin-store";
import App from "./App.vue";
import i18n from "./i18n";
import { initRepository } from "./data/repository";
import "./assets/styles.css";

async function bootstrap(): Promise<void> {
  try {
    const store = await load("app-data.json", { autoSave: false });
    initRepository(store);
  } catch {
    // Not running inside Tauri (e.g. plain `vite dev`): the data store is left
    // uninitialized and the app falls back to in-memory defaults.
  }
  createApp(App).use(createPinia()).use(i18n).mount("#app");
}

void bootstrap();
