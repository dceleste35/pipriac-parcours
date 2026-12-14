use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Partner, PartnerKind};

pub async fn index() -> laravel::Result<Page> {
    let partners = Partner::of_kind(PartnerKind::Partner).get().await?;

    Ok(inertia::render(
        "Partners/Index",
        props! {
            page => PageSlot::Partners.content().await?,
            partners => Partner::summaries(&partners).await?,
        },
    ))
}
