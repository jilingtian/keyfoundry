import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("@/lib/sounds", () => ({
  playHit: () => {},
  playMiss: () => {},
  playUnlock: () => {},
  setSoundEnabled: () => {},
}));

import { usePracticeStore } from "@/stores/practice";
import { useAppDataStore } from "@/stores/appData";

function keyEvent(key: string, isComposing = false): KeyboardEvent {
  return { key, isComposing, preventDefault: () => {} } as unknown as KeyboardEvent;
}

describe("practice store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  test("ignores Backspace while composing", async () => {
    const appData = useAppDataStore();
    await appData.init();
    const practice = usePracticeStore();
    await practice.init();

    const first = practice.target[0];
    practice.onKey(keyEvent(first));
    expect(practice.state?.index).toBe(1);

    practice.onKey(keyEvent("Backspace", true));
    expect(practice.state?.index).toBe(1);

    practice.onKey(keyEvent("Backspace", false));
    expect(practice.state?.index).toBe(0);
  });
});
