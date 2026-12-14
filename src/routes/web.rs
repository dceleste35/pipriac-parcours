use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::head::{Head, Robots};
use laravel::prelude::*;

use crate::http::handlers::{
    albums, home, pages, partners, programs, races, registration, sessions, supported_causes, telethon,
};
use crate::routes::admin;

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

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/connexion", sessions::create);
        route.post("/connexion", sessions::store);
    });
    route.post("/deconnexion", sessions::destroy).middleware(Authenticate);

    route
        .with_head(Head::new().robots(Robots::None))
        .prefix("/admin")
        .middleware(Authenticate)
        .group(admin::routes);

    route.fallback(async || laravel::abort(404));
}
