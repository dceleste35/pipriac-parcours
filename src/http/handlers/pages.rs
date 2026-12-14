use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Deserialize;

use crate::models::PageSlot;

/// The association's free-text pages, as they appear in the address.
#[derive(Clone, Copy, Deserialize)]
pub enum AssociationPage {
    #[serde(rename = "qui-sommes-nous")]
    About,
    #[serde(rename = "nous-rejoindre")]
    Join,
}

pub async fn show(Params(page): Params<AssociationPage>) -> laravel::Result<inertia::Page> {
    let slot = match page {
        AssociationPage::About => PageSlot::About,
        AssociationPage::Join => PageSlot::Join,
    };

    Ok(inertia::render(
        "Pages/Show",
        props! {
            page => slot.content().await?,
            section => "L’association",
        },
    ))
}
