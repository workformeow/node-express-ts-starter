# Architecture

A **modular monolith**: one deployable app, split into modules that own their data and talk only through public APIs. Inside each module we borrow the **strategic** parts of Domain-Driven Design (bounded contexts, a shared vocabulary, data ownership) and only the **tactical** parts that pay off (pure domain rules, domain errors, domain events).

This file is **language-neutral**: it is the pattern the Node, Python and Go starters share. Language rules (file suffixes, lint config, test tools) live in each repo's `AGENTS.md`. Why we chose this: [ADR 0001](./adr/0001-modular-monolith.md).

## 1. Vocabulary

| Term             | Meaning                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Module**       | One bounded context (`todo`, `project`). One folder. Owns its tables, rules and routes.                                      |
| **Public API**   | The one entry file of a module (`index.ts`, `__init__.py`, the exported names of a Go package). Everything else is internal. |
| **Domain rule**  | A business rule that needs no I/O: "an archived project takes no new todos".                                                 |
| **Use case**     | One thing a caller can do (`todoService.create`): loads data, applies domain rules, saves, publishes events. In the service. |
| **Domain event** | A fact a module announces after it happened (`project.deleted`), so others can react without being imported.                 |
| **Mechanism**    | Code with no business meaning (DB connection, logger, event bus, validation middleware).                                     |

## 2. Top-level layers

```
app       app / main / routes: composition, mounts every module
  ↓
modules   one folder per bounded context
  ↓
core      mechanisms only: config, database, error, events, http, logger, server, testing
  ↓
shared    pure building blocks: consts, types, utils
```

| Layer     | May import                                        | Must not import            |
| --------- | ------------------------------------------------- | -------------------------- |
| `app`     | everything                                        |                            |
| `modules` | another module's **public API**, `core`, `shared` | another module's internals |
| `core`    | `core`, `shared`                                  | `modules`, `app`           |
| `shared`  | `shared`                                          | everything else            |

### The core test

> **Does this code hold a rule of one module, or read or write its data? Then it is not `core`.**

`core` may hold a _mechanism_ that modules plug into (an event bus, a registry, a migration runner), never a _rule_. A rule that two modules need belongs to the module whose language it speaks, exported through its public API. If no module fits, it is a new module, not `core`.

This is the lesson of an earlier project where "modules never import each other" pushed every shared rule (wallet access, category merge, tag links) into `core/database`, until `core` held every module's rules and no folder could be read on its own.

`core/database` does know the **structure** of every table (columns, indexes, foreign keys): the app has one database, created in one order. That is not a rule. It still never imports a module or queries a module's table ([ADR 0002](./adr/0002-tables-in-core-database.md)).

### Inside core

Parts of `core` may import each other, one way (`database → server → logger → config`); lint fails on a cycle. When a lower part needs a higher one, the higher part **registers itself** instead of being imported: `database` passes its cleanup to `onShutdown`, so `server` never imports `database`. On shutdown the server first lets open requests finish, then runs the cleanups. A logger that must write to the DB would get its writer the same way.

## 3. Inside a module

Same file roles in every language. Names below are the Node ones; see §9 for Python and Go.

| File             | Role                                                                                                                                                          | Depends on                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `<m>.model`      | the model type (the module's stored shape) and the shapes picked from it (`NewTodo`, `TodoChanges`); plus its table object, if the ORM defines tables in code | the ORM's table API, if any                                |
| `<m>.type`       | optional: shapes that don't come from the model (`LoginData`)                                                                                                 | model                                                      |
| `<m>.domain`     | **pure** rules: decide, compute, throw domain errors. No I/O.                                                                                                 | model, type, const (messages), core/error, shared          |
| `<m>.service`    | use cases: load → domain → save → publish; owns the transaction when a write spans modules                                                                    | domain, repository, other modules' public API, core/events |
| `<m>.repository` | all queries of the module; maps rows ↔ models; returns `null`/`false` for "not found"; joins an open transaction                                              | model, DB driver or ORM                                    |
| `<m>.schema`     | request validation per route (`params`/`query`/`body`)                                                                                                        | shared                                                     |
| `<m>.controller` | HTTP handlers: request → service → response                                                                                                                   | service, schema types                                      |
| `<m>.routes`     | router: validation, then the handler                                                                                                                          | controller, schema, core/http                              |
| `<m>.events`     | names and payloads of the events this module publishes: a contract with other modules, so it is not built from the model                                      | —                                                          |
| `index`          | **public API + composition root**: wires repo → service → controller → router, exports what others may use                                                    | everything in the module                                   |

```
 routes ─► controller ─► service ─┬─► domain        (pure rules)
 (validate)                       ├─► repository ─► DB
                                  ├─► other module's public API   (call down)
                                  └─► event bus ─► subscribers    (notify up)
```

Rules:

- **Calls go one way**: routes → controller → service → domain / repository. A controller never reaches the repository or the domain; a repository never calls back up.
- **Domain is pure.** No DB, no HTTP, no clock or random unless passed in. It is where the rules a product owner would recognise live, so it is tested without a DB.
- **Service orchestrates, it does not decide.** If a service has an `if` that encodes a business rule, move the rule to the domain and call it.
- **Not found is not an error below the service.** Repository returns `null`/`false`; the service throws `NotFoundError`.
- **A uniqueness rule needs both a check and a unique index.** The domain check gives the clear error; the index stops two simultaneous requests that both passed it. The repository turns that violation into the same `Conflict` error, so the client never sees a 500.
- **Business layers (`type`, `domain`, `service`) know no HTTP**: no framework, no status codes. They throw domain errors; one error handler maps them to HTTP.
- A module with no rules or storage (`health`) is just routes + controller.

## 4. Public API

The public API is a contract. It exports:

- the **router** (for `app` to mount),
- the **service** (or chosen functions of it) other modules may call,
- **types** callers need (model, input shapes, event payloads),
- the module's **bus**, if it publishes events,
- a **factory** that wires the whole module onto a given DB (`createProjectModule(db)`), so another module's tests can run it for real on a test DB. The app instance is that factory called on the app DB.

It never exports the repository, the controller, or internal helpers. Another module needs data → it calls the owner's service, which keeps the owner's rules (soft delete, access, archive) in one place.

## 5. Data ownership

- The **DB tool is the project's choice**: raw SQL, any ORM or query builder. The pattern fixes who owns and writes a table and who opens a transaction, never the tool. The starter ships an in-memory DB as an example and for tests; swapping it touches `core/database`, the test DB, and each module's `model` and `repository` (Node: AGENTS §8).
- Every table has **exactly one owner** module: its model type, rules and queries live there. Its structure is listed in `core/database`.
- **Only the owner writes** its tables.
- **Reads** go through the owner's public API. A repository may `JOIN` another module's table only for a read the API can't serve efficiently (a report, a list page); say so in a comment. Never apply the other module's rules by hand in that join: if you need them, call its API.
- Foreign keys across modules are fine (the DB enforces integrity), but the referenced module must be **below** the referencing one in the dependency graph (§6). They are plain foreign keys, so they work on every engine: the use case deletes **children before the parent**. The owner of the parent publishes, subscribers delete their children, then the owner deletes the parent, all in one transaction (§6); a forgotten subscriber makes that delete fail on the FK instead of leaving orphans.
- `core/database` holds the connection, the transaction runner and the structure of every table in one list (later: the migrations), a referenced table before the one referencing it (the order of the module graph, §6). The app DB and every test DB are created from that list, so a test sees the app's schema.

## 6. Between modules

Module dependencies form a **one-way graph** (no cycles, lint-enforced). Draw it before adding an import. The starter's graph:

```
todo ──► project
```

| Need                                               | Pattern                                                                                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A module needs another's data or check             | **Call down**: import its public API (`todo` calls `projectService.getOpenById`).                                                                    |
| A lower module must make higher ones react         | **Publish an event**: `project` publishes `project.deleted`; `todo` subscribes in its `index` and deletes its todos. `project` never imports `todo`. |
| Two modules need the same rule and neither owns it | Extract a **new module** both call down to.                                                                                                          |
| A cycle appears                                    | One of the three rows above is being skipped. Never fix it by moving the rule to `core`.                                                             |

Events:

- Named `<module>.<past-tense-verb>` (`project.deleted`), payload = ids and the facts subscribers need, never a live object.
- Declared by the publisher: names and payload types in `<m>.events`, and **its own bus** created from `core/events` and exported from its public API (`projectEvents`). A subscriber imports that bus and subscribes in its `index`, so it depends on the publisher: the same direction as a call-down, and no global list of events anywhere.
- Delivered **in-process and awaited**, one subscriber after another in subscription order, before the publisher's use case returns.
- **Published inside the publisher's transaction.** The publishing use case (never a repository: a repository knows only its own tables) opens one transaction, publishes and writes (a delete publishes first, so children go before the parent, §5). The transaction is _ambient_: the runtime carries it (Node `AsyncLocalStorage`, Python `contextvars`, Go `context.Context`) and repositories join it, so neither the event nor the subscriber passes a handle. Any failure, the publisher's or a subscriber's, rolls back everything: a project is never deleted while its todos stay. Awaiting alone is not enough: without the transaction, a failing subscriber fails the request after the publisher's write is already saved.
- **A subscriber is wiring, the reaction is a use case**: the subscriber's `index` hands the event to its own service (`todoService.removeByProject(projectId)`), so the reaction is tested like any other use case.
- **Side effects outside the DB** (email, files, calls to other systems) can't be rolled back, so they never run inside that transaction; they run after commit (an outbox, when a project needs one). The starter has none yet.
- Moving to an outbox/queue later changes `core/events`, not modules.
- Use events for reactions, not for asking questions: if the publisher needs an answer, it is a call-down in the wrong direction.

## 7. Errors and responses

- One base error type with a status and metadata, plus domain errors: `BadRequest` (400, unreadable input), `NotFound` (404), `Conflict` (409, duplicate/state), `Unauthorized` (401), `BusinessRule` (422, readable input breaks a rule). Schema validation failures are 422.
- Domain and service throw; nothing catches just to forward. One error handler normalizes, logs (`warn` < 500, `error` ≥ 500) and responds; unknown errors become a generic 500.
- Every success response is `{ message, timestamp, data? }`; every error `{ message, timestamp, code? }`.

## 8. Testing

Each test layer has one job. Together they cover every rule without testing anything twice.

| Layer          | What it proves                                                              | How                                                             |
| -------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Domain**     | every rule, every branch                                                    | pure unit tests: plain inputs → result or thrown error, no DB   |
| **Repository** | SQL and row mapping, `null`/`false` signals                                 | real engine, fresh DB per test                                  |
| **Service**    | use cases: wiring of domain + repository + other modules + events           | real repositories on a fresh DB; other modules real, not mocked |
| **Controller** | HTTP contract: status, body, validation (422), errors                       | isolated app per test with the module's router                  |
| **E2E**        | one happy journey through the real app (wiring, mounting, middleware order) | the real app, its own data, no whole-table assertions           |

- **Name tests by outcome, tag the rule**: `it('P3: refuses a todo for an archived project')`. Rule ids come from `docs/modules/<module>.md`, so a rule can be traced from spec → code → test with one search.
- **Arrange with builders**, not raw SQL: a test shows only the values that matter (`makeProject({ archived: true })`).
- **No mocks of storage or of other modules.** A fake drifts from the real thing. Stub only what the DB can't produce (a driver error), in that one test.
- **One behavior per test**, Arrange / Act / Assert, no loops or branches in a test.
- **Assert against constants** (message builders), not copied strings.
- Every public-API function has a test: other modules depend on it.

## 9. Language mapping

| Concept       | Node (this repo)                                      | Python                                 | Go                                     |
| ------------- | ----------------------------------------------------- | -------------------------------------- | -------------------------------------- |
| Module        | `src/modules/todo/`                                   | `app/modules/todo/`                    | `internal/modules/todo/` (one package) |
| Public API    | `index.ts` exports                                    | `__init__.py` + `__all__`              | exported (capitalised) identifiers     |
| Internals     | other files (import ban in lint)                      | `_`-prefixed or import-linter contract | unexported identifiers                 |
| Controller    | `todo.controller.ts`                                  | `router.py` (FastAPI)                  | `handler.go`                           |
| Validation    | Zod `todo.schema.ts`                                  | Pydantic `schemas.py`                  | struct tags + validator                |
| Boundary lint | ESLint (`no-restricted-imports`, `import-x/no-cycle`) | `import-linter`                        | Go `internal/` + `depguard`            |
| Tests         | Vitest, `*.test.ts` beside file                       | pytest, `tests/` mirror                | `go test`, `*_test.go` beside file     |

## 10. How each rule is enforced

Lint guards the module boundaries, the core of the pattern. Inside a module it checks only that business layers know no HTTP and no DB, and never a DB tool's API, so the starter takes any tool without a lint change. The rest is convention, kept in review.

| Rule                                                               | Enforced by                        |
| ------------------------------------------------------------------ | ---------------------------------- |
| Layer directions (§2)                                              | lint (restricted imports)          |
| No import of another module's internals (§4)                       | lint (restricted imports)          |
| No cycles between modules (§6)                                     | lint (`no-cycle`)                  |
| Business layers know no HTTP; only repository talks to the DB (§3) | lint (per-file restricted imports) |
| Calls go one way inside a module (§3)                              | review                             |
| No cycles inside `core` (§2)                                       | lint (`no-cycle`)                  |
| Repositories query on the open transaction (§6)                    | review                             |
| Domain is pure (§3)                                                | lint (no HTTP, no DB) + review     |
| `core` holds no rules (§2)                                         | review, using the core test        |
| Only the owner writes a table (§5)                                 | review                             |
| Docs change with the code                                          | CI (`pr-rules` job) + PR template  |
