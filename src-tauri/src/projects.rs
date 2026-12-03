use crate::types::ProjectsFile;
use anyhow::Result;
use std::path::Path;

pub fn read_projects(jdkm_dir: &Path) -> Result<ProjectsFile> {
    let path = jdkm_dir.join("projects.json");
    if !path.exists() {
        return Ok(ProjectsFile::default());
    }
    let content = std::fs::read_to_string(&path)?;
    Ok(serde_json::from_str(&content)?)
}

pub fn write_projects(jdkm_dir: &Path, file: &ProjectsFile) -> Result<()> {
    std::fs::create_dir_all(jdkm_dir)?;
    let content = serde_json::to_string_pretty(file)?;
    std::fs::write(jdkm_dir.join("projects.json"), content)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::ProjectEntry;
    use tempfile::TempDir;

    #[test]
    fn read_returns_empty_when_file_missing() {
        let dir = TempDir::new().unwrap();
        let file = read_projects(dir.path()).unwrap();
        assert!(file.projects.is_empty());
    }

    #[test]
    fn write_then_read_roundtrips() {
        let dir = TempDir::new().unwrap();
        let file = ProjectsFile {
            projects: vec![
                ProjectEntry {
                    path: "/foo/bar".to_string(),
                    jdk_version: Some("21.0.3".to_string()),
                    jdk_source: Some("openjdk".to_string()),
                },
                ProjectEntry {
                    path: "/baz".to_string(),
                    jdk_version: None,
                    jdk_source: None,
                },
            ],
        };
        write_projects(dir.path(), &file).unwrap();
        let read = read_projects(dir.path()).unwrap();
        assert_eq!(read.projects.len(), 2);
        assert_eq!(read.projects[0].path, "/foo/bar");
        assert_eq!(read.projects[0].jdk_version, Some("21.0.3".to_string()));
        assert_eq!(read.projects[1].jdk_version, None);
    }
}
