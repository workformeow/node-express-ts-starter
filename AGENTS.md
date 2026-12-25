# AGENTS.md

Rules for AI assistants (and humans) working in this repo. The pattern itself (modules, public APIs, ownership, events, test layers) is language-neutral and lives in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md): read it first. This file holds the Node/TypeScript rules and the _why_ the code can't show, pointing at real files. **How a change goes from idea to commit is in [`CONTRIBUTING.md`](./CONTRIBUTING.md): read it before starting one** (§7 has the short form). A PR never leaves docs and code disagreeing.

## 1. Project

REST API starter: **Node.js 26 (ESM) + Express 5 + TypeScript 6**, Zod (env + request validation), Winston (logging). A **modular monolith**: one folder per module under `src/modules/`, each with its own tables, rules, routes and public API. `todo` is the reference module (copy its shape); `project` sits below it and shows how modules talk.

- **Ships:** an in-memory SQLite DB via Node's built-in `node:sqlite`, **as an example and for tests only**. Data resets on restart; `CREATE TABLE IF NOT EXISTS` is fine for `:memory:`, a persistent DB needs migrations. Raw SQL, Prisma, Drizzle, Sequelize, … all fit: the swap touches only the files listed in [§8](#8-swapping-the-database).
- **Doesn't ship (add only when a real module needs it):** a production DB/ORM, auth, i18n message keys. `AppError`/`createResponse` take plain strings.
- **Module rules** (numbered `P1`, `T3`, …) live in [`docs/modules/`](./docs/modules/). Code comments and test names cite them.

## 2. Layout

```
src/
  core/        # mechanisms only, no module's rules (ARCHITECTURE §2, "the core test")
    config/    #   env.ts (load .env + Zod), options.ts (cors/helmet/rate-limit)
    database/  #   the example DB: connection, tables.ts (every table's DDL), withTransaction(db, work), connectionFor(db)
    error/     #   AppError + domain errors (no Express: domain and services import these)
    events/    #   createEventBus<Events>(): typed in-process bus; each publishing module creates its own
    http/      #   Express middleware: validateRequest, requestLogger, notFoundHandler, errorHandler
    logger/    #   Winston (no Express)
    server/    #   startServer + graceful shutdown (onShutdown)
    testing/   #   test-only helpers: createTestDb, requiredTestEnv (not built; lint bans it outside tests)
  modules/     # one folder per bounded context: project, todo, health, docs
  shared/      # pure building blocks: consts, types, utils (no imports from core/modules)
  app.ts       # createApp(): middleware + routes + errorHandler (no listen — tests import it)
  main.ts      # startServer(createApp(), env.PORT)
  routes.ts    # mounts every module router
```

Imports flow one way: `app → modules → core → shared`. Between modules: only through the public API, only down the graph `todo → project`. Lint enforces it in `eslint.config.mjs`:

| Files                       | Must NOT import                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `src/shared/**`             | `@/core`, any module, `@/app`, `@/routes`, `@/main` (tests included)                                               |
| `src/core/**`               | any module, `@/app`, `@/routes`, `@/main` (tests included)                                                         |
| a module's production files | another module's internals (`@/modules/<name>/*`), `@/app`, `@/routes`, `@/main`; e2e tests may import `createApp` |

### Inside a module

What each file does is in [ARCHITECTURE §3](./docs/ARCHITECTURE.md#3-inside-a-module); file names here are `todo.<role>.ts`. Calls go one way, `routes → controller → service → domain / repository`. Lint holds only the line that matters most: the business layers know no HTTP and no DB. The rest of the direction is a convention kept in review, so lint stays loose enough for any DB tool:

| File                                                        | Must NOT import (lint)                   |
| ----------------------------------------------------------- | ---------------------------------------- |
| `todo.domain.ts`, `todo.service.ts` (`todo.type.ts` if any) | Express, `@/core/http`, `HttpStatus`, DB |
| `todo.model.ts`, `todo.repository.ts`                       | Express, `@/core/http`, `HttpStatus`     |
| `todo.schema.ts`, `.controller`, `.routes`                  | DB                                       |
| `todo.events.ts`, `index.ts`                                | —                                        |

Every module file also may not import `@/app`, `@/routes`, `@/main`. One `restrictModuleImports(files, ...bans)` line per layer in `eslint.config.mjs` holds the column. Don't `eslint-disable` it; move the code. "DB" = the connection and driver (`NO_DB`); a service may still `import type { TransactionRunner }`. `NO_DB` lists only what the starter uses: add your driver/ORM there when a project adopts one. Lint checks imports only, never a driver's API, so it doesn't change when the DB does.

- **Tables live in `core/database/tables.ts`, models in their module.** `tables.ts` holds every table's DDL in one list, a referenced table before the one referencing it; `createTables(db)` runs it for the app DB (`connection.ts`) and every test DB. It is structure only: no rule, no query, no import from a module ([ADR 0002](./docs/adr/0002-tables-in-core-database.md)). `<module>.model.ts` holds the model type, exported from the public API (other modules `import type` it), and the shapes picked from it (`NewTodo`, `TodoChanges`, `TodoFilter`), which stay inside the module. A new column changes both files. With migrations, they replace `tables.ts`.
- **Domain** holds the rules a product owner would recognise, as plain functions over models: `toggle(todo) → TodoChanges`, `assertOpen(project)` throws `BusinessRuleError`. No DB, no clock/random unless passed in. If a service has an `if` that encodes a rule, move it here: the service loads what the rule needs and passes it in (`todoDomain.assertTitleFree(title, await todoRepo.findByTitle(title))`). The service imports it as a namespace, `import * as todoDomain from './todo.domain'`, so `todoDomain.toggle` never clashes with the service's own `toggle`.
- **Repository** is one file, no port/adapter split: it is the only module file that changes with the DB tool. `create<Module>Repository(db: Database)` takes the connection (the app's or a test's) and runs every query on `connectionFor(db)`, so inside a `transaction(...)` it uses the open transaction without being told; a query on `db` itself would silently run outside it. The example wraps that as `prepare(query)` = `connectionFor(db).prepare(query)`; with an ORM it is `connectionFor(db).select()…` or `connectionFor(db).todo.findMany(…)`. Its type is `ReturnType<typeof ...>`. It maps rows to models (SQLite `done` 0/1 → boolean, text → `Date`) and keeps the row type private. Bind values with `?`, never interpolate SQL.
- **A unique index backs every uniqueness rule**, and the repository maps its violation to the domain's error: `catch (error) { throw asNameConflict(error, name) }`, built on `isUniqueViolation` (`@/core/database`). Any other DB error passes through. The message sits in `<module>.const.ts`, shared by domain and repository. See `project.repository.ts`.
- **Not found is not an error in the repository**: reads/updates return `null`, `remove` returns `false`. Only the **service** decides it's a `NotFoundError`.
- **Factories, not classes.** `create<Module><Role>(deps)` returns `<module><Role>`: `createTodoService({ todoRepo, projectService })` → `todoService`. Called only in `index.ts` and tests. Methods are single verbs (`list`, `getById`, `create`, `toggle`, `remove`); use `remove`, since `delete` is a reserved word. Service deps are one object so more can be added without touching call sites.
- A module with no rules or storage (`health`, `docs`) is just routes + a plain-function controller.

### Across modules

- **Public API only:** `import { projectService } from '@/modules/project'`, never `@/modules/project/*` (lint). `index.ts` exports the app instance's router, service (only if another module calls it) and bus, `create<Module>Module` (so other modules' tests can wire it on a test DB), and types. Never the repository or controller.
- **`create<Module>Module(db, deps)`** is the one place a module is wired: `export const { projectService, projectEvents, projectRouter } = createProjectModule(db)` for the app, `createProjectModule(await createTestDb())` in a test. A module it depends on comes in as `deps` (`createTodoModule(db, { projectService, projectEvents })`), so tests and the app wire it the same way.
- **Call down** for data or checks: `todo` calls `projectService.getOpenById(projectId)`; `project` never imports `todo`. Keep the graph in ARCHITECTURE §6 current when you add an edge.
- **Notify up with events**: `project.events.ts` declares `type ProjectEvents = { 'project.deleted': { projectId: string } }` (a `type`, not an `interface`, so it fits the bus's map type); `project/index.ts` creates and exports `projectEvents = createEventBus<ProjectEvents>()` and passes it to its service, which publishes; `todo/index.ts` subscribes with one line of wiring, `projectEvents.subscribe('project.deleted', ({ projectId }) => todoService.removeByProject(projectId))`: the reaction is a use case in the subscriber's own service, never logic in `index.ts`. `project` never imports `todo`. Event names are `<module>.<past-tense>`, payloads hold ids/facts, not objects. `publish` awaits each subscriber in order and rejects if one throws.
- **Writes that span modules run in one transaction, owned by the use case.** Not by a repository: `project`'s repository can't know the `todos` table, and that is the old leak again. `index.ts` injects `transaction: (work) => withTransaction(db, work)` (a `TransactionRunner`) into the publishing service, which wraps its writes and the publish:

  ```ts
  const remove = async (id: string) =>
    transaction(async () => {
      await getById(id) // 404
      await events.publish('project.deleted', { projectId: id }) // children first
      await projectRepo.remove(id) // then the parent
    })
  ```

  `withTransaction` keeps the open transaction in an `AsyncLocalStorage`, and every repository asks for it through `connectionFor(db)`, so the subscriber, its service and their repositories all join it with no `tx` argument anywhere. A throw anywhere rolls back all of it; a nested `withTransaction` joins the outer one. A service names `TransactionRunner` with `import type` from `@/core/database` (`NO_DB` has `allowTypeImports`) and never imports the connection. Keep a transaction's work to DB calls: `node:sqlite` is synchronous, so nothing else runs on the shared connection meanwhile, which stops being true if the work awaits real I/O. With a pool or an ORM, `withTransaction` stores the pool client's or the ORM's transaction where `connectionFor` finds it (§8); modules stay unchanged.

- **Foreign keys across modules are plain foreign keys** (`todos.projectId REFERENCES projects(id)`), so they work on every engine. The use case deletes **children before the parent**: it publishes, the subscribers delete their rows, then it deletes the parent, all in one transaction. If a subscriber is missing or skips rows, the parent's delete fails on the FK and everything rolls back. `PRAGMA foreign_keys = ON` is set in `openDatabase` (SQLite leaves it off by default).
- **Write** a table only in its owner's repository. **Read** through the owner's API; a `JOIN` on another module's table is allowed only for a read the API can't serve efficiently, with a comment saying so.
- `import/no-cycle` fails the lint on a cycle. Fix it with a call-down, an event, or a new module (ARCHITECTURE §6), **never by moving the rule to `core`**.

## 3. Conventions

**Imports** — ESM. `./x` only within the same folder; anything else uses the `@/` alias (`../` is banned by `ALWAYS_BANNED` in `eslint.config.mjs`). Order and `import type` are enforced and auto-fixed by `npm run fix`.

**Formatting** — Prettier: 2 spaces, single quotes, no semicolons, width 100, LF.

**TypeScript**

- `strict`; no `any` (use `unknown` + narrowing); unused params start with `_`; every Promise awaited or `void`-ed on purpose.
- Return types: omit for `void`/`Promise<void>` (handlers, middleware). Write them on functions returning data others rely on (domain, services, repositories) so a missed `null` check fails where it happens.
- `async` only when the body `await`s. Single-line guard clauses may skip braces (`if (!x) return`).
- `null` = "deliberately absent" in our own returns (`Todo | null`). `undefined` = optional params/props and values from runtime APIs. Don't swap them in logs or responses: `JSON.stringify` drops `undefined` but prints `null`.

**Env** (`core/config/env.ts`) — one Zod schema is the source of truth (`Env = z.infer`). Give a var a `.default()` only if that value is safe in every environment; secrets and `NODE_ENV` stay required, so a missing one exits with code 1 (locally: `cp .env.example .env`). Numbers: `z.coerce.number()` with bounds; booleans: `z.stringbool()`. New var → schema + `.env.example` (+ `requiredTestEnv` if required, §6). Never read `process.env` outside `core/config`. Loaded with Node's `process.loadEnvFile()` (no dotenv); a missing `.env` only logs, since platforms inject env themselves, while an invalid one exits with code 1. With `NODE_ENV=test` the `.env` is skipped, so tests see only `requiredTestEnv` (§6) and behave the same locally and in CI.

**Logging** — use `logger` from `@/core/logger` (plain Winston): `logger.info(message, meta)`, or `logger.log(level, …)` for a runtime level. `meta` is a flat object (`{ id }`), no secrets. Write log text inline at the call. `console.*` only in `env.ts` (runs before the logger). Behavior comes from env: `LOG_LEVEL`, `LOG_FILE` (daily JSON files), `NODE_ENV=test` (silent).

**Messages** — client-facing text comes from `SUCCESS`/`ERRORS` (`@/shared/consts`, flat: `UPPER_CASE` fixed text, `camelCase` builders) or a module's `<MODULE>_MESSAGE` in `<module>.const.ts`. Never inline in responses.

**HTTP status** — `HttpStatus` enum, never magic numbers, and never in the business layers (`type`, `domain`, `service`).

**File names** — kebab-case + role suffix (table in §2). `<module>.type.ts` is optional: only for shapes that don't come from the model (e.g. a `LoginData` response); shapes picked from the model sit beside it in `<module>.model.ts`. Event payloads stay in `<module>.events.ts`: they are a contract with other modules, so a new column must not change them. Middleware in `core/http/` has no `.middleware` suffix.

**Comments** — one short line, an example over prose (`// 'a,b' → ['a', 'b']`); cite the rule id when the code implements one (`// T3`).

## 4. Errors and responses

Every success response: `createResponse(message, data?)` → `{ message, timestamp, data? }`. Controllers go `data` → `response` → `res.status(...).json(response)`, one step per line, with `data` typed (`Todo`, `Todo[]`, or `<Module><Action>Data`). Strip secrets before assigning `data`.

All errors live in `core/error/app-error.ts`: `new AppError(message, status = 500, metadata?, { cause }?)`.

| Throw in the **domain or service**      | When                                         | Status |
| --------------------------------------- | -------------------------------------------- | ------ |
| `BadRequestError(message, metadata?)`   | input is malformed in a way no schema checks | 400    |
| `NotFoundError(resource, metadata?)`    | referenced record doesn't exist (service)    | 404    |
| `ConflictError(message, metadata?)`     | duplicate / state conflict                   | 409    |
| `UnauthorizedError(message, metadata?)` | bad credentials / token                      | 401    |
| `BusinessRuleError(message, metadata?)` | well-formed input breaks a rule              | 422    |

400 vs 422: 400 when the input can't be read as sent (a cursor that won't decode, a file that won't parse); 422 when it reads fine but a rule rejects it. A schema failure is always 422 (`validateRequest`), so check what a schema can check there, not with `BadRequestError`.

**Error codes**: `.withCode(code)` adds a machine-readable `code` beside `message` in the response, for when one status has several reasons the client must tell apart. Add a code only if the client _acts_ differently on it (expired token → refresh; any other bad token → log out). Never split reasons that would tell an attacker which check failed (forged vs signed with the wrong key): send one code and put the real reason in `metadata`, which only reaches the log. Codes are `UPPER_SNAKE` string-enum values in the module's `<module>.const.ts` (`<Module>ErrorCode`). None ship yet.

Need another? Add a subclass in `app-error.ts` (no `http-errors`: domain errors keep HTTP status out of business layers). Outside the business layers, throw a matching subclass if one exists (`notFoundHandler` throws `NotFoundError('Route')`), else `throw new AppError(msg, HttpStatus.X, metadata)` directly.

**Just throw.** Express 5 forwards sync throws and rejected promises, so no `try/catch`/`next(err)` in controllers or middleware. Use `try/catch` only to _do_ something with an error (e.g. rethrow with `{ cause }`).

`errorHandler` (`core/http/error-handler.ts`, last in `app.ts`) is the single place that:

1. **Normalizes** to `AppError`: passes `AppError` through, maps the client mistakes Express itself reports (malformed JSON or URL encoding → 400, body too large → 413, unsupported body encoding → 415), anything else → 500 with a generic message (raw driver messages never reach clients).
2. **Logs** `warn` (< 500) or `error` (≥ 500) with the original message, `metadata`, `status`, `method`, `url`, `stack`.
3. **Responds**; development adds `{ name, metadata, stack }` as `data`.

It must keep 4 params (`error, req, res, _next`) — Express spots error middleware by arity. Just before it, `notFoundHandler` throws a 404 for any unmatched path or method, so unknown routes get the same JSON shape instead of Express's default HTML.

**Validation** — routes run `validateRequest(<module>Schema.<action>)` first; it parses and replaces `params`/`query`/`body`, or throws a 422 with `metadata.source`. Only request input becomes 422; a `ZodError` elsewhere is a server bug (500). Controllers type `req` with the schema's `z.infer` types.

## 5. Adding a module

Start with a draft of `docs/modules/<module>.md` (model, numbered rules, public API, endpoints, its place in the graph of ARCHITECTURE §6) and wait for the owner's OK. Then copy `src/modules/todo/` and rename, working inside out:

1. table in `core/database/tables.ts` (after the tables it references) + `model` (types) → 2. `domain` → 3. `repository` → 4. `service` (+ `events` if it publishes) → 5. `schema` → 6. `controller` + `routes` → 7. `index.ts` (wire, subscribe, export the public API) → 8. mount its router in `src/routes.ts`.

Then: messages in `SUCCESS`/`ERRORS` or `<module>.const.ts`; connections register cleanup with `onShutdown` where they're created (it runs after open requests finish; their keep-alive sockets close with the last response). After the owner has tested by hand (Postman or `/docs`) and said OK, add tests (§6), bring the module doc and the graph in ARCHITECTURE §6 up to date, and add the OpenAPI path under `src/modules/docs/spec/paths/<module>/`, referenced from `openapi.yaml` (`npm run build` copies `spec/` into `dist/`).

## 6. Testing (Vitest)

The layers and what each proves: ARCHITECTURE §8. Node specifics:

- **Tests come after the owner's OK**, as their own commit, never during the rounds. A module "looking done" is not an OK; the OK is all it takes, no separate request.
- `<name>.test.ts` next to the file. One `describe` per export (e2e: per module API, e.g. `'todos API'`), one `it` per behavior, **named by outcome and prefixed with the rule id** when it covers one: `it('T3: refuses a todo for an archived project')`. Arrange / Act / Assert, no loops or branches in a test.
- **Domain:** plain unit tests, no DB. Every rule and branch of `<module>.domain.ts`; this is where coverage should be highest.
- **Real repository, fresh DB per test.** Repository, service and HTTP tests run the real `create<Module>Repository` against the production engine, isolated per test. No hand-written fake repository and no storage mocks: a fake re-implements the SQL, drifts from it, and can't catch what the DB enforces (unique, FK, types, transactions). Tests call `await createTestDb()` from `@/core/testing` (async, though SQLite doesn't need it, so another engine changes no module test): a fresh DB with the app's schema, from the same `createTables` as the app. Only `core/testing/db.ts` knows the engine. It uses SQLite `:memory:` here, a convenience of SQLite, not the rule. For Postgres, MySQL, …, rewrite that file only: a disposable real DB (Testcontainers locally, a service container in CI). Run migrations once in `globalSetup`; isolate each test with a transaction rolled back in `afterEach` (wire the module on that test's client, `create<Module>Module(client)`, which is why repositories take the connection) or by truncating tables. Use one DB/schema per Vitest worker (`VITEST_POOL_ID`, 1-based since Vitest 5) so files can run in parallel. Don't substitute an emulator (e.g. `pg-mem`): it isn't Postgres.
- **Other modules are real, not mocked.** A `todo` test wires `project` on the same fresh DB with `createProjectModule(db)` from its public API, and gets a fresh `projectEvents` bus with it, never the app's. Don't re-test `project`'s rules there; test that `todo` reacts to them.
- **Module tests name no engine:** no driver call (`db.exec`, `db.isTransaction`), and match a DB error by words every engine uses, ignoring case (`/foreign key/i`). Only `core/database/*.test.ts` may use the driver.
- **Stub only what the DB can't produce** (e.g. the driver throwing): a `vi.fn()` for that one method, inside that one test.
- **Builders over raw SQL:** seed through the repository or service, or a builder with defaults (`makeProject({ archived: true })` in `project.domain.test.ts`), so a test shows only the values that matter. Move a builder to `<module>.fixture.ts` once a second test file needs it.
- **Repositories:** cover row mapping and the `null`/`false` signals. See `todo.repository.test.ts`.
- **Services:** wire on a fresh DB (`createTodoService({ todoRepo: createTodoRepository(db), projectService })`; a publisher also gets `events: createEventBus<ProjectEvents>()` and `transaction: (work) => withTransaction(db, work)`, or wire the whole module with `create<Module>Module(db)`). Every function the module's `index.ts` exports needs a test: other modules depend on it. See `todo.service.test.ts`.
- **Events:** test the publisher (the event is published with the right payload) and the subscriber (its reaction) separately; the e2e covers them together.
- **HTTP:** build an isolated app per test (`express()` + `express.json()` + router on a fresh repo + `errorHandler`). See `buildApp` in `todo.controller.test.ts`.
- **E2E:** `<module>.e2e.test.ts` runs one main journey (create → … → delete) through the real `createApp()`, so it catches what isolated tests can't: a router not mounted, wrong wiring, a missing subscription, middleware order. `app.test.ts` covers app-level wiring only (`/health`, unknown routes, the client mistakes Express reports). Keep e2e to the happy path; edge cases belong in controller tests. It uses the app's own connection, so it must not assume an empty DB: create its own data, use the ids the API returns, and never assert whole-table counts. Then it runs unchanged on any engine; only the test env changes.
- Assert against constants (`SUCCESS.OK`), not copied strings. Cast `res.body` once to `AppResponse<T>`. Avoid `expect.any(...)` (trips `no-unsafe-assignment`).
- Mocks: keep `vi.fn()` in typed local variables; type `next` as `vi.fn<(err?: unknown) => void>()`, not `NextFunction`. For values computed from `env` at import time, use `vi.resetModules()` + `vi.doMock('@/core/config', …)` + dynamic `import()`.
- **Required env vars** (no `.default()`, e.g. secrets): add a fake, low-entropy value to `requiredTestEnv` in `core/testing/env.ts`, the only place. `vitest.config.ts` loads it into `process.env` (importing it by file path: the `@/core/testing` barrel loads Vitest, which a config can't), so any test importing `env` doesn't `exit(1)`; `env.test.ts` spreads it into every schema case, and `names every missing required variable` fails if it and the schema disagree. `env.ts` skips `.env` under `NODE_ENV=test`, so `requiredTestEnv` plus schema defaults are the whole test environment: a value a test needs goes there (or `vi.doMock`), never in your `.env`.
- `NODE_ENV=test` keeps the logger silent. To assert on logs, create `vi.spyOn(logger, 'log')` inside the `it` and call `vi.restoreAllMocks()` in `afterEach` (a spy made outside the `it` stops recording after the first restore). See `error-handler.test.ts`.

## 7. Done, commits, git

- **Feature** (an API client notices): draft spec → owner OK → code in rounds → the owner tests by hand and says OK → commit code → commit tests → commit docs + OpenAPI. **Upkeep** (nobody notices): agree on the plan → do it → commit. Steps and exceptions: [CONTRIBUTING.md](./CONTRIBUTING.md#workflow).
- **Done** = the track's steps, the router mounted, and `npm run fix` and `npm run check` (lint + typecheck + test + build) pass. CI runs lint, typecheck, tests and build on every PR/push to `main`, and on PRs also checks the branch name and that `src/` changes come with docs.
- **Branches:** `<type>/<NNN>-<slug>` from `main`, PR back to `main`, no `develop` ([CONTRIBUTING.md](./CONTRIBUTING.md)).
- **Commits:** Conventional Commits, imperative English title ≤ 72 chars (`<type>(<scope>): <summary>`; types `feat` `fix` `refactor` `test` `chore` `docs`), no trailing period, bullet body saying _why_, not a list of files. One logical change per commit. Never commit `.env` or secrets.
- **PRs:** title like a commit; description is Summary / Test plan (say what was _not_ checked) / Notes ([CONTRIBUTING.md](./CONTRIBUTING.md#pull-requests)).
- **Git:** in a local session, branch before the first edit and commit when the track says so; never push, open a PR or merge. End with a PR title and description.

## 8. Swapping the database

SQLite in memory is the example. To use a real DB, raw SQL or any ORM (Prisma, Drizzle, Sequelize, Knex, …), change these files; domain, services, events, controllers and routes stay as they are:

| File                           | Becomes                                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `core/database/open.ts`        | your client or ORM instance; `type Database` names its type                                                                       |
| `core/database/connection.ts`  | the app's connection from `env` (e.g. `DATABASE_URL`), closed in `onShutdown`                                                     |
| `core/database/transaction.ts` | `withTransaction` opens the tool's transaction and stores its handle; `connectionFor` finds it                                    |
| `core/database/unique.ts`      | the engine's or ORM's duplicate error (Postgres `23505`, Prisma `P2002`)                                                          |
| `core/database/tables.ts`      | your migrations (SQL files, `drizzle-kit`, `prisma migrate`, `sequelize-cli`, …)                                                  |
| `core/database/*.test.ts`      | the same cases, written with the tool's API                                                                                       |
| `core/config/env.ts`           | `DATABASE_URL` (+ `.env.example`, `requiredTestEnv`)                                                                              |
| `vitest.config.ts`             | `globalSetup`, which runs the migrations once                                                                                     |
| `core/testing/db.ts`           | a disposable real DB, migrated once in `globalSetup` (§6)                                                                         |
| `<module>.model.ts`            | the model type; the table object too, if the ORM defines tables in code (Drizzle, Sequelize) and its migration tool collects them |
| `<module>.repository.ts`       | queries on `connectionFor(db)` with the tool's API                                                                                |
| `NO_DB` in `eslint.config.mjs` | add the driver/ORM package                                                                                                        |

- **Tables are created outside the app:** remove `createTables(db)` from `connection.ts`. Importing any module loads that file, so on a persistent DB it would run on every start and in every test file.
- **Raw SQL on Postgres:** quote camelCase columns (`"createdAt"`) in the DDL and in every query, or rows come back with `createdat` and the mapped field is `undefined`. An ORM does this for you.
- **Transactions:** when the tool hands you a transaction (`db.transaction((tx) => …)` in Drizzle and Knex, `$transaction((tx) => …)` in Prisma, a `pg` client after `BEGIN`), run `work` inside it under the same `AsyncLocalStorage`: `openTransaction.run({ db, tx }, work)`. Sequelize can carry its own (`useCLS`) or use the same wrapper.
- **Relations between modules' tables** (Drizzle `.references(...)`, Sequelize `belongsTo`, a Prisma relation) point **down** the module graph, like the FK they map: the higher module imports the lower one's table from its public API. If the tool wants both sides (Prisma's back-relation field), keep the FK in the migration instead of declaring the relation, so the lower module never names the higher one.
