# macOS 签名与公证

本文档覆盖 KeyFoundry 两条 macOS 分发通道，以及上架 App Store 所需的其余材料。

- 开发者账号团队 ID：`85NR95A2JL`
- Bundle ID：`com.yang.keyfoundry`（必须与 App Store Connect 中的 App ID 一致）
- 证书类型：
  - **Apple Distribution** → 上架 Mac App Store（签 app）
  - **3rd Party Mac Developer Installer** → 签 `.pkg`（安装器）
  - **Developer ID Application** → 直接分发（DMG）+ 公证

> App Store 通道**不需要**公证（公证是 Developer ID 直发的要求）。
>
> 两条通道由**两个不同的脚本**实现：
>
> | 通道 | 脚本 |
> |---|---|
> | Mac App Store | `scripts/build-mas.sh` |
> | Developer ID 直发 | `scripts/release-macos.sh direct` |
>
> `scripts/release-macos.sh appstore` 会转交给 `scripts/build-mas.sh`（两者等价），
> 但 MAS 通道建议直接用后者，因为它多了 `--upload` 参数。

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

另外还需要 **3rd Party Mac Developer Installer** 证书来签 `.pkg`。它不显示在上面的
`find-identity -p codesigning` 里（安装器证书不是代码签名证书），用下面这条查：

```bash
security find-certificate -a -c "3rd Party Mac Developer Installer" -p | \
  openssl x509 -noout -subject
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

`build-mas.sh` 用的是**另一套**上传凭据变量名（见第 3 节）：

```bash
# App Store 上传凭据 —— 方式 A：API key
ASC_API_KEY="XXXXXXXXXX"            # Key ID
ASC_API_ISSUER="yyyyyyyy-yyyy-yyyy-yyyy-yyyyyyyyyyyy"

# App Store 上传凭据 —— 方式 B：Apple ID + app 专用密码
APPLE_ID="you@example.com"
APPLE_APP_PASSWORD="xxxx-xxxx-xxxx-xxxx"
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

- `src-tauri/target/release/bundle/macos/键坊.app`
- `src-tauri/target/release/bundle/dmg/键坊_0.1.0_aarch64.dmg`

### Mac App Store

```bash
scripts/build-mas.sh              # 只打包
scripts/build-mas.sh --upload     # 打包并上传到 App Store Connect
```

脚本会：构建（不让 Tauri 签名）→ 嵌入 provisioning profile → 用 `Apple Distribution`
签 app → 用 `3rd Party Mac Developer Installer` 签 `.pkg`。

产物：`build/mas/键坊.pkg`（`build/` 已被 gitignore）。

`scripts/release-macos.sh appstore` 等价于 `scripts/build-mas.sh`，但没有 `--upload`。

### 上传凭据的两种方式

| 方式 | 变量 | 备注 |
|---|---|---|
| API key | `ASC_API_KEY` + `ASC_API_ISSUER` | 需 **Individual Key**（不是 Team key）；`.p8` 只能下载一次 |
| Apple ID | `APPLE_ID` + `APPLE_APP_PASSWORD` | app 专用密码，在 [appleid.apple.com](https://appleid.apple.com) 生成 |

两种方式 `altool` 都支持；**本机目前没有 `.p8`**，所以走 Apple ID + app 专用密码即可，
不必为此新建 API key。

上传也可以用 Transporter.app 拖同一个 `.pkg`（交互式，用 Apple ID 登录）。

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
> `scripts/build-mas.sh` 就能产出带沙盒的 `.pkg`。

### ⚠️ MAS 构建在本机 `open` 启动失败是正常的

一个沙盒 app 需要**已注册的 app container**，而 container 只在 app **通过 App Store /
TestFlight 安装**之后才存在。所以在开发机上直接 `open` 一个 MAS 构建的 `.app`，
**必然**报 `Launch failed` / `Launchd job spawn failed`。

这**不是**打包错误：

- `codesign --verify --strict` 通过；
- `pkgutil --check-signature` 通过；
- profile 的 `DeveloperCertificates` 与签名证书的 SHA-1 一致。

排查时不要在这里浪费时间 —— 判断 MAS 构建是否正确的正确方式是检查签名与 profile，
而不是启动它。（对照实验：Developer ID + 无沙盒 → 能启动；Developer ID + 沙盒 →
失败；Apple Distribution + 沙盒 + profile → 失败。差异来自沙盒，而非证书或 profile。）

## 4. App Store 上架清单

已在仓库内配置好的部分：

| 项 | 位置 |
|---|---|
| 类别 `Education` | `src-tauri/tauri.conf.json` → `bundle.category` |
| App Sandbox + Team ID 权限 | `src-tauri/Entitlements.plist` |
| 加密声明（豁免） | `src-tauri/Info.plist` → `ITSAppUsesNonExemptEncryption` |
| Provisioning Profile | 自动发现，无需入库（见下） |
| 隐私政策 | `docs/privacy-policy.md` |
| EULA | `docs/eula.md` |

### Provisioning Profile

1. 在 [Identifiers](https://developer.apple.com/account/resources/identifiers/list) 创建 App ID，
   Bundle ID 必须为 `com.yang.keyfoundry`。
2. 在 [Profiles](https://developer.apple.com/account/resources/profiles/list) 创建
   **Mac App Store Connect** 类型 profile，关联上述 App ID 与 `Apple Distribution` 证书。
3. 下载 `.provisionprofile` 并**双击安装** —— Xcode 会把它放进
   `~/Library/MobileDevice/Provisioning Profiles/`。

之后**不需要任何手工配置**：`scripts/build-mas.sh` 会自动扫描该目录，按
`application-identifier` 匹配出属于 `com.yang.keyfoundry` 的那个 profile，
复制到 app 里的 `Contents/embedded.provisionprofile`，再重新签名。

> profile **不进 git**（`.gitignore` 已忽略 `*.provisionprofile`）。它绑定了具体证书，
> 证书轮换后需要重新生成；自动发现机制让本地开发和 CI 都不需要把它放进仓库。

## 5. 验证签名

```bash
codesign --verify --deep --strict --verbose=2 \
  src-tauri/target/release/bundle/macos/键坊.app

codesign --display --entitlements - \
  src-tauri/target/release/bundle/macos/键坊.app

# 公证后验证装订状态
xcrun stapler validate src-tauri/target/release/bundle/macos/键坊.app
spctl --assess --type execute --verbose=4 \
  src-tauri/target/release/bundle/macos/键坊.app
```

### Mac App Store 产物

```bash
# .pkg 的签名必须是「3rd Party Mac Developer Installer」，不是 app 证书
pkgutil --check-signature build/mas/键坊.pkg | head -5

# app 必须是「Apple Distribution」，且带沙盒 entitlement
codesign --display --verbose=4 build/mas/键坊.app | grep -E "Authority|TeamIdentifier"
codesign --display --entitlements - build/mas/键坊.app | grep app-sandbox

# 导出合规声明
plutil -extract ITSAppUsesNonExemptEncryption raw -o - \
  build/mas/键坊.app/Contents/Info.plist        # 期望 false

# profile 已嵌入
ls -la build/mas/键坊.app/Contents/embedded.provisionprofile

# 包结构必须是 flat package（App Store 要求）
pkgutil --expand build/mas/键坊.pkg /tmp/pkgcheck
plutil -p /tmp/pkgcheck/com.yang.keyfoundry.pkg/PackageInfo | grep -E "identifier|version"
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
