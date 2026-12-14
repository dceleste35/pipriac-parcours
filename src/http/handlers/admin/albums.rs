use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Album, AlbumSummary};
use crate::support::media;

#[laravel::input(fills = Album)]
#[validate(authenticated)]
pub struct AlbumForm {
    #[validate(
        required.message("Donnez un titre à l’album."),
        max_length(120).message("Le titre ne peut pas dépasser 120 caractères.")
    )]
    pub title: String,
    #[validate(
        between(2000, 2100).message("L’année doit être comprise entre 2000 et 2100."),
        invalid = "L’année s’écrit comme 2026."
    )]
    pub year: i32,
    #[validate(url.message("Le lien doit être une adresse complète, avec https://."))]
    pub url: Option<String>,
    #[validate(max_length(120).message("Le crédit ne peut pas dépasser 120 caractères."))]
    pub credit: Option<String>,
    #[serde(default)]
    #[validate(invalid = "L’ordre d’affichage doit être un nombre entier.")]
    pub position: i32,
    #[fill(skip)]
    #[validate(
        image.message("La couverture doit être une image JPEG, PNG ou WebP."),
        max_kilobytes(4096).message("La couverture ne peut pas dépasser 4 Mo.")
    )]
    pub cover: Option<UploadedFile>,
}

pub async fn index() -> laravel::Result<Page> {
    let albums = Album::query()
        .order_by(Album::year.desc())
        .order_by(Album::position)
        .order_by(Album::title)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Albums/Index",
        props! { albums => Album::summaries(&albums).await? },
    ))
}

pub async fn create() -> Page {
    inertia::render("Admin/Albums/Form", props! { album => None::<AlbumSummary> })
}

pub async fn store(Valid(mut form): Valid<AlbumForm>) -> laravel::Result<Redirect> {
    let cover_path = media::replace(form.cover.take().as_ref(), "albums", None).await?;

    create!(Album { cover_path, ..form }).await?;

    Ok(redirect!(index).with("status", "L’album a été créé."))
}

pub async fn edit(album: Album) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Albums/Form",
        props! { album => album.summary().await? },
    ))
}

pub async fn update(mut album: Album, Valid(mut form): Valid<AlbumForm>) -> laravel::Result<Redirect> {
    let cover_path = media::replace(form.cover.take().as_ref(), "albums", album.cover_path.clone()).await?;

    update!(album { cover_path, ..form }).await?;

    Ok(redirect!(index).with("status", "L’album a été mis à jour."))
}

pub async fn destroy(album: Album) -> laravel::Result<Redirect> {
    media::delete(album.cover_path.as_deref()).await?;
    album.delete().await?;

    Ok(redirect!(index).with("status", "L’album a été supprimé."))
}
