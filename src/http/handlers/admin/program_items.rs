use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{ProgramItem, Race};
use crate::support::Day;

#[laravel::input(fills = ProgramItem)]
#[validate(authenticated)]
pub struct ProgramItemForm {
    #[validate(invalid = "Choisissez samedi ou dimanche.")]
    pub day: Day,
    #[validate(
        required.message("Indiquez l’heure."),
        regex(r"\A([01]\d|2[0-3]):[0-5]\d\z").message("L’heure s’écrit comme 09:30.")
    )]
    pub starts_at: String,
    #[validate(
        required.message("Donnez un titre à ce moment du programme."),
        max_length(120).message("Le titre ne peut pas dépasser 120 caractères.")
    )]
    pub title: String,
    pub description: Option<String>,
    #[validate(exists(Race::id).message("Cette course n’existe plus."))]
    pub race_id: Option<u64>,
    #[serde(default)]
    #[validate(invalid = "L’ordre d’affichage doit être un nombre entier.")]
    pub position: i32,
}

#[derive(Serialize)]
struct RaceOption {
    id: u64,
    name: String,
}

pub async fn index() -> laravel::Result<Page> {
    let items = ProgramItem::query()
        .with(ProgramItem::race)
        .order_by(ProgramItem::day)
        .order_by(ProgramItem::starts_at)
        .order_by(ProgramItem::position)
        .get()
        .await?;

    let entries: Vec<_> = items.iter().map(ProgramItem::entry).collect();

    Ok(inertia::render("Admin/ProgramItems/Index", props! { entries }))
}

pub async fn create() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/ProgramItems/Form",
        props! { item => None::<ProgramItem>, races => race_options().await? },
    ))
}

pub async fn store(Valid(form): Valid<ProgramItemForm>) -> laravel::Result<Redirect> {
    create!(ProgramItem { ..form }).await?;

    Ok(redirect!(index).with("status", "Le programme a été complété."))
}

pub async fn edit(program_item: ProgramItem) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/ProgramItems/Form",
        props! { item => program_item, races => race_options().await? },
    ))
}

pub async fn update(mut program_item: ProgramItem, Valid(form): Valid<ProgramItemForm>) -> laravel::Result<Redirect> {
    update!(program_item { ..form }).await?;

    Ok(redirect!(index).with("status", "Le programme a été mis à jour."))
}

pub async fn destroy(program_item: ProgramItem) -> laravel::Result<Redirect> {
    program_item.delete().await?;

    Ok(redirect!(index).with("status", "Ce moment a été retiré du programme."))
}

async fn race_options() -> laravel::Result<Vec<RaceOption>> {
    let races = Race::query().scope(Race::in_display_order).get().await?;

    Ok(races
        .into_iter()
        .map(|race| RaceOption {
            id: race.id,
            name: race.name,
        })
        .collect())
}
