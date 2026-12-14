use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::Race;
use crate::support::Day;

#[model]
pub struct ProgramItem {
    pub id: u64,
    pub day: Day,
    /// Time of day as `HH:MM`, which also sorts correctly as text.
    pub starts_at: String,
    pub title: String,
    pub description: Option<String>,
    pub race_id: Option<u64>,
    #[default]
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub race: BelongsTo<Option<Race>>,
}

impl ProgramItem {
    /// Needs `ProgramItem::race` loaded.
    pub fn entry(&self) -> ProgramEntry {
        ProgramEntry {
            id: self.id,
            day: self.day,
            starts_at: self.starts_at.clone(),
            title: self.title.clone(),
            description: self.description.clone(),
            race: self.race.as_ref().map(|race| ProgramRace {
                slug: race.slug.clone(),
                name: race.name.clone(),
                color: race.color.clone(),
            }),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct ProgramEntry {
    pub id: u64,
    pub day: Day,
    pub starts_at: String,
    pub title: String,
    pub description: Option<String>,
    pub race: Option<ProgramRace>,
}

#[derive(Debug, Serialize)]
pub struct ProgramRace {
    pub slug: String,
    pub name: String,
    pub color: String,
}

#[factory(ProgramItem)]
pub struct ProgramItemFactory;

impl ProgramItemFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<ProgramItem> {
        create!(ProgramItem {
            day: Day::Saturday,
            starts_at: "09:30",
            title: fake.sentence(),
        })
    }

    pub fn on(self, day: Day) -> Self {
        self.state(move |item, _| item.day(day))
    }

    pub fn at(self, starts_at: &'static str) -> Self {
        self.state(move |item, _| item.starts_at(starts_at))
    }
}
