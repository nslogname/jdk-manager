use anyhow::Result;
use std::path::Path;

const SHIM_NAMES: &[&str] = &["java", "javac", "jar", "javadoc", "jshell"];

pub fn install_shim(jdkm_dir: &Path, shim_src: &Path) -> Result<()> {
    let bin_dir = jdkm_dir.join("bin");
    std::fs::create_dir_all(&bin_dir)?;
    for name in SHIM_NAMES {
        let dest = bin_dir.join(shim_file_name(name));
        std::fs::copy(shim_src, &dest)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(&dest, std::fs::Permissions::from_mode(0o755))?;
        }
    }
    Ok(())
}

/// Returns true if the shim binary files have been copied into ~/.jdkm/bin/
pub fn is_shim_installed(jdkm_dir: &Path) -> bool {
    jdkm_dir.join("bin").join(shim_file_name("java")).exists()
}

/// Shim file name for a command: "java" on Unix, "java.exe" on Windows.
fn shim_file_name(name: &str) -> String {
    format!("{name}{}", std::env::consts::EXE_SUFFIX)
}

pub fn is_bin_in_path(jdkm_dir: &Path) -> bool {
    let bin_dir = jdkm_dir.join("bin");

    // 1. Check the process PATH (works when launched from a terminal).
    if let Some(path) = std::env::var_os("PATH") {
        if path_list_contains(&path, &bin_dir) {
            return true;
        }
    }

    is_bin_in_persisted_path(&bin_dir)
}

/// True if `list` (a PATH-style string) contains `dir`.
/// Ignores trailing separators; case-insensitive on Windows.
fn path_list_contains(list: &std::ffi::OsStr, dir: &Path) -> bool {
    let normalize = |p: &Path| {
        let s = p.to_string_lossy();
        let s = s.trim_end_matches(['/', '\\']);
        if cfg!(windows) {
            s.to_lowercase()
        } else {
            s.to_string()
        }
    };
    let target = normalize(dir);
    std::env::split_paths(list).any(|p| normalize(&p) == target)
}

/// Windows: a GUI app's PATH is fixed at launch, so read the persisted user PATH
/// (HKCU\Environment) to detect changes made after the app started.
#[cfg(windows)]
fn is_bin_in_persisted_path(bin_dir: &Path) -> bool {
    let Some((_, value)) = read_user_path() else {
        return false;
    };
    let home = dirs::home_dir().unwrap_or_default();
    let expanded = value.replace("%USERPROFILE%", &home.to_string_lossy());
    path_list_contains(std::ffi::OsStr::new(&expanded), bin_dir)
}

/// CREATE_NO_WINDOW: don't flash a console window from the GUI process.
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Raw (unexpanded) user PATH from HKCU\Environment with its registry type.
#[cfg(windows)]
fn read_user_path() -> Option<(&'static str, String)> {
    use std::os::windows::process::CommandExt;
    let output = std::process::Command::new("reg")
        .args(["query", r"HKCU\Environment", "/v", "Path"])
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .output()
        .ok()?;
    parse_reg_path_value(&String::from_utf8_lossy(&output.stdout))
}

/// Parses `reg query` output; line format: "    Path    REG_EXPAND_SZ    C:\a;%USERPROFILE%\b".
#[cfg(any(windows, test))]
fn parse_reg_path_value(stdout: &str) -> Option<(&'static str, String)> {
    stdout.lines().find_map(|line| {
        ["REG_EXPAND_SZ", "REG_SZ"].into_iter().find_map(|kind| {
            line.split_once(kind)
                .map(|(_, v)| (kind, v.trim().to_string()))
        })
    })
}

#[cfg(any(windows, test))]
fn prepend_path_entry(entry: &str, path: &str) -> String {
    if path.trim().is_empty() {
        entry.to_string()
    } else {
        format!("{entry};{path}")
    }
}

/// Puts `<jdkm_dir>/bin` on PATH for future terminals, unless it already is.
pub fn add_bin_to_path(jdkm_dir: &Path) -> Result<()> {
    if is_bin_in_path(jdkm_dir) {
        return Ok(());
    }
    persist_bin_in_path(jdkm_dir)
}

/// Windows: prepend the bin dir to the user PATH (keeping the value's registry type so
/// `%VAR%` entries stay unexpanded), then notify running apps such as Explorer.
#[cfg(windows)]
fn persist_bin_in_path(jdkm_dir: &Path) -> Result<()> {
    use std::os::windows::process::CommandExt;
    let (kind, old) = read_user_path().unwrap_or(("REG_EXPAND_SZ", String::new()));
    let new = prepend_path_entry(&jdkm_dir.join("bin").to_string_lossy(), &old);
    let status = std::process::Command::new("reg")
        .args([
            "add",
            r"HKCU\Environment",
            "/v",
            "Path",
            "/t",
            kind,
            "/d",
            &new,
            "/f",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status()?;
    anyhow::ensure!(status.success(), "reg add failed ({status})");
    broadcast_environment_change();
    Ok(())
}

/// Sends WM_SETTINGCHANGE("Environment") so newly started terminals see the new PATH.
#[cfg(windows)]
fn broadcast_environment_change() {
    #[link(name = "user32")]
    extern "system" {
        fn SendMessageTimeoutW(
            hwnd: isize,
            msg: u32,
            wparam: usize,
            lparam: isize,
            flags: u32,
            timeout_ms: u32,
            result: *mut usize,
        ) -> isize;
    }
    const HWND_BROADCAST: isize = 0xffff;
    const WM_SETTINGCHANGE: u32 = 0x001A;
    const SMTO_ABORTIFHUNG: u32 = 0x0002;
    const TIMEOUT_MS: u32 = 1000;
    let param: Vec<u16> = "Environment".encode_utf16().chain(Some(0)).collect();
    let mut result = 0usize;
    // SAFETY: `param` is a NUL-terminated UTF-16 string that outlives the call and
    // `result` is a valid out pointer; the call does not retain either.
    unsafe {
        SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            0,
            param.as_ptr() as isize,
            SMTO_ABORTIFHUNG,
            TIMEOUT_MS,
            &mut result,
        );
    }
}

/// Unix: append the export line to the login shell's rc file. Shells other than
/// zsh / bash are left alone; the UI keeps showing the manual command for them.
#[cfg(unix)]
fn persist_bin_in_path(jdkm_dir: &Path) -> Result<()> {
    use anyhow::Context;
    use std::io::Write;
    let shell = std::env::var("SHELL").unwrap_or_default();
    let Some(profile) = profile_for_shell(&shell, cfg!(target_os = "macos")) else {
        return Ok(());
    };
    let path = dirs::home_dir()
        .context("home directory not found")?
        .join(profile);
    let content = match std::fs::read_to_string(&path) {
        Ok(c) => c,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(e).with_context(|| format!("read {}", path.display())),
    };
    let addition = profile_addition(&content, &path_export_line(jdkm_dir));
    std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .and_then(|mut f| f.write_all(addition.as_bytes()))
        .with_context(|| format!("write {}", path.display()))
}

/// rc file (relative to $HOME) read by new terminals of `shell`. macOS terminals
/// start bash as a login shell (.bash_profile); Linux ones as non-login (.bashrc).
#[cfg(any(unix, test))]
fn profile_for_shell(shell: &str, macos: bool) -> Option<&'static str> {
    match Path::new(shell).file_name()?.to_str()? {
        "zsh" => Some(".zshrc"),
        "bash" if macos => Some(".bash_profile"),
        "bash" => Some(".bashrc"),
        _ => None,
    }
}

#[cfg(any(unix, test))]
fn profile_addition(content: &str, line: &str) -> String {
    let sep = if content.is_empty() || content.ends_with('\n') {
        ""
    } else {
        "\n"
    };
    format!("{sep}\n# Added by JDK Manager\n{line}\n")
}

#[cfg(unix)]
fn is_bin_in_persisted_path(bin_dir: &Path) -> bool {
    let bin_str = bin_dir.to_string_lossy().into_owned();

    // 2. GUI apps on macOS don't inherit shell rc files.
    //    Use an interactive login shell so both .zprofile and .zshrc are sourced.
    //    Pass stdin as null to prevent any interactive prompts from blocking.
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".to_string());
    if let Ok(output) = std::process::Command::new(&shell)
        .args(["-i", "-l", "-c", "echo $PATH"])
        .stdin(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .output()
    {
        if let Ok(path_str) = std::str::from_utf8(&output.stdout) {
            if path_str.trim().split(':').any(|p| p == bin_str) {
                return true;
            }
        }
    }

    // 3. Fallback: scan common shell config files for any line that references
    //    the bin directory, handling $HOME / ~ expansions.
    if let Some(home) = dirs::home_dir() {
        let home_str = home.to_string_lossy();
        // Patterns that could represent this bin dir in a config file
        let patterns: &[&str] = &[
            bin_str.as_str(),
            "/.jdkm/bin",
            "$HOME/.jdkm/bin",
            "$JDKM_DIR/bin",
            "~/.jdkm/bin",
        ];
        for config in &[".zshrc", ".zprofile", ".bash_profile", ".bashrc", ".profile"] {
            if let Ok(content) = std::fs::read_to_string(home.join(config)) {
                for line in content.lines() {
                    let trimmed = line.trim();
                    if trimmed.starts_with('#') {
                        continue;
                    }
                    // Expand $HOME so we can match absolute paths written with variables
                    let expanded = trimmed
                        .replace("$HOME", &home_str)
                        .replace('~', &home_str);
                    if patterns.iter().any(|pat| expanded.contains(pat)) {
                        return true;
                    }
                }
            }
        }
    }

    false
}

/// Command that puts `<jdkm_dir>/bin` on PATH: a shell-profile line on Unix,
/// a one-off PowerShell command persisting the user PATH on Windows.
pub fn path_export_line(jdkm_dir: &Path) -> String {
    if cfg!(windows) {
        let bin = jdkm_dir.join("bin");
        format!(
            r#"[Environment]::SetEnvironmentVariable("Path", "{};" + [Environment]::GetEnvironmentVariable("Path", "User"), "User")"#,
            bin.to_string_lossy()
        )
    } else {
        format!(
            r#"export PATH="{}/bin:$PATH""#,
            jdkm_dir.to_string_lossy()
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn install_shim_creates_executables() {
        let dir = TempDir::new().unwrap();
        let fake_shim = dir.path().join("fake-shim");
        std::fs::write(&fake_shim, b"#!/bin/sh\necho shim").unwrap();
        install_shim(dir.path(), &fake_shim).unwrap();
        for name in SHIM_NAMES {
            assert!(
                dir.path().join("bin").join(shim_file_name(name)).exists(),
                "{name} should exist"
            );
        }
    }

    #[test]
    fn path_list_contains_handles_separators_and_trailing_slash() {
        let dir = Path::new("/home/u/.jdkm/bin");
        let list = std::env::join_paths(["/usr/bin", "/home/u/.jdkm/bin/"]).unwrap();
        assert!(path_list_contains(&list, dir));
        let list = std::env::join_paths(["/usr/bin", "/home/u/.jdkm"]).unwrap();
        assert!(!path_list_contains(&list, dir));
    }

    #[test]
    fn is_shim_installed_uses_platform_file_name() {
        let dir = TempDir::new().unwrap();
        let fake_shim = dir.path().join("fake-shim");
        std::fs::write(&fake_shim, b"shim").unwrap();
        assert!(!is_shim_installed(dir.path()));
        install_shim(dir.path(), &fake_shim).unwrap();
        assert!(is_shim_installed(dir.path()));
    }

    #[test]
    fn profile_for_shell_picks_rc_file() {
        assert_eq!(profile_for_shell("/bin/zsh", true), Some(".zshrc"));
        assert_eq!(profile_for_shell("/usr/bin/zsh", false), Some(".zshrc"));
        assert_eq!(profile_for_shell("/bin/bash", true), Some(".bash_profile"));
        assert_eq!(profile_for_shell("/bin/bash", false), Some(".bashrc"));
        assert_eq!(profile_for_shell("/usr/bin/fish", false), None);
        assert_eq!(profile_for_shell("", false), None);
    }

    #[test]
    fn profile_addition_starts_on_a_new_line() {
        let line = r#"export PATH="/h/.jdkm/bin:$PATH""#;
        let added = profile_addition("alias ll=ls", line);
        assert_eq!(added, format!("\n\n# Added by JDK Manager\n{line}\n"));
        let added = profile_addition("alias ll=ls\n", line);
        assert_eq!(added, format!("\n# Added by JDK Manager\n{line}\n"));
    }

    #[test]
    fn parse_reg_path_value_keeps_type_and_raw_value() {
        let out = "\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\bin;C:\\x\r\n\r\n";
        assert_eq!(
            parse_reg_path_value(out),
            Some(("REG_EXPAND_SZ", r"%USERPROFILE%\bin;C:\x".to_string()))
        );
        let out = "    Path    REG_SZ    C:\\a\r\n";
        assert_eq!(
            parse_reg_path_value(out),
            Some(("REG_SZ", r"C:\a".to_string()))
        );
        assert_eq!(parse_reg_path_value("ERROR: not found"), None);
    }

    #[test]
    fn prepend_path_entry_handles_empty_path() {
        assert_eq!(prepend_path_entry(r"C:\u\.jdkm\bin", ""), r"C:\u\.jdkm\bin");
        assert_eq!(
            prepend_path_entry(r"C:\u\.jdkm\bin", r"C:\a;C:\b"),
            r"C:\u\.jdkm\bin;C:\a;C:\b"
        );
    }

    #[test]
    fn path_export_line_contains_bin() {
        let dir = TempDir::new().unwrap();
        let line = path_export_line(dir.path());
        assert!(line.contains(&*dir.path().join("bin").to_string_lossy()));
        if cfg!(windows) {
            assert!(line.starts_with("[Environment]::SetEnvironmentVariable(\"Path\""));
        } else {
            assert!(line.starts_with("export PATH="));
        }
    }
}
