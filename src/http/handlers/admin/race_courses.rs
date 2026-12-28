use laravel::http::UploadedFile;
use laravel::model::update;
use laravel::prelude::*;
use laravel::storage;
use laravel::str;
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

#[laravel::input]
#[validate(authenticated)]
pub struct CourseVisibility {
    #[validate(
        required.message("Choisissez si le parcours est visible."),
        invalid = "Choisissez si le parcours est visible."
    )]
    pub visible: bool,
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
        .store_as(private_directory(), format!("{slug}.gpx"))
        .disk(media::DISK)
        .await?;
    update!(race { gpx_path }).await?;

    Ok(redirect!(races::edit, &race).with("status", "Le parcours a été enregistré."))
}

pub async fn update(mut race: Race, Valid(form): Valid<CourseVisibility>) -> laravel::Result<Redirect> {
    let mut gpx_path = race.gpx_path.clone();

    // Visitors may have kept the file's address while the course was visible, so hiding it moves the file.
    if race.course_visible
        && !form.visible
        && let Some(current) = &gpx_path
    {
        let hidden = format!("{}/{}.gpx", private_directory(), race.slug);
        storage::disk(media::DISK)?.move_to(current, &hidden).await?;
        gpx_path = Some(hidden);
    }

    update!(race {
        gpx_path,
        course_visible: form.visible
    })
    .await?;

    let status = if form.visible {
        "Le parcours est visible sur le site."
    } else {
        "Le parcours est masqué."
    };

    Ok(redirect!(races::edit, &race).with("status", status))
}

pub async fn destroy(mut race: Race) -> laravel::Result<Redirect> {
    media::delete(race.gpx_path.as_deref()).await?;
    update!(race {
        gpx_path: None::<String>,
        course: None::<Course>,
        course_visible: false
    })
    .await?;

    Ok(redirect!(races::edit, &race).with("status", "Le parcours a été retiré."))
}

/// The disk is public, so a file is kept from visitors by an address nobody can guess.
fn private_directory() -> String {
    format!("courses/{}", str::random(40))
}
