<script setup lang="ts">
import { toRaw } from "vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";
import { useAppDataStore } from "@/stores/appData";
import { exportData, resetData } from "@/data/repository";
import { openPath, openUrl } from "@tauri-apps/plugin-opener";
import { appLogDir } from "@tauri-apps/api/path";
import { confirm } from "@tauri-apps/plugin-dialog";
import type { ThemeMode } from "@/engine/types";
import { LOCALES } from "@/i18n";
import { APP_LINKS, feedbackMailto } from "@/lib/links";

const emit = defineEmits<{ (e: "back"): void; (e: "navigate", view: string): void }>();

const { t } = useI18n();
const settings = useSettingsStore();
const appData = useAppDataStore();

const GITHUB_ISSUES_URL = APP_LINKS.issues;
const FEEDBACK_EMAIL = feedbackMailto();

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "system", label: "themeSystem" },
  { value: "light", label: "themeLight" },
  { value: "dark", label: "themeDark" },
];

const BREAK_OPTIONS = [5, 10, 15, 30, 45, 60];

async function onExport(): Promise<void> {
  await exportData(toRaw(appData.data));
}

async function onExportLogs(): Promise<void> {
  try {
    await openPath(await appLogDir());
  } catch {
    // Not inside Tauri; ignore.
  }
}

async function onReset(): Promise<void> {
  let ok: boolean;
  try {
    ok = await confirm(t("settings.resetConfirm"), {
      title: t("settings.resetTitle"),
      kind: "warning",
    });
  } catch {
    ok = window.confirm(t("settings.resetConfirm"));
  }
  if (!ok) return;
  await resetData();
  appData.reset();
}

function open(url: string): void {
  void openUrl(url).catch(() => {});
}
</script>

<template>
  <section class="settings">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("settings.back") }}</button>
      <h2 class="title">{{ $t("settings.title") }}</h2>
    </header>

    <div class="groups">
      <div class="group">
        <h3 class="group-title">{{ $t("settings.appearance") }}</h3>
        <div class="row">
          <span class="label">{{ $t("settings.theme") }}</span>
          <div class="segmented">
            <button
              v-for="opt in THEME_OPTIONS"
              :key="opt.value"
              class="seg"
              :class="{ active: settings.settings.darkMode === opt.value }"
              @click="settings.setDarkMode(opt.value)"
            >
              {{ $t(`settings.${opt.label}`) }}
            </button>
          </div>
        </div>
        <div class="row">
          <span class="label">{{ $t("settings.language") }}</span>
          <div class="segmented">
            <button
              v-for="opt in LOCALES"
              :key="opt.value"
              class="seg"
              :class="{ active: settings.settings.locale === opt.value }"
              @click="settings.setLocalePreference(opt.value)"
            >
              {{ $t(opt.label) }}
            </button>
          </div>
        </div>
      </div>

      <div class="group">
        <h3 class="group-title">{{ $t("settings.sound") }}</h3>
        <div class="row">
          <div>
            <div class="label">{{ $t("settings.sound") }}</div>
            <div class="desc">{{ $t("settings.soundDesc") }}</div>
          </div>
          <input
            type="checkbox"
            class="switch"
            :checked="settings.settings.sound"
            @change="settings.setSound(($event.target as HTMLInputElement).checked)"
          />
        </div>
      </div>

      <div class="group">
        <h3 class="group-title">{{ $t("settings.break") }}</h3>
        <div class="row">
          <div>
            <div class="label">{{ $t("settings.break") }}</div>
            <div class="desc">{{ $t("settings.breakDesc") }}</div>
          </div>
          <input
            type="checkbox"
            class="switch"
            :checked="settings.settings.breakReminder"
            @change="settings.setBreakReminder(($event.target as HTMLInputElement).checked)"
          />
        </div>
        <div class="row">
          <span class="label">{{ $t("settings.breakMinutes") }}</span>
          <select
            class="select"
            :value="settings.settings.breakMinutes"
            :disabled="!settings.settings.breakReminder"
            @change="settings.setBreakMinutes(Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="m in BREAK_OPTIONS" :key="m" :value="m">
              {{ $t("settings.minutes", { n: m }) }}
            </option>
          </select>
        </div>
      </div>

      <div class="group">
        <h3 class="group-title">{{ $t("settings.data") }}</h3>
        <button class="action" @click="onExport">
          <span class="label">{{ $t("settings.export") }}</span>
          <span class="desc">{{ $t("settings.exportDesc") }}</span>
        </button>
        <button class="action" @click="onExportLogs">
          <span class="label">{{ $t("settings.exportLogs") }}</span>
          <span class="desc">{{ $t("settings.exportLogsDesc") }}</span>
        </button>
        <button class="action danger" @click="onReset">
          <span class="label">{{ $t("settings.reset") }}</span>
          <span class="desc">{{ $t("settings.resetDesc") }}</span>
        </button>
      </div>

      <div class="group">
        <h3 class="group-title">{{ $t("settings.feedback") }}</h3>
        <button class="action" @click="open(GITHUB_ISSUES_URL)">
          <span class="label">{{ $t("settings.issues") }}</span>
        </button>
        <button class="action" @click="open(FEEDBACK_EMAIL)">
          <span class="label">{{ $t("settings.email") }}</span>
        </button>
        <button class="action" @click="emit('navigate', 'donate')">
          <span class="label">{{ $t("settings.donate") }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.settings {
  max-width: 640px;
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

.groups {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.group-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-dim);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--hairline);
}

.row:last-child {
  border-bottom: none;
}

.label {
  font-size: 14px;
  color: var(--ink);
}

.desc {
  font-size: 12px;
  color: var(--ink-faint);
  margin-top: 2px;
}

.segmented {
  display: flex;
  border: 1px solid var(--hairline);
  border-radius: 10px;
  overflow: hidden;
}

.seg {
  padding: 7px 14px;
  font-size: 13px;
  background: transparent;
  color: var(--ink-dim);
  border-right: 1px solid var(--hairline);
}

.seg:last-child {
  border-right: none;
}

.seg.active {
  background: var(--accent);
  color: var(--accent-ink);
}

.switch {
  width: 40px;
  height: 22px;
  accent-color: var(--accent);
  cursor: pointer;
}

.select {
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid var(--hairline);
  background: var(--surface);
  color: var(--ink);
  font-size: 13px;
}

.action {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  padding: 12px 0;
  background: transparent;
  color: var(--ink);
  text-align: left;
  border-bottom: 1px solid var(--hairline);
}

.action:last-child {
  border-bottom: none;
}

.action:hover .label {
  color: var(--accent);
}

.action.danger .label {
  color: var(--error);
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
