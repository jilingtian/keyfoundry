#!/usr/bin/env bash
#
# Build, sign and notarize KeyFoundry for macOS.
#
# Two distribution channels are supported:
#
#   appstore  - Apple Distribution (Mac App Store) profile, packaged as .pkg
#   direct    - Developer ID Application, notarized + stapled .app/.dmg
#
# Credentials are read from the environment (never hardcoded here):
#
#   APPLE_SIGNING_IDENTITY   keychain identity name, e.g.
#                             "Apple Distribution: Shuan Yang (85NR95A2JL)"
#                             or "Developer ID Application: ..."
#   APPLE_API_KEY            App Store Connect API key id (Key ID)
#   APPLE_API_ISSUER         App Store Connect issuer id
#   APPLE_API_KEY_PATH       path to AuthKey_<KEY_ID>.p8
#
# Optional (for CI, where the cert is not in the keychain):
#
#   APPLE_CERTIFICATE            base64-encoded .p12
#   APPLE_CERTIFICATE_PASSWORD   password for that .p12
#   KEYCHAIN_PASSWORD            password for the temporary import keychain
#
# Usage:
#   scripts/release-macos.sh direct
#   scripts/release-macos.sh appstore
#
set -euo pipefail

CHANNEL="${1:-direct}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

TEAM_ID="85NR95A2JL"
BUNDLE_ID="com.yang.keyfoundry"
APP_NAME="KeyFoundry"

log() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31merror: %s\033[0m\n' "$*" >&2; exit 1; }

[ -f .env.release ] && set -a && . ./.env.release && set +a

require_env() {
  local missing=()
  for name in "$@"; do
    [ -n "${!name:-}" ] || missing+=("$name")
  done
  [ ${#missing[@]} -eq 0 ] || die "missing environment variable(s): ${missing[*]}"
}

case "$CHANNEL" in
  direct)
    require_env APPLE_SIGNING_IDENTITY
    ;;
  appstore)
    require_env APPLE_SIGNING_IDENTITY APPLE_API_KEY APPLE_API_ISSUER APPLE_API_KEY_PATH
    ;;
  *)
    die "unknown channel '$CHANNEL' (expected: direct | appstore)"
    ;;
esac

# ---------------------------------------------------------------- certificate
# If the certificate is supplied as base64 (CI), import it into a scratch
# keychain. Otherwise assume it already lives in the login keychain.
TMP_KEYCHAIN=""
cleanup() {
  if [ -n "$TMP_KEYCHAIN" ]; then
    security delete-keychain "$TMP_KEYCHAIN" 2>/dev/null || true
  fi
}
trap cleanup EXIT

if [ -n "${APPLE_CERTIFICATE:-}" ]; then
  require_env APPLE_CERTIFICATE_PASSWORD KEYCHAIN_PASSWORD
  log "Importing certificate into a temporary keychain"
  TMP_KEYCHAIN="keyfoundry-$(uuidgen)"
  CERT_PATH="$(mktemp -t keyfoundry-cert).p12"
  printf '%s' "$APPLE_CERTIFICATE" | base64 --decode > "$CERT_PATH"
  security create-keychain -p "$KEYCHAIN_PASSWORD" "$TMP_KEYCHAIN"
  security default-keychain -s "$TMP_KEYCHAIN"
  security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$TMP_KEYCHAIN"
  security set-keychain-settings -t 3600 -u "$TMP_KEYCHAIN"
  security import "$CERT_PATH" -k "$TMP_KEYCHAIN" -P "$APPLE_CERTIFICATE_PASSWORD" -T /usr/bin/codesign
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYCHAIN_PASSWORD" "$TMP_KEYCHAIN"
  rm -f "$CERT_PATH"
  trap 'cleanup; rm -f "$CERT_PATH"' EXIT
fi

log "Available signing identities"
security find-identity -v -p codesigning

# -------------------------------------------------------------------- build
# The App Sandbox entitlement can only be granted by a provisioning profile.
# A sandboxed build signed WITHOUT a profile verifies fine but cannot launch
# ("Launchd job spawn failed"), so the two channels differ:
#
#   appstore - keeps the sandbox entitlements, needs a .provisionprofile
#   direct   - Developer ID distribution; the sandbox is not required for
#              notarisation and cannot be granted without a profile
#
# The direct channel therefore needs a sandbox-free entitlements file. Rather
# than silently editing tauri.conf.json, it looks for an explicit opt-in
# file (src-tauri/Entitlements.direct.plist) and refuses to run without one.
CONF="src-tauri/tauri.conf.json"
DIRECT_ENTITLEMENTS="src-tauri/Entitlements.direct.plist"
BASE_ENTITLEMENTS="src-tauri/Entitlements.plist"

if [ "$CHANNEL" = "direct" ]; then
  log "Building signed + notarized .app and .dmg (Developer ID)"

  if [ ! -f "$DIRECT_ENTITLEMENTS" ]; then
    cat >&2 <<EOF

error: the direct channel needs a sandbox-free entitlements file.

  The App Sandbox entitlement can only be granted by a provisioning profile.
  A build signed with it but without a profile verifies cleanly and then
  fails to launch.

  Create $DIRECT_ENTITLEMENTS from $BASE_ENTITLEMENTS by removing these keys:
      com.apple.security.app-sandbox
      com.apple.security.files.user-selected.read-write

  and point the build at it, e.g. by adding to tauri.conf.json:
      "bundle": { "macOS": { "entitlements": "./Entitlements.direct.plist" } }

  Alternatively, use the App Store channel:
      scripts/release-macos.sh appstore

EOF
    die "missing $DIRECT_ENTITLEMENTS"
  fi

  cp "$CONF" "$CONF.backup.$$"
  trap 'cp "$CONF.backup.$$" "$CONF"; rm -f "$CONF.backup.$$"; cleanup; rm -f "$CERT_PATH"' EXIT
  python3 - "$CONF" "$DIRECT_ENTITLEMENTS" <<'PY'
import json, sys
conf_path, entitlements_path = sys.argv[1], sys.argv[2]
with open(conf_path) as f:
    conf = json.load(f)
conf["bundle"]["macOS"]["entitlements"] = "./Entitlements.direct.plist"
with open(conf_path, "w") as f:
    json.dump(conf, f, indent=2, ensure_ascii=False)
PY
  npm run tauri build -- --bundles app,dmg
  cp "$CONF.backup.$$" "$CONF"
  rm -f "$CONF.backup.$$"
else
  log "Building Mac App Store .app (Apple Distribution, App Sandbox)"
  npm run tauri build -- --bundles app
fi

BUNDLE_DIR="src-tauri/target/release/bundle"
APP_PATH="$BUNDLE_DIR/macos/$APP_NAME.app"
[ -d "$APP_PATH" ] || die "expected app bundle at $APP_PATH"

# ------------------------------------------------------------------ verify
log "Verifying signature"
codesign --verify --deep --strict --verbose=2 "$APP_PATH"
codesign --display --verbose=4 "$APP_PATH" 2>&1 | grep -E "Identifier|Authority|TeamIdentifier|flags" || true

log "Verifying entitlements"
codesign --display --entitlements - "$APP_PATH" 2>/dev/null || true

# A sandboxed build without a provisioning profile signs fine but cannot
# launch. Catch that here rather than shipping a bundle that dies on first run.
log "Verifying the app launches"
if open "$APP_PATH" 2>/dev/null; then
  sleep 5
  if pgrep -f "$APP_NAME.app/Contents/MacOS" >/dev/null 2>&1; then
    echo "launch OK"
    pkill -f "$APP_NAME.app/Contents/MacOS" 2>/dev/null || true
  else
    die "the app signed and verified but exited immediately on launch"
  fi
else
  die "could not launch $APP_PATH (sandbox entitlements without a provisioning profile?)"
fi

# --------------------------------------------------------------- notarize
if [ "$CHANNEL" = "direct" ]; then
  log "Submitting to Apple notary service"
  ZIP_PATH="$(mktemp -t keyfoundry-notarize).zip"
  ditto -c -k --keepParent "$APP_PATH" "$ZIP_PATH"

  if [ -n "${APPLE_API_KEY:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ]; then
    xcrun notarytool submit "$ZIP_PATH" \
      --key "$APPLE_API_KEY_PATH" \
      --key-id "$APPLE_API_KEY" \
      --issuer "$APPLE_API_ISSUER" \
      --wait
  elif [ -n "${APPLE_ID:-}" ] && [ -n "${APPLE_PASSWORD:-}" ]; then
    xcrun notarytool submit "$ZIP_PATH" \
      --apple-id "$APPLE_ID" \
      --password "$APPLE_PASSWORD" \
      --wait
  else
    die "no notary credentials: set APPLE_API_KEY + APPLE_API_ISSUER, or APPLE_ID + APPLE_PASSWORD"
  fi

  log "Stapling the ticket"
  xcrun stapler staple "$APP_PATH"
  xcrun stapler validate "$APP_PATH"
  rm -f "$ZIP_PATH"
fi

# --------------------------------------------------------------- app store
if [ "$CHANNEL" = "appstore" ]; then
  log "Building signed .pkg"
  PKG_PATH="$ROOT/$APP_NAME.pkg"
  xcrun productbuild \
    --sign "$APPLE_SIGNING_IDENTITY" \
    --component "$APP_PATH" \
    /Applications \
    "$PKG_PATH"

  log "Validating the .pkg"
  pkgutil --check-signature "$PKG_PATH" | grep -E "Status|Identifier" || true

  log "Upload with:"
  cat <<EOF
  xcrun altool --upload-app --type macos --file "$PKG_PATH" \\
    --apiKey "$APPLE_API_KEY" --apiIssuer "$APPLE_API_ISSUER"

  Or upload Transporter.app using the same .pkg.
EOF
fi

log "Done."
