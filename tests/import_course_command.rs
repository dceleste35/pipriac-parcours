use app::models::Race;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn importing_a_gpx_file_gives_the_race_its_course(app: Application) -> laravel::Result<()> {
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.command_args(["course:import", "10-km", "tests/fixtures/short-loop.gpx"])
        .await
        .assert_successful();

    let course = Race::find_or_fail(race.id)
        .await?
        .course
        .expect("the race has a course");
    assert!(
        (1.17..1.18).contains(&course.distance_km),
        "got {} km",
        course.distance_km
    );
    assert_eq!(course.track.len(), 5);

    Ok(())
}

#[laravel::test]
async fn importing_for_an_unknown_race_fails(app: Application) {
    app.command_args(["course:import", "marathon", "tests/fixtures/short-loop.gpx"])
        .await
        .assert_failed()
        .assert_error_output_contains("no race");
}

#[laravel::test]
async fn importing_a_file_that_is_not_gpx_leaves_the_race_untouched(app: Application) -> laravel::Result<()> {
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.command_args(["course:import", "10-km", "Cargo.toml"])
        .await
        .assert_failed()
        .assert_error_output_contains("can't be used");

    assert!(Race::find_or_fail(race.id).await?.course.is_none());

    Ok(())
}
