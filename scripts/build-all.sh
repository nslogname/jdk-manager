#!/usr/bin/env bash
# Build DMG for both Apple Silicon (aarch64) and Intel (x86_64).
#
# Why the shim copy step?
#   tauri.conf.json bundles "target/release/jdkm-shim" as a resource.
#   Cross-compilation puts the Intel shim at
#   "target/x86_64-apple-darwin/release/jdkm-shim" instead, so we
#   must copy it before Tauri bundles the Intel DMG.
set -euo pipefail

# Always run from the project root regardless of where the script is invoked
cd "$(dirname "$0")/.."

# Ensure cargo and pnpm are available in non-login shells
export PATH="$HOME/.cargo/bin:$PATH"

ARM_TARGET="aarch64-apple-darwin"
X86_TARGET="x86_64-apple-darwin"
SHIM_DST="src-tauri/target/release/jdkm-shim"

# ── 1. Build frontend once ──────────────────────────────────────────────────
echo "▶ Building frontend…"
pnpm build

# ── 2. Apple Silicon DMG ────────────────────────────────────────────────────
echo ""
echo "▶ [1/2] Building Apple Silicon (${ARM_TARGET})…"
pnpm tauri build --target "${ARM_TARGET}"
echo "✓ Apple Silicon DMG ready."

# ── 3. Intel DMG ────────────────────────────────────────────────────────────
echo ""
echo "▶ [2/2] Building Intel (${X86_TARGET})…"

# Build the Intel shim first so it exists before Tauri bundles
cargo build --release --target "${X86_TARGET}" \
  --manifest-path src-tauri/Cargo.toml \
  -p jdkm-shim

# Overwrite the resource-path shim with the Intel binary
mkdir -p "$(dirname "${SHIM_DST}")"
cp "src-tauri/target/${X86_TARGET}/release/jdkm-shim" "${SHIM_DST}"

pnpm tauri build --target "${X86_TARGET}"
echo "✓ Intel DMG ready."

# ── 4. Summary ──────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════════"
echo "  ✓ Build complete"
echo ""
echo "  Apple Silicon:"
echo "    src-tauri/target/${ARM_TARGET}/release/bundle/dmg/"
echo ""
echo "  Intel:"
echo "    src-tauri/target/${X86_TARGET}/release/bundle/dmg/"
echo "════════════════════════════════════════════"
