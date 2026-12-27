#!/usr/bin/env bash
# Build, sign and package 键坊 (KeyFoundry) for the Mac App Store.
#
#   ./scripts/build-mas.sh            # build + sign + pkg
#   ./scripts/build-mas.sh --upload   # ... and upload to App Store Connect
#
# Upload credentials (only needed for --upload), either:
#   APPLE_ID + APPLE_APP_PASSWORD     app-specific password from appleid.apple.com
#   or ASC_API_KEY / ASC_API_ISSUER + p8 key at ~/private_keys/AuthKey_<KEY>.p8
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# MAS 通道绝不公证（公证是 Developer ID 直发的要求）。.env.release 若带着
# direct 通道的 APPLE_ID/APPLE_PASSWORD/APPLE_TEAM_ID，Tauri 会自动触发
# 公证并因 Apple Distribution 签名无 secure timestamp 而失败，这里显式屏蔽。
[ -f .env.release ] && { set -a; . ./.env.release; set +a; }
unset APPLE_PASSWORD APPLE_TEAM_ID APPLE_API_KEY APPLE_API_ISSUER
export APPLE_SIGNING_IDENTITY="-"

APP_NAME="键坊"
BUNDLE_ID="com.yang.keyfoundry"
APP_SIGN_ID="${APP_SIGN_ID:-Apple Distribution: Shuan Yang (85NR95A2JL)}"
PKG_SIGN_ID="${PKG_SIGN_ID:-3rd Party Mac Developer Installer: Shuan Yang (85NR95A2JL)}"
ENTITLEMENTS="$ROOT/src-tauri/Entitlements.plist"
PROFILE_DIR="$HOME/Library/MobileDevice/Provisioning Profiles"
OUT="$ROOT/build/mas"

profile_path() {
  local p
  for p in "$PROFILE_DIR"/*.provisionprofile; do
    [ -e "$p" ] || continue
    # 键名里自带点号，不能用 plutil -extract 的 key path，直接转 xml 后取下一行
    if security cms -D -i "$p" 2>/dev/null | plutil -convert xml1 -o - - 2>/dev/null \
        | grep -A1 'application-identifier' | grep -q "\.$BUNDLE_ID<"; then
      echo "$p"
      return 0
    fi
  done
  return 1
}

PROFILE="$(profile_path)" || {
  echo "找不到 $BUNDLE_ID 的 Mac App Store 描述文件，请先在 developer.apple.com 生成并安装。" >&2
  exit 1
}
echo "==> 描述文件：$PROFILE"

echo "==> 构建（前端 + Rust，不签名）"
# App Store 要求：部署目标低于 12.0 的包必须同时含 arm64 与 x86_64（Intel Mac）。
# 因此这里固定构建 universal 二进制（需 rustup target add x86_64-apple-darwin）。
TARGET="universal-apple-darwin"
APPLE_SIGNING_IDENTITY="-" npm run tauri build -- --target "$TARGET" --bundles app

SRC="$ROOT/src-tauri/target/$TARGET/release/bundle/macos/$APP_NAME.app"
[ -d "$SRC" ] || { echo "构建产物不存在：$SRC" >&2; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT"
cp -R "$SRC" "$OUT/"
APP="$OUT/$APP_NAME.app"

# ASC 要求每次上传的 CFBundleVersion 严格递增（同一营销版本下重传也要），
# 且 macOS 限定最多三段非负整数（0.1.0.1 会被拒，90257）。
# 默认取版本号本身；重传时用 MAS_BUILD_NUMBER 覆盖，如 0.1.1、0.1.2。
# 在签名之前改，签名封装才覆盖修改后的 Info.plist。
BUILD_NUMBER="${MAS_BUILD_NUMBER:-$(plutil -extract CFBundleShortVersionString raw -o - "$APP/Contents/Info.plist")}"
if ! [[ "$BUILD_NUMBER" =~ ^[0-9]+(\.[0-9]+){0,2}$ ]]; then
  echo "MAS_BUILD_NUMBER 必须是至多三段非负整数（如 0.1.1），当前：$BUILD_NUMBER" >&2
  exit 1
fi
plutil -replace CFBundleVersion -string "$BUILD_NUMBER" "$APP/Contents/Info.plist"
echo "==> CFBundleVersion = $BUILD_NUMBER"

echo "==> 嵌入描述文件"
cp "$PROFILE" "$APP/Contents/embedded.provisionprofile"

# 下载的 profile 带 com.apple.quarantine 等下载标记，App Store 校验会拒收
# （ITMS-91109: quarantine attribute not permitted）。签名前清掉整个 bundle
# 的扩展属性，确保 payload 干净。
xattr -cr "$APP"

echo "==> 用 App Store 证书签名（无 hardened runtime）"
codesign --force --sign "$APP_SIGN_ID" --entitlements "$ENTITLEMENTS" "$APP"
codesign --verify --strict --verbose=2 "$APP"

echo "==> 打 pkg 并用安装器证书签名"
productbuild --component "$APP" /Applications --sign "$PKG_SIGN_ID" --timestamp=none "$OUT/$APP_NAME.pkg"
pkgutil --check-signature "$OUT/$APP_NAME.pkg"

echo "==> 完成：$OUT/$APP_NAME.pkg"

if [[ "${1:-}" == "--upload" ]]; then
  if [[ -n "${ASC_API_KEY:-}" && -n "${ASC_API_ISSUER:-}" ]]; then
    AUTH=(--apiKey "$ASC_API_KEY" --apiIssuer "$ASC_API_ISSUER")
  elif [[ -n "${APPLE_ID:-}" && -n "${APPLE_APP_PASSWORD:-}" ]]; then
    AUTH=(-u "$APPLE_ID" -p "$APPLE_APP_PASSWORD")
  else
    echo "缺少上传凭据：设置 ASC_API_KEY/ASC_API_ISSUER 或 APPLE_ID/APPLE_APP_PASSWORD" >&2
    exit 1
  fi

  echo "==> 校验"
  xcrun altool --validate-app -f "$OUT/$APP_NAME.pkg" -t macos "${AUTH[@]}"
  echo "==> 上传"
  xcrun altool --upload-app -f "$OUT/$APP_NAME.pkg" -t macos "${AUTH[@]}"
fi
