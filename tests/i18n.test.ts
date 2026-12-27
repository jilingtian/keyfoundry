import { describe, expect, it } from "vitest";
import zhCN from "@/i18n/locales/zh-CN";
import enUS from "@/i18n/locales/en-US";
import { resolveLocale } from "@/i18n";

type Messages = Record<string, unknown>;

function collectKeys(value: Messages, prefix = ""): string[] {
  const out: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      out.push(...collectKeys(child as Messages, path));
    } else {
      out.push(path);
    }
  }
  return out;
}

describe("i18n locales", () => {
  it("defines the same keys in both locales", () => {
    const zh = collectKeys(zhCN as Messages);
    const en = collectKeys(enUS as Messages);
    expect(en.filter((k) => !zh.includes(k))).toEqual([]);
    expect(zh.filter((k) => !en.includes(k))).toEqual([]);
  });

  it("keeps array-valued keys the same length in both locales", () => {
    const zhTiers = (zhCN as Messages).endless as { tiers: string[] };
    const enTiers = (enUS as Messages).endless as { tiers: string[] };
    expect(enTiers.tiers).toHaveLength(zhTiers.tiers.length);
  });

  it("leaves no blank strings behind", () => {
    for (const messages of [zhCN, enUS]) {
      for (const key of collectKeys(messages as Messages)) {
        const value = key
          .split(".")
          .reduce<unknown>(
            (acc, part) => (acc as Messages)?.[part],
            messages as Messages,
          );
        expect(typeof value === "string" ? value.trim() : value, key).not.toBe("");
      }
    }
  });
});

describe("resolveLocale", () => {
  it("returns a pinned locale as-is", () => {
    expect(resolveLocale("en-US")).toBe("en-US");
    expect(resolveLocale("zh-CN")).toBe("zh-CN");
  });

  it("maps the system preference onto the browser's languages", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const setLanguages = (languages: string[]) => {
      Object.defineProperty(globalThis, "navigator", {
        value: { languages, language: languages[0] },
        configurable: true,
        writable: true,
      });
    };

    try {
      setLanguages(["zh-Hans-CN", "en-US"]);
      expect(resolveLocale("system")).toBe("zh-CN");

      setLanguages(["en-GB"]);
      expect(resolveLocale("system")).toBe("en-US");

      setLanguages(["fr-FR", "de-DE"]);
      expect(resolveLocale("system")).toBe("en-US");
    } finally {
      if (original) Object.defineProperty(globalThis, "navigator", original);
    }
  });
});
