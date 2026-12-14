mod content;
mod local;

use laravel::db::seeder;

pub use content::content;
pub use local::local_admin;

/// Seed the application's database.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    content().await
}
