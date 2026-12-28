# La Perdrilaise

The website of La Perdrilaise, a charity running event in Pipriac (Brittany): a Kids Run, a Color Run, a measured 10 km and two trails. It presents the races, the programme, the association and its partners, and shows each course on a 3D map.

Built with [Laravel for Rust](https://laravel.com/rust) (0.3, beta), Inertia 3, React 19, TypeScript and Tailwind 4, on PostgreSQL.

## Getting started

You need Rust 1.99 or later, Node.js, the `laravel` CLI and a local PostgreSQL server.

```sh
cp .env.example .env          # then point DATABASE_URL at your PostgreSQL user
laravel key:generate
npm install
laravel migrate --seed        # creates the tables and the starting content
laravel dev                   # server, queue worker and Vite on http://127.0.0.1:8000
```

To sign in to the admin at `/connexion`, create an account:

```sh
laravel admin:create
```

For local work only, `laravel db:seed local_admin` creates the account defined in `database/seeders/local.rs`.

## What lives where

| Area | Location |
| --- | --- |
| Public pages | `src/http/handlers/`, `resources/js/pages/` |
| Admin | `src/http/handlers/admin/`, `resources/js/pages/Admin/`, routes in `src/routes/admin.rs` |
| Content models | `src/models/` (races, programme items, partners, albums, pages) |
| GPX reading | `src/support/course.rs` |
| 3D course map | `resources/js/components/CourseMap3D.tsx` |
| Runner view on the home page | `resources/js/components/RunnerView.tsx`, `resources/js/lib/runner/` |
| Starting content | `database/seeders/content.rs` |
| Edition settings | `src/config/site.rs`, read from the `SITE_*` variables in `.env` |

Interface text is in French. Code, comments, commits and docs are in English.

## Content

The association edits everything from the admin: races (with their logo and GPX course), the Saturday and Sunday programmes, partners and supported causes, gallery albums and the free-text pages.

Free text uses a small syntax: a blank line separates paragraphs, a line starting with `## ` is a heading, and lines starting with `- ` form a list.

The date, place, edition number and registration link of the next edition are set with the `SITE_*` variables.

## The runner view

The home page opens on a run through a dark fir forest, drawn with Three.js in the site's own palette: scrolling moves the runner along a path, the run stops at each section of the page, and the sky goes from day to night. The path takes the shape and the climbs of the longest course shown on the site, sent by the server as a 64-point outline; without any it follows a made-up path. The scene is fetched only when it runs. Besides its script it only loads the logos printed on the arches and the flags: textures and shadows are painted in code. Browsers without WebGL 2, and visitors who asked for reduced motion, get the same sections as a plain page.

## Courses and the 3D map

A race gets its course from a GPX file, uploaded in the admin or attached from the command line. The course stays hidden from visitors until the switch on the race's admin page shows it:

```sh
laravel course:import color-run path/to/course.gpx
```

The file is read once: distance, climb and a simplified track are stored on the race. The race page then draws the track with MapLibre GL JS over IGN aerial imagery (Géoplateforme) draped on IGN's surface model, which carries the houses and the trees at their real height; a gate marks the start and the finish. Where the surface model has nothing, the relief falls back to open elevation tiles of the bare ground (Mapzen terrain tiles hosted by AWS). All these sources are public and need no key.

## Checks

Run these before committing. CI runs the same.

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
npm run types:check
npm test
npm run check
npm run build
```

Tests need a PostgreSQL user that may create databases: each test runs in its own copy of the database named in `DATABASE_URL`.

## Deployment

The site runs on Laravel Cloud (application `pipriac-parcours`, environment `production`), which deploys every push to `main`. Its build commands are `npm ci && npm run build` and `cargo build --release`; its deploy commands run the migrations and the idempotent `content` seeder. It uses a serverless Postgres database and a public bucket attached as the `public` disk, so uploads survive deploys. Courses imported locally are not copied by a deploy: import them on production through the admin.

Laravel for Rust is in beta and may ship breaking changes before 1.0. The version is pinned in `Cargo.lock`; read `docs/upgrade.md` of the new release before upgrading.
