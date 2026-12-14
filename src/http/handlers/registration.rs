use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Race};

pub async fn show() -> laravel::Result<Page> {
    let races = Race::query().scope(Race::in_display_order).get().await?;

    Ok(inertia::render(
        "Registration",
        props! {
            page => PageSlot::Registration.content().await?,
            races => Race::summaries(&races).await?,
        },
    ))
}
