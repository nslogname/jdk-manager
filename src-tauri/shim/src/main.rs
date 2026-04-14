use std::path::{Path, PathBuf};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    // argv[0] is the shim path; get the filename to know which command to proxy
    let cmd_name = Path::new(&args[0])
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("java");

    let jdkm_dir = jdkm_home();
    let version = resolve_version(&jdkm_dir);
    let real_bin = jdkm_dir
        .join("store")
        .join(&version)
        .join("bin")
        .join(cmd_name);

    if !real_bin.exists() {
        eprintln!(
            "[jdkm] JDK {} not installed. Open jdk-desktop to install it.",
            version
        );
        std::process::exit(1);
    }

    let err = exec_replace(&real_bin, &args[1..]);
    eprintln!("[jdkm] exec failed: {err}");
    std::process::exit(1);
}

fn jdkm_home() -> PathBuf {
    dirs_next::home_dir()
        .expect("cannot find home directory")
        .join(".jdkm")
}

/// Walk up from CWD looking for .jdkrc; fall back to ~/.jdkm/default
fn resolve_version(jdkm_dir: &Path) -> String {
    if let Some(v) = find_jdkrc() {
        return v;
    }
    let default_file = jdkm_dir.join("default");
    if let Ok(content) = std::fs::read_to_string(&default_file) {
        let v = content.trim().to_string();
        if !v.is_empty() {
            return v;
        }
    }
    eprintln!("[jdkm] No global JDK set. Open jdk-desktop to configure.");
    std::process::exit(1);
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

#[cfg(not(unix))]
fn exec_replace(bin: &Path, args: &[String]) -> std::io::Error {
    std::io::Error::new(
        std::io::ErrorKind::Unsupported,
        "exec not supported on this platform",
    )
}
