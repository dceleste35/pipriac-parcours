use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, OgImage, OgType, Robots, TwitterCard};
use laravel::{Application, inertia, model};

use crate::http::middleware::HandleInertiaRequests;
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests));
            });
        })
        .with_head(|head, config| {
            head.defaults(
                Head::new()
                    .description(
                        "Un événement solidaire, sportif et festif à Pipriac (35) : Kids Run, Color Run, 10 km et trails.",
                    )
                    .canonical()
                    .og_type(OgType::Website)
                    .og_site_name(&config.app.name)
                    .og_image(
                        OgImage::new("/og-image.png")
                            .alt("Le logo de La Perdrilaise : un coureur souriant devant un toit rouge")
                            .size(1200, 630),
                    )
                    .twitter_card(TwitterCard::SummaryLargeImage),
            );
            head.errors(Head::new().title("Erreur").robots([Robots::NoIndex, Robots::Follow]));
            head.error(404, Head::new().title("Page introuvable"));
        })
}

pub fn create() -> Application {
    configure().create()
}
