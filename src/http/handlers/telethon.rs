use laravel::inertia::{self, Page, props};

use crate::models::PageSlot;

pub async fn show() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Telethon",
        props! { page => PageSlot::Telethon.content().await? },
    ))
}
