# KeyFoundry

A **free, open-source (MIT), zero-network, zero-tracking** touch typing tutor
for people starting from absolute zero. Begin on the home row, unlock new keys
as your accuracy and speed improve, and progress from key combos to words,
sentences, English paragraphs and Chinese speed tests. Windows and macOS.

[中文](README.md) · [Privacy Policy](docs/privacy-policy.md) · [EULA](docs/eula.md)

## Features

- **Practice mode (skippable)** — starts at the `ASDF JKL;` home row and unlocks
  the next key based on sample count, accuracy and reaction time. Stuck on a key?
  Skip it manually. Never frustrating.
- **Conquest map** — a visualised QWERTY keyboard; every unlocked key lights up
  its cell. Doubles as a finger-assignment guide.
- **Endless mode (not skippable)** — random article speed tests across three
  tiers (easy → medium → hard); hit 25 WPM / 92% to unlock the next tier.
- **Chinese speed test** — type a whole paragraph with your system IME; scored
  by edit-distance accuracy and characters per minute.
- **Progress panel** — five milestones (home row → full keyboard → 25 / 40 /
  60 WPM), percentage to the next one, estimated days remaining, weak keys,
  an improvement chart and full history.
- **Arcade feel** — combo counter, hit/miss/unlock sounds, keypress animation.
- **Break reminder**, dark mode (follow system or manual), progress export and
  reset, feedback and donation entries.
- **English and Chinese UI** — follows your system language by default, switchable
  in Settings.
- **Fully offline** — all practice content is bundled. No backend, no account,
  no uploads.

## Tech stack

Tauri v2 · Vue 3 · TypeScript · Vite · Pinia · vue-i18n · Vitest ·
tauri-plugin-store / opener / log / dialog / fs / single-instance

## Development

```bash
npm install          # install dependencies
npm run tauri dev    # run the desktop app
npm test             # run unit tests (Vitest)
npm run build        # type-check + build the frontend
```

> `npm run dev` alone runs the pure frontend in a browser (no persistence then —
> data lives in memory only).

## Architecture

```
src/
  engine/            # pure logic (framework-free, unit-tested)
    typingEngine.ts      # per-key state machine (hit/miss, combo, key stats,
                         #   backspace never erases a recorded mistake)
    adaptive.ts          # key order + mastery/stay rules + next key to unlock
    contentGenerator.ts  # weighted practice content from unlocked keys
    milestones.ts        # five milestones + days-to-go estimate
    chineseAccuracy.ts   # edit distance + Chinese accuracy (clamped to [0,1])
  data/
    repository.ts    # tauri-plugin-store wrapper: load / debounced save / export / reset
    corpus.ts        # bundled offline corpus (English words / Chinese passages / articles)
  stores/            # Pinia: appData (source of truth) · practice · endless · progress · settings
  components/        # Vue views: Home · Practice · KeyboardMap · Endless · ChineseTest · Progress · Settings · Donate
  i18n/              # vue-i18n: zh-CN + en-US
```

- **Data flow**: the `appData` store holds the single persisted source of truth;
  a deep watcher schedules a save (3 s debounce) → plugin-store writes to disk.
- **English** is judged per `keydown`; **Chinese** is compared as a whole
  paragraph via the system IME.
- **A mistake is recorded on the first wrong keypress** — fixing it with
  backspace does not erase it. Practice mode unlocks one key at a time.

## Roadmap

- **v1 (current)** — practice / endless / Chinese speed test / progress / settings.
- **Release prep (done)** — brand name and icon, English UI with a language
  switcher, CSP, macOS signing and notarisation scripts, privacy policy and EULA,
  in-app donation page.
- **Before publishing** — fill in the donation platform links and QR image
  (`src/lib/links.ts`, `public/donate-qr.png`), upload to the App Store.
- **Later** — multiple user profiles, richer Chinese typing, opt-in crash reports.

## Release

Full signing and notarisation instructions: **[docs/signing.md](docs/signing.md)**.

```bash
# Developer ID direct distribution (sign + notarise + staple)
scripts/release-macos.sh direct

# Mac App Store (Apple Distribution → .pkg)
scripts/release-macos.sh appstore
```

Credentials are supplied through environment variables (see `docs/signing.md`)
and are never committed.

## License

[MIT](LICENSE)
