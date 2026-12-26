import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flush, initRepository, loadData, scheduleSave } from "@/data/repository";
import type { AppData } from "@/engine/types";
import { DEFAULT_DATA } from "@/engine/types";

class FakeStore {
  data: Record<string, unknown> = {};
  writeCount = 0;
  saveCount = 0;

  async get<T>(key: string): Promise<T | undefined> {
    return this.data[key] as T | undefined;
  }

  async set(key: string, value: unknown): Promise<void> {
    this.data[key] = value;
    this.writeCount += 1;
  }

  async save(): Promise<void> {
    // real store persists to disk here; nothing to do for the in-memory fake
    this.saveCount += 1;
  }
}

function sampleData(): AppData {
  const data = structuredClone(DEFAULT_DATA);
  data.keyStats["a"] = {
    count: 5,
    errors: 1,
    recent10: [],
    recent20: [],
    avgReactionMs: 0,
  };
  return data;
}

describe("repository", () => {
  let store: FakeStore;

  beforeEach(() => {
    store = new FakeStore();
    initRepository(store);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("loadData returns DEFAULT_DATA when store empty", async () => {
    expect(await loadData()).toEqual(DEFAULT_DATA);
  });

  test("scheduleSave + flush persists updated keyStats", async () => {
    const data = sampleData();
    scheduleSave(data);
    await flush();

    const loaded = await loadData();
    expect(loaded.keyStats["a"]).toEqual(data.keyStats["a"]);
  });

  test("flush is debounced: no write before debounce elapses", async () => {
    vi.useFakeTimers();
    scheduleSave(sampleData());

    await vi.advanceTimersByTimeAsync(2999);
    expect(store.writeCount).toBe(0);

    await vi.advanceTimersByTimeAsync(1);
    expect(store.writeCount).toBe(1);
  });

  test("flush uses the injected atomic writer instead of store.save", async () => {
    let written = "";
    initRepository(store, async (json: string) => {
      written = json;
    });

    scheduleSave(sampleData());
    await flush();

    expect(written).toContain("app-data");
    expect(store.writeCount).toBe(1); // set() still keeps in-memory state
    expect(store.saveCount).toBe(0); // writer path bypasses the non-atomic save
  });
});
