# Roadmap: moving to a modular monolith

The target is [ARCHITECTURE.md](./ARCHITECTURE.md); the reasons are in [ADR 0001](./adr/0001-modular-monolith.md). Docs were updated first (step 001); every later step makes the code match them and ticks its row here in the same PR.

| Step | Branch                           | Change                                                                                                          | Status    |
| ---- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------- |
| 001  | `docs/001-modular-monolith`      | ARCHITECTURE, ADR 0001, module specs, CONTRIBUTING, AGENTS, README; PR template; CI checks branch name and docs | in review |
| 002  | `chore/002-lint-boundaries`      | lint the layer directions (`shared → core → modules → app`) and the pure `domain` file                          | planned   |
| 003  | `refactor/003-rename-modules`    | `src/features/` → `src/modules/` (alias, lint, build script, docs)                                              | planned   |
| 004  | `refactor/004-module-owns-model` | `core/database/models/todo.ts` → `modules/todo/todo.model.ts`; `core/database` keeps connection + table runner  | planned   |
| 005  | `refactor/005-todo-domain`       | `todo.domain.ts` (T4) with pure tests; service calls it                                                         | planned   |
| 006  | `feat/006-core-events`           | `core/events`: typed in-process event bus (publish awaited, subscribe in `index`)                               | planned   |
| 007  | `feat/007-project-module`        | `project` module (P1–P5), `todo.projectId` (T2, T3, T5), OpenAPI, tests                                         | planned   |

When the last row is done, drop the **Status** notes from ARCHITECTURE.md, AGENTS.md and `docs/modules/*.md`, and keep this file as history.
