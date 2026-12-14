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

    pub async fn summary(&self) -> laravel::Result<PartnerSummary> {
        Ok(PartnerSummary {
            id: self.id,
            kind: self.kind,
            name: self.name.clone(),
            url: self.url.clone(),
            logo_url: media::url(self.logo_path.as_deref()).await?,
            description: self.description.clone(),
            position: self.position,
        })
    }

    pub async fn summaries(partners: &[Partner]) -> laravel::Result<Vec<PartnerSummary>> {
        let mut summaries = Vec::with_capacity(partners.len());

        for partner in partners {
            summaries.push(partner.summary().await?);
        }

        Ok(summaries)
    }
}

#[derive(Debug, Serialize)]
pub struct PartnerSummary {
    pub id: u64,
    pub kind: PartnerKind,
    pub name: String,
    pub url: Option<String>,
    pub logo_url: Option<String>,
    pub description: Option<String>,
    pub position: i32,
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
