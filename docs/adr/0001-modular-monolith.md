# ADR 0001: Modular monolith with pragmatic DDD

- **Status:** accepted; decision 4 changed by [ADR 0002](./0002-tables-in-core-database.md)
- **Date:** 2026-12-21

## Context

The starter is the template for new APIs in Node, and the pattern its Python and Go siblings copy. Its first rule set said _features never import each other; a rule two features share moves to `core/`_.

A real project built on it (a personal-finance app with wallets, categories, tags, sharing and sync) showed where that rule leads: `core/database` grew `wallet-access`, `category-merge`, `tag-link`, `event-link`, `debt-link`, `live-access` and `demo-rows`. Each is one module's rule, placed in `core` only because the rule banned the import. The result:

- `core` knows every module, so everything depends on it and it depends on everything.
- A module's rules live in two folders; reading one folder no longer explains the module, for people or AI assistants.
- The rule copies drift, because nothing ties `core/database/category-merge.ts` to the `category` module.

## Decision

1. **Modular monolith.** Modules may import each other, but only through a public API (`index`), only one way (no cycles), and only downwards in a graph we draw.
2. **`core` is mechanisms only** ("the core test" in [ARCHITECTURE.md](../ARCHITECTURE.md#the-core-test)). Shared rules go to the owning module, or to a new module.
3. **Reverse direction via domain events** published in-process through a `core/events` bus.
4. **Modules own their tables**: the model (DDL + type) moves from `core/database/models` into the module.
5. **Pragmatic DDD**: strategic DDD (bounded contexts, ubiquitous language, ownership) everywhere; tactical DDD only where it pays: a pure `domain` file for rules, domain errors, domain events. No aggregates/value-object classes, no repository interfaces, no CQRS by default.
6. **Folder name `modules/`** (was `features/`), matching the pattern and the Python/Go layouts.
7. **Flat files with role suffixes** inside a module, not `domain/ application/ infrastructure/` folders: a module is a handful of files, and flat names map 1:1 to a Go package or a Python package.

## Alternatives rejected

- **Layered MVC** (`controllers/`, `services/`, `models/`): one change touches many folders; module boundaries are invisible; worst for AI context.
- **Full tactical DDD / hexagonal everywhere**: much ceremony (ports for every repository, aggregate classes) for CRUD-heavy modules; we add it per module when its complexity asks for it.
- **Microservices**: network, deployment and data-consistency cost with no gain for one team. A module with a public API and its own tables is the step before extraction, if ever needed.
- **Keep "no imports between features"**: see Context.

## Consequences

- Shared rules have one home and one test file; `core` stays small and stable.
- A dependency graph must be kept acyclic; lint fails on a cycle, and the fix is a pattern from ARCHITECTURE.md §6, never `core`.
- Synchronous in-process events keep consistency simple, but a slow subscriber slows the publisher. Swapping to an outbox later is contained in `core/events`.
- The starter gains a second module (`project`) to show call-down and events; `todo` gains a `projectId`.
