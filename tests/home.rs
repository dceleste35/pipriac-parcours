use app::models::{Partner, Race};
use app::support::Course;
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
async fn the_home_page_carries_the_outline_of_the_longest_visible_course(app: Application) -> laravel::Result<()> {
    let short = Course::from_gpx(include_str!("fixtures/short-loop.gpx")).expect("the fixture is valid GPX");
    let long = Course {
        distance_km: short.distance_km * 2.0,
        ..short.clone()
    };
    let hidden = Course {
        distance_km: short.distance_km * 3.0,
        ..short.clone()
    };

    create!(Race::factory() { slug: "color-run", course: (short), course_visible: true }).await?;
    create!(Race::factory() { slug: "10-km", name: "10 km", color: "#fd6204", course: (long), course_visible: true })
        .await?;
    create!(Race::factory() { name: "Trail 18K", course: (hidden) }).await?;
    create!(Race::factory() { name: "Kids Run" }).await?;

    app.get("/")
        .await
        .assert_inertia()
        .equals(
            "runner_course.race",
            json!({ "slug": "10-km", "name": "10 km", "color": "#fd6204" }),
        )
        .has_count("runner_course.outline", 64)
        .equals("runner_course.outline.0", json!([0.0, 0.0, 0.0]));

    Ok(())
}

#[laravel::test]
async fn the_home_page_has_no_course_to_follow_until_a_race_has_one(app: Application) -> laravel::Result<()> {
    create!(Race::factory() { name: "Trail" }).await?;

    app.get("/").await.assert_inertia().equals("runner_course", json!(null));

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
        .equals("site.event_end_date", "2027-04-04")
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
