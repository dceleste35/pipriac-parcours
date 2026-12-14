mod content;

use laravel::db::seeder;

pub use content::content;

/// Seed the application's database.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    content().await
}
