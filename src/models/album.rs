use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;
use serde::Serialize;

use crate::support::media;

/// A set of photos from one race, usually hosted elsewhere and linked from the gallery.
#[model]
pub struct Album {
    pub id: u64,
    pub title: String,
    pub year: i32,
    pub url: Option<String>,
    pub cover_path: Option<String>,
    pub credit: Option<String>,
    #[default]
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Album {
    pub async fn summary(&self) -> laravel::Result<AlbumSummary> {
        Ok(AlbumSummary {
            id: self.id,
            title: self.title.clone(),
            year: self.year,
            url: self.url.clone(),
            cover_url: media::url(self.cover_path.as_deref()).await?,
            credit: self.credit.clone(),
            position: self.position,
        })
    }

    pub async fn summaries(albums: &[Album]) -> laravel::Result<Vec<AlbumSummary>> {
        let mut summaries = Vec::with_capacity(albums.len());

        for album in albums {
            summaries.push(album.summary().await?);
        }

        Ok(summaries)
    }
}

#[derive(Debug, Serialize)]
pub struct AlbumSummary {
    pub id: u64,
    pub title: String,
    pub year: i32,
    pub url: Option<String>,
    pub cover_url: Option<String>,
    pub credit: Option<String>,
    pub position: i32,
}

#[factory(Album)]
pub struct AlbumFactory;

impl AlbumFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Album> {
        create!(Album {
            title: fake.words(2),
            year: 2026,
        })
    }
}
