use laravel::inertia::{self, Page, props};

use crate::models::{Partner, PartnerKind, Race};

pub async fn show() -> laravel::Result<Page> {
    let races = Race::query().scope(Race::in_display_order).get().await?;
    let partners = Partner::of_kind(PartnerKind::Partner).get().await?;

    Ok(inertia::render(
        "Home",
        props! {
            races => Race::summaries(&races).await?,
            partners => Partner::summaries(&partners).await?,
        },
    ))
}
