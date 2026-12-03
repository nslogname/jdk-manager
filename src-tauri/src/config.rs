use crate::types::AppConfig;
use anyhow::Result;
use std::path::Path;

pub fn read_config(jdkm_dir: &Path) -> Result<AppConfig> {
    let path = jdkm_dir.join("config.json");
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let content = std::fs::read_to_string(&path)?;
    let config = serde_json::from_str(&content)?;
    Ok(config)
}

pub fn write_config(jdkm_dir: &Path, config: &AppConfig) -> Result<()> {
    std::fs::create_dir_all(jdkm_dir)?;
    let path = jdkm_dir.join("config.json");
    let content = serde_json::to_string_pretty(config)?;
    std::fs::write(path, content)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::JdkSource;
    use tempfile::TempDir;

    #[test]
    fn read_returns_default_when_file_missing() {
        let dir = TempDir::new().unwrap();
        let config = read_config(dir.path()).unwrap();
        assert_eq!(config.theme, "dark");
        assert_eq!(config.source, JdkSource::Openjdk);
    }

    #[test]
    fn write_then_read_roundtrips() {
        let dir = TempDir::new().unwrap();
        let cfg = AppConfig {
            theme: "light".to_string(),
            source: JdkSource::Corretto,
            install_dir: Some("/custom/jdks".to_string()),
            close_behavior: Some("tray".to_string()),
        };
        write_config(dir.path(), &cfg).unwrap();
        let read = read_config(dir.path()).unwrap();
        assert_eq!(read.theme, "light");
        assert_eq!(read.source, JdkSource::Corretto);
        assert_eq!(read.install_dir, Some("/custom/jdks".to_string()));
        assert_eq!(read.close_behavior, Some("tray".to_string()));
    }
}
