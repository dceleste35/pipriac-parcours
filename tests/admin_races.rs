use app::models::{Race, User};
use app::support::Day;
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

const VALID: [(&str, &str); 4] = [
    ("name", "Color Run"),
    ("tagline", "Cinq kilomètres de couleurs."),
    ("description", "Une course pour tous."),
    ("color", "#610891"),
];

#[laravel::test]
async fn the_admin_lists_the_races(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    create!(Race::factory() { name: "10 km" }).await?;

    app.get("/admin/races")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/Races/Index")
        .equals("races.0.name", "10 km");

    Ok(())
}

#[laravel::test]
async fn a_race_can_be_created_with_its_logo(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;

    app.post("/admin/races")
        .acting_as(&user)
        .form([
            ("name", "Color Run"),
            ("tagline", "Cinq kilomètres de couleurs."),
            ("description", "Une course pour tous."),
            ("color", "#610891"),
            ("distance_km", "5"),
            ("day", "saturday"),
            ("start_time", "16:00"),
            ("price", ""),
        ])
        .attach("logo", Attachment::fake_image("logo.png", 64, 64))
        .await
        .assert_redirect_to("/admin/races")
        .assert_session_has("status", "La course a été créée.");

    let race = Race::query().filter(Race::slug.eq("color-run")).first_or_fail().await?;
    assert_eq!(race.distance_km, Some(5.0));
    assert_eq!(race.day, Some(Day::Saturday));
    assert_eq!(race.start_time.as_deref(), Some("16:00"));
    assert_eq!(race.price, None);
    disk.assert_exists(&race.logo_path.expect("the logo was stored")).await;

    Ok(())
}

#[laravel::test]
async fn two_races_with_the_same_name_get_different_addresses(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    create!(Race::factory() { slug: "color-run" }).await?;

    app.post("/admin/races")
        .acting_as(&user)
        .form(VALID)
        .await
        .assert_redirect();

    app.assert_database_has("races", json!({ "slug": "color-run-2", "name": "Color Run" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn a_race_needs_valid_information(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/races")
        .acting_as(&user)
        .from("/admin/races/create")
        .form([
            ("name", ""),
            ("tagline", "x"),
            ("description", "x"),
            ("color", "rouge"),
            ("start_time", "9h30"),
        ])
        .await
        .assert_redirect_back_with_errors(&["name", "color", "start_time"]);

    app.assert_database_empty("races").await;

    Ok(())
}

#[laravel::test]
async fn a_logo_must_be_an_image(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/races")
        .acting_as(&user)
        .from("/admin/races/create")
        .form(VALID)
        .attach("logo", Attachment::from_data("not an image", "logo.png"))
        .await
        .assert_redirect_back_with_errors(&["logo"]);

    Ok(())
}

#[laravel::test]
async fn a_race_can_be_updated_and_keeps_its_address(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    disk.put("races/old.png", "old").await?;
    let race = create!(Race::factory() { slug: "color-run", logo_path: "races/old.png", record: "17’30" }).await?;

    app.put("/admin/races/color-run")
        .acting_as(&user)
        .form([
            ("name", "La Color"),
            ("tagline", "Nouvelle accroche."),
            ("description", "Nouveau texte."),
            ("color", "#112233"),
            ("position", "3"),
        ])
        .attach("logo", Attachment::fake_image("new.png", 64, 64))
        .await
        .assert_redirect_to("/admin/races");

    let race = Race::find_or_fail(race.id).await?;
    assert_eq!(race.slug, "color-run");
    assert_eq!(race.name, "La Color");
    assert_eq!(race.position, 3);
    assert_eq!(race.record, None);
    disk.assert_missing("races/old.png").await;
    disk.assert_exists(&race.logo_path.expect("the new logo was stored"))
        .await;

    Ok(())
}

#[laravel::test]
async fn updating_without_a_new_logo_keeps_the_current_one(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    disk.put("races/logo.png", "logo").await?;
    let race = create!(Race::factory() { slug: "color-run", logo_path: "races/logo.png" }).await?;

    app.put("/admin/races/color-run")
        .acting_as(&user)
        .form(VALID)
        .await
        .assert_redirect();

    assert_eq!(
        Race::find_or_fail(race.id).await?.logo_path.as_deref(),
        Some("races/logo.png")
    );
    disk.assert_exists("races/logo.png").await;

    Ok(())
}

#[laravel::test]
async fn a_race_can_be_deleted_with_its_files(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    disk.put("races/logo.png", "logo").await?;
    disk.put("courses/color-run.gpx", "<gpx/>").await?;
    let race = create!(Race::factory() {
        slug: "color-run",
        logo_path: "races/logo.png",
        gpx_path: "courses/color-run.gpx",
    })
    .await?;

    app.delete("/admin/races/color-run")
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/races");

    app.assert_model_missing(&race).await;
    disk.assert_missing("races/logo.png").await;
    disk.assert_missing("courses/color-run.gpx").await;

    Ok(())
}
