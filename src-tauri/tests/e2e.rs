//! End-to-end check of the real flow on the current OS:
//! Foojay query → download + checksum → extract → shim install → `java` via the shim.
//!
//! Downloads a full JDK (~200 MB), so it is ignored by default. CI runs it with
//! `cargo test --test e2e -- --ignored`. Needs the release shim binary
//! (`cargo build --release -p jdkm-shim`) or its path in `JDKM_SHIM_BIN`.
//! Everything happens in a temp dir passed to the shim via `JDKM_HOME`.

use jdk_manager_lib::types::{AppConfig, JdkSource, VersionMeta};
use jdk_manager_lib::{config, download, shim, source, store};
use sha2::{Digest, Sha256};
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

const MAJOR: u32 = 21;

const EXIT_PROGRAM: &str = r#"public class Exit {
    public static void main(String[] args) {
        System.out.println(String.join(",", args));
        System.exit(42);
    }
}
"#;

#[tokio::test]
#[ignore = "downloads a real JDK; run with --ignored"]
async fn install_jdk_and_run_java_through_shim() {
    let tmp = tempfile::TempDir::new().unwrap();
    let jdkm = tmp.path().join("jdkm home");
    // A custom install dir (with a space) also checks that the shim reads config.json.
    let store_dir = tmp.path().join("custom store");
    config::write_config(
        &jdkm,
        &AppConfig {
            theme: "dark".into(),
            source: JdkSource::Openjdk,
            install_dir: Some(store_dir.to_string_lossy().into_owned()),
            close_behavior: None,
        },
    )
    .unwrap();

    // 1. Query Foojay for this platform.
    let versions = source::fetch_versions(&JdkSource::Openjdk).await.expect("Foojay query");
    let jdk = versions
        .iter()
        .find(|v| v.major == MAJOR)
        .unwrap_or_else(|| panic!("no JDK {MAJOR} in {} results", versions.len()));
    let expected_ext = if cfg!(windows) { ".zip" } else { ".tar.gz" };
    assert!(jdk.filename.ends_with(expected_ext), "unexpected package {}", jdk.filename);
    println!("installing {} ({})", jdk.version, jdk.filename);

    // 2. Download, verify checksum, extract into the store, write meta.json.
    let bytes = reqwest::get(&jdk.download_url)
        .await
        .and_then(reqwest::Response::error_for_status)
        .expect("download request")
        .bytes()
        .await
        .expect("download body");
    if let Some(expected) = &jdk.checksum {
        assert_eq!(&hex::encode(Sha256::digest(&bytes)), expected, "checksum");
    }
    let archive = tmp.path().join("jdk.archive");
    std::fs::write(&archive, &bytes).unwrap();
    drop(bytes);
    let jdk_dir = store::jdk_path_at(&store_dir, &jdk.version);
    download::extract_archive(&archive, &jdk_dir).expect("extract");
    let meta = VersionMeta {
        version: jdk.version.clone(),
        source: JdkSource::Openjdk,
        installed_at: "e2e".into(),
    };
    std::fs::write(jdk_dir.join("meta.json"), serde_json::to_string(&meta).unwrap()).unwrap();

    // 3. Install the shim.
    shim::install_shim(&jdkm, &shim_binary()).unwrap();
    assert!(shim::is_shim_installed(&jdkm));
    let bin_dir = jdkm.join("bin");

    // 4. Global default: `java` resolved via PATH must be our shim.
    store::set_global_version(&jdkm, &jdk.version).unwrap();
    let work = tmp.path().join("work dir");
    std::fs::create_dir_all(&work).unwrap();
    let out = run(&jdkm, &bin_dir, &work, "java", &["-version"]);
    assert_success(&out);
    let base_version = jdk.version.split('+').next().unwrap();
    assert!(stderr(&out).contains(base_version), "java -version:\n{}", stderr(&out));
    assert_success(&run(&jdkm, &bin_dir, &work, "javac", &["-version"]));

    // 5. Arguments (with spaces) and exit codes are forwarded.
    std::fs::write(work.join("Exit.java"), EXIT_PROGRAM).unwrap();
    let out = run(&jdkm, &bin_dir, &work, "java", &["Exit.java", "hello world", "x"]);
    assert_eq!(out.status.code(), Some(42), "stderr:\n{}", stderr(&out));
    assert_eq!(String::from_utf8_lossy(&out.stdout).trim(), "hello world,x");

    // 6. Project .jdkrc wins over the global default, also from a subdirectory.
    store::set_global_version(&jdkm, "0.0.0-missing").unwrap();
    let project = tmp.path().join("project");
    let nested = project.join("src").join("main");
    std::fs::create_dir_all(&nested).unwrap();
    std::fs::write(project.join(".jdkrc"), format!("{}:openjdk", jdk.version)).unwrap();
    assert_success(&run(&jdkm, &bin_dir, &nested, "java", &["-version"]));

    // Outside the project the (missing) global applies — proves the shim answered.
    let out = run(&jdkm, &bin_dir, &work, "java", &["-version"]);
    assert_eq!(out.status.code(), Some(1));
    assert!(stderr(&out).contains("[jdkm] JDK 0.0.0-missing not installed"), "{}", stderr(&out));
}

/// Release shim built by `cargo build --release -p jdkm-shim`, or `JDKM_SHIM_BIN`.
fn shim_binary() -> PathBuf {
    let path = std::env::var_os("JDKM_SHIM_BIN").map(PathBuf::from).unwrap_or_else(|| {
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("target")
            .join("release")
            .join(format!("jdkm-shim{}", std::env::consts::EXE_SUFFIX))
    });
    assert!(path.exists(), "shim not found at {path:?}; run `cargo build --release -p jdkm-shim`");
    path
}

/// Run `cmd` by name with `bin_dir` first on PATH, like a user's terminal would.
fn run(jdkm: &Path, bin_dir: &Path, cwd: &Path, cmd: &str, args: &[&str]) -> Output {
    let system_path = std::env::var_os("PATH").unwrap_or_default();
    let path: OsString = std::env::join_paths(
        std::iter::once(bin_dir.to_path_buf()).chain(std::env::split_paths(&system_path)),
    )
    .unwrap();
    Command::new(cmd)
        .args(args)
        .current_dir(cwd)
        .env("PATH", path)
        .env("JDKM_HOME", jdkm)
        .output()
        .unwrap_or_else(|e| panic!("failed to run {cmd}: {e}"))
}

fn stderr(out: &Output) -> String {
    String::from_utf8_lossy(&out.stderr).into_owned()
}

fn assert_success(out: &Output) {
    assert!(out.status.success(), "exit {:?}\nstderr:\n{}", out.status.code(), stderr(out));
}
