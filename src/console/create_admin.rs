use laravel::console::{Console, command};
use laravel::model::create;

use crate::models::User;

/// Create an account that can sign in to the admin.
#[command("admin:create")]
pub async fn create_admin(console: &mut Console) -> laravel::Result<u8> {
    let name = console.ask("What is their name?").required(true).await?;
    let email = console
        .ask("What is their email address?")
        .required(true)
        .validate(|email: &String| {
            if email.contains('@') {
                Ok(())
            } else {
                Err("Enter an email address.")
            }
        })
        .await?
        .to_lowercase();
    let password = console
        .password("Choose a password (at least 12 characters)")
        .required(true)
        .validate(|password: &String| {
            if password.chars().count() >= 12 {
                Ok(())
            } else {
                Err("Use at least 12 characters.")
            }
        })
        .await?;

    if User::query().filter(User::email.eq(&email)).exists().await? {
        console.error(format!("{email} already has an account."));

        return Ok(1);
    }

    create!(User {
        name: &name,
        email: &email,
        password: &password,
    })
    .await?;

    console.success(format!("{name} can now sign in at /connexion."));

    Ok(0)
}
