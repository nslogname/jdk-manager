use anyhow::Result;
use std::path::Path;

const SHIM_NAMES: &[&str] = &["java", "javac", "jar", "javadoc", "jshell"];

pub fn install_shim(jdkm_dir: &Path, shim_src: &Path) -> Result<()> {
    let bin_dir = jdkm_dir.join("bin");
    std::fs::create_dir_all(&bin_dir)?;
    for name in SHIM_NAMES {
        let dest = bin_dir.join(name);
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
    jdkm_dir.join("bin").join("java").exists()
}

pub fn is_bin_in_path(jdkm_dir: &Path) -> bool {
    let bin_dir = jdkm_dir.join("bin");
    let bin_str = bin_dir.to_string_lossy().into_owned();

    // 1. Check the process PATH (works when launched from a terminal).
    if std::env::var("PATH")
        .unwrap_or_default()
        .split(':')
        .any(|p| p == bin_str)
    {
        return true;
    }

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

pub fn path_export_line(jdkm_dir: &Path) -> String {
    format!(
        r#"export PATH="{}/bin:$PATH""#,
        jdkm_dir.to_string_lossy()
    )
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
                dir.path().join("bin").join(name).exists(),
                "{name} should exist"
            );
        }
    }

    #[test]
    fn path_export_line_contains_bin() {
        let dir = TempDir::new().unwrap();
        let line = path_export_line(dir.path());
        assert!(line.contains("/bin"));
        assert!(line.starts_with("export PATH="));
    }
}
