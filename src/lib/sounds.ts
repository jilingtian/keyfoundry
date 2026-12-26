import hitUrl from "@/assets/sounds/hit.wav";
import missUrl from "@/assets/sounds/miss.wav";
import unlockUrl from "@/assets/sounds/unlock.wav";

let enabled = true;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

function play(url: string): void {
  if (!enabled) return;
  try {
    const audio = new Audio(url);
    void audio.play();
  } catch {
    // Audio unavailable (e.g. headless test); ignore.
  }
}

export function playHit(): void {
  play(hitUrl);
}

export function playMiss(): void {
  play(missUrl);
}

export function playUnlock(): void {
  play(unlockUrl);
}
