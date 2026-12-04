<div align="center">

# JDK Manager (`jdkm`)

**轻量级桌面端 JDK 版本管理器，内置原生 Rust Shim — 基于 Tauri v2、Rust 与 React 构建。**

[![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-007AFF?style=flat-square&logo=apple)](https://github.com/nslogname/jdk-manager/releases)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-FFC131?style=flat-square&logo=tauri&logoColor=black)](https://v2.tauri.app)
[![Rust](https://img.shields.io/badge/Rust-Shim%20%2B%20Core-000000?style=flat-square&logo=rust)](https://www.rust-lang.org)
[![CI](https://github.com/nslogname/jdk-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/nslogname/jdk-manager/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[English](README.md) | **简体中文**

</div>

---

## 项目简介

**JDK Manager** 是一款清爽轻量的桌面端 JDK 多版本管理工具，帮助你一键下载、安装、卸载和切换多个发行版 JDK，并支持全局默认版本与基于 `.jdkrc` 的项目级自动切换。

无需手改 `.zshrc` 中的 `JAVA_HOME` 或依赖缓慢的 shell 钩子：JDK Manager 在 `~/.jdkm/bin/` 安装极轻量的原生 Rust Shim（`jdkm-shim`），当终端执行 `java`、`javac`、`jar`、`jshell` 等命令时，自动按当前目录的 `.jdkrc` 或全局默认配置毫秒级路由到对应 JDK。

---

## 核心特性

- **多发行版 JDK 一键下载（基于 Foojay Disco API）**：内置 6 大主流发行源：
  - Eclipse Temurin / OpenJDK
  - Amazon Corretto
  - Azul Zulu
  - BellSoft Liberica
  - IBM Semeru
  - Microsoft Build of OpenJDK
- **原生 Rust Shim（`jdkm-shim`）**：毫秒级无感转发 JDK 工具链调用，几乎零启动开销。
- **项目级 `.jdkrc` 自动绑定**：在界面中管理常用项目目录并绑定指定 JDK，切入项目目录即可自动生效。
- **流式下载与校验**：实时进度条、支持暂停/取消下载以及 SHA-256 完整性校验。
- **系统托盘快捷切换**：支持从菜单栏托盘快速切换全局 JDK，并可配置关闭窗口时退至托盘。
- **自定义安装目录**：支持灵活指定 JDK 存放路径。
- **中英双语 & 明暗主题**：内置简体中文与英文切换，支持浅色 / 深色主题。

---

## 工作原理

```mermaid
flowchart LR
    UI["React 19 + TypeScript 界面<br/>(Tauri v2 WebView)"] -->|IPC invoke| CORE["Rust 核心 (src-tauri)<br/>Foojay API · 下载器 · 配置 · 托盘"]
    CORE -->|写入配置与 .jdkrc| STORE["~/.jdkm/<br/>versions/ · global · config.json"]
    CLI["终端执行: java / javac / ..."] --> SHIM["~/.jdkm/bin/jdkm-shim<br/>(原生 Rust 二进制)"]
    SHIM -->|1. 向上查找 .jdkrc<br/>2. 回退至全局版本| STORE
    SHIM -->|exec| BIN["目标 JDK bin/"]
```

---

## 安装与使用

### 方式一：通过 Homebrew Cask 一键安装（推荐）

```bash
brew install --cask --no-quarantine nslogname/tap/jdk-manager
```

后续升级只需执行 `brew upgrade --cask jdk-manager`。

### 方式二：从 GitHub Releases 下载安装包

1. 前往 [**GitHub Releases**](https://github.com/nslogname/jdk-manager/releases/latest) 下载对应架构的 `.dmg`（Apple Silicon 选 `aarch64`，Intel 选 `x64`）。
2. 将 **JDK Manager.app** 拖入 `/Applications`。
3. 首次打开后，在「设置」页一键安装 Shim，并将 `~/.jdkm/bin` 加入你的 Shell `PATH`：
   ```bash
   export PATH="$HOME/.jdkm/bin:$PATH"
   ```

### 方式三：源码构建

前置依赖：**Node.js 20+**、**pnpm**、**Rust (`cargo`)**。

```bash
git clone https://github.com/nslogname/jdk-manager.git
cd jdk-manager

pnpm install

# 先构建 Rust shim（Tauri 打包资源依赖此产物）
cargo build --release --manifest-path src-tauri/Cargo.toml -p jdkm-shim

# 开发模式启动
pnpm tauri-dev

# 构建发布版安装包
pnpm tauri-build
```

---

## 开发与验证

```bash
# 运行前端单元测试（Vitest）
pnpm test

# TypeScript 类型检查与前端构建
pnpm build

# Rust 工作区测试与 Clippy 检查
cargo build --release --manifest-path src-tauri/Cargo.toml -p jdkm-shim
cargo test --manifest-path src-tauri/Cargo.toml --workspace
cargo clippy --manifest-path src-tauri/Cargo.toml --workspace --all-targets
```

协作规范详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 致谢与声明

**JDK Manager** 的产品交互思路、基于原生 Shim 的无感版本调度架构以及桌面端使用体验，深度借鉴了 [**`1111mp`**](https://github.com/1111mp) 创作的优秀开源项目 [**NVM-Desktop**](https://github.com/1111mp/nvm-desktop)。

衷心感谢 **NVM-Desktop** 作者及所有社区贡献者，为我们展示了桌面端运行时版本管理器的优雅范式，也启发了本项目的诞生。

JDK 发行版元数据由 [Foojay Disco API](https://github.com/foojayio/discoapi) 提供支持。

---

## 开源协议

基于 [MIT License](LICENSE) 开源。
