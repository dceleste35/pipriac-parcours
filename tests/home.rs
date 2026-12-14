use app::models::{Partner, Race};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_home_page_lists_the_races_in_display_order(app: Application) -> laravel::Result<()> {
    create!(Race::factory() { name: "Trail", position: 2 }).await?;
    create!(Race::factory() { name: "Color Run", position: 1 }).await?;

    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Home")
        .has_count("races", 2)
        .equals("races.0.name", "Color Run")
        .equals("races.1.name", "Trail");

    Ok(())
}

#[laravel::test]
async fn the_home_page_shows_partners_but_not_supported_causes(app: Application) -> laravel::Result<()> {
    create!(Partner::factory() { name: "Boulangerie du Bourg" }).await?;
    Partner::factory().supported().create().await?;

    app.get("/")
        .await
        .assert_inertia()
        .has_count("partners", 1)
        .equals("partners.0.name", "Boulangerie du Bourg");

    Ok(())
}

#[laravel::test]
async fn every_page_knows_the_next_edition(app: Application) {
    app.get("/")
        .await
        .assert_inertia()
        .equals("site.event_date", "2027-04-03")
        .has("site.registration_url");
}

#[laravel::test]
async fn the_home_page_has_its_own_title_and_a_sharing_image(app: Application) {
    app.get("/")
        .await
        .assert_head()
        .title("La Perdrilaise — courses solidaires à Pipriac")
        .has("og:image")
        .has("description");
}
