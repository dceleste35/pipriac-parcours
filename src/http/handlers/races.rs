use laravel::head::{self, Head, OgImage};
use laravel::inertia::{self, Page, props};

use crate::models::Race;

pub async fn show(race: Race) -> laravel::Result<Page> {
    let others = Race::query()
        .filter(Race::id.ne(race.id))
        .scope(Race::in_display_order)
        .get()
        .await?;

    let race = race.public_detail().await?;
    let head = Head::new().title(&race.summary.name).description(&race.summary.tagline);

    head::merge(match &race.summary.logo_url {
        Some(logo) => head.og_image(OgImage::new(logo).alt(format!("Logo {}", race.summary.name))),
        None => head,
    });

    Ok(inertia::render(
        "Races/Show",
        props! {
            race,
            others => Race::summaries(&others).await?,
        },
    ))
}
