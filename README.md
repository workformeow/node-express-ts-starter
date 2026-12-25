# Node Starter (Express + TypeScript)

A REST API starter shaped as a **modular monolith**: one app split into modules that own their tables and rules and talk only through public APIs, with pragmatic DDD inside each module. Validated env, structured logging, one error handler, and OpenAPI docs. The pattern is language-neutral ([`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)) and shared with the Python and Go starters.

**Stack:** Node.js 26 (ESM) · Express 5 · TypeScript 6 · Zod · Winston · SQLite (`node:sqlite`, in memory, example only) · Vitest · ESLint + Prettier · Scalar · Docker

## Documentation

New here? Run the app with [Getting Started](#getting-started), then read the first three in order. Open the rest when you need them.

| #   | Doc                                                                | What it tells you                                                                  | Read it                                                                             |
| --- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1   | [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)                   | The design: modules, layers, DDD, data ownership, events, test layers              | To understand how the project is built                                              |
| 2   | [`docs/modules/`](./docs/modules/)                                 | Each module's model, numbered rules (`P1`, `T3`, …), public API and endpoints      | Next to the code; start with [`todo`](./docs/modules/todo.md), the reference module |
| 3   | [`AGENTS.md`](./AGENTS.md)                                         | Node/TypeScript rules, the recipe for a new module, testing, swapping the database | Before writing code (AI assistants: always)                                         |
|     | [`CONTRIBUTING.md`](./CONTRIBUTING.md)                             | How a change goes from idea to merge: workflow, branch names, commits              | Before starting a change                                                            |
|     | [`docs/adr/`](./docs/adr/)                                         | The decisions behind the design, and what was rejected                             | When you ask "why not …?"                                                           |
|     | [`docs/UPDATING-DEPENDENCIES.md`](./docs/UPDATING-DEPENDENCIES.md) | Steps to update npm packages safely                                                | When updating packages                                                              |

## Getting Started

Requires Node.js >= 26 (see `.nvmrc`).

```bash
npm install
cp .env.example .env   # required: sets NODE_ENV (other variables have defaults)
npm run dev            # http://localhost:3000  ·  docs at /docs
```

## Environment Variables

Loaded from `.env` if present (`process.loadEnvFile()`), never overriding variables already set, then validated with Zod (`src/core/config/env.ts`). A missing or invalid value stops the app with a readable error.

| Variable              | Default                 | Notes                                                                                                                   |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`            | — (required)            | `development`, `production`, or `test` (silences logs)                                                                  |
| `PORT`                | `3000`                  |                                                                                                                         |
| `BASE_URL`            | `http://localhost:3000` | Shown in the startup log                                                                                                |
| `CORS_ORIGINS`        | (empty)                 | Production only (development allows all). Comma-separated                                                               |
| `LOG_LEVEL`           | `info`                  | `.env.example` sets `http` to show request lines locally                                                                |
| `LOG_FILE`            | `false`                 | `true` also writes daily JSON files to `logs/`                                                                          |
| `SHUTDOWN_TIMEOUT_MS` | `10000`                 | Max time for graceful shutdown; keep it below the platform's kill timeout (`stop_grace_period` in `docker-compose.yml`) |

## Scripts

**Run**

- `npm run dev`: run from source with `tsx --watch` (reloads on save)
- `npm start`: run the compiled build (source maps on, so stacks point at `.ts` lines)

**Build**

- `npm run build`: `clean`, compile TypeScript, rewrite path aliases (`tsc-alias`), then `copy-assets`
- `npm run clean`: remove `dist/`
- `npm run copy-assets`: copy the OpenAPI spec into `dist/` (`tsc` only emits `.js`)

**Quality**

- `npm run lint`: check with ESLint
- `npm run fix`: auto-fix ESLint issues and format with Prettier
- `npm run typecheck`: `tsc --noEmit`
- `npm test` / `npm run test:watch`: Vitest, once / in watch mode

**All at once**

- `npm run check`: lint + typecheck + test + build — run before committing (CI runs the same checks on PRs and pushes to `main`)

## API

| Method   | Path                    | Success | Errors                                                               |
| -------- | ----------------------- | ------- | -------------------------------------------------------------------- |
| `GET`    | `/health`               | 200     | —                                                                    |
| `GET`    | `/projects`             | 200     | —                                                                    |
| `POST`   | `/projects`             | 201     | 409 duplicate name, 422                                              |
| `GET`    | `/projects/:id`         | 200     | 404, 422                                                             |
| `PATCH`  | `/projects/:id`         | 200     | 404, 409, 422 archived                                               |
| `PATCH`  | `/projects/:id/archive` | 200     | 404, 422                                                             |
| `DELETE` | `/projects/:id`         | 200     | 404, 422 (its todos go too)                                          |
| `GET`    | `/todos?projectId=`     | 200     | 422                                                                  |
| `POST`   | `/todos`                | 201     | 404 project, 409 duplicate in project, 422 blank or archived project |
| `GET`    | `/todos/:id`            | 200     | 404, 422 id is not a UUID                                            |
| `PATCH`  | `/todos/:id/toggle`     | 200     | 404, 422 id is not a UUID                                            |
| `DELETE` | `/todos/:id`            | 200     | 404, 422 id is not a UUID                                            |

A todo belongs to one project. Rules and endpoints per module: [`docs/modules/`](./docs/modules/).

Every response is `{ "message": "...", "timestamp": "ISO-8601", "data": … }`. Data lives in an in-memory SQLite DB and resets on restart: it is the example and the test DB, not a choice made for you. Raw SQL, Prisma, Drizzle, Sequelize, … all fit; [AGENTS §8](./AGENTS.md#8-swapping-the-database) lists the files a swap touches.

**Docs:** `GET /docs` (Scalar UI, can send test requests) and `GET /docs/openapi.json`. The spec lives in `src/modules/docs/spec/` (`openapi.yaml` + `paths/` + `components/`); import the JSON into Postman to get a collection.

## Architecture

```text
 app (routes.ts) ──► modules ──► core ──► shared
                     todo ──► project        (call down via public API)
                     project ··► todo        (notify up via events, no import)

 inside a module:  routes → controller → service ─┬► domain (pure rules)
                   (validateRequest)              ├► repository → DB
                                                  └► other module's public API / event bus
```

- A module owns its tables and rules; others use it only through its `index.ts`. `core` holds mechanisms (DB connection, event bus, middleware), never a module's rule.
- ESLint enforces the directions, the public-API boundary, no cycles, and the layers inside a module (business files can't import Express, the DB, `@/core/http` or `HttpStatus`).
- Tests run real repositories on a fresh DB; domain rules get pure unit tests.
- Pattern and reasons: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md), [ADR 0001](./docs/adr/0001-modular-monolith.md). Node rules and the recipe: [`AGENTS.md`](./AGENTS.md).

## Logging

Winston: colored lines in development, JSON in production. `LOG_FILE=true` adds `logs/YYYY-MM-DD.log` (14 days) and `YYYY-MM-DD.error.log` (30 days). Request lines (morgan) log at `http` level: shown with `LOG_LEVEL=http` (the `.env.example` value), hidden at the `info` default, so production logs no line per request unless asked. Levels: `error` `warn` `info` `http` `verbose` `debug`.

## Docker

```bash
docker compose up -d --build   # http://localhost:3000
docker compose down
```

- Two-stage image: build stage compiles TS; run stage has only `dist/` + production deps and runs as the non-root `node` user.
- No `.env` needed. If one exists Compose passes it in, except `LOG_FILE`, which stays `false` (containers log to stdout).
- The image defaults to `NODE_ENV=development` for local use (open CORS, stack traces in errors).
- `healthcheck` hits `/health`, so other services can `depends_on: { api: { condition: service_healthy } }`.
- Platforms that build from a Dockerfile (e.g. Render) use it directly and ignore Compose; `PORT` comes from the environment.

> **Before deploying, set `NODE_ENV=production` and `CORS_ORIGINS`.** Otherwise any origin can call the API and clients see stack traces.

## Project Structure

```text
src/
  core/         config · database · error · events · http (middleware) · logger · server · testing
  modules/      docs · health · project · todo (reference)
  shared/       consts · types · utils
  app.ts        createApp(): middleware + routes + error handler
  main.ts       entry point: startServer
  routes.ts     mounts every module router
```

## Contributing

Branches `<type>/<NNN>-<slug>` from `main`, PR back to `main`; a new module starts with a draft spec, tests and final docs follow the owner's OK: [`CONTRIBUTING.md`](./CONTRIBUTING.md).

## License

MIT
