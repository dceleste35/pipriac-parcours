use laravel::prelude::*;

use crate::http::handlers::{albums, home, pages, partners, programs, races, registration, supported_causes, telethon};

pub fn routes(route: &mut Router) {
    route.get("/", home::show);

    route.get("/inscription", registration::show);
    route.get("/programme/{day}", programs::show);
    route.get("/courses/{race}", races::show);

    route.prefix("/association").group(|route| {
        route.get("/partenaires", partners::index);
        route.get("/nous-les-soutenons", supported_causes::index);
        route.get("/{page}", pages::show);
    });

    route.get("/telethon", telethon::show);
    route.get("/galerie", albums::index);

    route.fallback(async || laravel::abort(404));
}
