use app::models::Album;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_gallery_shows_the_latest_albums_first(app: Application) -> laravel::Result<()> {
    create!(Album::factory() { title: "Color Run", year: 2025 }).await?;
    create!(Album::factory() {
        title: "Trail",
        year: 2026,
        url: "https://example.com/trail",
        credit: "@hugo",
    })
    .await?;

    app.get("/galerie")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Gallery/Index")
        .equals("page.title", "Galerie")
        .has_count("albums", 2)
        .equals("albums.0.title", "Trail")
        .equals("albums.0.url", "https://example.com/trail")
        .equals("albums.0.cover_url", json!(null));

    Ok(())
}
