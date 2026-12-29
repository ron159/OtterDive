use serde::Serialize;
use std::{fs, io, path::Path, time::UNIX_EPOCH};

// A replacement may share both timestamps and its length with the previous file.
// Read the identity and timestamps from the same metadata snapshot or open handle.
#[cfg(unix)]
fn metadata_and_identity(path: &Path) -> io::Result<(fs::Metadata, String)> {
    use std::os::unix::fs::MetadataExt;
    let metadata = fs::metadata(path)?;
    let id = format!("{}:{}", metadata.dev(), metadata.ino());
    Ok((metadata, id))
}

#[cfg(windows)]
fn metadata_and_identity(path: &Path) -> io::Result<(fs::Metadata, String)> {
    use std::hash::{DefaultHasher, Hash, Hasher};
    // same-file hashes the volume serial number and file index on Windows.
    let handle = same_file::Handle::from_path(path)?;
    let mut id = DefaultHasher::new();
    handle.hash(&mut id);
    Ok((handle.as_file().metadata()?, id.finish().to_string()))
}

// Metadata checks keep polling cheap even for multi-gigabyte log files.
pub fn revision(path: &Path) -> Result<String, String> {
    let (metadata, identity) = match metadata_and_identity(path) {
        Ok(result) => result,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok("missing".into()),
        Err(error) => return Err(error.to_string()),
    };
    let modified = metadata.modified().map_err(|error| error.to_string())?;
    let modified = modified
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    let created = metadata
        .created()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|time| time.as_nanos());
    Ok(format!(
        "{}:{modified}:{created:?}:{}:{identity}",
        metadata.len(),
        metadata.permissions().readonly()
    ))
}

pub fn ensure_revision(path: &Path, expected: &str) -> Result<(), String> {
    if revision(path)? != expected {
        return Err("文件已被外部修改，请重新载入或确认覆盖后再保存".into());
    }
    Ok(())
}

#[derive(Serialize)]
pub struct FileRevision {
    path: String,
    revision: Option<String>,
    error: Option<String>,
}

#[tauri::command]
pub async fn file_revisions(paths: Vec<String>) -> Result<Vec<FileRevision>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        paths
            .into_iter()
            .map(|path| {
                let result = revision(Path::new(&path));
                FileRevision {
                    path,
                    revision: result.as_ref().ok().cloned(),
                    error: result.err(),
                }
            })
            .collect()
    })
    .await
    .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replacement_with_matching_size_and_timestamps_invalidates_revision() {
        #[cfg(target_vendor = "apple")]
        use std::os::darwin::fs::FileTimesExt;
        #[cfg(windows)]
        use std::os::windows::fs::FileTimesExt;

        let path =
            std::env::temp_dir().join(format!("otterdive-same-stamp-{}", std::process::id()));
        let replacement = path.with_extension("next");
        let stamp = UNIX_EPOCH + std::time::Duration::from_secs(1_700_000_000);
        let times = fs::FileTimes::new().set_modified(stamp);
        #[cfg(any(target_vendor = "apple", windows))]
        let times = times.set_created(stamp);
        for (file, text) in [(&path, "before"), (&replacement, "edited")] {
            fs::write(file, text).unwrap();
            fs::File::options()
                .write(true)
                .open(file)
                .unwrap()
                .set_times(times)
                .unwrap();
        }
        let original = revision(&path).unwrap();
        fs::rename(&replacement, &path).unwrap();
        let current = revision(&path).unwrap();
        fs::remove_file(path).unwrap();
        assert_ne!(current, original);
    }

    #[test]
    fn detects_edits_replacement_deletion_and_recreation() {
        let path = std::env::temp_dir().join(format!("otterdive-revision-{}", std::process::id()));
        fs::write(&path, "before").unwrap();
        let initial = revision(&path).unwrap();
        assert_eq!(revision(&path).unwrap(), initial);
        // Same-length edits must be detected by timestamp, not just size.
        fs::write(&path, "edited").unwrap();
        fs::File::options()
            .write(true)
            .open(&path)
            .unwrap()
            .set_times(
                fs::FileTimes::new()
                    .set_modified(UNIX_EPOCH + std::time::Duration::from_secs(1234567890)),
            )
            .unwrap();
        assert!(ensure_revision(&path, &initial).is_err());
        let edited = revision(&path).unwrap();
        let replacement = path.with_extension("replacement");
        fs::write(&replacement, "replacement contents").unwrap();
        fs::remove_file(&path).unwrap();
        fs::rename(replacement, &path).unwrap();
        assert!(ensure_revision(&path, &edited).is_err());
        fs::remove_file(&path).unwrap();
        assert_eq!(revision(&path).unwrap(), "missing");
        fs::write(&path, "recreated").unwrap();
        assert!(ensure_revision(&path, "missing").is_err());
        fs::remove_file(path).unwrap();
    }
}
