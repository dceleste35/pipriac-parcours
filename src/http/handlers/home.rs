use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};

use crate::models::{Partner, PartnerKind, Race};

pub async fn show() -> laravel::Result<Page> {
    let races = Race::query().scope(Race::in_display_order).get().await?;
    let partners = Partner::of_kind(PartnerKind::Partner).get().await?;

    head::merge(Head::new().exact_title("La Perdrilaise — courses solidaires à Pipriac"));

    Ok(inertia::render(
        "Home",
        props! {
            races => Race::summaries(&races).await?,
            runner_course => Race::runner_course(&races),
            partners => Partner::summaries(&partners).await?,
        },
    ))
}
