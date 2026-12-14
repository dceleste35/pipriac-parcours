use laravel::storage;

pub const DISK: &str = "public";

/// Public URL of a file the association uploaded, if it uploaded one.
pub async fn url(path: Option<&str>) -> laravel::Result<Option<String>> {
    match path {
        Some(path) => Ok(Some(storage::disk(DISK)?.url(path).await?)),
        None => Ok(None),
    }
}
