use laravel::head::Head;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;
use serde::Serialize;

/// The free text of one of the site's fixed pages, written by the association.
#[model]
pub struct Page {
    pub id: u64,
    pub slug: String,
    pub title: String,
    pub intro: Option<String>,
    pub body: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

/// The fixed pages of the site. Each always renders, with its default title until it is written.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PageSlot {
    Registration,
    Partners,
    SupportedCauses,
    About,
    Join,
    Telethon,
    Gallery,
}

impl PageSlot {
    pub const ALL: [PageSlot; 7] = [
        PageSlot::Registration,
        PageSlot::Partners,
        PageSlot::SupportedCauses,
        PageSlot::About,
        PageSlot::Join,
        PageSlot::Telethon,
        PageSlot::Gallery,
    ];

    pub fn slug(self) -> &'static str {
        match self {
            PageSlot::Registration => "inscription",
            PageSlot::Partners => "partenaires",
            PageSlot::SupportedCauses => "nous-les-soutenons",
            PageSlot::About => "qui-sommes-nous",
            PageSlot::Join => "nous-rejoindre",
            PageSlot::Telethon => "telethon",
            PageSlot::Gallery => "galerie",
        }
    }

    pub fn from_slug(slug: &str) -> Option<PageSlot> {
        PageSlot::ALL.into_iter().find(|slot| slot.slug() == slug)
    }

    pub fn default_title(self) -> &'static str {
        match self {
            PageSlot::Registration => "Inscription",
            PageSlot::Partners => "Nos partenaires",
            PageSlot::SupportedCauses => "Nous les soutenons",
            PageSlot::About => "Qui sommes-nous ?",
            PageSlot::Join => "Nous rejoindre",
            PageSlot::Telethon => "Téléthon",
            PageSlot::Gallery => "Galerie",
        }
    }

    pub async fn content(self) -> laravel::Result<PageContent> {
        let page = Page::query().filter(Page::slug.eq(self.slug())).first().await?;

        Ok(match page {
            Some(page) => PageContent {
                slug: page.slug,
                title: page.title,
                intro: page.intro,
                body: page.body,
            },
            None => PageContent {
                slug: self.slug().to_owned(),
                title: self.default_title().to_owned(),
                intro: None,
                body: String::new(),
            },
        })
    }
}

#[derive(Debug, Serialize)]
pub struct PageContent {
    pub slug: String,
    pub title: String,
    pub intro: Option<String>,
    pub body: String,
}

impl PageContent {
    /// The page's title and, when it has one, its introduction as the description.
    pub fn head(&self) -> Head {
        let head = Head::new().title(&self.title);

        match &self.intro {
            Some(intro) => head.description(intro),
            None => head,
        }
    }
}

#[factory(Page)]
pub struct PageFactory;

impl PageFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Page> {
        create!(Page {
            slug: fake.unique().slug(),
            title: fake.sentence(),
            body: fake.paragraph(),
        })
    }

    pub fn in_slot(self, slot: PageSlot) -> Self {
        self.state(move |page, _| page.slug(slot.slug()))
    }
}
