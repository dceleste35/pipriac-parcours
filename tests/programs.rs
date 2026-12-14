use app::models::{ProgramItem, Race};
use app::support::Day;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_day_lists_its_own_programme_in_time_order(app: Application) -> laravel::Result<()> {
    let race = create!(Race::factory() { slug: "color-run", name: "Color Run" }).await?;

    create!(ProgramItem::factory() { starts_at: "16:00", title: "Départ de la Color Run", race: &race }).await?;
    create!(ProgramItem::factory() { starts_at: "09:30", title: "Retrait des dossards" }).await?;
    ProgramItem::factory().on(Day::Sunday).create().await?;

    app.get("/programme/samedi")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Program/Show")
        .equals("day", "saturday")
        .has_count("entries", 2)
        .equals("entries.0.title", "Retrait des dossards")
        .equals("entries.0.race", json!(null))
        .equals("entries.1.title", "Départ de la Color Run")
        .equals("entries.1.race.slug", "color-run");

    Ok(())
}

#[laravel::test]
async fn sunday_has_its_own_programme(app: Application) -> laravel::Result<()> {
    ProgramItem::factory().on(Day::Sunday).create().await?;

    app.get("/programme/dimanche")
        .await
        .assert_inertia()
        .equals("day", "sunday")
        .has_count("entries", 1);

    Ok(())
}

#[laravel::test]
async fn there_is_no_programme_for_other_days(app: Application) {
    app.get("/programme/lundi").await.assert_not_found();
}
