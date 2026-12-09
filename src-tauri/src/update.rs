//! App update check against the latest GitHub release (notify only, no auto-install).
use anyhow::{Context, Result};
use std::time::Duration;

const LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/nslogname/jdk-manager/releases/latest";
pub const LATEST_RELEASE_PAGE: &str = "https://github.com/nslogname/jdk-manager/releases/latest";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
}

#[derive(serde::Deserialize)]
struct Release {
    tag_name: String,
}

pub async fn check(current_version: &str) -> Result<UpdateInfo> {
    let release: Release = reqwest::Client::new()
        .get(LATEST_RELEASE_API)
        // GitHub's API rejects requests without a User-Agent.
        .header(reqwest::header::USER_AGENT, "jdk-manager")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .timeout(REQUEST_TIMEOUT)
        .send()
        .await
        .context("request latest release")?
        .error_for_status()
        .context("request latest release")?
        .json()
        .await
        .context("parse latest release")?;
    let latest_version = release.tag_name.trim_start_matches('v').to_string();
    Ok(UpdateInfo {
        has_update: is_newer(&latest_version, current_version),
        current_version: current_version.to_string(),
        latest_version,
    })
}

/// True if `latest` > `current`, comparing dot-separated numbers ("0.10.0" > "0.9.1").
/// Pre-release / build suffixes ("-beta", "+1") are ignored.
fn is_newer(latest: &str, current: &str) -> bool {
    fn parts(v: &str) -> Vec<u64> {
        v.split(['-', '+'])
            .next()
            .unwrap_or_default()
            .split('.')
            .map(|p| p.parse().unwrap_or(0))
            .collect()
    }
    let (latest, current) = (parts(latest), parts(current));
    let len = latest.len().max(current.len());
    let at = |v: &[u64], i: usize| v.get(i).copied().unwrap_or(0);
    (0..len)
        .map(|i| at(&latest, i).cmp(&at(&current, i)))
        .find(|o| o.is_ne())
        .is_some_and(|o| o.is_gt())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_newer_compares_numerically() {
        assert!(is_newer("0.3.0", "0.2.0"));
        assert!(is_newer("0.10.0", "0.9.1"));
        assert!(is_newer("1.0", "0.9.9"));
        assert!(!is_newer("0.2.0", "0.2.0"));
        assert!(!is_newer("0.2", "0.2.0"));
        assert!(!is_newer("0.1.9", "0.2.0"));
    }

    #[test]
    fn is_newer_ignores_suffixes() {
        assert!(!is_newer("0.2.0-beta", "0.2.0"));
        assert!(is_newer("0.3.0-rc.1", "0.2.0"));
    }
}
