use laravel::http::UploadedFile;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::actions;
use crate::http::handlers::admin::races;
use crate::models::Race;
use crate::support::{Course, CourseError, media};

#[laravel::input]
#[validate(authenticated)]
pub struct CourseUpload {
    #[validate(
        required.message("Choisissez un fichier GPX."),
        extensions("gpx").message("Le parcours doit être un fichier .gpx."),
        max_kilobytes(5120).message("Le fichier GPX ne peut pas dépasser 5 Mo.")
    )]
    pub gpx: UploadedFile,
}

pub async fn store(race: Race, Valid(form): Valid<CourseUpload>) -> laravel::Result<Redirect> {
    let bytes = form.gpx.bytes().await?;
    let slug = race.slug.clone();
    let previous = race.gpx_path.clone();

    let mut race = match actions::races::attach_course(race, &String::from_utf8_lossy(&bytes)).await? {
        Ok(race) => race,
        Err(CourseError::InvalidXml) => invalid!(gpx => "Ce fichier n’est pas un GPX valide."),
        Err(CourseError::Empty) => invalid!(gpx => "Ce fichier GPX ne contient aucun tracé."),
        Err(CourseError::InvalidPoint) => invalid!(gpx => "Un point de ce fichier GPX a des coordonnées invalides."),
    };

    media::delete(previous.as_deref()).await?;
    let gpx_path = form
        .gpx
        .store_as("courses", format!("{slug}.gpx"))
        .disk(media::DISK)
        .await?;
    update!(race { gpx_path }).await?;

    Ok(redirect!(races::edit, &race).with("status", "Le parcours a été enregistré."))
}

pub async fn destroy(mut race: Race) -> laravel::Result<Redirect> {
    media::delete(race.gpx_path.as_deref()).await?;
    update!(race {
        gpx_path: None::<String>,
        course: None::<Course>
    })
    .await?;

    Ok(redirect!(races::edit, &race).with("status", "Le parcours a été retiré."))
}
