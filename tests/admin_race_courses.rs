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
    assert!(!race.course_visible);

    let path = race.gpx_path.expect("the race has a GPX file");
    assert!(path.ends_with("/10-km.gpx"));
    assert_ne!(
        path, "courses/10-km.gpx",
        "the address of a hidden file can't be guessed"
    );
    disk.assert_exists(&path).await;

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
    let path = Race::find_or_fail(race.id)
        .await?
        .gpx_path
        .expect("the race has a GPX file");

    app.put("/admin/races/10-km/course")
        .acting_as(&user)
        .form([("visible", "true")])
        .await
        .assert_redirect();

    app.delete("/admin/races/10-km/course")
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/races/10-km/edit");

    let race = Race::find_or_fail(race.id).await?;
    assert!(race.course.is_none());
    assert!(race.gpx_path.is_none());
    assert!(!race.course_visible);
    disk.assert_missing(&path).await;

    Ok(())
}

#[laravel::test]
async fn a_course_can_be_shown_then_hidden_again(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;
    let user = User::factory().create().await?;
    disk.put("courses/known/10-km.gpx", "<gpx/>").await?;
    let race = create!(Race::factory() { slug: "10-km", gpx_path: "courses/known/10-km.gpx" }).await?;

    app.put("/admin/races/10-km/course")
        .acting_as(&user)
        .form([("visible", "true")])
        .await
        .assert_redirect_to("/admin/races/10-km/edit")
        .assert_session_has("status", "Le parcours est visible sur le site.");

    let shown = Race::find_or_fail(race.id).await?;
    assert!(shown.course_visible);
    assert_eq!(shown.gpx_path.as_deref(), Some("courses/known/10-km.gpx"));

    app.put("/admin/races/10-km/course")
        .acting_as(&user)
        .form([("visible", "false")])
        .await
        .assert_redirect_to("/admin/races/10-km/edit")
        .assert_session_has("status", "Le parcours est masqué.");

    let hidden = Race::find_or_fail(race.id).await?;
    assert!(!hidden.course_visible);
    disk.assert_missing("courses/known/10-km.gpx").await;
    disk.assert_exists(&hidden.gpx_path.expect("the race keeps its GPX file"))
        .await;

    Ok(())
}

#[laravel::test]
async fn a_guest_cannot_show_a_course(app: Application) -> laravel::Result<()> {
    let race = create!(Race::factory() { slug: "10-km" }).await?;

    app.put("/admin/races/10-km/course")
        .form([("visible", "true")])
        .await
        .assert_redirect_to("/connexion");

    assert!(!Race::find_or_fail(race.id).await?.course_visible);

    Ok(())
}
