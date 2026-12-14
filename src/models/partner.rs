use laravel::db::Builder;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::support::media;

#[model]
pub struct Partner {
    pub id: u64,
    pub kind: PartnerKind,
    pub name: String,
    pub description: Option<String>,
    pub url: Option<String>,
    pub logo_path: Option<String>,
    #[default]
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// A partner backs the event; a supported cause receives what the event raises.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PartnerKind {
    Partner,
    Supported,
}

impl Partner {
    pub fn of_kind(kind: PartnerKind) -> Builder<Partner> {
        Partner::query()
            .filter(Partner::kind.eq(kind))
            .order_by(Partner::position)
            .order_by(Partner::name)
    }

    pub async fn summaries(partners: &[Partner]) -> laravel::Result<Vec<PartnerSummary>> {
        let mut summaries = Vec::with_capacity(partners.len());

        for partner in partners {
            summaries.push(PartnerSummary {
                id: partner.id,
                name: partner.name.clone(),
                url: partner.url.clone(),
                logo_url: media::url(partner.logo_path.as_deref()).await?,
                description: partner.description.clone(),
            });
        }

        Ok(summaries)
    }
}

#[derive(Debug, Serialize)]
pub struct PartnerSummary {
    pub id: u64,
    pub name: String,
    pub url: Option<String>,
    pub logo_url: Option<String>,
    pub description: Option<String>,
}

#[factory(Partner)]
pub struct PartnerFactory;

impl PartnerFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Partner> {
        create!(Partner {
            kind: PartnerKind::Partner,
            name: fake.company(),
        })
    }

    pub fn supported(self) -> Self {
        self.state(|partner, _| partner.kind(PartnerKind::Supported))
    }
}
