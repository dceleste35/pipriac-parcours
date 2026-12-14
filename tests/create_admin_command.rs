use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_command_creates_an_account_that_can_sign_in(app: Application) -> laravel::Result<()> {
    app.command("admin:create")
        .expects_question("What is their name?", "Claire")
        .expects_question("What is their email address?", "Claire@Example.com")
        .expects_password("Choose a password (at least 12 characters)", "un-long-mot-de-passe")
        .await
        .assert_successful();

    app.post("/connexion")
        .form([("email", "claire@example.com"), ("password", "un-long-mot-de-passe")])
        .await
        .assert_redirect_to("/admin");

    Ok(())
}

#[laravel::test]
async fn the_command_refuses_an_email_that_already_has_an_account(app: Application) -> laravel::Result<()> {
    create!(User::factory() { email: "claire@example.com" }).await?;

    app.command("admin:create")
        .expects_question("What is their name?", "Claire")
        .expects_question("What is their email address?", "claire@example.com")
        .expects_password("Choose a password (at least 12 characters)", "un-long-mot-de-passe")
        .await
        .assert_failed()
        .assert_error_output_contains("already has an account");

    app.assert_database_count("users", 1).await;

    Ok(())
}
