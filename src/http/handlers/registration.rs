use laravel::head;
use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Race};

pub async fn show() -> laravel::Result<Page> {
    let races = Race::query().scope(Race::in_display_order).get().await?;
    let page = PageSlot::Registration.content().await?;

    head::merge(page.head());

    Ok(inertia::render(
        "Registration",
        props! {
            page,
            races => Race::summaries(&races).await?,
        },
    ))
}
