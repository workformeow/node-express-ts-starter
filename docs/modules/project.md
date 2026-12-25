# Module: project

A named list that groups todos. It sits **below** `todo` in the module graph: it knows nothing about todos and tells them what happened through events.

## Model

| Field       | Type     | Notes                |
| ----------- | -------- | -------------------- |
| `id`        | UUID     |                      |
| `name`      | string   | trimmed, 1–100 chars |
| `archived`  | boolean  | default `false`      |
| `createdAt` | datetime |                      |

Table `projects`, owned by this module.

## Rules

| Id     | Rule                                                                                                                                                                             | Where                                                                                                                             | Error                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **P1** | `name` is required, trimmed, at most 100 characters.                                                                                                                             | schema                                                                                                                            | 422                     |
| **P2** | `name` is unique, ignoring case. Renaming a project to its own name in another case is allowed.                                                                                  | domain (service loads the match); the unique index stops a simultaneous duplicate, which the repository reports as the same error | 409 `ConflictError`     |
| **P3** | An archived project is read-only: it can't be renamed and takes no new todos.                                                                                                    | domain                                                                                                                            | 422 `BusinessRuleError` |
| **P4** | Archiving is one-way (no unarchive endpoint) and idempotent: archiving an archived project succeeds.                                                                             | domain                                                                                                                            | —                       |
| **P5** | Deleting a project publishes `project.deleted`, then deletes the project, in one transaction: subscribers clean up what they own first, and any failure rolls the deletion back. | service (owns the transaction)                                                                                                    | —                       |

## Public API (`@/modules/project`)

| Export                                       | For                                                                              |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `projectRouter`                              | `routes.ts`                                                                      |
| `projectService`                             | `getOpenById(id)` (404, or 422 by P3), used by `todo`                            |
| `projectEvents`                              | the module's bus: `todo` subscribes to `project.deleted`                         |
| `createProjectModule`                        | wires the module on a given DB: the app instance above, and other modules' tests |
| `PROJECT_TABLE`                              | the table definition (DDL here), for `src/tables.ts`                             |
| `Project`, `ProjectService`, `ProjectEvents` | types                                                                            |

## Endpoints

| Method   | Path                    | Success | Errors                      |
| -------- | ----------------------- | ------- | --------------------------- |
| `GET`    | `/projects`             | 200     | —                           |
| `POST`   | `/projects`             | 201     | 409 (P2), 422 (P1)          |
| `GET`    | `/projects/:id`         | 200     | 404, 422 id                 |
| `PATCH`  | `/projects/:id`         | 200     | 404, 409 (P2), 422 (P1, P3) |
| `PATCH`  | `/projects/:id/archive` | 200     | 404, 422 id                 |
| `DELETE` | `/projects/:id`         | 200     | 404, 422 id                 |

## Why an event and not `ON DELETE CASCADE`

Here the only cleanup is deleting rows, which `ON DELETE CASCADE` would do alone. The starter uses an event anyway to show the pattern a real project needs once cleanup is more than rows, or the subscriber's data lives elsewhere: files in storage, scheduled notifications, an audit entry. `todos.projectId` stays a plain foreign key as the safety net: the project is deleted after its subscribers ran, so if one were missing, that delete would fail on the FK and the project would stay.
