use laravel::db::Builder;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;
use serde::Serialize;

use crate::support::{Course, Day, media};

#[model(route_key = "slug")]
pub struct Race {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub tagline: String,
    pub description: String,
    pub distance_km: Option<f64>,
    pub day: Option<Day>,
    pub start_time: Option<String>,
    pub price: Option<String>,
    pub record: Option<String>,
    pub color: String,
    pub logo_path: Option<String>,
    pub registration_url: Option<String>,
    pub gpx_path: Option<String>,
    pub course: Option<Course>,
    #[default]
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Race {
    pub fn in_display_order(query: Builder<Race>) -> Builder<Race> {
        query.order_by(Race::position).order_by(Race::name)
    }

    pub async fn summary(&self) -> laravel::Result<RaceSummary> {
        Ok(RaceSummary {
            slug: self.slug.clone(),
            name: self.name.clone(),
            tagline: self.tagline.clone(),
            distance_km: self.distance_km,
            day: self.day,
            start_time: self.start_time.clone(),
            price: self.price.clone(),
            color: self.color.clone(),
            logo_url: media::url(self.logo_path.as_deref()).await?,
            position: self.position,
        })
    }

    pub async fn summaries(races: &[Race]) -> laravel::Result<Vec<RaceSummary>> {
        let mut summaries = Vec::with_capacity(races.len());

        for race in races {
            summaries.push(race.summary().await?);
        }

        Ok(summaries)
    }

    pub async fn detail(&self) -> laravel::Result<RaceDetail> {
        Ok(RaceDetail {
            summary: self.summary().await?,
            description: self.description.clone(),
            record: self.record.clone(),
            registration_url: self.registration_url.clone(),
            gpx_url: media::url(self.gpx_path.as_deref()).await?,
            course: self.course.clone(),
        })
    }
}

/// What a race card needs.
#[derive(Debug, Serialize)]
pub struct RaceSummary {
    pub slug: String,
    pub name: String,
    pub tagline: String,
    pub distance_km: Option<f64>,
    pub day: Option<Day>,
    pub start_time: Option<String>,
    pub price: Option<String>,
    pub color: String,
    pub logo_url: Option<String>,
    pub position: i32,
}

/// What a race's own page needs.
#[derive(Debug, Serialize)]
pub struct RaceDetail {
    #[serde(flatten)]
    pub summary: RaceSummary,
    pub description: String,
    pub record: Option<String>,
    pub registration_url: Option<String>,
    pub gpx_url: Option<String>,
    pub course: Option<Course>,
}

#[factory(Race)]
pub struct RaceFactory;

impl RaceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Race> {
        create!(Race {
            slug: fake.unique().slug(),
            name: fake.words(2),
            tagline: fake.sentence(),
            description: fake.paragraph(),
            color: "#9c0e0e",
        })
    }
}
