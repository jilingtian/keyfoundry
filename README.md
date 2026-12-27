# KeyFoundry · 键坊

一款**免费、开源（MIT）、零联网、零埋点**的盲打学习桌面应用，面向从零开始的用户。从基准键起步，按表现**自适应解锁新键**，一路练到英文段落与中文整段测速。支持 Windows 与 macOS。中文界面里叫「键坊」。

[English](README.en.md) · [官网](https://www.jilingtian.cn/keyfoundry/) · [Wiki](https://github.com/jilingtian/keyfoundry/wiki) · [隐私政策](docs/privacy-policy.md) · [EULA](docs/eula.md) · [☕ 在 Ko-fi 上支持作者](https://ko-fi.com/jilingtian)

<!--
  Mac App Store 徽章：应用仍在审核中，商店链接 https://apps.apple.com/app/id6852633828
  现在打开是 404。过审当天取消下面的注释即可（同时删掉安装段里的「审核中」字样）。
<a href="https://apps.apple.com/app/id6852633828"><img src="https://developer.apple.com/app-store/marketing/guidelines/images/badge-download-on-the-mac-app-store.svg" alt="Download on the Mac App Store" height="48"></a>
-->

![键坊的征服地图与逐键练习](docs/appstore/screenshots/02-practice.png)

## 安装

```bash
# macOS（Homebrew）
brew install --cask jilingtian/tap/keyfoundry
```

或到 [Releases](https://github.com/jilingtian/keyfoundry/releases/latest) 下载：macOS universal DMG（Intel + Apple Silicon，已公证）/ Windows x64 安装包。Mac App Store 版审核中。

## 特性

- **练习模式（可跳过）**：从 `ASDF JKL;` 基准键开始，按「样本 / 正确率 / 反应时间」自动解锁下一个键；卡住可手动跳过，永不挫败。
- **征服地图**：QWERTY 键盘可视化，每解锁一键点亮一格，兼作手指分工图。
- **无尽模式（不可跳过）**：随机文章测速，简单 → 中等 → 困难三档，达标（25 WPM / 92%）解锁下一档。
- **中文测速**：系统输入法整段输入，编辑距离准确率 + 字/分。
- **进度面板**：五级里程碑（基准键 → 全键盘 → 25 / 40 / 60 WPM）、距下一级百分比、预计还需天数、易错键、进步曲线、历史记录。
- **街机爽感**：连击数、命中/错误/解锁音效、按键动画。
- **休息提醒**、暗色模式（跟随系统 / 手动）、进度导出与重置、反馈与捐赠入口。
- **中英双语界面**：默认跟随系统语言，可在设置中切换。
- **完全离线**：练习内容全部打包，无后端、无账号、无上传。

## 技术栈

Tauri v2 · Vue 3 · TypeScript · Vite · Pinia · vue-i18n · Vitest · tauri-plugin-store / opener / log / dialog / fs / single-instance

## 开发

```bash
npm install          # 安装依赖
npm run tauri dev    # 启动桌面应用（开发）
npm test             # 运行单元测试（Vitest）
npm run build        # 类型检查 + 前端构建
```

> 直接 `npm run dev` 可在浏览器里跑纯前端（此时无持久化，数据仅在内存中）。

## 架构

```
src/
  engine/            # 纯逻辑（与框架无关，Vitest 单测）
    typingEngine.ts      # 逐键状态机（对错/连击/每键统计/退格不抹错）
    adaptive.ts          # 键顺序 + 掌握/停留判定 + 下一个解锁键
    contentGenerator.ts  # 按已解锁键加权生成练习内容
    milestones.ts        # 五级里程碑 + 距目标天数估算
    chineseAccuracy.ts   # 编辑距离 + 中文准确率（夹在 [0,1]）
  data/
    repository.ts    # tauri-plugin-store 封装：加载 / debounce 落盘 / 导出 / 重置
    corpus.ts        # 离线打包语料（英文词表 / 中文段落 / 无尽文章）
  stores/            # Pinia：appData（数据真源）· practice · endless · progress · settings
  components/        # Vue 视图：Home · Practice · KeyboardMap · Endless · ChineseTest · Progress · Settings · Donate
  i18n/              # vue-i18n，简体中文 + English
```

- **数据流**：`appData` store 持有唯一持久化数据真源，深监听变更 → `scheduleSave`（3 秒 debounce）→ plugin-store 落盘。
- **英文**用 `keydown` 逐键判定；**中文**走系统 IME 整段对比。
- **错误按首次按键判定**，退格改对不抹错；练习模式一次解锁一个键。

## 路线图

- **v0.1.0（已发布）**：练习 / 无尽 / 中文测速 / 征服地图 / 进度面板 / 设置，中英双语。macOS universal DMG（已公证）+ Windows 安装包见 [Releases](https://github.com/jilingtian/keyfoundry/releases/latest)；Homebrew cask 已上架；Mac App Store 版等待审核。
- **已完成基建**：CI（测试 + Windows 构建）、官网落地页、Wiki、Homebrew tap。
- **后续**：数字键与符号教学、多用户档案、中文打字增强、崩溃报告（opt-in）。

## 发布

macOS 签名与公证的完整说明见 **[docs/signing.md](docs/signing.md)**。

```bash
# Developer ID 直发（签名 + 公证 + 装订）
scripts/release-macos.sh direct

# Mac App Store（Apple Distribution → .pkg）
scripts/release-macos.sh appstore
```

凭据通过环境变量提供（见 `docs/signing.md`），不写入仓库。

## 支持作者

KeyFoundry 完全免费、无广告、无内购。如果它帮到了你，欢迎请作者喝杯咖啡——打赏将用于持续的开发与维护：

[☕ 在 Ko-fi 上支持作者](https://ko-fi.com/jilingtian)

## 许可

[MIT](LICENSE)
