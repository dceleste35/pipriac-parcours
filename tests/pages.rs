use app::models::{Page, PageSlot};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_page_shows_what_the_association_wrote(app: Application) -> laravel::Result<()> {
    create!(Page::factory().in_slot(PageSlot::About) {
        title: "Notre histoire",
        intro: "Depuis 2021.",
        body: "Tout a commencé à Pipriac.",
    })
    .await?;

    app.get("/association/qui-sommes-nous")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Pages/Show")
        .equals("page.title", "Notre histoire")
        .equals("page.intro", "Depuis 2021.")
        .equals("page.body", "Tout a commencé à Pipriac.");

    Ok(())
}

#[laravel::test]
async fn a_page_nobody_wrote_yet_still_renders_with_its_default_title(app: Application) {
    app.get("/association/nous-rejoindre")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("page.title", "Nous rejoindre")
        .equals("page.body", "");
}

#[laravel::test]
async fn the_telethon_page_renders(app: Application) {
    app.get("/telethon")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Telethon")
        .equals("page.title", "Téléthon");
}

#[laravel::test]
async fn the_registration_page_lists_the_races(app: Application) -> laravel::Result<()> {
    create!(app::models::Race::factory() {
        name: "10 km",
        price: "11 €",
        registration_url: "https://www.klikego.com/inscription/10-km",
        position: 1,
    })
    .await?;
    create!(app::models::Race::factory() { name: "Trail", position: 2 }).await?;

    app.get("/inscription")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Registration")
        .equals("page.title", "Inscription")
        .equals("races.0.price", "11 €")
        // A race with its own sign-up page says so; the others fall back on the event's.
        .equals("races.0.registration_url", "https://www.klikego.com/inscription/10-km")
        .equals("races.1.registration_url", json!(null));

    Ok(())
}

#[laravel::test]
async fn an_unknown_association_page_is_not_found(app: Application) {
    app.get("/association/tresorerie").await.assert_not_found();
}

#[laravel::test]
async fn a_page_is_titled_and_described_by_what_the_association_wrote(app: Application) -> laravel::Result<()> {
    create!(Page::factory().in_slot(PageSlot::Telethon) {
        title: "Téléthon",
        intro: "Courons pour la bonne cause.",
    })
    .await?;

    app.get("/telethon")
        .await
        .assert_head()
        .title("Téléthon · La Perdrilaise")
        .meta("description", "Courons pour la bonne cause.");

    Ok(())
}

#[laravel::test]
async fn an_unknown_address_gets_a_french_not_found_page(app: Application) {
    app.get("/marathon-des-sables")
        .await
        .assert_not_found()
        .assert_head()
        .title("Page introuvable · La Perdrilaise")
        .has("robots");
}
