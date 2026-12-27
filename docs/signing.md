# macOS 签名与公证

本文档覆盖 KeyFoundry 两条 macOS 分发通道，以及上架 App Store 所需的其余材料。

- 开发者账号团队 ID：`85NR95A2JL`
- Bundle ID：`com.yang.keyfoundry`（必须与 App Store Connect 中的 App ID 一致）
- 证书类型：
  - **Apple Distribution** → 上架 Mac App Store
  - **Developer ID Application** → 直接分发（DMG）+ 公证

> App Store 通道**不需要**公证（公证是 Developer ID 直发的要求）；两条通道都用同一个
> `scripts/release-macos.sh` 脚本，只是参数不同。

## 1. 检查本机证书

```bash
security find-identity -v -p codesigning
```

本机已具备：

```
Apple Distribution: Shuan Yang (85NR95A2JL)
Developer ID Application: Shuan Yang (85NR95A2JL)
Apple Development: Shuan Yang (9Q99NVYB94)   # 仅开发用
```

若缺少对应证书：在 [Certificates, IDs & Profiles](https://developer.apple.com/account/resources/certificates/list)
创建 CSR → 上传 → 下载 `.cer` 并双击安装到钥匙串。

## 2. 配置环境变量

在仓库根目录建 `.env.release`（**不要提交到 git**）：

```bash
# 通道二选一
# App Store 通道
APPLE_SIGNING_IDENTITY="Apple Distribution: Shuan Yang (85NR95A2JL)"

# Developer ID 直发通道
# APPLE_SIGNING_IDENTITY="Developer ID Application: Shuan Yang (85NR95A2JL)"

# 公证 / 上传凭据（App Store Connect → Users and Access → Integrations）
APPLE_API_KEY="XXXXXXXXXX"          # Key ID
APPLE_API_ISSUER="yyyyyyyy-yyyy-yyyy-yyyy-yyyyyyyyyyyy"
APPLE_API_KEY_PATH="$HOME/private_keys/AuthKey_XXXXXXXXXX.p8"
```

`.p8` 私钥**只能下载一次**，放到以下任一目录即可被找到：

- `./private_keys/`
- `~/private_keys/`
- `~/.private_keys/`
- `~/.appstoreconnect/private_keys/`

`.gitignore` 已包含 `.env.release` 与 `private_keys/`。

## 3. 构建

### Developer ID 直发（公证 + 装订）

```bash
scripts/release-macos.sh direct
```

脚本会：构建 → 用 `APPLE_SIGNING_IDENTITY` 签名 → `notarytool submit --wait` → `stapler staple`。

产物：

- `src-tauri/target/release/bundle/macos/KeyFoundry.app`
- `src-tauri/target/release/bundle/dmg/KeyFoundry_0.1.0_aarch64.dmg`

### Mac App Store

```bash
scripts/release-macos.sh appstore
```

产物：`KeyFoundry.pkg`（仓库根目录）。随后手动上传：

```bash
xcrun altool --upload-app --type macos --file KeyFoundry.pkg \
  --apiKey "$APPLE_API_KEY" --apiIssuer "$APPLE_API_ISSUER"
```

或用 Transporter.app 上传同一个 `.pkg`。

> `altool` 需要 App Store Connect API key（**Individual Keys**，不是 Team key）。

### ⚠️ App Sandbox 需要 provisioning profile（重要）

`src-tauri/Entitlements.plist` 打开了 `com.apple.security.app-sandbox`。**沙盒权限只能由
provisioning profile 授予**，因此在本机尚未配置 profile 时，带该 entitlements 的构建
**无法启动**（表现为 `Launch failed` / `Launchd job spawn failed`，且没有应用日志）。

这不是构建错误，`codesign --verify` 仍然通过 —— 只有真正 launch 才会暴露。

仓库里为此准备了两个 entitlements 文件：

| 文件 | 沙盒 | 用于 |
|---|---|---|
| `src-tauri/Entitlements.plist` | ✅ 开启 | Mac App Store 通道 |
| `src-tauri/Entitlements.direct.plist` | ❌ 关闭 | Developer ID 直发通道 |

| 通道 | 需要什么 | 是否要 profile |
|---|---|---|
| **Developer ID 直发** | 不带沙盒 entitlements | 不需要 |
| **Mac App Store** | 沙盒 entitlements | **需要** Mac App Store Connect profile |

`scripts/release-macos.sh direct` 会自动把 `bundle.macOS.entitlements` 临时切到
`Entitlements.direct.plist`，构建完再恢复（`tauri.conf.json` 不会被改动）。

脚本还会在签名后实际启动一次应用：签名有效但启动即退出会直接报错，
不会让你把一个打不开的包发出去。

> 若你更想全程保留沙盒，走 App Store 通道即可 —— 按第 4 节配置 profile 后，
> `scripts/release-macos.sh appstore` 就能产出带沙盒的 `.pkg`。

## 4. App Store 上架清单

已在仓库内配置好的部分：

| 项 | 位置 |
|---|---|
| 类别 `Education` | `src-tauri/tauri.conf.json` → `bundle.category` |
| App Sandbox + Team ID 权限 | `src-tauri/Entitlements.plist` |
| 加密声明（豁免） | `src-tauri/Info.plist` → `ITSAppUsesNonExemptEncryption` |
| Provisioning Profile | 需下载后按下方配置 |
| 隐私政策 | `docs/privacy-policy.md` |
| EULA | `docs/eula.md` |

### Provisioning Profile

1. 在 [Identifiers](https://developer.apple.com/account/resources/identifiers/list) 创建 App ID，
   Bundle ID 必须为 `com.yang.keyfoundry`。
2. 在 [Profiles](https://developer.apple.com/account/resources/profiles/list) 创建
   **Mac App Store Connect** 类型 profile，关联上述 App ID 与 `Apple Distribution` 证书。
3. 下载 `.provisionprofile`，然后在 `src-tauri/tauri.conf.json` 的
   `bundle.macOS.files` 中加入：

```json
"files": {
  "embedded.provisionprofile": "path/to/KeyFoundry.provisionprofile"
}
```

## 5. 验证签名

```bash
codesign --verify --deep --strict --verbose=2 \
  src-tauri/target/release/bundle/macos/KeyFoundry.app

codesign --display --entitlements - \
  src-tauri/target/release/bundle/macos/KeyFoundry.app

# 公证后验证装订状态
xcrun stapler validate src-tauri/target/release/bundle/macos/KeyFoundry.app
spctl --assess --type execute --verbose=4 \
  src-tauri/target/release/bundle/macos/KeyFoundry.app
```

## 6. Windows 打包

```bash
npm run tauri build -- --bundles nsis
```

产物：`src-tauri/target/release/bundle/nsis/*.exe`。

Windows 代码签名需购买代码签名证书（受信任的 CA），在 `tauri.conf.json` 的
`bundle.windows.certificateThumbprint` 中填证书指纹。免费证书不提供代码签名
（只有 OV 代码签名证书可以），故此处留空。Windows 版本也可不签名分发，
但 SmartScreen 会告警。

## 参考

- [Tauri macOS 代码签名](https://v2.tauri.app/distribute/sign/macos/)
- [Tauri App Store 分发](https://v2.tauri.app/distribute/app-store/)
