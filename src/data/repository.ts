import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import type { AppData } from "@/engine/types";
import { DEFAULT_DATA } from "@/engine/types";

const STORE_KEY = "app-data";
const SAVE_DEBOUNCE_MS = 3000;

// Minimal structural contract satisfied by tauri-plugin-store's `Store`.
// Kept as an interface so tests can inject an in-memory fake.
export interface StoreLike {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  save(): Promise<void>;
}

let store: StoreLike | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pending: AppData | null = null;
// Optional atomic writer: when provided, flush() uses it instead of store.save()
// (tauri-plugin-store's save() is a non-atomic truncate-then-write). The writer
// receives the serialized store JSON and must persist it atomically.
let atomicWriter: ((json: string) => Promise<void>) | null = null;

export function initRepository(s: StoreLike, writer?: (json: string) => Promise<void>): void {
  store = s;
  atomicWriter = writer ?? null;
}

function requireStore(): StoreLike {
  if (!store) {
    throw new Error("repository not initialized: call initRepository() first");
  }
  return store;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function deepMerge<T>(defaults: T, loaded: unknown): T {
  if (Array.isArray(defaults)) {
    return (Array.isArray(loaded) ? loaded.slice() : defaults.slice()) as unknown as T;
  }
  if (isPlainObject(defaults)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(defaults)) {
      out[key] = deepMerge(defaults[key], isPlainObject(loaded) ? loaded[key] : undefined);
    }
    if (isPlainObject(loaded)) {
      for (const key of Object.keys(loaded)) {
        if (!(key in out)) out[key] = loaded[key];
      }
    }
    return out as unknown as T;
  }
  return loaded === undefined || loaded === null ? defaults : (loaded as T);
}

export async function loadData(): Promise<AppData> {
  const s = requireStore();
  const raw = await s.get<unknown>(STORE_KEY);
  return deepMerge(DEFAULT_DATA, raw);
}

export function scheduleSave(data: AppData): void {
  pending = data;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void flush();
  }, SAVE_DEBOUNCE_MS);
}

export async function flush(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!pending) return;
  const s = requireStore();
  await s.set(STORE_KEY, pending);
  if (atomicWriter) {
    await atomicWriter(JSON.stringify({ [STORE_KEY]: pending }));
  } else {
    await s.save();
  }
  pending = null;
}

export async function exportData(data: AppData): Promise<void> {
  const path = await saveDialog({
    defaultPath: "typing-tutor-progress.json",
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!path) return;
  await writeTextFile(path, JSON.stringify(data, null, 2));
}

export async function resetData(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pending = null;
  const s = requireStore();
  await s.set(STORE_KEY, structuredClone(DEFAULT_DATA));
  await s.save();
}
