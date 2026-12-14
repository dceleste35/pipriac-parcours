use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::str::Str;

use crate::models::{Race, RaceDetail};
use crate::support::{Day, media};

#[laravel::input(fills = Race)]
#[validate(authenticated)]
pub struct RaceForm {
    #[validate(
        required.message("Donnez un nom à la course."),
        max_length(80).message("Le nom ne peut pas dépasser 80 caractères.")
    )]
    pub name: String,
    #[validate(
        required.message("Ajoutez une phrase d’accroche."),
        max_length(160).message("L’accroche ne peut pas dépasser 160 caractères.")
    )]
    pub tagline: String,
    #[validate(required.message("Ajoutez une description."))]
    pub description: String,
    #[validate(
        between(0.1, 500.0).message("La distance doit être comprise entre 0,1 et 500 km."),
        invalid = "La distance doit être un nombre, comme 5 ou 10.5."
    )]
    pub distance_km: Option<f64>,
    #[validate(invalid = "Choisissez samedi ou dimanche.")]
    pub day: Option<Day>,
    #[validate(regex(r"\A([01]\d|2[0-3]):[0-5]\d\z").message("L’heure s’écrit comme 09:30."))]
    pub start_time: Option<String>,
    #[validate(max_length(40).message("Le tarif ne peut pas dépasser 40 caractères."))]
    pub price: Option<String>,
    #[validate(max_length(40).message("Le record ne peut pas dépasser 40 caractères."))]
    pub record: Option<String>,
    #[validate(
        required.message("Choisissez une couleur."),
        hex_color.message("La couleur s’écrit comme #9c0e0e.")
    )]
    pub color: String,
    #[validate(url.message("Le lien d’inscription doit être une adresse complète, avec https://."))]
    pub registration_url: Option<String>,
    #[serde(default)]
    #[validate(invalid = "L’ordre d’affichage doit être un nombre entier.")]
    pub position: i32,
    #[fill(skip)]
    #[validate(
        image.message("Le logo doit être une image JPEG, PNG ou WebP."),
        max_kilobytes(2048).message("Le logo ne peut pas dépasser 2 Mo.")
    )]
    pub logo: Option<UploadedFile>,
}

pub async fn index() -> laravel::Result<Page> {
    let races = Race::query().scope(Race::in_display_order).get().await?;

    Ok(inertia::render(
        "Admin/Races/Index",
        props! { races => Race::summaries(&races).await? },
    ))
}

pub async fn create() -> Page {
    inertia::render("Admin/Races/Form", props! { race => None::<RaceDetail> })
}

pub async fn store(Valid(mut form): Valid<RaceForm>) -> laravel::Result<Redirect> {
    let slug = free_slug(&form.name).await?;
    let logo_path = media::replace(form.logo.take().as_ref(), "races", None).await?;

    create!(Race {
        slug,
        logo_path,
        ..form
    })
    .await?;

    Ok(redirect!(index).with("status", "La course a été créée."))
}

pub async fn edit(race: Race) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Races/Form",
        props! { race => race.detail().await? },
    ))
}

pub async fn update(mut race: Race, Valid(mut form): Valid<RaceForm>) -> laravel::Result<Redirect> {
    let logo_path = media::replace(form.logo.take().as_ref(), "races", race.logo_path.clone()).await?;

    update!(race { logo_path, ..form }).await?;

    Ok(redirect!(index).with("status", "La course a été mise à jour."))
}

pub async fn destroy(race: Race) -> laravel::Result<Redirect> {
    media::delete(race.logo_path.as_deref()).await?;
    media::delete(race.gpx_path.as_deref()).await?;
    race.delete().await?;

    Ok(redirect!(index).with("status", "La course a été supprimée."))
}

/// The address of a race never changes once created, so links to it keep working.
async fn free_slug(name: &str) -> laravel::Result<String> {
    let base = name.slug();
    let mut slug = base.clone();
    let mut suffix = 2;

    while Race::query().filter(Race::slug.eq(&slug)).exists().await? {
        slug = format!("{base}-{suffix}");
        suffix += 1;
    }

    Ok(slug)
}
