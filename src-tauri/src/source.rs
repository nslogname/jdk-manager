use crate::types::{JdkSource, JdkVersion};
use anyhow::Result;
use serde::Deserialize;

#[derive(Debug, Deserialize)]
struct FoojayResponse {
    result: Vec<FoojayPackage>,
}

#[derive(Debug, Deserialize)]
struct FoojayPackage {
    #[serde(default)]
    java_version: String,
    #[serde(default)]
    major_version: u32,
    #[serde(default)]
    term_of_support: String,
    #[serde(default)]
    direct_download_uri: String,
    #[serde(default)]
    checksum: String,
    #[serde(default)]
    filename: String,
}

pub async fn fetch_versions(source: &JdkSource) -> Result<Vec<JdkVersion>> {
    let client = reqwest::Client::new();
    let arch = detect_arch();
    let distrib = match source {
        JdkSource::Openjdk => "oracle_open_jdk",
        JdkSource::Corretto => "corretto",
    };
    let url = format!(
        "https://api.foojay.io/disco/v3.0/packages\
        ?distrib={distrib}\
        &operating_system=macos\
        &architecture={arch}\
        &package_type=jdk\
        &release_status=ga\
        &directly_downloadable=true\
        &latest=available",
    );
    let resp: FoojayResponse = client.get(&url).send().await?.json().await?;
    let versions = resp
        .result
        .into_iter()
        .map(|p| JdkVersion {
            version: p.java_version.clone(),
            major: p.major_version,
            source: source.clone(),
            is_lts: p.term_of_support == "lts",
            download_url: p.direct_download_uri,
            checksum: if p.checksum.is_empty() { None } else { Some(p.checksum) },
            filename: p.filename,
        })
        .filter(|v| !v.version.is_empty() && !v.download_url.is_empty())
        .collect();
    Ok(versions)
}

fn detect_arch() -> &'static str {
    if cfg!(target_arch = "aarch64") { "aarch64" } else { "x86_64" }
}
