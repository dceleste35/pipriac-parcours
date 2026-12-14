use laravel::http::UploadedFile;
use laravel::storage;

pub const DISK: &str = "public";

/// Public URL of a file the association uploaded, if it uploaded one.
pub async fn url(path: Option<&str>) -> laravel::Result<Option<String>> {
    match path {
        Some(path) => Ok(Some(storage::disk(DISK)?.url(path).await?)),
        None => Ok(None),
    }
}

/// Stores a new upload and removes the file it replaces. Without an upload, the current file stays.
pub async fn replace(
    upload: Option<&UploadedFile>,
    directory: &str,
    current: Option<String>,
) -> laravel::Result<Option<String>> {
    let Some(upload) = upload else {
        return Ok(current);
    };

    let path = upload.store(directory).disk(DISK).await?;
    delete(current.as_deref()).await?;

    Ok(Some(path))
}

pub async fn delete(path: Option<&str>) -> laravel::Result<()> {
    if let Some(path) = path {
        storage::disk(DISK)?.delete(path).await?;
    }

    Ok(())
}
