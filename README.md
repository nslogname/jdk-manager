<div align="center">

# JDK Manager (`jdkm`)

**A lightweight desktop JDK version manager with a native Rust shim — built with Tauri v2, Rust, and React.**

[![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-007AFF?style=flat-square&logo=apple)](https://github.com/nslogname/jdk-manager/releases)
[![Windows](https://img.shields.io/badge/Windows-x64%20%26%20ARM64-0078D4?style=flat-square&logo=windows)](https://github.com/nslogname/jdk-manager/releases)
[![Linux](https://img.shields.io/badge/Linux-x64%20%26%20ARM64-FCC624?style=flat-square&logo=linux&logoColor=black)](https://github.com/nslogname/jdk-manager/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black)](https://v2.tauri.app)
[![Rust](https://img.shields.io/badge/Rust-Shim%20%2B%20Core-000000?style=flat-square&logo=rust)](https://www.rust-lang.org)
[![CI](https://github.com/nslogname/jdk-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/nslogname/jdk-manager/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

**English** | [简体中文](README.zh-CN.md)

</div>

---

## Overview

**JDK Manager** is a clean, lightweight desktop application for downloading, installing, and switching between multiple JDK versions effortlessly — both globally and per project via `.jdkrc`.

Instead of fragile shell hooks or manually editing `JAVA_HOME` in `.zshrc`, JDK Manager installs a tiny, zero-overhead native Rust shim (`jdkm-shim`) in `~/.jdkm/bin/` that automatically resolves the right `java`, `javac`, `jar`, `jshell`, and other JDK tools in milliseconds based on your current project's `.jdkrc` or global default.

---

## Features

- **Multi-Distribution JDK Catalog (via Foojay Disco API)** — Browse and one-click install JDKs from:
  - Eclipse Temurin / OpenJDK
  - Amazon Corretto
  - Azul Zulu
  - BellSoft Liberica
  - IBM Semeru
  - Microsoft Build of OpenJDK
- **Fast Native Rust Shim (`jdkm-shim`)** — Intercepts JDK CLI invocations and dispatches directly to the active JDK binary with negligible startup overhead.
- **Per-Project `.jdkrc` Binding** — Pin specific JDK versions to individual project directories from the UI; entering a project folder automatically uses its configured JDK.
- **Pause / Cancel & Checksum Verification** — Streaming downloads with live progress bars, pause/stop control, and SHA-256 verification.
- **System Tray Quick Switcher** — Switch global JDK versions directly from the menu bar tray icon and configure close-to-tray behavior.
- **Custom Install Directory** — Choose where downloaded JDK archives are extracted and stored.
- **Update Check** — Checks GitHub for a newer release on startup (and on demand in Settings) and links to the download page.
- **Bilingual UI & Theme Support** — Built-in Simplified Chinese & English localization, plus Light / Dark themes.

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/en/versions.png" alt="Browse and install JDK versions" /><br/><sub>Browse &amp; install JDKs by distribution</sub></td>
    <td align="center"><img src="docs/screenshots/en/installed.png" alt="Installed JDKs with the global version marked" /><br/><sub>Installed JDKs and the global default</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/en/projects.png" alt="Per-project JDK binding via .jdkrc" /><br/><sub>Per-project JDK binding (<code>.jdkrc</code>)</sub></td>
    <td align="center"><img src="docs/screenshots/en/settings.png" alt="Settings panel" /><br/><sub>Shim status, install directory &amp; close behavior</sub></td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + TypeScript UI<br/>(Tauri v2 WebView)"] -->|IPC invoke| CORE["Rust Core (src-tauri)<br/>Foojay API · Downloader · Store · Tray"]
    CORE -->|Writes config & .jdkrc| STORE["~/.jdkm/<br/>versions/ · global · config.json"]
    CLI["Terminal: java / javac / ..."] --> SHIM["~/.jdkm/bin/jdkm-shim<br/>(Native Rust Binary)"]
    SHIM -->|1. Walk up for .jdkrc<br/>2. Fallback to global| STORE
    SHIM -->|exec| BIN["Active JDK bin/"]
```

---

## Installation

### Option 1: Install via Homebrew Cask (macOS, Recommended)

```bash
brew install --cask --no-quarantine nslogname/tap/jdk-manager
```

Upgrade later with `brew upgrade --cask jdk-manager`.

### Option 2: Download from GitHub Releases

Download the package for your platform from [**GitHub Releases**](https://github.com/nslogname/jdk-manager/releases/latest):

| Platform | File |
|---|---|
| macOS (Apple Silicon / Intel) | `JDK-Manager-<ver>-macos-aarch64.dmg` / `-macos-x64.dmg` |
| Windows (x64 / ARM64) | `JDK-Manager-<ver>-windows-x64-setup.exe` / `-windows-arm64-setup.exe` |
| Linux Debian / Ubuntu (x64 / ARM64) | `JDK-Manager-<ver>-linux-amd64.deb` / `-linux-arm64.deb` |
| Linux other distros (x64 / ARM64) | `JDK-Manager-<ver>-linux-x86_64.AppImage` / `-linux-aarch64.AppImage` |

- **macOS**: open the `.dmg` and drag **JDK Manager.app** into `/Applications`.
- **Windows**: run the setup `.exe`. The installer is not code-signed yet, so SmartScreen may warn — choose *More info → Run anyway*.
- **Linux**: `sudo apt install ./JDK-Manager-<ver>-linux-amd64.deb`, or `chmod +x` the `.AppImage` and run it.

Then click **Install shim** in the app. It also puts `~/.jdkm/bin` on your `PATH` automatically (Windows: user `Path`; zsh: `~/.zshrc`; bash: `~/.bash_profile` on macOS, `~/.bashrc` on Linux) — open a new terminal afterwards. For other shells, or if that fails, set it up manually:

- **macOS / Linux** — add to your shell profile:
  ```bash
  export PATH="$HOME/.jdkm/bin:$PATH"
  ```
- **Windows** — run once in PowerShell, then restart your terminal:
  ```powershell
  [Environment]::SetEnvironmentVariable("Path", "$env:USERPROFILE\.jdkm\bin;" + [Environment]::GetEnvironmentVariable("Path", "User"), "User")
  ```

> **Windows tray:** left-click the tray icon to open the window, right-click for the menu. Windows 11 may hide new tray icons under the `^` overflow — drag it onto the taskbar to keep it visible.
>
> **Linux tray:** GNOME hides tray icons unless an AppIndicator extension is installed. If the window was closed to the tray, launching JDK Manager again brings it back.

### Option 3: Build from Source

Prerequisites: **Node.js 20+**, **pnpm**, and **Rust** (`cargo`). On Debian / Ubuntu also install the Tauri system libraries:

```bash
sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev libssl-dev
```

```bash
git clone https://github.com/nslogname/jdk-manager.git
cd jdk-manager

pnpm install

# Build the Rust shim binary first (required as a Tauri bundle resource)
cargo build --release --manifest-path src-tauri/Cargo.toml -p jdkm-shim

# Run in development mode
pnpm tauri-dev

# Build the installer for the current platform
pnpm tauri-build
```

---

## Development & Verification

```bash
# Frontend unit tests (Vitest)
pnpm test

# TypeScript typecheck & Vite build
pnpm build

# Rust workspace tests & lints
cargo build --release --manifest-path src-tauri/Cargo.toml -p jdkm-shim
cargo test --manifest-path src-tauri/Cargo.toml --workspace
cargo clippy --manifest-path src-tauri/Cargo.toml --workspace --all-targets
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## Acknowledgements & Credits

The design philosophy, shim-based version dispatch architecture, and desktop UX of **JDK Manager** are heavily inspired by [**NVM-Desktop**](https://github.com/1111mp/nvm-desktop) by [**`1111mp`**](https://github.com/1111mp).

Sincere thanks to the author and contributors of **NVM-Desktop** for pioneering such an elegant, frictionless desktop version manager experience for Node.js, which inspired bringing the same clean shim-driven workflow to the Java / JDK ecosystem.

JDK version metadata is powered by the [Foojay Disco API](https://github.com/foojayio/discoapi).

Thanks to the [**LINUX DO**](https://linux.do) community for the feedback, suggestions, and support.

---

## License

Released under the [MIT License](LICENSE).
