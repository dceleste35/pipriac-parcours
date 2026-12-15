use laravel::config::Section;
use serde::Serialize;

/// What changes from one edition to the next, shared with every page.
#[derive(Debug, Clone, Serialize, Section)]
pub struct Site {
    /// Where runners register, unless a race has its own link.
    #[env("SITE_REGISTRATION_URL", default = "https://www.klikego.com")]
    pub registration_url: String,

    #[env("SITE_INSTAGRAM_URL", default = "https://www.instagram.com/la_perdrilaise/")]
    pub instagram_url: String,

    /// ISO date of the next edition's first day, which the countdown runs to.
    #[env("SITE_EVENT_DATE", default = "2027-04-03")]
    pub event_date: String,

    /// ISO date of the edition's last day: the same as `event_date` for a one-day edition.
    #[env("SITE_EVENT_END_DATE", default = "2027-04-04")]
    pub event_end_date: String,

    #[env("SITE_EVENT_PLACE", default = "Pipriac (35)")]
    pub event_place: String,

    #[env("SITE_EDITION", default = 6)]
    pub edition: u32,
}
