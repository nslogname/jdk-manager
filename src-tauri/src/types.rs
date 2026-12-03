use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum JdkSource {
    Openjdk,
    Corretto,
    Zulu,
    Liberica,
    Semeru,
    Microsoft,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JdkVersion {
    pub version: String,
    pub major: u32,
    pub source: JdkSource,
    pub is_lts: bool,
    pub download_url: String,
    pub checksum: Option<String>,
    pub filename: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledJdk {
    pub version: String,
    pub source: JdkSource,
    pub installed_at: String,
    pub path: PathBuf,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub theme: String,
    pub source: JdkSource,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub install_dir: Option<String>,
    /// "tray" = minimize to tray on close; absent/None = quit
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub close_behavior: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            source: JdkSource::Openjdk,
            install_dir: None,
            close_behavior: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectEntry {
    pub path: String,
    pub jdk_version: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub jdk_source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ProjectsFile {
    pub projects: Vec<ProjectEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheFile {
    pub fetched_at: String,
    pub versions: Vec<JdkVersion>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VersionMeta {
    pub version: String,
    pub source: JdkSource,
    pub installed_at: String,
}
