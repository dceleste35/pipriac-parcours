use laravel::head;
use laravel::inertia::{self, Page, props};

use crate::models::PageSlot;

pub async fn show() -> laravel::Result<Page> {
    let page = PageSlot::Telethon.content().await?;

    head::merge(page.head());

    Ok(inertia::render("Telethon", props! { page }))
}
