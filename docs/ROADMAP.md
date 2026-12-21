# Roadmap: moving to a modular monolith

The target is [ARCHITECTURE.md](./ARCHITECTURE.md); the reasons are in [ADR 0001](./adr/0001-modular-monolith.md). Docs were updated first (step 001); every later step makes the code match them and ticks its row here in the same PR. Branch numbers are shared with work outside the roadmap, so a step takes the next free number when it starts.

| Step | Branch                           | Change                                                                                                                                                             | Status  |
| ---- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| 001  | `docs/001-modular-monolith`      | ARCHITECTURE, ADR 0001, module specs, CONTRIBUTING, AGENTS, README; PR template; CI checks branch name and docs                                                    | done    |
| 002  | `chore/002-update-dependencise`  | dependency updates (outside the roadmap)                                                                                                                           | done    |
| 003  | `chore/003-lint-boundaries`      | lint the layer directions (`app → modules → core → shared`) and the pure `domain`, `model`, `events` files                                                         | done    |
| 004  | `refactor/004-rename-modules`    | `src/features/` → `src/modules/` (alias, lint, build script, docs)                                                                                                 | done    |
| 005  | `refactor/005-module-owns-model` | `core/database/models/todo.ts` → `modules/todo/todo.model.ts`; `core/database` keeps connection + table runner                                                     | done    |
| 006  | `refactor/006-todo-domain`       | `todo.domain.ts` (T2, T4) with pure tests; service calls it                                                                                                        | done    |
| 007  | `feat/007-core-events`           | `core/events`: typed in-process event bus (publish awaited, subscribe in `index`); `withTransaction` so a publish and its subscribers commit or roll back together | done    |
| 008  | `feat/008-project-module`        | `project` module (P1–P5), `todo.projectId` (T2, T3, T5), OpenAPI, tests                                                                                            | planned |

When the last row is done, drop the **Status** notes from ARCHITECTURE.md, AGENTS.md and `docs/modules/*.md`, and keep this file as history.
