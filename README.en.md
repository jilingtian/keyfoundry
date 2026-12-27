# KeyFoundry

A **free, open-source (MIT), zero-network, zero-tracking** touch typing tutor
for people starting from absolute zero. Begin on the home row, unlock new keys
as your accuracy and speed improve, and progress from key combos to words,
sentences, English paragraphs and Chinese speed tests. Windows and macOS.

[中文](README.md) · [Website](https://www.jilingtian.cn/keyfoundry/) · [Wiki](https://github.com/jilingtian/keyfoundry/wiki) · [Privacy Policy](docs/privacy-policy.md) · [EULA](docs/eula.md) · [☕ Support on Ko-fi](https://ko-fi.com/jilingtian)

<!--
  Mac App Store badge: the app is still under review and https://apps.apple.com/app/id6852633828
  currently 404s. Uncomment the line below on approval day (and drop "under review" from Install).
<a href="https://apps.apple.com/app/id6852633828"><img src="https://developer.apple.com/app-store/marketing/guidelines/images/badge-download-on-the-mac-app-store.svg" alt="Download on the Mac App Store" height="48"></a>
-->

![KeyFoundry's conquest map and per-key practice](docs/appstore/screenshots/02-practice.png)

## Install

```bash
# macOS (Homebrew)
brew install --cask jilingtian/tap/keyfoundry
```

Or grab installers from [Releases](https://github.com/jilingtian/keyfoundry/releases/latest): universal macOS DMG (Intel + Apple Silicon, notarised) / Windows x64 setup. Mac App Store version under review.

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

- **v0.1.0 (released)** — practice / endless / Chinese speed test / conquest map /
  progress / settings, Chinese + English UI. Notarised universal macOS DMG and
  Windows installer on [GitHub Releases](https://github.com/jilingtian/keyfoundry/releases/latest);
  Homebrew cask available; Mac App Store build under review.
- **Infrastructure done** — CI (tests + Windows builds), website landing page,
  wiki, Homebrew tap.
- **Later** — digits and symbol lessons, multiple user profiles, richer Chinese
  typing, opt-in crash reports.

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

## Support

KeyFoundry is completely free, with no ads and no in-app purchases. If it helps
you, you're welcome to buy the author a coffee — donations go toward ongoing
development and maintenance:

[☕ Support on Ko-fi](https://ko-fi.com/jilingtian)

## License

[MIT](LICENSE)
