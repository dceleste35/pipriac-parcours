use laravel::inertia::{self, props};
use laravel::model::create;
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Page, PageSlot};

#[laravel::input]
#[validate(authenticated)]
pub struct PageForm {
    #[validate(
        required.message("Donnez un titre à la page."),
        max_length(120).message("Le titre ne peut pas dépasser 120 caractères.")
    )]
    pub title: String,
    pub intro: Option<String>,
    pub body: Option<String>,
}

#[derive(Serialize)]
struct SlotSummary {
    slug: &'static str,
    title: String,
    is_written: bool,
}

pub async fn index() -> laravel::Result<inertia::Page> {
    let mut slots = Vec::with_capacity(PageSlot::ALL.len());

    for slot in PageSlot::ALL {
        let content = slot.content().await?;

        slots.push(SlotSummary {
            slug: slot.slug(),
            is_written: !content.body.is_empty() || content.intro.is_some(),
            title: content.title,
        });
    }

    Ok(inertia::render("Admin/Pages/Index", props! { slots }))
}

pub async fn edit(Params(slug): Params<String>) -> laravel::Result<inertia::Page> {
    let slot = PageSlot::from_slug(&slug).or_abort(404)?;

    Ok(inertia::render(
        "Admin/Pages/Form",
        props! { page => slot.content().await? },
    ))
}

pub async fn update(Params(slug): Params<String>, Valid(form): Valid<PageForm>) -> laravel::Result<Redirect> {
    let slot = PageSlot::from_slug(&slug).or_abort(404)?;

    Page::update_or_create(
        Page::slug.eq(slot.slug()),
        create!(Page {
            title: form.title,
            intro: form.intro,
            body: form.body.unwrap_or_default(),
            ..
        }),
    )
    .await?;

    Ok(redirect!(index).with("status", "La page a été enregistrée."))
}
