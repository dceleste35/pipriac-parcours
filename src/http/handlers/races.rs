use laravel::inertia::{self, Page, props};

use crate::models::Race;

pub async fn show(race: Race) -> laravel::Result<Page> {
    let others = Race::query()
        .filter(Race::id.ne(race.id))
        .scope(Race::in_display_order)
        .get()
        .await?;

    Ok(inertia::render(
        "Races/Show",
        props! {
            race => race.detail().await?,
            others => Race::summaries(&others).await?,
        },
    ))
}
