use laravel::inertia::{self, Page, props};

use crate::models::{Album, PageSlot};

pub async fn index() -> laravel::Result<Page> {
    let albums = Album::query()
        .order_by(Album::year.desc())
        .order_by(Album::position)
        .order_by(Album::title)
        .get()
        .await?;

    Ok(inertia::render(
        "Gallery/Index",
        props! {
            page => PageSlot::Gallery.content().await?,
            albums => Album::summaries(&albums).await?,
        },
    ))
}
