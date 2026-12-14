# La Perdrilaise website

Plan approved on 2026-12-14. Stack: Laravel for Rust 0.3 (beta), Inertia 3, React 19, TypeScript, Tailwind 4, PostgreSQL.

## Step 1 — Foundation and identity

- [x] Create the app, database, baseline tests green
- [x] Optimise and import the logos
- [x] Theme (colours, type), shared layout (header, menu, footer, mobile nav)

## Step 2 — Content and public pages

- [x] Models and migrations: Race, ProgramItem, Partner, Album, Page (albums link to the hosted photos; uploaded photos come with the admin)
- [x] Seed with the facts gathered from Instagram and Klikego
- [x] Pages: home, registration, Saturday and Sunday programmes, race, partners, supported causes, about, join us, Téléthon, gallery
- [x] Feature tests per page

## Step 3 — 3D course view

- [x] GPX reading in Rust: distance, elevation gain and loss, simplified track (`src/support/course.rs`)
- [x] `CourseMap3D` with MapLibre GL JS: aerial imagery on terrain, track, km markers, profile, fly-through
- [x] `laravel course:import <race> <file.gpx>` to attach a course from the command line
- [x] Real 5 km and 10 km GPX imported locally (2026-12-14) and checked against Garmin: 5.135 km vs 5.13, 9.996 km vs 10.01; climb +31 m vs +26 and +47.6 m vs +49. They live in the local database only: import them again on each environment

## Step 4 — Admin

- [x] Login on `/connexion`, admin under `/admin`, no public registration, `laravel admin:create` command
- [x] CRUD: races (GPX and logo upload), programme, partners, gallery, pages
- [ ] Uploaded photos inside an album (albums currently link to the hosted photos and carry a cover)

## Step 5 — Finishing

- [x] Head metadata rendered by the server, French error pages, sharing image and icons, readable text on race colours, every page checked at 390 px
- [x] CI actions pinned, README, project notes in AGENTS.md

## Open points for the association

- Which race runs on which day, start times, prices
- Texts for the association pages, partner logos, photos
- Transparent versions of the logos
- The amount given to the Téléthon
- Hosting (Laravel Cloud or a VPS)

## Review

- 67 tests pass (`cargo test`); `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `npm run types:check`, `npm run check` and `npm run build` are clean.
- Checked in a browser: every public and admin page at 390 px and 1440 px, sign-in, adding a programme entry from the admin and seeing it on the public page, the 3D map and its fly-through.
- The 3D map shows the real 5 km and 10 km courses in the local database. Both follow the roads on the aerial imagery.
- Not checked in a browser: file uploads through the admin forms (covered by feature tests), and the site on a real phone.
- Albums link to hosted photos and carry a cover; photos uploaded inside an album are not built.
