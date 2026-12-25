# ADR 0002: Table definitions live in core/database

- **Status:** accepted
- **Date:** 2026-12-25
- **Changes:** decision 4 of [ADR 0001](./0001-modular-monolith.md), and the wording of its core test

## Context

ADR 0001 banned any table name from `core`, so each module exported its DDL, `src/tables.ts` collected it, and `src/test-setup.ts` handed the result to the test DB. One table took four places to follow, and none of them was where people look for a database's structure.

The ban was wider than the problem behind it. What hurt in the earlier project was _rules_ in `core/database` (`wallet-access`, `category-merge`), not `core` knowing which tables exist. An app has one database, its tables are created in one order, and most migration tools keep that in one place.

## Decision

1. **`core/database` holds the structure of every table**: columns, indexes, foreign keys, in `tables.ts`; later, the migrations.
2. **`core` still never imports a module, holds a business rule, or reads or writes a module's table.**
3. **Ownership does not move.** The owner module keeps the model type, the rules and the only repository that writes the table.

## Alternatives rejected

- **Keep the DDL in each module**: needs a collector above the modules, and a second hand-over for tests.
- **A collector in `core` that imports the modules**: `core → project → core` is an import cycle.
- **A DB schema and migrations per module**: worth it for several teams or a planned split into services, not for one app with one team.

## Consequences

- `app.ts` and the tests no longer deal with tables, and moving to migrations replaces one file.
- A new column is edited in two places, `core/database/tables.ts` and the module's `model`, as with SQL migrations. Repository tests catch a mismatch.
- Extracting a module into a service means taking its tables out of the shared list.
