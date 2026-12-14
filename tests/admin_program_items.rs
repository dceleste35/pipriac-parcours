use app::models::{ProgramItem, Race, User};
use app::support::Day;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_admin_lists_the_programme(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    ProgramItem::factory().on(Day::Sunday).at("10:00").create().await?;
    ProgramItem::factory().on(Day::Saturday).at("16:00").create().await?;

    app.get("/admin/program-items")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/ProgramItems/Index")
        .has_count("entries", 2)
        .equals("entries.0.day", "saturday");

    Ok(())
}

#[laravel::test]
async fn a_programme_moment_can_be_added_for_a_race(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let race = Race::factory().create().await?;

    app.post("/admin/program-items")
        .acting_as(&user)
        .form([
            ("day", "sunday"),
            ("starts_at", "10:45"),
            ("title", "Départ du 10 km"),
            ("description", ""),
            ("race_id", race.id.to_string().as_str()),
        ])
        .await
        .assert_redirect_to("/admin/program-items");

    app.assert_database_has(
        "program_items",
        json!({ "day": "sunday", "starts_at": "10:45", "title": "Départ du 10 km", "race_id": race.id }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn a_programme_moment_needs_a_day_a_time_and_a_title(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/program-items")
        .acting_as(&user)
        .from("/admin/program-items/create")
        .form([
            ("day", "lundi"),
            ("starts_at", "10h45"),
            ("title", ""),
            ("race_id", "999999"),
        ])
        .await
        .assert_redirect_back_with_errors(&["day", "starts_at", "title", "race_id"]);

    app.assert_database_empty("program_items").await;

    Ok(())
}

#[laravel::test]
async fn a_programme_moment_can_be_updated_and_removed(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let item = ProgramItem::factory().create().await?;
    let address = format!("/admin/program-items/{}", item.id);

    app.put(&address)
        .acting_as(&user)
        .form([
            ("day", "sunday"),
            ("starts_at", "08:00"),
            ("title", "Retrait des dossards"),
        ])
        .await
        .assert_redirect_to("/admin/program-items");

    let updated = ProgramItem::find_or_fail(item.id).await?;
    assert_eq!(updated.day, Day::Sunday);
    assert_eq!(updated.title, "Retrait des dossards");

    app.delete(&address)
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/program-items");
    app.assert_model_missing(&item).await;

    Ok(())
}
