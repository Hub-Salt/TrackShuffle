#!/bin/zsh
set -euo pipefail

TOOL_ROOT="${HOME}/Library/Application Support/MP3TrackShuffleTools"
export PATH="${TOOL_ROOT}/node/bin:${TOOL_ROOT}/cargo/bin:${PATH}"
export CARGO_HOME="${TOOL_ROOT}/cargo"
export RUSTUP_HOME="${TOOL_ROOT}/rustup"

cd "$(dirname "$0")"
npm run build -- --target universal-apple-darwin --bundles app

APP_VERSION="$("${TOOL_ROOT}/node/bin/node" -p "require('./src-tauri/tauri.conf.json').version")"
BUNDLE_DIR="src-tauri/target/universal-apple-darwin/release/bundle"
APP_PATH="${BUNDLE_DIR}/macos/TrackShuffle.app"
DMG_DIR="${BUNDLE_DIR}/dmg"
DMG_PATH="${DMG_DIR}/TrackShuffle_${APP_VERSION}_universal.dmg"
TEMP_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/trackshuffle-dmg.XXXXXX")"
trap 'rm -rf "$TEMP_ROOT"' EXIT

STAGE_DIR="${TEMP_ROOT}/stage"
mkdir -p "$STAGE_DIR" "$DMG_DIR"
ditto "$APP_PATH" "${STAGE_DIR}/TrackShuffle.app"
ln -s /Applications "${STAGE_DIR}/Applications"

RAW_DMG="${TEMP_ROOT}/TrackShuffle-raw.dmg"
hdiutil makehybrid -default-volume-name "TrackShuffle" -hfs -o "$RAW_DMG" "$STAGE_DIR"
rm -f "$DMG_PATH"
hdiutil convert "$RAW_DMG" -format UDZO -imagekey zlib-level=9 -o "$DMG_PATH"
hdiutil verify "$DMG_PATH"
