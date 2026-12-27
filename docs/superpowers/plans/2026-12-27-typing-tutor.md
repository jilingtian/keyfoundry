# 零基础盲打自适应学习工具 — 实施计划

> **状态：已于 2026-12-27 全部完成，见 commit 7151f65..1eccef2。**

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出一个可演示的单机版 Tauri 桌面应用：自适应加键的英文盲打练习 + 无尽测速 + 中文整段测速 + 征服地图/街机爽感 + 进度面板 + 本地记录。

**Architecture:** Tauri v2 壳托管 Vue 3 + TypeScript 前端。所有打字/自适应/进度逻辑放在与框架无关的纯 TS 模块 `src/engine/`（Vitest 单测）；Vue 组件 + Pinia store 订阅引擎状态渲染。持久化走 `src/data/repository.ts`（封装 tauri-plugin-store，JSON、debounce 落盘）。英文用 WebView `keydown` 逐键判定；中文走系统 IME 整段对比。

**Tech Stack:** Tauri v2, Vue 3 + TypeScript + Vite, Pinia, vue-i18n, Vitest, tauri-plugin-store / opener / log / dialog / fs / single-instance。

**Spec:** `docs/superpowers/specs/2026-12-27-typing-tutor-design.md`

## Global Constraints

- 零联网：无埋点、无上传、无后端；除"打开浏览器"（反馈/捐赠）外不发任何网络请求。
- 数据只存 `appDataDir`（沙盒友好，为 Mac App Store 预留）。
- v1 界面简体中文；字符串走 vue-i18n，结构预留英文、不做繁体。
- 英文按键判定用 `event.key`，假设美式 QWERTY（ANSI）布局。
- 错误按"首次按键"判定；退格改对不抹错。
- 中文只做整段测速（编辑距离准确率），不做逐键判定。
- 练习模式可手动跳过键；无尽模式不可跳过；一次解锁一个键。
- 反目标：不强行推进、不挫败、不为打卡而练。

## Review Focus

1. 按住修饰键（Shift/Ctrl/Alt/Meta）或输入法组合中打字，不应被英文引擎误判为错误 → 忽略 `event.key.length > 1` 与 `event.isComposing` → Task 3 测试。
2. 退格到段首、或连续退格不应崩溃/负索引 → Task 3 测试。
3. 中文输入法未切换时打英文，不应产生乱键 → 英文引擎忽略 `isComposing` → Task 3 测试。
4. 中文测速输入与目标长度不同（多字/漏字），准确率不应为负或 >100% → 公式夹在 [0,1] → Task 5 测试。
5. 应用中途被强杀不应损坏进度数据 → 依赖 store 原子写入 + debounce → Task 2 测试（模拟落盘）。

---

## File Structure

```
typing-tutor/
  package.json  vite.config.ts  index.html  tsconfig.json
  src/
    main.ts  App.vue
    engine/
      types.ts            # KeyStat / KeyStats / SessionResult / Milestone 类型
      typingEngine.ts     # 逐键状态机
      adaptive.ts         # 键顺序 + 解锁/停留判定
      contentGenerator.ts # 按已解锁键生成练习段
      milestones.ts       # 里程碑 + 距目标估算
      chineseAccuracy.ts  # 编辑距离 + 中文准确率
    data/
      repository.ts       # tauri-plugin-store 封装 + debounce 落盘 + 导出/重置
    stores/
      practice.ts  progress.ts  settings.ts   # Pinia
    i18n/
      index.ts  locales/zh-CN.ts
    components/
      KeyboardMap.vue  PracticeView.vue  EndlessView.vue
      ChineseTest.vue  ProgressPanel.vue  SettingsView.vue  HomeView.vue
    assets/  (音效、字体)
  src-tauri/
    src/main.rs  src/lib.rs  capabilities/default.json
  tests/   # Vitest 单测（纯逻辑）
```

---

## Task 1: 脚手架 + 插件 + 测试基建

**Files:**
- Create: `package.json`, `vite.config.ts`, `index.html`, `tsconfig.json`, `src/main.ts`, `src/App.vue`, `src-tauri/**`, `tests/setup.ts`

**Interfaces:**
- Produces: 可运行的空 Tauri 应用；`npm run tauri dev` 出窗口；`npm test` 跑 Vitest。

- [x] **Step 1: 初始化 Tauri v2 + Vue3 + TS 项目**
  在 `/Users/xiaotian/workspace/claude/typing-tutor/`（已含 `docs/`，保留）内用 create-tauri-app 的 vue-ts 模板初始化；若模板要求空目录，则先在临时目录生成再合并，保留 `docs/`。初始化 git 仓库。

- [x] **Step 2: 安装 Tauri 插件与前端依赖**
  ```bash
  npm install pinia vue-i18n
  npm install -D vitest @vue/test-utils jsdom
  npm run tauri add store opener log dialog fs single-instance
  ```

- [x] **Step 3: 配置 Vitest 与路径别名**
  在 `vite.config.ts` 配 `@ -> src`；`vitest` 环境 `jsdom`；`tests/setup.ts` 留空桩。

- [x] **Step 4: 验证运行**
  Run: `npm run tauri dev`（预期：出窗口）→ `npm test`（预期：0 tests, pass）。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "chore: scaffold Tauri v2 + Vue 3 + TS app with plugins"
  ```

## Task 2: 数据层 repository（持久化）

**Files:**
- Create: `src/engine/types.ts`, `src/data/repository.ts`
- Test: `tests/repository.test.ts`

**Interfaces:**
- Consumes: tauri-plugin-store（Task 1 已装）。
- Produces:
  - `src/engine/types.ts`:
    ```ts
    export interface KeyStat { count: number; errors: number; recent10: Array<{ correct: boolean; reactionMs: number }>; avgReactionMs: number }
    export type KeyStats = Record<string, KeyStat>
    export interface SessionResult { date: string; mode: 'practice'|'endless'|'chinese'; wpm: number; accuracy: number; duration: number; errorKeys: string[] }
    export interface AppData { progress: { unlocked: string[]; endlessTier: number }; keyStats: KeyStats; history: SessionResult[]; settings: { sound: boolean; darkMode: boolean; breakReminder: boolean } }
    export const DEFAULT_DATA: AppData
    ```
  - `src/data/repository.ts`:
    ```ts
    export async function loadData(): Promise<AppData>
    export function scheduleSave(data: AppData): void   // debounce 3s；返回前可被 flush 打断
    export async function flush(): Promise<void>
    export async function exportData(data: AppData): Promise<void>  // dialog 选路径 + fs 写 JSON
    export async function resetData(): Promise<void>    // 清空回 DEFAULT_DATA
    ```
  - 存储实现依赖注入：`repository.ts` 暴露 `initRepository(store: Store)` 以便测试用内存 fake 替换真实 store。

- [x] **Step 1: 写失败测试（默认数据 + save/load 往返）**
  ```ts
  // tests/repository.test.ts — 用内存 fake store
  test('loadData returns DEFAULT_DATA when store empty', async () => { ... expect(await loadData()).toEqual(DEFAULT_DATA) })
  test('scheduleSave + flush persists updated keyStats', async () => { /* 改 data.keyStats['a']，scheduleSave，flush，重新 loadData 断言一致 */ })
  test('flush is debounced: no write before debounce elapses', async () => { /* fake timer 断言 */ })
  ```

- [x] **Step 2: 运行测试确认失败**
  Run: `npx vitest run tests/repository.test.ts` — 预期 FAIL（模块不存在）。

- [x] **Step 3: 实现 `types.ts` 与 `repository.ts`**
  用 `@tauri-apps/plugin-store` 的 `load`/`save`，`scheduleSave` 用 setTimeout 3s + `flush` 清定时器；`loadData` 缺字段时与 `DEFAULT_DATA` 深合并。`exportData` 用 `@tauri-apps/plugin-dialog` 的 `save` + `@tauri-apps/plugin-fs` 的 `writeTextFile`；`resetData` 写回 `DEFAULT_DATA`。

- [x] **Step 4: 运行测试确认通过**
  Run: `npx vitest run tests/repository.test.ts` — 预期 PASS。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: add JSON persistence repository with debounce"
  ```

## Task 3: 打字引擎（逐键状态机）

**Files:**
- Create: `src/engine/typingEngine.ts`
- Test: `tests/typingEngine.test.ts`

**Interfaces:**
- Consumes: `types.ts` 的 `KeyStats`。
- Produces:
  ```ts
  export interface EngineState { index: number; correctCount: number; errorCount: number; combo: number; keyStats: KeyStats }
  export function createEngine(target: string): {
    getState(): EngineState
    handleKey(e: { key: string; isComposing?: boolean }, nowMs: number): { expected: string; correct: boolean } | null
    backspace(): void
  }
  ```
  - `handleKey` 忽略 `isComposing` 为真、或 `e.key.length !== 1` 的输入（返回 null）。
  - 命中：`correct=true`，`correctCount+1`，`combo+1`，index+1，并把当前目标键的展示时刻重置为 `nowMs`。
  - 未命中：`correct=false`，`errorCount+1`，`combo=0`，index 不变（阻塞式：等正确键才推进）。
  - **统计记在目标键（expected）上**：无论命中与否 `keyStats[expected].count+1`；未命中时 `keyStats[expected].errors+1`；`recent10` 压入 `{correct, reactionMs}`（保 10 条）；`reactionMs = nowMs − 该目标键首次展示时刻`；`avgReactionMs` 为 recent10 均值。
  - `backspace()`：`index = max(0, index-1)`，不改任何统计（退格不抹错）。

- [x] **Step 1: 写失败测试**
  ```ts
  test('hit advances index and records keyStat', ...)       // target='ab'，按 'a' → index 1, keyStats['a'].count 1
  test('miss does not advance index and records error', ...) // target='ab'，按 'x' → index 0, errorCount 1
  test('ignores modifier keys and isComposing', ...)         // e={key:'Shift'}、e={key:'a',isComposing:true} → null
  test('backspace at index 0 does not go negative', ...)     // backspace 两次不崩
  test('miss records error on expected key and retry does not erase it', ...) // target='ab'；按 'x'(expected 'a') → keyStats['a']={count:1,errors:1}, index 0；再按 'a' → keyStats['a'].errors 仍 1（count 变 2）, index 1
  test('backspace moves index back one and never negative', ...) // 命中 'a' 后 backspace → index 0；再 backspace → index 0，不崩
  ```

- [x] **Step 2: 运行测试确认失败**
  Run: `npx vitest run tests/typingEngine.test.ts` — 预期 FAIL。

- [x] **Step 3: 实现 `typingEngine.ts`**
  状态闭包推进；`recent10` 用数组 shift/push 保 10 条；`avgReactionMs` 每次重算。

- [x] **Step 4: 运行测试确认通过**
  Run: `npx vitest run tests/typingEngine.test.ts` — 预期 PASS。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: add per-key typing engine state machine"
  ```

## Task 4: 自适应加键 + 内容生成

**Files:**
- Create: `src/engine/adaptive.ts`, `src/engine/contentGenerator.ts`
- Test: `tests/adaptive.test.ts`, `tests/contentGenerator.test.ts`

**Interfaces:**
- Consumes: `types.ts`。
- Produces:
  ```ts
  // adaptive.ts
  export const KEY_ORDER: string[] // ['a','s','d','f','j','k','l',';','g','h','e','i','r','u','t','y','w','o','q','p','z','x','c','v','b','n','m',',','.','/']
  export function isKeyMastered(stat: KeyStat): boolean   // count>=20 && recent10 正确率>=0.95 && avgReactionMs<=400
  export function shouldStay(keyStats: KeyStats, active: string[]): boolean // 任一 active 键最近 20 次正确率 <0.8
  export function nextUnlockKey(unlocked: string[]): string | null // KEY_ORDER 中下一个未解锁
  // contentGenerator.ts
  export function canType(text: string, unlocked: string[]): boolean   // text 每个字符 ∈ unlocked
  export function filterWords(words: string[], unlocked: string[]): string[]
  export function generateSegment(unlocked: string[], keyStats: KeyStats, wordList: string[], length: number, mixMasteredRatio: number): string
  ```

- [x] **Step 1: 写失败测试**
  ```ts
  // adaptive.test.ts
  test('isKeyMastered: 样本不足 false', ...)        // count=10 → false
  test('isKeyMastered: 正确率不足 false', ...)      // count=20, recent10 8/10 → false
  test('isKeyMastered: 全达标 true', ...)           // count=20, 10/10, avg 300ms → true
  test('shouldStay: 最近20次正确率<0.8 → true', ...)
  test('nextUnlockKey 顺序正确', ...)               // unlocked=['a','s'] → 'd'
  // contentGenerator.test.ts
  test('canType 校验字符集合', ...)                 // canType('asdf', ['a','s','d','f']) true; 'asdfg' false
  test('filterWords 只留可打词', ...)               // filterWords(['as','ask','gas'], ['a','s','k']) → ['as','ask']
  test('generateSegment 只用已解锁键', ...)         // 输出每个字符 ∈ unlocked
  test('generateSegment 优先易错键', ...)           // keyStats 中某键 errors 高 → 输出出现频次更高
  ```

- [x] **Step 2: 运行测试确认失败**
  Run: `npx vitest run tests/adaptive.test.ts tests/contentGenerator.test.ts` — 预期 FAIL。

- [x] **Step 3: 实现 `adaptive.ts` 与 `contentGenerator.ts`**
  内容生成：按"错误率高/反应慢"加权抽键，混入 `mixMasteredRatio`(0.3) 的已掌握键；`generateSegment` 从 `filterWords` 结果中组词/句，空词时用 `canType` 通过的字符拼组合。

- [x] **Step 4: 运行测试确认通过**
  Run: `npx vitest run tests/adaptive.test.ts tests/contentGenerator.test.ts` — 预期 PASS。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: add adaptive key unlock rules and content generator"
  ```

## Task 5: 里程碑 + 中文准确率

**Files:**
- Create: `src/engine/milestones.ts`, `src/engine/chineseAccuracy.ts`
- Test: `tests/milestones.test.ts`, `tests/chineseAccuracy.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // milestones.ts
  export interface Milestone { id: number; label: string; reached: boolean; progress: number } // progress 0..1
  export function computeMilestones(keyStats: KeyStats, history: SessionResult[]): Milestone[]
  // 五级：1 基准键掌握 2 全键盘解锁(26字母+常用标点) 3 EN 25WPM/92% 4 EN 40WPM/95% 5 EN 60WPM/97%
  export function estimateDaysToNext(milestones: Milestone[], history: SessionResult[]): number | null
  // 按最近 7 天 history 的平均每日进步速率外推到下一级；数据不足返回 null（标注"估算"）
  // chineseAccuracy.ts
  export function levenshtein(a: string, b: string): number
  export function chineseAccuracy(target: string, input: string): number // clamp(1 - lev/max(len), 0, 1)
  ```

- [x] **Step 1: 写失败测试**
  ```ts
  // chineseAccuracy.test.ts
  test('levenshtein: kitten/sitting = 3', ...)
  test('chineseAccuracy 完全一致 = 1', ...)             // ('你好世界','你好世界') → 1
  test('chineseAccuracy 漏字夹在 [0,1]', ...)           // ('你好世界','你好') → 0.5；('你好世界','你好世界!') → 0.8
  // milestones.test.ts
  test('空 keyStats → 第1级 progress 0、reached false', ...)
  test('基准键全 mastered → 第1级 reached', ...)
  test('estimateDaysToNext: 数据不足返回 null', ...)
  ```

- [x] **Step 2: 运行测试确认失败**
  Run: `npx vitest run tests/milestones.test.ts tests/chineseAccuracy.test.ts` — 预期 FAIL。

- [x] **Step 3: 实现 `milestones.ts` 与 `chineseAccuracy.ts`**

- [x] **Step 4: 运行测试确认通过**
  Run: `npx vitest run tests/milestones.test.ts tests/chineseAccuracy.test.ts` — 预期 PASS。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: add milestone computation and Chinese edit-distance accuracy"
  ```

## Task 6: 练习模式 UI（引擎接入 + 跳过）

**Files:**
- Create: `src/stores/practice.ts`, `src/i18n/index.ts`, `src/i18n/locales/zh-CN.ts`, `src/components/PracticeView.vue`, `src/components/HomeView.vue`
- Modify: `src/App.vue`

**Interfaces:**
- Consumes: `createEngine`、`adaptive.ts`、`contentGenerator.ts`、`repository.ts`、`vue-i18n`。
- Produces: `src/stores/practice.ts`：
  ```ts
  export const usePracticeStore = defineStore('practice', () => ({
    target: string, engine: ReturnType<typeof createEngine> | null, unlocked: string[], // ... reactive state
    startSegment(): void, onKey(e: KeyboardEvent): void, skipKey(): void, retrySet(): void
  }))
  ```
  - 练习关卡门（F/J 定位无门槛；基准键开始；短组合≥4键；单词=基准键齐全；句子=+空格；英文段落=全字母+标点）。

- [x] **Step 1: 创建 i18n 骨架**
  `vue-i18n` 实例 + `zh-CN.ts`（所有界面文案集中于此）；`App.vue` 挂载。

- [x] **Step 2: 实现 `practice.ts` store**
  `keydown` 接 `engine.handleKey`（忽略修饰键/isComposing）；`skipKey` 调 `nextUnlockKey` 解锁下一键（不计达标）；`retrySet` 重置当前集合；段完成时把 `SessionResult` 写入 `history` 并 `scheduleSave`。

- [x] **Step 3: 实现 `PracticeView.vue` 与 `HomeView.vue`**
  显示目标文本（当前字符高亮、已打字符对/错着色）、实时 WPM/连击、手指分工提示、"跳过此键""重练"按钮。

- [x] **Step 4: 手动验证**
  Run: `npm run tauri dev` — 预期：基准键开始，打错卡住、打对前进，跳过键立即解锁下一键，进度落盘（重启不丢）。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: wire practice mode UI with adaptive engine and skip"
  ```

## Task 7: 征服地图 + 街机爽感

**Files:**
- Create: `src/components/KeyboardMap.vue`, `src/assets/sounds/*`
- Modify: `src/components/PracticeView.vue`

**Interfaces:**
- Consumes: `practice.ts` 的 `unlocked`。
- Produces: `KeyboardMap.vue`（props `unlocked: string[]`，按 QWERTY 布局渲染键盘，解锁键点亮；`PracticeView` 集成）。

- [x] **Step 1: 实现 `KeyboardMap.vue`**
  键盘网格，按手指分工着色（8 指 + 拇指，静态映射：`a`→左小指、`s`→左无名指…`;`→右小指），`unlocked` 中的键高亮 + 点亮动画；兼作"手指分工图"。

- [x] **Step 2: 加连击/音效反馈**
  命中音、错误音、解锁音（`assets/sounds/`，可关闭）；连击数显示 + 命中动画；解锁时地图该键点亮动画。

- [x] **Step 3: 手动验证**
  Run: `npm run tauri dev` — 预期：解锁一个键地图亮一格；连击/音效生效，设置可关音效。

- [x] **Step 4: Commit**
  ```bash
  git add -A && git commit -m "feat: add conquest keyboard map and arcade feedback"
  ```

## Task 8: 无尽模式

**Files:**
- Create: `src/components/EndlessView.vue`
- Modify: `src/stores/practice.ts`（或新 `src/stores/endless.ts`）

**Interfaces:**
- Produces: `src/stores/endless.ts`：
  ```ts
  export const useEndlessStore = defineStore('endless', () => ({
    tier: number, result: SessionResult | null,
    start(): void, onKey(e: KeyboardEvent): void, finish(): void
  }))
  ```
  - 难度层 简单→中等→困难（随机文章，英+中）；通关门槛：英文 ≥25WPM 且 ≥92%；中文 ≥20字/分 且 ≥92%；达标解锁下一层；无跳过。

- [x] **Step 1: 实现 `endless.ts` + 随机文章语料（分难度层）**

- [x] **Step 2: 实现 `EndlessView.vue`**
  整段显示 + 逐键着色 + WPM/准确率；结束时判定是否解锁下一层。

- [x] **Step 3: 手动验证**
  Run: `npm run tauri dev` — 预期：达标解锁下一层、不达标停留、不可跳过。

- [x] **Step 4: Commit**
  ```bash
  git add -A && git commit -m "feat: add endless speed-test mode with merit tiers"
  ```

## Task 9: 中文测速

**Files:**
- Create: `src/components/ChineseTest.vue`

**Interfaces:**
- Consumes: `chineseAccuracy.ts`。
- Produces: `ChineseTest.vue`（textarea 捕获 IME 提交文字，与目标对比，显示准确率/字每分/耗时）。

- [x] **Step 1: 实现 `ChineseTest.vue`**
  目标中文段落 + 输入框（系统 IME）；提交后 `chineseAccuracy(target, input)` 算准确率、`字/分 = 目标字数 / 耗时分钟`；结果进 `history`。

- [x] **Step 2: 手动验证**
  Run: `npm run tauri dev` — 预期：切中文输入法打字，提交得准确率/字每分；漏字/多字时准确率合理（不越界）。

- [x] **Step 3: Commit**
  ```bash
  git add -A && git commit -m "feat: add Chinese whole-text speed test"
  ```

## Task 10: 进度面板

**Files:**
- Create: `src/components/ProgressPanel.vue`
- Modify: `src/stores/progress.ts`

**Interfaces:**
- Consumes: `milestones.ts`、`repository.ts` 的 `keyStats`/`history`。
- Produces: `src/stores/progress.ts`：
  ```ts
  export const useProgressStore = defineStore('progress', () => ({ milestones: Milestone[], history: SessionResult[], estimatedDays: number | null }))
  ```

- [x] **Step 1: 实现 `progress.ts`**
  从 repository 读 `keyStats`/`history`，调 `computeMilestones`/`estimateDaysToNext`。

- [x] **Step 2: 实现 `ProgressPanel.vue`**
  五级里程碑（当前级、距下一级百分比、"预计还需约 N 天"标注估算）、历史记录、进步曲线、易错键；中文测速单列一栏。

- [x] **Step 3: 手动验证**
  Run: `npm run tauri dev` — 预期：面板正确反映解锁/成绩，估算显示或标"数据不足"。

- [x] **Step 4: Commit**
  ```bash
  git add -A && git commit -m "feat: add progress panel with milestones and estimate"
  ```

## Task 11: 设置、休息提醒、导出/重置、反馈/捐赠

**Files:**
- Create: `src/components/SettingsView.vue`, `src/stores/settings.ts`
- Modify: `src/App.vue`, `src/main.ts`

**Interfaces:**
- Consumes: `repository.ts` 的 `exportData`/`resetData`、tauri-plugin-opener。
- Produces: `settings.ts`（音效/暗色/休息提醒开关）；`SettingsView.vue`。

- [x] **Step 1: 实现 `settings.ts` + 暗色模式**
  暗色模式跟随系统 + 手动切换（写 `settings.darkMode`，`App.vue` 挂 class）。

- [x] **Step 2: 实现休息提醒**
  连续练习 ≥30 分钟（可关、阈值可调）→ 应用内温和弹窗提醒休息。

- [x] **Step 3: 实现导出/重置 + 反馈/捐赠链接**
  "导出进度"（`exportData`）、"重置进度"（`resetData`，二次确认）；"反馈问题"（opener 打开 GitHub Issues 与邮箱两个入口）、"支持作者"（opener 打开捐赠页占位）、"导出日志"。

- [x] **Step 4: 手动验证**
  Run: `npm run tauri dev` — 预期：开关生效、30 分钟弹提醒（可调短验证）、导出得到 JSON、重置回默认、链接在浏览器打开。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "feat: add settings, break reminder, export/reset, feedback and donation"
  ```

## Task 12: 演示打磨 + i18n 收尾 + README

**Files:**
- Modify: `src/**`（文案抽到 `zh-CN.ts`）、`README.md`、`index.html`（标题/字体）
- Create: `README.md`

**Interfaces:**
- Consumes: 全部前置任务。

- [x] **Step 1: i18n 收尾**
  所有硬编码中文抽到 `zh-CN.ts`；`l`/`I`/`1`、`O`/`0` 无歧义字体应用到打字区。

- [x] **Step 2: 打包默认语料**
  英文组合/词表/句子/段落、中文段落、无尽模式分难度文章（公版/CC，注明来源）。

- [x] **Step 3: README**
  项目介绍、开发命令（`npm install`、`npm run tauri dev`、`npm test`）、架构说明、路线图。

- [x] **Step 4: 全量验证**
  Run: `npm test`（预期全 PASS）→ `npm run tauri dev` 走一遍完整流程（基准键→加键→段落→中文→无尽→进度面板）。

- [x] **Step 5: Commit**
  ```bash
  git add -A && git commit -m "docs: polish demo, finish i18n, add README and bundled corpus"
  ```
