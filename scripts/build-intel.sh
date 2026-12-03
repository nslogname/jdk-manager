#!/usr/bin/env bash
# Build Intel (x86_64) DMG
# tauri.conf.json hardcodes "target/release/jdkm-shim" as the shim resource path.
# Cross-compilation puts it in "target/x86_64-apple-darwin/release/jdkm-shim",
# so we build the shim first, copy it to the expected location, then bundle.
set -euo pipefail

cd "$(dirname "$0")/.."

export PATH="$HOME/.cargo/bin:$PATH"

TARGET="x86_64-apple-darwin"
SHIM_SRC="src-tauri/target/${TARGET}/release/jdkm-shim"
SHIM_DST="src-tauri/target/release/jdkm-shim"

echo "▶ Building shim for ${TARGET}…"
cargo build --release --target "${TARGET}" \
  --manifest-path src-tauri/Cargo.toml \
  -p jdkm-shim

echo "▶ Copying Intel shim to resource path…"
mkdir -p "$(dirname "${SHIM_DST}")"
cp "${SHIM_SRC}" "${SHIM_DST}"

echo "▶ Building Tauri app and DMG for ${TARGET}…"
pnpm tauri build --target "${TARGET}"

echo "✓ Done. DMG is in src-tauri/target/${TARGET}/release/bundle/dmg/"
