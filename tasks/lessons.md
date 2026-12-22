# Lessons

- Laravel for Rust is newer than any model's training data. Read the docs bundled with the installed crate (`node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`) before using an API, and never infer one from Laravel PHP.
- When someone names a tool or framework that sounds unfamiliar, check that it exists (the CLI's own help, then the web) before treating it as a typo. "Laravel Rust" was first read as a slip for "Laravel React"; `laravel new --help` listed `--rust`.
- Chaining `.form(..)` twice on a test request keeps only the last call. Put every field in one call.
- MapLibre sets `position: relative` on its container, which overrides an `absolute inset-0` class and collapses the map to zero height. Size the container with `h-full w-full` inside a parent that has a height.
- A plan submitted for approval is part of the conversation, so it is written in French. Only what lands in the repository (code, docs, `tasks/`, commits) is English.
- A visual direction is the user's call: show a first screen or name the look and get a yes before building the whole scene. The first runner view was bright toy-like low-poly and was rejected as childish; this site's identity is dark (ink, brand red), and the 3D has to sit in it.
- Measure before optimising a 3D scene: the firs were the suspect, the grass was the cost. `RunnerScene.cost()` gives the triangles and draw calls of the last frame. They are not the whole story: the shadow map redrawn at every frame was the largest cost of all and showed in neither. Time the graphics card too (`EXT_disjoint_timer_query_webgl2`, twenty frames or more in one query so its clock settles).
