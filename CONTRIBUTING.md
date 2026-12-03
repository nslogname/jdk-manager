# Contributing to JDK Manager

Thank you for your interest in contributing!

## Prerequisites

- **Node.js 20+** and **pnpm**
- **Rust** toolchain (`cargo`, `clippy`)

## Local Verification

Before opening a Pull Request, please make sure all checks pass:

```bash
pnpm test
pnpm build
cargo build --release --manifest-path src-tauri/Cargo.toml -p jdkm-shim
cargo test --manifest-path src-tauri/Cargo.toml --workspace
cargo clippy --manifest-path src-tauri/Cargo.toml --workspace --all-targets
```

## Commit Style

Please follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`).
