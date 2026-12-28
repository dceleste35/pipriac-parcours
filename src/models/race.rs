use laravel::db::Builder;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;
use serde::Serialize;

use crate::support::{Course, Day, media};

/// Enough points for the runner view to follow the bends of a course without carrying its whole track.
const OUTLINE_POINTS: usize = 64;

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
    /// Whether visitors may see the course. The association keeps it to itself until it says otherwise.
    #[default]
    pub course_visible: bool,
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
            registration_url: self.registration_url.clone(),
            position: self.position,
        })
    }

    pub fn label(&self) -> RaceLabel {
        RaceLabel {
            slug: self.slug.clone(),
            name: self.name.clone(),
            color: self.color.clone(),
        }
    }

    pub async fn summaries(races: &[Race]) -> laravel::Result<Vec<RaceSummary>> {
        let mut summaries = Vec::with_capacity(races.len());

        for race in races {
            summaries.push(race.summary().await?);
        }

        Ok(summaries)
    }

    /// The course the home page's runner view follows: the longest one visitors may see, which has the most shape to offer.
    pub fn runner_course(races: &[Race]) -> Option<RunnerCourse> {
        races
            .iter()
            .filter(|race| race.course_visible)
            .filter_map(|race| {
                let course = race.course.as_ref()?;
                let outline = course.outline(OUTLINE_POINTS);

                (!outline.is_empty()).then(|| (course.distance_km, race.label(), outline))
            })
            .max_by(|a, b| a.0.total_cmp(&b.0))
            .map(|(_, race, outline)| RunnerCourse { race, outline })
    }

    /// Everything the association recorded, a hidden course included: for the admin only.
    pub async fn detail(&self) -> laravel::Result<RaceDetail> {
        Ok(RaceDetail {
            summary: self.summary().await?,
            description: self.description.clone(),
            record: self.record.clone(),
            gpx_url: media::url(self.gpx_path.as_deref()).await?,
            course: self.course.clone(),
            course_visible: self.course_visible,
        })
    }

    /// What visitors may know of the race: a hidden course never leaves the server.
    pub async fn public_detail(&self) -> laravel::Result<RaceDetail> {
        let mut detail = self.detail().await?;

        if !self.course_visible {
            detail.gpx_url = None;
            detail.course = None;
        }

        Ok(detail)
    }
}

/// A race named in passing, in its colour.
#[derive(Debug, Serialize)]
pub struct RaceLabel {
    pub slug: String,
    pub name: String,
    pub color: String,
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
    /// The race's own sign-up page, when it has one apart from the event's.
    pub registration_url: Option<String>,
    pub position: i32,
}

/// What a race's own page needs.
#[derive(Debug, Serialize)]
pub struct RaceDetail {
    #[serde(flatten)]
    pub summary: RaceSummary,
    pub description: String,
    pub record: Option<String>,
    pub gpx_url: Option<String>,
    pub course: Option<Course>,
    pub course_visible: bool,
}

/// What the home page's runner view needs: whose course it is and its outline (see `Course::outline`).
#[derive(Debug, Serialize)]
pub struct RunnerCourse {
    pub race: RaceLabel,
    pub outline: Vec<[f64; 3]>,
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
