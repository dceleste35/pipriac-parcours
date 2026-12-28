use laravel::prelude::*;
use laravel::routing::{Action, resource};

use crate::http::handlers::admin::{albums, dashboard, pages, partners, program_items, race_courses, races};

pub fn routes(route: &mut Router) {
    route.get("/", dashboard::show);

    resource!(races).except([Action::Show]);
    route.post("/races/{race}/course", race_courses::store);
    route.put("/races/{race}/course", race_courses::update);
    route.delete("/races/{race}/course", race_courses::destroy);

    resource!(program_items).except([Action::Show]);
    resource!(partners).except([Action::Show]);
    resource!(albums).except([Action::Show]);

    route.get("/pages", pages::index);
    route.get("/pages/{slug}/edit", pages::edit);
    route.put("/pages/{slug}", pages::update);
}
