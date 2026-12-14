use laravel::db::seeder;
use laravel::model::create;
use laravel::storage;

use crate::models::{Album, Page, PageSlot, Partner, PartnerKind, Race};
use crate::support::media;

/// What the association has published so far. Safe to run again: it never overwrites an edit.
#[seeder]
pub async fn content() -> laravel::Result<()> {
    races().await?;
    pages().await?;
    supported_causes().await?;
    albums().await?;

    Ok(())
}

struct RaceSeed {
    slug: &'static str,
    name: &'static str,
    distance_km: Option<f64>,
    color: &'static str,
    record: Option<&'static str>,
    tagline: &'static str,
    description: &'static str,
    logo: &'static [u8],
}

const TO_COMPLETE: &str = "À compléter : horaire de départ, tarif, parcours et ravitaillements.";

const RACES: [RaceSeed; 5] = [
    RaceSeed {
        slug: "kids-run",
        name: "Kids Run",
        distance_km: None,
        color: "#0236c9",
        record: None,
        tagline: "La course des enfants.",
        description: TO_COMPLETE,
        logo: include_bytes!("media/race-kids-run.webp"),
    },
    RaceSeed {
        slug: "color-run",
        name: "Color Run",
        distance_km: Some(5.0),
        color: "#610891",
        record: None,
        tagline: "Cinq kilomètres sous les nuages de poudre colorée.",
        description: TO_COMPLETE,
        logo: include_bytes!("media/race-color-run.webp"),
    },
    RaceSeed {
        slug: "10-km",
        name: "10 km",
        distance_km: Some(10.0),
        color: "#fd6204",
        record: Some("29’54"),
        tagline: "Un parcours mesuré pour aller chercher votre chrono.",
        description: TO_COMPLETE,
        logo: include_bytes!("media/race-10km.webp"),
    },
    RaceSeed {
        slug: "trail-9k",
        name: "Trail 9K",
        distance_km: Some(9.0),
        color: "#034f1f",
        record: None,
        tagline: "Neuf kilomètres sur les chemins de Pipriac.",
        description: TO_COMPLETE,
        logo: include_bytes!("media/race-trail-9k.webp"),
    },
    RaceSeed {
        slug: "trail-18k",
        name: "Trail 18K",
        distance_km: Some(18.0),
        color: "#034f1f",
        record: None,
        tagline: "Le trail semi-nocturne : dix-huit kilomètres, du jour jusqu’à la nuit.",
        description: TO_COMPLETE,
        logo: include_bytes!("media/race-trail-18k.webp"),
    },
];

async fn races() -> laravel::Result<()> {
    for (position, seed) in (0i32..).zip(&RACES) {
        let logo_path = format!("races/{}.webp", seed.slug);

        storage::disk(media::DISK)?.put(&logo_path, seed.logo).await?;

        Race::first_or_create(
            Race::slug.eq(seed.slug),
            create!(Race {
                name: seed.name,
                tagline: seed.tagline,
                description: seed.description,
                distance_km: seed.distance_km,
                record: seed.record.map(str::to_owned),
                color: seed.color,
                logo_path,
                position,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}

async fn pages() -> laravel::Result<()> {
    page(
        PageSlot::Registration,
        "Les inscriptions se font en ligne sur Klikego.",
        "## Comment s’inscrire\n\nChoisissez votre course, puis inscrivez-vous sur Klikego. \
         Le paiement se fait en ligne.\n\n## Retrait des dossards\n\nÀ compléter : lieu et horaires du retrait.",
    )
    .await?;

    page(PageSlot::Partners, "Ils rendent La Perdrilaise possible.", "").await?;

    page(
        PageSlot::SupportedCauses,
        "La Perdrilaise est un événement solidaire : chaque édition soutient des causes qui nous tiennent à cœur.",
        "",
    )
    .await?;

    page(
        PageSlot::About,
        "Un événement solidaire, sportif et festif à Pipriac.",
        "À compléter : l’histoire de La Perdrilaise et de son équipe.\n\n## L’équipe en chiffres\n\n\
         - 120 bénévoles le jour de la course\n- 52 % de femmes et 48 % d’hommes\n- 35 ans de moyenne d’âge",
    )
    .await?;

    page(
        PageSlot::Join,
        "Sans les bénévoles, rien ne serait possible.",
        "Nos 120 bénévoles font vivre l’événement tout au long de la journée : signaleurs, \
         ravitaillements, accueil des coureurs.\n\nVous voulez rejoindre l’équipe ? Envoyez-nous un message \
         sur Instagram, nous serons ravis de vous accueillir.",
    )
    .await?;

    page(
        PageSlot::Telethon,
        "Courons et marchons pour la bonne cause.",
        "En décembre, La Perdrilaise organise le FAST 10K à Pipriac, au profit de l’AFM-Téléthon. \
         L’ensemble du bénéfice est reversé au Téléthon.\n\n## L’édition du 6 décembre 2026\n\n\
         - Marche solidaire de 5 km ou 10 km, départ à 9 h 30\n\
         - 10 km chronométré, départ à 10 h 45\n\
         - Restauration sur place toute la matinée\n\n\
         La marche est ouverte à tous, y compris aux personnes en situation de handicap.",
    )
    .await?;

    page(PageSlot::Gallery, "Les photos des éditions précédentes.", "").await
}

async fn page(slot: PageSlot, intro: &str, body: &str) -> laravel::Result<()> {
    Page::first_or_create(
        Page::slug.eq(slot.slug()),
        create!(Page {
            title: slot.default_title(),
            intro,
            body,
            ..
        }),
    )
    .await?;

    Ok(())
}

struct CauseSeed {
    name: &'static str,
    description: &'static str,
    url: Option<&'static str>,
    logo_file: &'static str,
    logo: &'static [u8],
}

/// Logos as each association publishes its own: L’étoile de Marin's from its HelloAsso page, the AFM-Téléthon's
/// from afm-telethon.fr.
const CAUSES: [CauseSeed; 2] = [
    CauseSeed {
        name: "L’étoile de Marin",
        description: "800 € remis après la 5ᵉ édition, en avril 2026.",
        url: Some("https://www.helloasso.com/associations/l-etoile-de-marin"),
        logo_file: "etoile-de-marin.png",
        logo: include_bytes!("media/cause-etoile-de-marin.png"),
    },
    CauseSeed {
        name: "AFM-Téléthon",
        description: "Le bénéfice du FAST 10K de décembre est reversé au Téléthon.",
        url: Some("https://www.afm-telethon.fr"),
        logo_file: "afm-telethon.png",
        logo: include_bytes!("media/cause-afm-telethon.png"),
    },
];

async fn supported_causes() -> laravel::Result<()> {
    for (position, seed) in (0i32..).zip(&CAUSES) {
        let logo_path = format!("partners/{}", seed.logo_file);

        storage::disk(media::DISK)?.put(&logo_path, seed.logo).await?;

        Partner::first_or_create(
            Partner::name.eq(seed.name),
            create!(Partner {
                kind: PartnerKind::Supported,
                description: seed.description,
                url: seed.url.map(str::to_owned),
                logo_path,
                position,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}

const ALBUMS_2026: [(&str, &str); 3] = [
    (
        "10 km",
        "https://e.pcloud.link/publink/show?code=kZakaGZLXEXPGKf04fgUqP7Aflx9ubY39JV",
    ),
    (
        "Trail semi-nocturne",
        "https://e.pcloud.link/publink/show?code=kZEkaGZH2CHWRDk77kyHMSgURiAOVLgJCAX",
    ),
    (
        "Color Run",
        "https://e.pcloud.link/publink/show?code=kZV3UGZbuINw7aS0g8Na7ctb7KrRpEXljkk",
    ),
];

async fn albums() -> laravel::Result<()> {
    for (position, (title, url)) in (0i32..).zip(ALBUMS_2026) {
        Album::first_or_create(
            Album::url.eq(url),
            create!(Album {
                title,
                year: 2026,
                credit: "@hugo.david__",
                position,
                ..
            }),
        )
        .await?;
    }

    Ok(())
}
