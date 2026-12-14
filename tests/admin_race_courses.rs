use app::models::{Race, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn uploading_a_gpx_file_gives_the_race_its_course(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.post("/admin/races/10-km/course")
        .acting_as(&user)
        .attach("gpx", Attachment::from_path("tests/fixtures/short-loop.gpx"))
        .await
        .assert_redirect_to("/admin/races/10-km/edit")
        .assert_session_has("status", "Le parcours a été enregistré.");

    let race = Race::find_or_fail(race.id).await?;
    assert_eq!(race.course.expect("the race has a course").track.len(), 5);
    assert_eq!(race.gpx_path.as_deref(), Some("courses/10-km.gpx"));
    disk.assert_exists("courses/10-km.gpx").await;

    Ok(())
}

#[laravel::test]
async fn a_file_that_is_not_gpx_is_refused(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.post("/admin/races/10-km/course")
        .acting_as(&user)
        .from("/admin/races/10-km/edit")
        .attach("gpx", Attachment::from_data("just some text", "parcours.gpx"))
        .await
        .assert_redirect_back_with_errors(&["gpx"]);

    app.post("/admin/races/10-km/course")
        .acting_as(&user)
        .from("/admin/races/10-km/edit")
        .attach("gpx", Attachment::from_data("<gpx></gpx>", "parcours.txt"))
        .await
        .assert_redirect_back_with_errors(&["gpx"]);

    assert!(Race::find_or_fail(race.id).await?.course.is_none());

    Ok(())
}

#[laravel::test]
async fn a_course_can_be_removed(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.post("/admin/races/10-km/course")
        .acting_as(&user)
        .attach("gpx", Attachment::from_path("tests/fixtures/short-loop.gpx"))
        .await
        .assert_redirect();

    app.delete("/admin/races/10-km/course")
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/races/10-km/edit");

    let race = Race::find_or_fail(race.id).await?;
    assert!(race.course.is_none());
    assert!(race.gpx_path.is_none());
    disk.assert_missing("courses/10-km.gpx").await;

    Ok(())
}
