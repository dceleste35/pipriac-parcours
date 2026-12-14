use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_see_the_login_page(app: Application) {
    app.get("/connexion")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Auth/Login");
}

#[laravel::test]
async fn an_account_can_sign_in(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { email: "claire@example.com", password: "un-mot-de-passe" }).await?;

    app.post("/connexion")
        .form([("email", "Claire@Example.com"), ("password", "un-mot-de-passe")])
        .await
        .assert_redirect_to("/admin")
        .assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn a_wrong_password_is_refused(app: Application) -> laravel::Result<()> {
    create!(User::factory() { email: "claire@example.com", password: "un-mot-de-passe" }).await?;

    app.post("/connexion")
        .from("/connexion")
        .form([("email", "claire@example.com"), ("password", "autre-chose")])
        .await
        .assert_redirect_back_with_errors(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn signed_in_accounts_skip_the_login_page(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/connexion")
        .acting_as(&user)
        .await
        .assert_redirect_to("/admin");

    Ok(())
}

#[laravel::test]
async fn an_account_can_sign_out(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/deconnexion")
        .acting_as(&user)
        .await
        .assert_redirect_to("/")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn guests_are_sent_to_the_login_page_from_the_admin(app: Application) {
    for path in [
        "/admin",
        "/admin/races",
        "/admin/program-items",
        "/admin/partners",
        "/admin/albums",
        "/admin/pages",
    ] {
        app.get(path).await.assert_redirect_to("/connexion");
    }
}

#[laravel::test]
async fn guests_cannot_change_anything(app: Application) {
    app.post("/admin/races")
        .form([("name", "Marathon")])
        .await
        .assert_redirect_to("/connexion");
    app.put("/admin/pages/telethon")
        .form([("title", "Piraté")])
        .await
        .assert_redirect_to("/connexion");

    app.assert_database_empty("races").await;
    app.assert_database_empty("pages").await;
}

#[laravel::test]
async fn the_dashboard_counts_the_content(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    app::models::Race::factory().count(2).create().await?;

    app.get("/admin")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin/Dashboard")
        .equals("races", 2)
        .equals("albums", 0);

    Ok(())
}

#[laravel::test]
async fn the_login_page_and_the_admin_stay_out_of_search_engines(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/connexion").await.assert_head().has("robots");
    app.get("/admin").acting_as(&user).await.assert_head().has("robots");
    app.get("/").await.assert_head().missing("robots");

    Ok(())
}
