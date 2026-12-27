import { createI18n } from "vue-i18n";
import zhCN from "./locales/zh-CN";
import enUS from "./locales/en-US";

export type AppLocale = "zh-CN" | "en-US";

// "system" resolves against the OS locale at runtime; anything else is a
// pinned locale chosen by the user in Settings.
export type LocalePreference = "system" | AppLocale;

export const LOCALES: Array<{ value: LocalePreference; label: string }> = [
  { value: "system", label: "settings.languageSystem" },
  { value: "zh-CN", label: "settings.languageZh" },
  { value: "en-US", label: "settings.languageEn" },
];

function detectSystemLocale(): AppLocale {
  // `navigator` is absent in non-DOM contexts (SSR, plain node tests).
  // Note: compare against the string "undefined" via a typeof check that
  // survives minification — writing `typeof navigator === "undefined"` gets
  // rewritten by esbuild into a string comparison that always evaluates true.
  const nav = typeof globalThis === "object" ? globalThis.navigator : undefined;
  if (!nav) return "zh-CN";
  const tags = nav.languages && nav.languages.length ? nav.languages : [nav.language];
  for (const tag of tags) {
    if (!tag) continue;
    const lower = tag.toLowerCase();
    if (lower.startsWith("zh")) return "zh-CN";
    if (lower.startsWith("en")) return "en-US";
  }
  return "en-US";
}

export function resolveLocale(preference: LocalePreference): AppLocale {
  return preference === "system" ? detectSystemLocale() : preference;
}

const i18n = createI18n({
  legacy: false,
  locale: resolveLocale("system"),
  fallbackLocale: "zh-CN",
  messages: {
    "zh-CN": zhCN,
    "en-US": enUS,
  },
});

export function setLocale(preference: LocalePreference): void {
  i18n.global.locale.value = resolveLocale(preference);
}

export default i18n;
