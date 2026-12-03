use crate::types::{InstalledJdk, VersionMeta};
use anyhow::Result;
use std::path::Path;

/// Semantic version comparison including build number (after '+') as tiebreaker.
/// Returns Ordering for descending sort (b vs a).
fn cmp_version(a: &str, b: &str) -> std::cmp::Ordering {
    let parse = |v: &str| -> (Vec<u64>, u64) {
        let (base, build) = match v.split_once('+') {
            Some((b, n)) => (b, n.parse::<u64>().unwrap_or(0)),
            None => (v, 0),
        };
        let parts = base.split('.').map(|s| s.parse::<u64>().unwrap_or(0)).collect();
        (parts, build)
    };
    let (pa, ba) = parse(a);
    let (pb, bb) = parse(b);
    for i in 0..pa.len().max(pb.len()) {
        let a_seg = pa.get(i).copied().unwrap_or(0);
        let b_seg = pb.get(i).copied().unwrap_or(0);
        match b_seg.cmp(&a_seg) {
            std::cmp::Ordering::Equal => continue,
            ord => return ord,
        }
    }
    // Base versions equal: compare build number (descending)
    bb.cmp(&ba)
}

pub fn list_installed(jdkm_dir: &Path) -> Result<Vec<InstalledJdk>> {
    let store = jdkm_dir.join("store");
    if !store.exists() {
        return Ok(vec![]);
    }
    let mut result = vec![];
    for entry in std::fs::read_dir(&store)? {
        let entry = entry?;
        let meta_path = entry.path().join("meta.json");
        if !meta_path.exists() {
            continue;
        }
        let content = std::fs::read_to_string(&meta_path)?;
        let meta: VersionMeta = serde_json::from_str(&content)?;
        result.push(InstalledJdk {
            version: meta.version,
            source: meta.source,
            installed_at: meta.installed_at,
            path: entry.path(),
        });
    }
    result.sort_by(|a, b| cmp_version(&a.version, &b.version));
    Ok(result)
}

pub fn get_global_version(jdkm_dir: &Path) -> Result<Option<String>> {
    let path = jdkm_dir.join("default");
    if !path.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(path)?.trim().to_string();
    if content.is_empty() {
        return Ok(None);
    }
    Ok(Some(content))
}

pub fn set_global_version(jdkm_dir: &Path, version: &str) -> Result<()> {
    std::fs::create_dir_all(jdkm_dir)?;
    std::fs::write(jdkm_dir.join("default"), version)?;
    Ok(())
}

pub fn jdk_path(jdkm_dir: &Path, version: &str) -> std::path::PathBuf {
    jdkm_dir.join("store").join(version)
}


pub fn list_installed_at(store_dir: &Path) -> Result<Vec<InstalledJdk>> {
    if !store_dir.exists() {
        return Ok(vec![]);
    }
    let mut result = vec![];
    for entry in std::fs::read_dir(store_dir)? {
        let entry = entry?;
        let meta_path = entry.path().join("meta.json");
        if !meta_path.exists() {
            continue;
        }
        let content = std::fs::read_to_string(&meta_path)?;
        let meta: VersionMeta = serde_json::from_str(&content)?;
        result.push(InstalledJdk {
            version: meta.version,
            source: meta.source,
            installed_at: meta.installed_at,
            path: entry.path(),
        });
    }
    result.sort_by(|a, b| cmp_version(&a.version, &b.version));
    Ok(result)
}

pub fn jdk_path_at(store_dir: &Path, version: &str) -> std::path::PathBuf {
    store_dir.join(version)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::JdkSource;
    use tempfile::TempDir;

    fn make_fake_jdk(store_dir: &Path, version: &str, source: JdkSource) {
        let jdk_dir = store_dir.join(version);
        std::fs::create_dir_all(jdk_dir.join("bin")).unwrap();
        let meta = VersionMeta {
            version: version.to_string(),
            source,
            installed_at: "2026-01-01T00:00:00Z".to_string(),
        };
        std::fs::write(
            jdk_dir.join("meta.json"),
            serde_json::to_string(&meta).unwrap(),
        )
        .unwrap();
    }

    #[test]
    fn list_installed_empty_when_no_store() {
        let dir = TempDir::new().unwrap();
        let result = list_installed(dir.path()).unwrap();
        assert!(result.is_empty());
    }

    #[test]
    fn list_installed_finds_jdks() {
        let dir = TempDir::new().unwrap();
        let store = dir.path().join("store");
        std::fs::create_dir_all(&store).unwrap();
        make_fake_jdk(&store, "21.0.3", JdkSource::Openjdk);
        make_fake_jdk(&store, "17.0.10", JdkSource::Corretto);
        let result = list_installed(dir.path()).unwrap();
        assert_eq!(result.len(), 2);
    }

    #[test]
    fn global_version_none_when_file_missing() {
        let dir = TempDir::new().unwrap();
        let result = get_global_version(dir.path()).unwrap();
        assert!(result.is_none());
    }

    #[test]
    fn set_and_get_global_version() {
        let dir = TempDir::new().unwrap();
        set_global_version(dir.path(), "21.0.3").unwrap();
        let result = get_global_version(dir.path()).unwrap();
        assert_eq!(result, Some("21.0.3".to_string()));
    }
}
