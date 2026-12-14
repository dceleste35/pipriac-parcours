use laravel::head;
use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Partner, PartnerKind};

pub async fn index() -> laravel::Result<Page> {
    let causes = Partner::of_kind(PartnerKind::Supported).get().await?;

    let page = PageSlot::SupportedCauses.content().await?;

    head::merge(page.head());

    Ok(inertia::render(
        "Partners/Index",
        props! {
            page,
            partners => Partner::summaries(&causes).await?,
        },
    ))
}
