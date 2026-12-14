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
- [ ] Wire the real 5 km and 10 km GPX once provided

## Step 4 — Admin

- [x] Login on `/connexion`, admin under `/admin`, no public registration, `laravel admin:create` command
- [x] CRUD: races (GPX and logo upload), programme, partners, gallery, pages
- [ ] Uploaded photos inside an album (albums currently link to the hosted photos and carry a cover)

## Step 5 — Finishing

- [ ] Head metadata, 404, image weight, accessibility, 390 px check
- [ ] CI adjusted, README

## Open points for the association

- Which race runs on which day, start times, prices
- Texts for the association pages, partner logos, photos
- Transparent versions of the logos
- The amount given to the Téléthon
- Hosting (Laravel Cloud or a VPS)
