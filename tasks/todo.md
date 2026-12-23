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
- [x] Course map given real volume (2026-12-14): buildings extruded at their height and woods planted with individual trees, both from IGN's `PLAN.IGN` vector tiles (checked over Pipriac: 1,343 buildings with a height in one tile); 3D gates at start and finish, a track that keeps a road's width, a lower fly-through behind the runner
- [x] Course map on the real surface (2026-12-14, on request): relief now comes from IGN's surface model (`ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES.MNS`, raw heights decoded in `lib/surface.ts`), which replaces the extruded buildings and the planted trees; bare-ground tiles as fallback; fly-through raised so the surface reads well; the relief is cut down to the ground along the course (`layCourse`), so the line lies on the road instead of climbing the hedges

## Step 4 — Admin

- [x] Login on `/connexion`, admin under `/admin`, no public registration, `laravel admin:create` command
- [x] CRUD: races (GPX and logo upload), programme, partners, gallery, pages
- [ ] Uploaded photos inside an album (albums currently link to the hosted photos and carry a cover)

## Step 5 — Finishing

- [x] Head metadata rendered by the server, French error pages, sharing image and icons, readable text on race colours, every page checked at 390 px
- [x] CI actions pinned, README, project notes in AGENTS.md

## Step 6 — Runner view on the home page

Plan approved on 2026-12-14. Three.js loaded on demand; the home's sections become the stops of a scroll-driven run.

- [x] `Course::outline` and `runner_course` sent by the home handler (longest course, 64 points in metres), with tests
- [x] Path and timeline maths (`resources/js/lib/runner/`), covered by `npm test` (Vitest through Vite+, added to CI)
- [x] Three.js scene: terrain, path, firs, arches, stop props, sky from day to night, headlamp
- [x] Restyled after review (2026-12-14, "too basic, looks childish"): dark cinematic direction chosen by Dan. Muted palette, tall layered firs in a dense forest, three planes of ridges, mist, cast shadows, filmic tone mapping, halos, vignette and grain; lanterns replace the heart, clouds are gone
- [x] Ground made realistic on request (2026-12-14): smooth, textured soil whose colour drifts between moss, earth and needle litter, a gravel path with ruts and ragged edges, tufts of grass and stones along it
- [x] Props rebuilt on request (2026-12-14): smooth inflatable arches printed with the event's name, guyed and weighted, with a timing mat and crowd barriers; feather flags carrying each race's name; hanging storm lanterns; a refreshment stand with its sign, table, urns, cups and oranges, lit by a lamp
- [x] Firs rebuilt in two levels of detail, measured before and after (2026-12-14): modelled branch by branch within 21 m of the path, a crossed picture beyond; forest and grass cut into plots hidden past the fog
- [x] Panels made smaller on phones (2026-12-14) so the scene shows behind them: the opening text is 475 px tall instead of 615 at 390 x 760, the races panel 350 instead of 550, the solidarity cards 435 instead of 499; the start arch and its logo, the flags and the lanterns are now in view at their stops
- [x] Scene tuned for modest phones (2026-12-14): a light level of detail chosen from the device (touch screen, 4 GB or 4 cores at most), quality stepped down by itself when frames average over 30 ms, the build cut into steps that let the page breathe
- [x] The event's logo printed at the crown of each arch, its name enlarged up both sides and the board over the crown removed on request, then "Départ" and "Arrivée" removed altogether, on request (2026-12-14), loaded with anonymous cross-origin access so the texture stays readable when assets come from the dev server or a CDN
- [x] `RunnerView` shell: classic and immersive modes, sticky scene, panels in flow, stage rail, skip link
- [x] Home sections turned into stages; figures and partners stay below; the countdown moved to the registration stage
- [x] Fallbacks (no WebGL, reduced motion), keyboard pass, off-screen pause
- [x] Checked in a browser at 1440 px and 390 px, with a course and with the procedural path
- [x] CI commands green, README and AGENTS.md notes

## Step 7 — Layout of the inner pages

- [x] Every inner page opens on a coloured banner with the title on its slanted strip and the mascot (2026-12-14): the event's red for registration and programme, paper for the association's pages and the gallery
- [x] Body text larger and calmer (`Prose`)
- [x] `EmptyState` for pages whose content is still to come (programme, gallery, partners), with a link to Instagram; albums without a cover show their year on red instead of an empty frame
- [x] "To be confirmed" said once per page instead of on every line (race page, registration list)
- [x] End of the run (2026-12-14): the footer's slanted red edge rides up over the night scene and the finish arch, with nothing in between. A fade to black followed by the figures as race bibs was tried first and dropped on review: the figures are gone from the home page
- [x] Race page reordered (2026-12-14): the course and its figures (distance, climb, record) come right under the banner, the description and practical details after; on a phone a sign-up bar follows the reader down the page and lets go before the footer
- [x] Registration page as cards (2026-12-14): one per race in its colour, with logo, distance, tagline, and a link to its page; the sign-up button first put on each card was removed on request, the page's own button at the top being the way to sign up (`registration_url` travels with the race summary since)

## Step 8 — Better light on the run, for the same weight

Asked on 2026-12-22: improve the look of the home page further, as light as possible.

- [x] One function for the colour of the air (`air.ts`): the sky, the mist and what the distance fades share it, so the haze lights up towards the sun and far firs melt into the sky behind them
- [x] Sky with thin clouds, a sun without an edge, a moon with its seas, stars of unequal brightness; grain and rim drawn with the scene instead of two full-screen layers of the page
- [x] Firs painted bough by bough, lit by the direction of the sun, with their tips glowing against the light; young firs along the path
- [x] Shadows painted on the ground once at load (`shade.ts`) instead of a shadow map redrawn at every frame: phones have shadows for the first time
- [x] Path with sharp gravel, worn ruts and a few damp patches; shafts of sunlight between the firs
- [x] Low, wooded hills instead of alpine peaks: this is Brittany
- [x] A phone draws one sharper still (780 x 1544 instead of 487 x 965) once the runner stands still
- [x] Lanterns, bulbs and the refreshment stand's canopy glow warm; flags have folds; stones are rounded
- [x] Ground slopes between two stretches of path at different heights, instead of a cliff
- [x] Shaders compiled while the page goes on answering; sharpness given up on slow frames is taken back when it buys no speed (an iPhone saving its battery draws 30 frames a second, and the scene was blurred for nothing)
- [x] Race tiles fill the last row; the countdown holds three digits on a phone
- [x] On a phone the opening and registration texts are tighter and the scene sits higher, so both arches show whole: with Safari's bars on, they were half hidden
- [x] The framing is worked out for each window shape (`framing.ts`, tested): under 1024 px, in a window wider than tall, the site header cut the start arch and the title covered it
- [x] On a 360 px phone the date holds on one line, and so do the two registration buttons

## Step 9 — Arches, flags and refreshment stand, for the same weight

Asked on 2026-12-23: improve the look of the arches, the flags and the refreshment stand, as light as possible.

- [x] Arches swollen panel by panel between their seams, which fall between the letters of the name; a white crown for the logo, stripes at the feet, a soft glint of the sun and of the headlamp
- [x] The name printed on the barriers' banners, cut out of the arch's own picture and drawn with it; the timing mat, which the path hid, is gone
- [x] Flags with the shape of a feather flag, the logo on a white band across the cloth, the ridges of the event's logo behind the name; all of them drawn in two calls instead of two each
- [x] Refreshment stand facing the runners: a sagging canvas, a scalloped valance, a counter with the logo, water, cups and fruit, a string of bulbs, and its light on the grass

## Review notes (2026-12-15)

- [x] The 6th edition runs over two days: `SITE_EVENT_END_DATE` (default 2027-04-04) and `formatEventDates` show "3 et 4 avril 2027"; the countdown still runs to the first day
- [x] Home intro: "deux jours de fête" instead of "une journée de fête"
- [x] White text on the 10 km orange: `readableOn` keeps white up to a luminance of 0.35 (was 0.2), so saturated colours up to an orange take white. White on #fd6204 is about 2.8:1, below WCAG AA for small text

## Hosting (2026-12-15)

- [x] Laravel Cloud, organization "Kevin Guillou", application `pipriac-parcours` (Laravel Rust, Frankfurt), environment `production` on branch `main` of `dceleste35/pipriac-parcours` (push-to-deploy on). The repository's former static page is kept on the `archive/static-page` branch
- [x] Serverless Postgres `pipriac-parcours` (0.25 CU, sleeps after 5 min idle), database `production`; public bucket `pipriac-parcours-public` (EU) attached as the `public` disk
- [x] Deploy commands: `perdrilaise migrate --force`, then `perdrilaise db:seed content --force` (idempotent, also puts the race and cause logos in the bucket)
- [x] The 10 km and Color Run courses copied from the local database (they only existed there)
- [ ] An admin account on production (`admin:create` against the Cloud database)
- [ ] A domain name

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

### Runner view (step 6)

- 71 Rust tests and 26 frontend tests pass; `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `npm run types:check`, `npm run check` and `npm run build` are clean. The scene is its own chunk (about 150 kB gzipped), requested on the home page only.
- Checked in the browser at 1440 × 900 and 390 × 844 with the local 10 km course: the five stops, day to night, the headlamp, both arches, the props, the rail and its anchors, tabbing into a stage that has not arrived yet. Console free of errors.
- After the restyle, the five stops were looked at again at both sizes, console free of errors. The keyboard pass, the fallbacks and the off-screen pause were not run again: the restyle did not touch them.
- Fallbacks checked: reduced motion (emulated by overriding `matchMedia`) and a lost WebGL context both give the classic sections with every link. The gallery page requests nothing of the scene.
- The loop draws no frame once the camera has settled, nor while the section is off screen.
- The procedural path was checked by building the scene without an outline on a scratch canvas, not by emptying the database.
- Not checked: a real phone (frame rate, the address bar resizing the viewport), a screen reader, and a looped course in the browser (the loop case is covered by the path tests only: the longest local course is point to point).
- After the ground rework: start, races, volunteers (390 px) and finish stops looked at again, console free of errors. The textures are drawn in code at load, so nothing new is downloaded. Not measured: frame rate on a phone, now that the path's sides carry several thousand tufts.
- After the props rework: start, races, solidarity, volunteers and finish looked at again at 1440 px, races and volunteers at 390 px. The flags now take the races' names as well as their colours from the database.
- Cost of a frame, measured on an Apple M6 by drawing 41 positions along the run and reading the worst and the mean (`RunnerScene.cost()`):

  | | Triangles, worst | Triangles, mean | Draw calls, worst | Build |
  | --- | --- | --- | --- | --- |
  | Before (cone firs, grass 30 m either side) | 414,000 | not recorded | 109 | 282 ms |
  | After | 182,000 | 133,000 | 202 | 188 ms |

  Most of the saving came from the grass, not the firs: it was laid 30 m either side of the whole path and drawn every frame. Frame time on this machine is 2.6 ms either way, which says nothing about a phone: that is still to be measured on a real one.
- Course map rework: overview and fly-through of the 10 km looked at in the browser at 1440 px and 390 px. Wood slabs were tried first and dropped: they buried the track, which hedges line. Trees are planted in code (`lib/woods.ts`, tested) within 650 m of the view and never within 9 m of the course. Hedges (BD TOPO, 185 kB a tile) were left out for weight. Not measured: data use and frame rate on a phone.
- Light level, measured on the same machine at 390 x 772 with a device pixel ratio of 3:

  | | Triangles, worst | Triangles, mean | Pixels drawn | Build |
  | --- | --- | --- | --- | --- |
  | Full detail | 162,000 | 115,000 | 1,204,000 | 162 ms |
  | Light detail | 67,000 | 49,000 | 677,000 | 100 ms |

  The light level models firs within 13 m instead of 21, thins the grass, drops cast shadows, the ground's bump and antialiasing, and caps sharpness at 1.5. When frames still drag, `lighten()` drops shadows (full level), then sharpness down to 1. The steps were checked by calling them, not by slowing a device down: nothing here was run on a real phone.
- Real-surface check (2026-12-14): Google Earth shows a flat photo over Pipriac (no 3D mesh); IGN's LiDAR HD layers return no data there yet (they do over Rennes); IGN's photogrammetric surface model covers both courses entirely. Looked at in the browser at 1440 px and 390 px: from the height of the new fly-through it reads as a real landscape. Known limits: a height field has no vertical walls, so skimmed from close by houses and trees look melted (the reason the fly-through was raised), and the track, draped on the surface, climbs over the hedges that overhang it. Weight: 260 kB a relief tile, 65 kB on a phone (half the detail); 20 s of flight on a phone fetched 41 tiles, about 2.7 MB. Not measured on a real phone.

- Inner pages (step 7): programme, registration, gallery, "Qui sommes-nous ?" and the 10 km page looked at in the browser at 1440 px; programme, registration and gallery at 390 px, no horizontal overflow. Partners, supported causes, "Nous rejoindre" and Téléthon use the same header and were not looked at again.

### Better light on the run (step 8, 2026-12-22)

- Cost measured on an Apple M6, on production builds, before and after. Graphics time is a timer query around twenty frames or more, best of four tries, over ten positions of the run:

  | | Desktop before | Desktop after | Phone before | Phone after |
  | --- | --- | --- | --- | --- |
  | Graphics time a frame, mean | 1.01 ms | 0.53 ms | 0.12 ms | 0.14 ms |
  | Graphics time a frame, worst | 1.40 ms | 0.59 ms | 0.14 ms | 0.15 ms |
  | Whole page, time a frame | 1.37 ms | 1.23 ms | 1.27 ms | 1.21 ms |
  | Draw calls, worst | 126 | 80 | 81 | 55 |
  | Triangles, worst | 55,000 | 52,000 | 28,000 | 30,000 |
  | Longest block at load | 132 to 150 ms | 54 to 100 ms | 75 to 91 ms | 58 ms at most |

  On a phone the scene itself costs a little more, for edges that are now smoothed and shadows it never had; the page as a whole does not, since two full-screen layers are gone. The whole page was timed in Chrome with its frame rate unlocked. The script weighs the same (157 kB gzipped, 156 before). With the processor slowed six times, loading blocks the page as long as before.
- A fresh reviewer compared both versions: the new one won at five stops of six. Their points were taken up: the path read as a river at dusk, a straight line showed under the hills, shafts sliced the firs, edge-on branches gave the cutouts away, small firs looked like toys, the stand's roof was flat, the arch had corners.
- Where the time went: the shadow map was redrawn at every frame, for 35 to 40 % of a daytime frame on a desktop. The haze, first worked out for every pixel, made the phone scene 57 % dearer than before the step; worked out at the corners of the faces, with one texture less on the path and unlit lamps skipped, that fell to about 10 %.
- Looked at every stop in Chrome at 360, 390, 820, 1180 and 1440 px, in two windows wider than tall under 1024 px (834 x 759 and 1000 x 700), on a phone on its side, in Safari's engine (iOS simulator, iPhone 18 Pro), and along the made-up path and a looped course. The plain page for reduced motion still loads nothing of the scene.
- Not measured on a real phone, nor on an old laptop.

### Arches, flags and refreshment stand (step 9, 2026-12-23)

- Cost measured on an Apple M6, old and new scene side by side on one test page, at 1440 x 828 (full detail) and 390 x 772 (light detail). Graphics time is a timer query around twenty-four frames, best of four tries, over five positions of the run:

  | | Desktop before | Desktop after | Phone before | Phone after |
  | --- | --- | --- | --- | --- |
  | Graphics time a frame, worst | 0.55 ms | 0.55 ms | 0.13 ms | 0.13 ms |
  | Draw calls, worst | 80 | 70 | 55 | 47 |
  | Triangles, worst | 52,200 | 52,600 | 29,600 | 29,700 |

  The script grew by 2.5 kB gzipped (159.8 to 162.3 kB). The painted pictures hold as many pixels as before, and nothing new is downloaded.
- A fresh reviewer compared both versions: the new one won on all three objects. Their points were taken up: seams cut the letters, banners were too bright, black feet made the arch hover, the stand looked pasted on the ground, the logo's ground stuck out of the flags' white band.
- Looked at in the browser on the home page at 1440 x 900 and 375 x 812, and on the test page at 834 x 687, at 1000 x 628, along the made-up path, with no race at all, and with ten flags, some with a missing logo. A shader error only shows in a browser: one was found this way.
- Not measured on a real phone; not looked at in Safari's engine.
