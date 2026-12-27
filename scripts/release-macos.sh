#!/usr/bin/env bash
#
# Build, sign and notarize 键坊 (KeyFoundry) for macOS.
#
# Two distribution channels are supported:
#
#   appstore  - Apple Distribution (Mac App Store) profile, packaged as .pkg
#   direct    - Developer ID Application, notarized + stapled .app/.dmg
#
# The appstore channel is implemented by scripts/build-mas.sh and this script
# delegates to it; the direct channel is handled below.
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
#   scripts/release-macos.sh appstore [--upload]
#
set -euo pipefail

CHANNEL="${1:-direct}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

TEAM_ID="85NR95A2JL"
BUNDLE_ID="com.yang.keyfoundry"
APP_NAME="键坊"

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
    # The Mac App Store channel has its own script, with its own credential
    # names (ASC_API_KEY / ASC_API_ISSUER, APPLE_ID / APPLE_APP_PASSWORD) and
    # its own signing requirements. It is handled entirely by build-mas.sh,
    # so hand over to it right away instead of duplicating that logic here.
    #
    #   - the .app must be signed with "Apple Distribution" and carry the
    #     Mac App Store Connect provisioning profile (the sandbox entitlement
    #     cannot be granted without one);
    #   - the .pkg must be signed with "3rd Party Mac Developer Installer",
    #     not with the app certificate.
    #
    # "$@" keeps a trailing --upload flag working.
    log "Delegating to scripts/build-mas.sh"
    shift
    exec "$ROOT/scripts/build-mas.sh" "$@"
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
  trap 'cleanup; rm -f "${CERT_PATH:-}"' EXIT
fi

log "Available signing identities"
security find-identity -v -p codesigning

# -------------------------------------------------------------------- build
# These entitlements can only be granted by a provisioning profile:
#
#   com.apple.security.app-sandbox
#   com.apple.security.files.user-selected.read-write
#   com.apple.application-identifier
#   com.apple.developer.team-identifier
#
# A build signed with any of them but WITHOUT a profile verifies fine and
# then cannot launch ("Launchd job spawn failed"), so the two channels differ:
#
#   appstore - keeps the sandbox entitlements, needs a .provisionprofile
#   direct   - Developer ID distribution; none of those entitlements can be
#              granted without a profile, and none are needed for
#              notarisation
#
# The direct channel therefore needs an entitlement-free entitlements file.
# Rather than silently editing tauri.conf.json, it looks for an explicit
# opt-in file (src-tauri/Entitlements.direct.plist) and refuses to run
# without one.
CONF="src-tauri/tauri.conf.json"
DIRECT_ENTITLEMENTS="src-tauri/Entitlements.direct.plist"
BASE_ENTITLEMENTS="src-tauri/Entitlements.plist"

if [ "$CHANNEL" = "direct" ]; then
  log "Building signed + notarized .app and .dmg (Developer ID)"

  if [ ! -f "$DIRECT_ENTITLEMENTS" ]; then
    cat >&2 <<EOF

error: the direct channel needs an entitlement-free entitlements file.

  These entitlements can only be granted by a provisioning profile. A build
  signed with any of them but without a profile verifies cleanly and then
  fails to launch with "Launchd job spawn failed":

      com.apple.security.app-sandbox
      com.apple.security.files.user-selected.read-write
      com.apple.application-identifier
      com.apple.developer.team-identifier

  Create $DIRECT_ENTITLEMENTS as an empty <dict/> and point the build at it,
  e.g. by adding to tauri.conf.json:
      "bundle": { "macOS": { "entitlements": "./Entitlements.direct.plist" } }

  Alternatively, use the App Store channel:
      scripts/build-mas.sh

EOF
    die "missing $DIRECT_ENTITLEMENTS"
  fi

  cp "$CONF" "$CONF.backup.$$"
  # Restore the config on exit, but only if the backup still exists: the
  # normal path removes it right after the build, and a second `cp` of a
  # missing file would abort the script under `set -e`.
  trap '[ -f "$CONF.backup.$$" ] && cp "$CONF.backup.$$" "$CONF"; rm -f "$CONF.backup.$$"; cleanup; rm -f "${CERT_PATH:-}"' EXIT
  python3 - "$CONF" "$DIRECT_ENTITLEMENTS" <<'PY'
import json, sys
conf_path, entitlements_path = sys.argv[1], sys.argv[2]
with open(conf_path) as f:
    conf = json.load(f)
conf["bundle"]["macOS"]["entitlements"] = "./Entitlements.direct.plist"
with open(conf_path, "w") as f:
    json.dump(conf, f, indent=2, ensure_ascii=False)
PY
  # Universal binary: one DMG serves both Apple Silicon and Intel Macs.
  npm run tauri build -- --target universal-apple-darwin --bundles app,dmg
  cp "$CONF.backup.$$" "$CONF"
  rm -f "$CONF.backup.$$"
fi

BUNDLE_DIR="src-tauri/target/universal-apple-darwin/release/bundle"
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
#
# Note: this check only makes sense for the direct channel. An App Store
# build is sandboxed, and a sandboxed app needs a container that only exists
# once the app has been installed from the App Store - launching it from the
# build directory always fails with "Launchd job spawn failed".
log "Verifying the app launches"
LAUNCH_OUT="$(open "$APP_PATH" 2>&1)" || die "could not launch $APP_PATH: $LAUNCH_OUT"
sleep 5
if pgrep -f "$APP_NAME.app/Contents/MacOS" >/dev/null 2>&1; then
  echo "launch OK"
  pkill -f "$APP_NAME.app/Contents/MacOS" 2>/dev/null || true
else
  die "the app signed and verified but exited immediately on launch"
fi

# --------------------------------------------------------------- notarize
if [ "$CHANNEL" = "direct" ]; then
  log "Submitting to Apple notary service"
  ZIP_PATH="$(mktemp -t keyfoundry-notarize).zip"
  ditto -c -k --keepParent "$APP_PATH" "$ZIP_PATH"

  # Build the auth arguments once, reused for every submission below.
  # No secret ever appears in this script's argv. In preference order:
  #
  #   1. API key            APPLE_API_KEY + APPLE_API_ISSUER (+ .p8 path)
  #   2. Keychain profile   NOTARY_PROFILE, provisioned ONCE interactively:
  #                           xcrun notarytool store-credentials keyfoundry \
  #                             --apple-id you@example.com --team-id 85NR95A2JL
  #                         (notarytool prompts for the app-specific password;
  #                          nothing touches argv or shell history)
  #   3. Env fallback       APPLE_ID + APPLE_PASSWORD — convenience for a
  #      single-user machine. store-credentials necessarily takes the
  #      password in argv (Apple's documented automation path; notarytool
  #      has no stdin/file input). Revocable app-specific password, one
  #      brief exposure per run. Avoid on shared/CI machines: use 1 or 2.
  NOTARY_PROFILE="${NOTARY_PROFILE:-}"
  if [ -n "${APPLE_API_KEY:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ]; then
    NOTARY_AUTH=(--key "$APPLE_API_KEY_PATH" --key-id "$APPLE_API_KEY" --issuer "$APPLE_API_ISSUER")
  elif [ -n "$NOTARY_PROFILE" ]; then
    NOTARY_AUTH=(--keychain-profile "$NOTARY_PROFILE")
  elif [ -n "${APPLE_ID:-}" ] && [ -n "${APPLE_PASSWORD:-}" ]; then
    NOTARY_PROFILE="keyfoundry-notary-$$"
    xcrun notarytool store-credentials "$NOTARY_PROFILE" \
      --apple-id "$APPLE_ID" \
      --password "$APPLE_PASSWORD" \
      --team-id "$TEAM_ID" >/dev/null
    trap 'xcrun notarytool delete-credentials "$NOTARY_PROFILE" >/dev/null 2>&1 || true; cp "$CONF.backup.$$" "$CONF" 2>/dev/null || true; rm -f "$CONF.backup.$$"; cleanup; rm -f "${CERT_PATH:-}"' EXIT
    NOTARY_AUTH=(--keychain-profile "$NOTARY_PROFILE")
  else
    die "no notary credentials: set APPLE_API_KEY + APPLE_API_ISSUER, or NOTARY_PROFILE, or APPLE_ID + APPLE_PASSWORD"
  fi

  xcrun notarytool submit "$ZIP_PATH" "${NOTARY_AUTH[@]}" --wait

  log "Stapling the ticket"
  xcrun stapler staple "$APP_PATH"
  xcrun stapler validate "$APP_PATH"

  # The .dmg needs its OWN notarization submission: the ticket above covers
  # the .app's hash only, and Gatekeeper checks the container the user
  # actually downloads. Stapling an unsubmitted dmg fails with
  # "Record not found". notarytool accepts .dmg directly.
  for DMG in "$BUNDLE_DIR"/dmg/*.dmg; do
    [ -f "$DMG" ] || continue
    xcrun notarytool submit "$DMG" "${NOTARY_AUTH[@]}" --wait
    xcrun stapler staple "$DMG"
    xcrun stapler validate "$DMG"
  done
  rm -f "$ZIP_PATH"
fi

log "Done."
