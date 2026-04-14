use anyhow::{bail, Result};
use futures_util::StreamExt;
use sha2::{Digest, Sha256};
use std::path::Path;
use tauri::{AppHandle, Emitter};

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub version: String,
    pub downloaded: u64,
    pub total: u64,
}

pub async fn download_and_extract(
    app: &AppHandle,
    version: &str,
    url: &str,
    expected_checksum: Option<&str>,
    dest_dir: &Path,
) -> Result<()> {
    let client = reqwest::Client::new();
    let resp = client.get(url).send().await?;
    let total = resp.content_length().unwrap_or(0);
    let mut stream = resp.bytes_stream();
    let tmp_path = dest_dir
        .parent()
        .unwrap_or(dest_dir)
        .join(format!("{version}.tmp.tar.gz"));
    let mut file = std::fs::File::create(&tmp_path)?;
    let mut downloaded: u64 = 0;
    let mut hasher = Sha256::new();

    while let Some(chunk) = stream.next().await {
        let chunk = chunk?;
        hasher.update(&chunk);
        std::io::Write::write_all(&mut file, &chunk)?;
        downloaded += chunk.len() as u64;
        let _ = app.emit(
            "download-progress",
            DownloadProgress {
                version: version.to_string(),
                downloaded,
                total,
            },
        );
    }
    drop(file);

    if let Some(expected) = expected_checksum {
        let actual = hex::encode(hasher.finalize());
        if actual != expected {
            std::fs::remove_file(&tmp_path)?;
            bail!("checksum mismatch: expected {expected}, got {actual}");
        }
    }

    std::fs::create_dir_all(dest_dir)?;
    let tar_gz = std::fs::File::open(&tmp_path)?;
    let tar = flate2::read::GzDecoder::new(tar_gz);
    let mut archive = tar::Archive::new(tar);
    archive.set_overwrite(true);

    // JDK tarballs have a top-level directory; strip it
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
    std::fs::remove_file(&tmp_path)?;
    Ok(())
}
