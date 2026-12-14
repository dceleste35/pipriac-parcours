use laravel::db::seeder;
use laravel::model::create;

use crate::models::User;

/// A sign-in for local development: `laravel db:seed local_admin`. Never part of the default seeding.
#[seeder]
pub async fn local_admin() -> laravel::Result<()> {
    if !laravel::config().app.env.is_local() {
        return Err(laravel::Error::msg("local_admin only runs when APP_ENV is local"));
    }

    User::first_or_create(
        User::email.eq("admin@perdrilaise.test"),
        create!(User {
            name: "Admin local",
            password: "password",
            ..
        }),
    )
    .await?;

    Ok(())
}
