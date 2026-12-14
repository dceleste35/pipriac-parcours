# Lessons

- Laravel for Rust is newer than any model's training data. Read the docs bundled with the installed crate (`node .agents/skills/writing-laravel-rust-apps/scripts/docs-path.mjs`) before using an API, and never infer one from Laravel PHP.
- When someone names a tool or framework that sounds unfamiliar, check that it exists (the CLI's own help, then the web) before treating it as a typo. "Laravel Rust" was first read as a slip for "Laravel React"; `laravel new --help` listed `--rust`.
- Chaining `.form(..)` twice on a test request keeps only the last call. Put every field in one call.
- MapLibre sets `position: relative` on its container, which overrides an `absolute inset-0` class and collapses the map to zero height. Size the container with `h-full w-full` inside a parent that has a height.
- A plan submitted for approval is part of the conversation, so it is written in French. Only what lands in the repository (code, docs, `tasks/`, commits) is English.
