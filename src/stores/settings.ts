import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import type { LocalePreference, ThemeMode } from "@/engine/types";
import { useAppDataStore } from "@/stores/appData";
import { setSoundEnabled } from "@/lib/sounds";
import { resolveLocale, setLocale } from "@/i18n";

export const useSettingsStore = defineStore("settings", () => {
  const appData = useAppDataStore();
  const settings = computed(() => appData.data.settings);

  // Reactive mirror of the OS-level color scheme so "follow system" stays live.
  const systemDark = ref(false);
  if (typeof window !== "undefined") {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    systemDark.value = media.matches;
    media.addEventListener("change", (e) => {
      systemDark.value = e.matches;
    });
  }

  const effectiveTheme = computed<"light" | "dark">(() => {
    const mode = settings.value.darkMode;
    if (mode !== "system") return mode;
    return systemDark.value ? "dark" : "light";
  });

  // Break reminder: accumulate active typing time; fire once past the threshold.
  const showReminder = ref(false);
  let activeSeconds = 0;
  let interval: number | null = null;

  function startActiveTimer(): void {
    if (interval !== null) return;
    interval = window.setInterval(() => {
      if (!settings.value.breakReminder) return;
      activeSeconds += 1;
      if (activeSeconds >= settings.value.breakMinutes * 60) {
        activeSeconds = 0;
        showReminder.value = true;
      }
    }, 1000);
  }

  function stopActiveTimer(): void {
    if (interval !== null) {
      window.clearInterval(interval);
      interval = null;
    }
  }

  function dismissReminder(): void {
    showReminder.value = false;
  }

  function setSound(v: boolean): void {
    settings.value.sound = v;
    setSoundEnabled(v);
  }

  function setDarkMode(mode: ThemeMode): void {
    settings.value.darkMode = mode;
  }

  // Keep vue-i18n in sync with the persisted preference. "system" resolves
  // against the OS locale, so it is re-applied when the preference changes.
  watch(
    () => settings.value.locale,
    (pref) => setLocale(pref),
    { immediate: true },
  );

  function setLocalePreference(pref: LocalePreference): void {
    settings.value.locale = pref;
  }

  const effectiveLocale = computed(() => resolveLocale(settings.value.locale));

  function setBreakReminder(v: boolean): void {
    settings.value.breakReminder = v;
    if (!v) activeSeconds = 0;
  }

  function setBreakMinutes(n: number): void {
    settings.value.breakMinutes = n;
    activeSeconds = 0;
  }

  return {
    settings,
    effectiveTheme,
    effectiveLocale,
    showReminder,
    startActiveTimer,
    stopActiveTimer,
    dismissReminder,
    setSound,
    setDarkMode,
    setLocalePreference,
    setBreakReminder,
    setBreakMinutes,
  };
});
