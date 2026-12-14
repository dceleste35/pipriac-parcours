use app::models::Partner;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_partners_page_lists_partners_only(app: Application) -> laravel::Result<()> {
    create!(Partner::factory() { name: "Boulangerie du Bourg", position: 1 }).await?;
    create!(Partner::factory() { name: "Atelier Vélo", position: 0 }).await?;
    Partner::factory().supported().create().await?;

    app.get("/association/partenaires")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Partners/Index")
        .equals("page.title", "Nos partenaires")
        .has_count("partners", 2)
        .equals("partners.0.name", "Atelier Vélo");

    Ok(())
}

#[laravel::test]
async fn the_supported_causes_page_lists_causes_only(app: Application) -> laravel::Result<()> {
    Partner::factory().create().await?;
    create!(Partner::factory().supported() {
        name: "L’étoile de Marin",
        description: "800 € remis en 2026.",
    })
    .await?;

    app.get("/association/nous-les-soutenons")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("page.title", "Nous les soutenons")
        .has_count("partners", 1)
        .equals("partners.0.description", "800 € remis en 2026.");

    Ok(())
}
