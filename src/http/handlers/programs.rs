use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Deserialize;

use crate::models::ProgramItem;
use crate::support::Day;

/// The day as it appears in the address: `/programme/samedi`.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DaySlug {
    Samedi,
    Dimanche,
}

pub async fn show(Params(slug): Params<DaySlug>) -> laravel::Result<Page> {
    let (day, title) = match slug {
        DaySlug::Samedi => (Day::Saturday, "Programme du samedi"),
        DaySlug::Dimanche => (Day::Sunday, "Programme du dimanche"),
    };

    let items = ProgramItem::query()
        .filter(ProgramItem::day.eq(day))
        .with(ProgramItem::race)
        .order_by(ProgramItem::starts_at)
        .order_by(ProgramItem::position)
        .get()
        .await?;

    let entries: Vec<_> = items.iter().map(ProgramItem::entry).collect();

    head::merge(Head::new().title(title));

    Ok(inertia::render("Program/Show", props! { day, entries }))
}
