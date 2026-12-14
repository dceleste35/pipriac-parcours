use app::models::{Page, PageSlot, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_admin_lists_every_page_of_the_site(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    create!(Page::factory().in_slot(PageSlot::Telethon) { title: "Téléthon 2026" }).await?;

    app.get("/admin/pages")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/Pages/Index")
        .has_count("slots", 7)
        .equals("slots.0.title", "Inscription")
        .equals("slots.0.is_written", false)
        .equals("slots.5.title", "Téléthon 2026")
        .equals("slots.5.is_written", true);

    Ok(())
}

#[laravel::test]
async fn a_page_can_be_written_then_rewritten(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.put("/admin/pages/qui-sommes-nous")
        .acting_as(&user)
        .form([
            ("title", "Notre histoire"),
            ("intro", "Depuis 2021."),
            ("body", "Premier jet."),
        ])
        .await
        .assert_redirect_to("/admin/pages");

    app.put("/admin/pages/qui-sommes-nous")
        .acting_as(&user)
        .form([("title", "Notre histoire"), ("intro", ""), ("body", "Version finale.")])
        .await
        .assert_redirect_to("/admin/pages");

    app.assert_database_count("pages", 1).await;
    app.assert_database_has(
        "pages",
        json!({ "slug": "qui-sommes-nous", "title": "Notre histoire", "intro": null, "body": "Version finale." }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn a_page_needs_a_title(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.put("/admin/pages/telethon")
        .acting_as(&user)
        .from("/admin/pages/telethon/edit")
        .form([("title", ""), ("body", "Texte.")])
        .await
        .assert_redirect_back_with_errors(&["title"]);

    Ok(())
}

#[laravel::test]
async fn only_the_pages_of_the_site_can_be_edited(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/admin/pages/tresorerie/edit")
        .acting_as(&user)
        .await
        .assert_not_found();
    app.put("/admin/pages/tresorerie")
        .acting_as(&user)
        .form([("title", "x")])
        .await
        .assert_not_found();

    Ok(())
}
