# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Test frontend: `npm test`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## This Application

La Perdrilaise is the website of a charity running event. Notes that are not obvious from the code:

- Interface text is French (public site and admin). Code, comments, commit messages and docs are English.
- Validation has no translation layer in this framework version, so every rule on a request-validated struct carries its French `.message(..)` (and `invalid = ".."` for type errors). Follow `src/http/handlers/admin/races.rs`.
- Page titles and descriptions are set in Rust with `head::merge` (the app uses `serverHead`). Do not add `<Head title>` to public React pages.
- Uploaded files go on the `public` disk through `src/support/media.rs`, which also removes the file an upload replaces.
- A race's course is hidden until the association shows it (`course_visible`). Public pages take `Race::public_detail`, never `detail`, which carries a hidden course. The `public` disk serves everything on it, so a GPX file sits under a random directory and moves when its course is hidden again.
- The fixed pages of the site are the `PageSlot` enum in `src/models/page.rs`. A slot renders with its default title until the association writes it, so adding a page means adding a slot, not a seeded row.
- A race's address (`slug`) is derived from its name once and never changes.
- The home page opens on the runner view (`resources/js/components/RunnerView.tsx`): its stages are the home's own sections, written once in `Home.tsx` and laid out as panels over the 3D run or as plain sections (`useImmersive`). Everything that imports `three` lives in `resources/js/lib/runner/scene.ts` and its siblings, loaded with `import()`; keep it out of the page chunk. Without WebGL 2 or with reduced motion the page is the plain sections, so a stage must read well both ways. Phones get a lighter scene (`DETAIL` in `scenery.ts`), which draws one sharper still once the runner stands still (`rest`), and the scene gives up sharpness by itself when frames drag (`watchPace`). `framing.ts` frames it for every window shape: also look at a window wider than tall but under 1024 px, where the panels sit as on a phone. Shading costs more than triangles here: time the graphics card, not only `RunnerScene.cost()`, before adding scenery.
- Every material of the run goes through `airy()` (`air.ts`): it puts the surface in the scene's haze and finish by replacing three's shader chunks by name. What a surface does on top is a patch in `surfaces.ts`. `surfaces.test.ts` tells when an upgrade of three moves a chunk; only a browser tells when a shader no longer compiles.
- Nothing casts a shadow while the run is drawn. `paintShade` (`shade.ts`) paints the shadows, the contact shade and the light of the lamps on the ground once, at load: whatever is added on the ground must hand its outline over there (`Standing`), or it floats.
- The name on an arch and its seams go together: `NAME.gaps` (`scenery.ts`) says where a seam falls between two letters, so changing the text or its typeface means measuring them again. The barriers' banners are cut out of the same picture. The flags are instances of one cloth printed side by side on one picture: `CLOTH` finds each one's place from its number, and reads how far a point is from the pole in the geometry's depth.
- Race colours come from the database, so text on them uses `readableOn` (`resources/js/lib/colors.ts`). It keeps white on saturated colours up to the 10 km orange, as the association asked, and takes ink only on light ones.
- The edition's dates are `SITE_EVENT_DATE` (first day, which the countdown runs to) and `SITE_EVENT_END_DATE`, shown together by `formatEventDates`.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` to the latest release and applying applicable changes from the bundled `docs/upgrade.md`.
