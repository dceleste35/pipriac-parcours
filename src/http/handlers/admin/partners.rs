use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Partner, PartnerKind, PartnerSummary};
use crate::support::media;

#[laravel::input(fills = Partner)]
#[validate(authenticated)]
pub struct PartnerForm {
    #[validate(invalid = "Choisissez partenaire ou cause soutenue.")]
    pub kind: PartnerKind,
    #[validate(
        required.message("Indiquez le nom."),
        max_length(120).message("Le nom ne peut pas dépasser 120 caractères.")
    )]
    pub name: String,
    pub description: Option<String>,
    #[validate(url.message("Le site doit être une adresse complète, avec https://."))]
    pub url: Option<String>,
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
    let partners = Partner::query()
        .order_by(Partner::kind)
        .order_by(Partner::position)
        .order_by(Partner::name)
        .get()
        .await?;

    Ok(inertia::render(
        "Admin/Partners/Index",
        props! { partners => Partner::summaries(&partners).await? },
    ))
}

pub async fn create() -> Page {
    inertia::render("Admin/Partners/Form", props! { partner => None::<PartnerSummary> })
}

pub async fn store(Valid(mut form): Valid<PartnerForm>) -> laravel::Result<Redirect> {
    let logo_path = media::replace(form.logo.take().as_ref(), "partners", None).await?;

    create!(Partner { logo_path, ..form }).await?;

    Ok(redirect!(index).with("status", "La fiche a été créée."))
}

pub async fn edit(partner: Partner) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Partners/Form",
        props! { partner => partner.summary().await? },
    ))
}

pub async fn update(mut partner: Partner, Valid(mut form): Valid<PartnerForm>) -> laravel::Result<Redirect> {
    let logo_path = media::replace(form.logo.take().as_ref(), "partners", partner.logo_path.clone()).await?;

    update!(partner { logo_path, ..form }).await?;

    Ok(redirect!(index).with("status", "La fiche a été mise à jour."))
}

pub async fn destroy(partner: Partner) -> laravel::Result<Redirect> {
    media::delete(partner.logo_path.as_deref()).await?;
    partner.delete().await?;

    Ok(redirect!(index).with("status", "La fiche a été supprimée."))
}
