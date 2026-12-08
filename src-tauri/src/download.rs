use anyhow::{bail, Context, Result};
use futures_util::StreamExt;
use sha2::{Digest, Sha256};
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::task::JoinSet;

/// Number of parallel range-request connections.
const PARALLEL_CHUNKS: usize = 8;
/// Only use parallel download for files larger than this threshold.
const MIN_PARALLEL_BYTES: u64 = 8 * 1024 * 1024; // 8 MB

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub version: String,
    pub downloaded: u64,
    pub total: u64,
}

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExtractStart {
    pub version: String,
}

pub async fn download_and_extract(
    app: &AppHandle,
    version: &str,
    url: &str,
    expected_checksum: Option<&str>,
    dest_dir: &Path,
    cancel: Arc<AtomicBool>,
) -> Result<()> {
    let tmp_path = dest_dir
        .parent()
        .unwrap_or(dest_dir)
        .join(format!("{version}.download.tmp"));
    if let Some(parent) = tmp_path.parent() {
        std::fs::create_dir_all(parent)?;
    }

    let client = reqwest::Client::new();

    // HEAD: check Accept-Ranges support and get content length
    let head = client.head(url).send().await?;
    let total = head.content_length().unwrap_or(0);
    let supports_ranges = head
        .headers()
        .get("accept-ranges")
        .and_then(|v| v.to_str().ok())
        .map(|v| v != "none")
        .unwrap_or(false);

    let data = if supports_ranges && total >= MIN_PARALLEL_BYTES {
        download_parallel(&client, app, version, url, total, &cancel).await?
    } else {
        download_single(&client, app, version, url, total, &cancel).await?
    };

    // Checksum verification on assembled data
    if let Some(expected) = expected_checksum {
        let actual = hex::encode(Sha256::digest(&data));
        if actual != expected {
            bail!("checksum mismatch: expected {expected}, got {actual}");
        }
    }

    std::fs::write(&tmp_path, &data)?;
    drop(data); // free memory before extraction

    let _ = app.emit("install-extract", ExtractStart { version: version.to_string() });

    extract_archive(&tmp_path, dest_dir)?;
    std::fs::remove_file(&tmp_path)?;
    Ok(())
}

/// Local file header signature of a zip archive.
const ZIP_MAGIC: &[u8] = b"PK\x03\x04";

/// Extract a JDK archive into `dest_dir`, stripping the top-level directory.
/// Windows packages are .zip, macOS / Linux are .tar.gz — detected by magic bytes.
pub fn extract_archive(archive_path: &Path, dest_dir: &Path) -> Result<()> {
    use std::io::Read;
    let mut magic = [0u8; 4];
    let is_zip = std::fs::File::open(archive_path)?.read_exact(&mut magic).is_ok()
        && magic == ZIP_MAGIC;
    std::fs::create_dir_all(dest_dir)?;
    if is_zip {
        extract_zip(archive_path, dest_dir)
    } else {
        extract_tar_gz(archive_path, dest_dir)
    }
}

/// Extract a .tar.gz, stripping the top-level directory.
fn extract_tar_gz(archive_path: &Path, dest_dir: &Path) -> Result<()> {
    let tar_gz = std::fs::File::open(archive_path)?;
    let tar = flate2::read::GzDecoder::new(tar_gz);
    let mut archive = tar::Archive::new(tar);
    archive.set_overwrite(true);

    for entry in archive.entries()? {
        let mut entry = entry?;
        let entry_path = entry.path()?.into_owned();
        let stripped = entry_path
            .components()
            .skip(1)
            .collect::<std::path::PathBuf>();
        if stripped.as_os_str().is_empty() {
            continue;
        }
        entry.unpack(dest_dir.join(&stripped))?;
    }
    Ok(())
}

/// Extract a .zip, stripping the top-level directory.
/// `enclosed_name()` rejects absolute paths and `..` escapes.
fn extract_zip(archive_path: &Path, dest_dir: &Path) -> Result<()> {
    let mut archive = zip::ZipArchive::new(std::fs::File::open(archive_path)?)?;
    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let Some(entry_path) = file.enclosed_name() else {
            continue;
        };
        let stripped = entry_path
            .components()
            .skip(1)
            .collect::<std::path::PathBuf>();
        if stripped.as_os_str().is_empty() {
            continue;
        }
        let out_path = dest_dir.join(&stripped);
        if file.is_dir() {
            std::fs::create_dir_all(&out_path)?;
            continue;
        }
        if let Some(parent) = out_path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let mut out = std::fs::File::create(&out_path)?;
        std::io::copy(&mut file, &mut out)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if let Some(mode) = file.unix_mode() {
                std::fs::set_permissions(&out_path, std::fs::Permissions::from_mode(mode & 0o777))?;
            }
        }
    }
    Ok(())
}

/// Download using PARALLEL_CHUNKS concurrent range requests.
/// Each chunk downloads its byte range into a Vec<u8>; results are
/// sorted by chunk index and concatenated before returning.
async fn download_parallel(
    client: &reqwest::Client,
    app: &AppHandle,
    version: &str,
    url: &str,
    total: u64,
    cancel: &Arc<AtomicBool>,
) -> Result<Vec<u8>> {
    let chunk_size = total.div_ceil(PARALLEL_CHUNKS as u64);
    let downloaded = Arc::new(AtomicU64::new(0));
    let mut tasks: JoinSet<Result<(usize, Vec<u8>)>> = JoinSet::new();

    for i in 0..PARALLEL_CHUNKS {
        let start = i as u64 * chunk_size;
        if start >= total {
            break;
        }
        let end = (start + chunk_size - 1).min(total - 1);

        let client = client.clone(); // cheap Arc clone, shares connection pool
        let url = url.to_string();
        let cancel = cancel.clone();
        let downloaded = downloaded.clone();
        let app = app.clone();
        let version = version.to_string();

        tasks.spawn(async move {
            let resp = client
                .get(&url)
                .header("Range", format!("bytes={start}-{end}"))
                .send()
                .await
                .with_context(|| format!("chunk {i}: request failed"))?;

            let mut stream = resp.bytes_stream();
            let mut buf = Vec::with_capacity((end - start + 1) as usize);

            while let Some(chunk) = stream.next().await {
                if cancel.load(Ordering::Relaxed) {
                    bail!("cancelled");
                }
                let chunk = chunk?;
                buf.extend_from_slice(&chunk);
                // fetch_add returns old value; add len to get new total
                let dl = downloaded.fetch_add(chunk.len() as u64, Ordering::Relaxed)
                    + chunk.len() as u64;
                let _ = app.emit(
                    "download-progress",
                    DownloadProgress { version: version.clone(), downloaded: dl, total },
                );
            }
            Ok((i, buf))
        });
    }

    let mut chunks: Vec<(usize, Vec<u8>)> = Vec::with_capacity(PARALLEL_CHUNKS);
    while let Some(join_result) = tasks.join_next().await {
        match join_result? {
            Ok(chunk) => chunks.push(chunk),
            // On any chunk failure, remaining tasks are dropped (aborted)
            Err(e) => return Err(e),
        }
    }

    chunks.sort_unstable_by_key(|(i, _)| *i);
    let mut data = Vec::with_capacity(total as usize);
    for (_, chunk) in chunks {
        data.extend(chunk);
    }
    Ok(data)
}

/// Single-connection streaming download, used when server doesn't support
/// range requests or file is below the parallel threshold.
async fn download_single(
    client: &reqwest::Client,
    app: &AppHandle,
    version: &str,
    url: &str,
    total: u64,
    cancel: &Arc<AtomicBool>,
) -> Result<Vec<u8>> {
    let resp = client.get(url).send().await?;
    let total = total.max(resp.content_length().unwrap_or(0));
    let mut stream = resp.bytes_stream();
    let mut data = Vec::with_capacity(total as usize);
    let mut downloaded: u64 = 0;

    while let Some(chunk) = stream.next().await {
        if cancel.load(Ordering::Relaxed) {
            bail!("cancelled");
        }
        let chunk = chunk?;
        data.extend_from_slice(&chunk);
        downloaded += chunk.len() as u64;
        let _ = app.emit(
            "download-progress",
            DownloadProgress { version: version.to_string(), downloaded, total },
        );
    }
    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use tempfile::TempDir;
    use zip::write::SimpleFileOptions;

    fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
        let mut zw = zip::ZipWriter::new(std::fs::File::create(path).unwrap());
        let opts = SimpleFileOptions::default().unix_permissions(0o755);
        for (name, data) in entries {
            zw.start_file(*name, opts).unwrap();
            zw.write_all(data).unwrap();
        }
        zw.finish().unwrap();
    }

    #[test]
    fn extract_zip_strips_top_level_dir() {
        let dir = TempDir::new().unwrap();
        let archive = dir.path().join("jdk.zip");
        write_zip(&archive, &[("jdk-21/bin/java.exe", b"bin"), ("jdk-21/release", b"r")]);
        assert!(std::fs::read(&archive).unwrap().starts_with(ZIP_MAGIC));
        let dest = dir.path().join("out");
        extract_zip(&archive, &dest).unwrap();
        assert_eq!(std::fs::read(dest.join("bin/java.exe")).unwrap(), b"bin");
        assert!(dest.join("release").exists());
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = std::fs::metadata(dest.join("bin/java.exe")).unwrap().permissions().mode();
            assert_eq!(mode & 0o777, 0o755);
        }
    }

    #[test]
    fn extract_zip_skips_path_traversal() {
        let dir = TempDir::new().unwrap();
        let archive = dir.path().join("evil.zip");
        write_zip(&archive, &[("jdk/../../escaped", b"x"), ("jdk/ok", b"y")]);
        let dest = dir.path().join("a").join("out");
        extract_zip(&archive, &dest).unwrap();
        assert!(dest.join("ok").exists());
        assert!(!dir.path().join("escaped").exists());
        assert!(!dir.path().join("a").join("escaped").exists());
    }
}
