use crate::types::{JdkSource, JdkVersion};
use anyhow::Result;
use futures_util::future::join_all;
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
    filename: String,
    links: FoojayLinks,
}

#[derive(Debug, Deserialize, Default)]
struct FoojayLinks {
    #[serde(default)]
    pkg_info_uri: String,
}

#[derive(Debug, Deserialize)]
struct FoojayPackageInfo {
    result: Vec<FoojayPackageDetail>,
}

#[derive(Debug, Deserialize)]
struct FoojayPackageDetail {
    #[serde(default)]
    direct_download_uri: String,
    #[serde(default)]
    checksum: String,
}

pub async fn fetch_versions(source: &JdkSource) -> Result<Vec<JdkVersion>> {
    let client = reqwest::Client::new();
    let arch = detect_arch();
    let distribution = match source {
        JdkSource::Openjdk => "temurin",
        JdkSource::Corretto => "corretto",
        JdkSource::Zulu => "zulu",
        JdkSource::Liberica => "liberica",
        JdkSource::Semeru => "semeru",
        JdkSource::Microsoft => "microsoft",
    };
    let url = format!(
        "https://api.foojay.io/disco/v3.0/packages\
        ?distribution={distribution}\
        &architecture={arch}\
        &package_type=jdk\
        &release_status=ga\
        &directly_downloadable=true\
        &{}",
        platform_query(),
    );

    let resp: FoojayResponse = client.get(&url).send().await?.json().await?;
    let packages = resp.result;

    // Concurrently fetch pkg_info_uri for each package to get download URL + checksum
    let client_ref = &client;
    let source_ref = source;
    let futures = packages.into_iter().map(|pkg| async move {
        let info_url = &pkg.links.pkg_info_uri;
        if info_url.is_empty() {
            return None;
        }
        let detail: FoojayPackageInfo = client_ref
            .get(info_url)
            .send()
            .await
            .ok()?
            .json()
            .await
            .ok()?;
        let detail = detail.result.into_iter().next()?;
        if detail.direct_download_uri.is_empty() {
            return None;
        }
        Some(JdkVersion {
            version: pkg.java_version,
            major: pkg.major_version,
            source: source_ref.clone(),
            is_lts: pkg.term_of_support == "lts",
            download_url: detail.direct_download_uri,
            checksum: if detail.checksum.is_empty() {
                None
            } else {
                Some(detail.checksum)
            },
            filename: pkg.filename,
        })
    });

    let results: Vec<Option<JdkVersion>> = join_all(futures).await;
    let versions = results.into_iter().flatten().collect();
    Ok(versions)
}

/// Foojay OS / archive filters for the current platform.
fn platform_query() -> &'static str {
    if cfg!(target_os = "windows") {
        "operating_system=windows&archive_type=zip"
    } else if cfg!(target_os = "linux") {
        "operating_system=linux&archive_type=tar.gz&lib_c_type=glibc"
    } else {
        "operating_system=macos&archive_type=tar.gz"
    }
}

fn detect_arch() -> &'static str {
    if cfg!(target_arch = "aarch64") {
        "aarch64"
    } else {
        "x86_64"
    }
}
