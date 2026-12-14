use laravel::inertia::{self, Page, props};

use crate::models::{Album, Partner, ProgramItem, Race};

#[laravel::auth::page(home)]
pub async fn show() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Dashboard",
        props! {
            races => Race::query().count().await?,
            program_items => ProgramItem::query().count().await?,
            partners => Partner::query().count().await?,
            albums => Album::query().count().await?,
        },
    ))
}
