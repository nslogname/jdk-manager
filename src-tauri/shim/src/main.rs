use std::path::{Path, PathBuf};

/// Locate the real binary inside an extracted JDK directory.
///
/// Different distributions use different layouts:
///   - Linux / direct:           bin/{cmd}
///   - macOS bundle (Temurin…):  Contents/Home/bin/{cmd}
///   - Zulu / extra nesting:     *.jdk/Contents/Home/bin/{cmd}
fn find_bin(base: &Path, cmd: &str) -> Option<PathBuf> {
    // Direct candidates at the first level
    let direct = [
        base.join("bin").join(cmd),
        base.join("Contents").join("Home").join("bin").join(cmd),
    ];
    if let Some(p) = direct.into_iter().find(|p| p.exists()) {
        return Some(p);
    }
    // One extra nesting level (e.g. zulu-21.jdk/Contents/Home/bin/)
    if let Ok(entries) = std::fs::read_dir(base) {
        for entry in entries.flatten() {
            let sub = entry.path();
            if !sub.is_dir() {
                continue;
            }
            let candidates = [
                sub.join("Contents").join("Home").join("bin").join(cmd),
                sub.join("bin").join(cmd),
            ];
            if let Some(p) = candidates.into_iter().find(|p| p.exists()) {
                return Some(p);
            }
        }
    }
    None
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    // argv[0] is the shim path; its stem ("java" / "java.exe" → "java") selects the
    // command to proxy, then the platform suffix (".exe" on Windows) is re-applied.
    let stem = Path::new(&args[0])
        .file_stem()
        .and_then(|n| n.to_str())
        .unwrap_or("java");
    let cmd_name = format!("{stem}{}", std::env::consts::EXE_SUFFIX);
    let cmd_name = cmd_name.as_str();

    let jdkm_dir = jdkm_home();
    let (version, source) = resolve_version_source(&jdkm_dir);
    let base = resolve_store_path(&jdkm_dir, &version, source.as_deref());

    let Some(real_bin) = find_bin(&base, cmd_name) else {
        eprintln!(
            "[jdkm] JDK {} not installed. Open JDK Manager to install it.",
            version
        );
        std::process::exit(1);
    };

    let err = exec_replace(&real_bin, &args[1..]);
    eprintln!("[jdkm] exec failed: {err}");
    std::process::exit(1);
}

/// Data directory: ~/.jdkm, or `JDKM_HOME` if set (lets end-to-end tests run
/// against an isolated directory instead of the user's real one).
fn jdkm_home() -> PathBuf {
    if let Some(dir) = std::env::var_os("JDKM_HOME") {
        return PathBuf::from(dir);
    }
    dirs_next::home_dir()
        .expect("cannot find home directory")
        .join(".jdkm")
}

/// Walk up from CWD looking for .jdkrc; fall back to ~/.jdkm/default.
/// Returns (version, Option<source>).
fn resolve_version_source(jdkm_dir: &Path) -> (String, Option<String>) {
    if let Some(entry) = find_jdkrc() {
        return parse_jdkrc(&entry);
    }
    let default_file = jdkm_dir.join("default");
    if let Ok(content) = std::fs::read_to_string(&default_file) {
        let v = content.trim().to_string();
        if !v.is_empty() {
            return parse_jdkrc(&v);
        }
    }
    eprintln!("[jdkm] No global JDK set. Open JDK Manager to configure.");
    std::process::exit(1);
}

/// Parse ".jdkrc" content: "version:source" or legacy "version".
fn parse_jdkrc(content: &str) -> (String, Option<String>) {
    match content.split_once(':') {
        Some((ver, src)) => (ver.to_string(), Some(src.to_string())),
        None => (content.to_string(), None),
    }
}

/// Find the store directory for the given version (and optional source).
/// When source is specified, scans meta.json files to find the correct match.
/// Falls back to version-only path for backward compatibility.
fn resolve_store_path(jdkm_dir: &Path, version: &str, source: Option<&str>) -> PathBuf {
    let store = store_dir(jdkm_dir);
    if let Some(src) = source {
        if let Ok(entries) = std::fs::read_dir(&store) {
            for entry in entries.flatten() {
                let meta_path = entry.path().join("meta.json");
                if meta_matches(&meta_path, version, src) {
                    return entry.path();
                }
            }
        }
    }
    // Fallback: version-only path (legacy .jdkrc or no source match found)
    store.join(version)
}

/// JDK store root: `install_dir` from ~/.jdkm/config.json if set, else ~/.jdkm/store.
fn store_dir(jdkm_dir: &Path) -> PathBuf {
    std::fs::read_to_string(jdkm_dir.join("config.json"))
        .ok()
        .and_then(|c| serde_json::from_str::<serde_json::Value>(&c).ok())
        .and_then(|v| v.get("install_dir")?.as_str().map(PathBuf::from))
        .unwrap_or_else(|| jdkm_dir.join("store"))
}

/// Check if meta.json at `path` matches the given version and source.
/// meta.json is compact JSON produced by serde_json::to_string.
fn meta_matches(meta_path: &Path, version: &str, source: &str) -> bool {
    let Ok(content) = std::fs::read_to_string(meta_path) else {
        return false;
    };
    content.contains(&format!(r#""version":"{}""#, version))
        && content.contains(&format!(r#""source":"{}""#, source))
}

fn find_jdkrc() -> Option<String> {
    let mut dir = std::env::current_dir().ok()?;
    loop {
        let rc = dir.join(".jdkrc");
        if rc.exists() {
            let content = std::fs::read_to_string(rc).ok()?;
            let v = content.trim().to_string();
            if !v.is_empty() {
                return Some(v);
            }
        }
        if !dir.pop() {
            break;
        }
    }
    None
}

#[cfg(unix)]
fn exec_replace(bin: &Path, args: &[String]) -> std::io::Error {
    use std::os::unix::process::CommandExt;
    let mut cmd = std::process::Command::new(bin);
    cmd.args(args);
    cmd.exec()
}

/// No exec() on Windows: run the real binary as a child and forward its exit code.
/// Only returns if the child could not be started.
#[cfg(not(unix))]
fn exec_replace(bin: &Path, args: &[String]) -> std::io::Error {
    ignore_console_ctrl_c();
    match std::process::Command::new(bin).args(args).status() {
        Ok(status) => std::process::exit(status.code().unwrap_or(1)),
        Err(e) => e,
    }
}

/// Ctrl+C / Ctrl+Break reach every process on the console. Swallow them in the shim
/// so it keeps waiting while the JVM handles the signal (shutdown hooks etc.) and
/// exits; the shell then gets java's real exit code. Handler routines are not
/// inherited, so the child still receives the signal normally.
#[cfg(windows)]
fn ignore_console_ctrl_c() {
    const CTRL_C_EVENT: u32 = 0;
    const CTRL_BREAK_EVENT: u32 = 1;

    #[link(name = "kernel32")]
    extern "system" {
        fn SetConsoleCtrlHandler(
            handler: Option<unsafe extern "system" fn(u32) -> i32>,
            add: i32,
        ) -> i32;
    }

    unsafe extern "system" fn handler(ctrl_type: u32) -> i32 {
        // TRUE = handled (ignored); FALSE = fall through to the default (close / logoff).
        i32::from(ctrl_type == CTRL_C_EVENT || ctrl_type == CTRL_BREAK_EVENT)
    }

    // SAFETY: `handler` is a valid `extern "system"` fn with the HandlerRoutine
    // signature and lives for the whole process; SetConsoleCtrlHandler only stores it.
    unsafe {
        SetConsoleCtrlHandler(Some(handler), 1);
    }
}

#[cfg(all(not(unix), not(windows)))]
fn ignore_console_ctrl_c() {}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn store_dir_defaults_to_jdkm_store() {
        let dir = TempDir::new().unwrap();
        assert_eq!(store_dir(dir.path()), dir.path().join("store"));
    }

    #[test]
    fn store_dir_uses_install_dir_from_config() {
        let dir = TempDir::new().unwrap();
        let custom = dir.path().join("custom store");
        let config = serde_json::json!({ "theme": "dark", "install_dir": custom });
        std::fs::write(dir.path().join("config.json"), config.to_string()).unwrap();
        assert_eq!(store_dir(dir.path()), custom);
    }
}
