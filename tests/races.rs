use app::models::Race;
use app::support::Course;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_race_has_its_own_page(app: Application) -> laravel::Result<()> {
    create!(Race::factory() {
        slug: "color-run",
        name: "Color Run",
        distance_km: 5.0,
        record: "17’30",
    })
    .await?;
    create!(Race::factory() { name: "10 km" }).await?;

    app.get("/courses/color-run")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Races/Show")
        .equals("race.name", "Color Run")
        .equals("race.distance_km", 5.0)
        .equals("race.record", "17’30")
        .equals("race.course", json!(null))
        .has_count("others", 1)
        .equals("others.0.name", "10 km");

    Ok(())
}

#[laravel::test]
async fn a_race_page_carries_its_visible_course(app: Application) -> laravel::Result<()> {
    let course = Course::from_gpx(include_str!("fixtures/short-loop.gpx")).expect("the fixture is valid GPX");
    create!(Race::factory() { slug: "10-km", course: (course.clone()), course_visible: true }).await?;

    app.get("/courses/10-km")
        .await
        .assert_inertia()
        .equals("race.course.distance_km", course.distance_km)
        .has_count("race.course.track", course.track.len());

    Ok(())
}

#[laravel::test]
async fn a_race_keeps_its_course_hidden_by_default(app: Application) -> laravel::Result<()> {
    let course = Course::from_gpx(include_str!("fixtures/short-loop.gpx")).expect("the fixture is valid GPX");
    create!(Race::factory() { slug: "10-km", course, gpx_path: "courses/secret/10-km.gpx" }).await?;

    app.get("/courses/10-km")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("race.course", json!(null))
        .equals("race.gpx_url", json!(null));

    Ok(())
}

#[laravel::test]
async fn an_unknown_race_is_not_found(app: Application) {
    app.get("/courses/marathon").await.assert_not_found();
}

#[laravel::test]
async fn a_race_page_is_titled_and_described_after_the_race(app: Application) -> laravel::Result<()> {
    create!(Race::factory() {
        slug: "color-run",
        name: "Color Run",
        tagline: "Cinq kilomètres de couleurs.",
    })
    .await?;

    app.get("/courses/color-run")
        .await
        .assert_head()
        .title("Color Run · La Perdrilaise")
        .meta("description", "Cinq kilomètres de couleurs.");

    Ok(())
}
