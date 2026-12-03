use crate::types::{CacheFile, JdkSource};
use anyhow::Result;
use std::path::Path;

pub fn read_cache(jdkm_dir: &Path, source: &JdkSource) -> Result<Option<CacheFile>> {
    let path = jdkm_dir.join("cache").join(cache_filename(source));
    if !path.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(path)?;
    let cache = serde_json::from_str(&content)?;
    Ok(Some(cache))
}

pub fn write_cache(jdkm_dir: &Path, source: &JdkSource, cache: &CacheFile) -> Result<()> {
    let cache_dir = jdkm_dir.join("cache");
    std::fs::create_dir_all(&cache_dir)?;
    let path = cache_dir.join(cache_filename(source));
    let content = serde_json::to_string_pretty(cache)?;
    std::fs::write(path, content)?;
    Ok(())
}

fn cache_filename(source: &JdkSource) -> &'static str {
    match source {
        JdkSource::Openjdk => "openjdk.json",
        JdkSource::Corretto => "corretto.json",
        JdkSource::Zulu => "zulu.json",
        JdkSource::Liberica => "liberica.json",
        JdkSource::Semeru => "semeru.json",
        JdkSource::Microsoft => "microsoft.json",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::JdkVersion;
    use tempfile::TempDir;

    #[test]
    fn read_returns_none_when_missing() {
        let dir = TempDir::new().unwrap();
        let result = read_cache(dir.path(), &JdkSource::Openjdk).unwrap();
        assert!(result.is_none());
    }

    #[test]
    fn write_then_read_roundtrips() {
        let dir = TempDir::new().unwrap();
        let cache = CacheFile {
            fetched_at: "2026-04-14T10:00:00Z".to_string(),
            versions: vec![JdkVersion {
                version: "21.0.3".to_string(),
                major: 21,
                source: JdkSource::Openjdk,
                is_lts: true,
                download_url: "https://example.com/jdk.tar.gz".to_string(),
                checksum: None,
                filename: "jdk.tar.gz".to_string(),
            }],
        };
        write_cache(dir.path(), &JdkSource::Openjdk, &cache).unwrap();
        let read = read_cache(dir.path(), &JdkSource::Openjdk).unwrap().unwrap();
        assert_eq!(read.versions.len(), 1);
        assert_eq!(read.versions[0].version, "21.0.3");
    }
}
