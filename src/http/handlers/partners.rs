use laravel::head;
use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Partner, PartnerKind};

pub async fn index() -> laravel::Result<Page> {
    let partners = Partner::of_kind(PartnerKind::Partner).get().await?;

    let page = PageSlot::Partners.content().await?;

    head::merge(page.head());

    Ok(inertia::render(
        "Partners/Index",
        props! {
            page,
            partners => Partner::summaries(&partners).await?,
        },
    ))
}
