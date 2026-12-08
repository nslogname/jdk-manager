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
    use std::os::windows::process::CommandExt;
    // CREATE_NO_WINDOW: don't flash a console window from the GUI process.
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let Ok(output) = std::process::Command::new("reg")
        .args(["query", r"HKCU\Environment", "/v", "Path"])
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .output()
    else {
        return false;
    };
    let stdout = String::from_utf8_lossy(&output.stdout);
    // Line format: "    Path    REG_EXPAND_SZ    C:\a;%USERPROFILE%\.jdkm\bin"
    let Some(value) = stdout
        .lines()
        .find_map(|l| l.split_once("REG_EXPAND_SZ").or_else(|| l.split_once("REG_SZ")))
        .map(|(_, v)| v.trim().to_string())
    else {
        return false;
    };
    let home = dirs::home_dir().unwrap_or_default();
    let expanded = value.replace("%USERPROFILE%", &home.to_string_lossy());
    path_list_contains(std::ffi::OsStr::new(&expanded), bin_dir)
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
