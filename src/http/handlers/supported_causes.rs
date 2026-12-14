use laravel::inertia::{self, Page, props};

use crate::models::{PageSlot, Partner, PartnerKind};

pub async fn index() -> laravel::Result<Page> {
    let causes = Partner::of_kind(PartnerKind::Supported).get().await?;

    Ok(inertia::render(
        "Partners/Index",
        props! {
            page => PageSlot::SupportedCauses.content().await?,
            partners => Partner::summaries(&causes).await?,
        },
    ))
}
