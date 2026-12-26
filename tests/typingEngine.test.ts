import { describe, expect, test } from "vitest";
import { createEngine } from "@/engine/typingEngine";

describe("typingEngine", () => {
  test("hit advances index and records keyStat", () => {
    const engine = createEngine("ab");
    const result = engine.handleKey({ key: "a" }, 1000);
    expect(result).toEqual({ expected: "a", correct: true });
    const state = engine.getState();
    expect(state.index).toBe(1);
    expect(state.keyStats["a"].count).toBe(1);
    expect(state.keyStats["a"].errors).toBe(0);
  });

  test("miss does not advance index and records error", () => {
    const engine = createEngine("ab");
    const result = engine.handleKey({ key: "x" }, 1000);
    expect(result).toEqual({ expected: "a", correct: false });
    const state = engine.getState();
    expect(state.index).toBe(0);
    expect(state.errorCount).toBe(1);
    expect(state.keyStats["a"].count).toBe(1);
    expect(state.keyStats["a"].errors).toBe(1);
  });

  test("ignores modifier keys and isComposing", () => {
    const engine = createEngine("ab");
    expect(engine.handleKey({ key: "Shift" }, 1000)).toBeNull();
    expect(engine.handleKey({ key: "a", isComposing: true }, 1000)).toBeNull();
    expect(engine.getState().index).toBe(0);
  });

  test("backspace at index 0 does not go negative", () => {
    const engine = createEngine("ab");
    engine.backspace();
    engine.backspace();
    expect(engine.getState().index).toBe(0);
  });

  test("miss records error on expected key and retry does not erase it", () => {
    const engine = createEngine("ab");
    engine.handleKey({ key: "x" }, 1000); // miss, expected 'a'
    expect(engine.getState().keyStats["a"]).toMatchObject({ count: 1, errors: 1 });
    expect(engine.getState().index).toBe(0);

    engine.handleKey({ key: "a" }, 1100); // correct retry
    const stat = engine.getState().keyStats["a"];
    expect(stat.count).toBe(2);
    expect(stat.errors).toBe(1); // not erased
    expect(engine.getState().index).toBe(1);
  });

  test("backspace moves index back one and never negative", () => {
    const engine = createEngine("ab");
    engine.handleKey({ key: "a" }, 1000);
    expect(engine.getState().index).toBe(1);
    engine.backspace();
    expect(engine.getState().index).toBe(0);
    engine.backspace();
    expect(engine.getState().index).toBe(0);
  });

  test("combo increments on hit and resets on miss", () => {
    const engine = createEngine("aab");
    engine.handleKey({ key: "a" }, 1000);
    engine.handleKey({ key: "a" }, 1100);
    expect(engine.getState().combo).toBe(2);
    engine.handleKey({ key: "x" }, 1200);
    expect(engine.getState().combo).toBe(0);
  });

  test("reaction time is measured from when the target key was shown", () => {
    const engine = createEngine("ab");
    engine.handleKey({ key: "a" }, 1000); // advance to 'b', shownAt reset to 1000
    engine.handleKey({ key: "b" }, 1400); // 400ms later
    const stat = engine.getState().keyStats["b"];
    expect(stat.recent10).toEqual([{ correct: true, reactionMs: 400 }]);
    expect(stat.avgReactionMs).toBe(400);
  });

  test("recent10 keeps at most 10 entries and recent20 at most 20", () => {
    const engine = createEngine("a".repeat(25));
    for (let i = 0; i < 25; i++) {
      engine.handleKey({ key: "a" }, i * 10);
    }
    const stat = engine.getState().keyStats["a"];
    expect(stat.count).toBe(25);
    expect(stat.recent10.length).toBe(10);
    expect(stat.recent20.length).toBe(20);
  });
});
