use app::models::{Album, User};
use laravel::testing::prelude::*;

#[laravel::test]
async fn an_album_can_be_added(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/albums")
        .acting_as(&user)
        .form([
            ("title", "Color Run"),
            ("year", "2027"),
            ("url", "https://example.com/album"),
            ("credit", "@hugo"),
        ])
        .await
        .assert_redirect_to("/admin/albums");

    app.assert_database_has(
        "albums",
        json!({ "title": "Color Run", "year": 2027, "url": "https://example.com/album" }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn an_album_needs_a_title_and_a_plausible_year(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/admin/albums")
        .acting_as(&user)
        .from("/admin/albums/create")
        .form([("title", ""), ("year", "1900")])
        .await
        .assert_redirect_back_with_errors(&["title", "year"]);

    app.assert_database_empty("albums").await;

    Ok(())
}

#[laravel::test]
async fn an_album_can_be_updated_and_deleted(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let album = Album::factory().create().await?;
    let address = format!("/admin/albums/{}", album.id);

    app.put(&address)
        .acting_as(&user)
        .form([("title", "Trail semi-nocturne"), ("year", "2026")])
        .await
        .assert_redirect_to("/admin/albums");

    assert_eq!(Album::find_or_fail(album.id).await?.title, "Trail semi-nocturne");

    app.delete(&address)
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin/albums");
    app.assert_model_missing(&album).await;

    Ok(())
}
