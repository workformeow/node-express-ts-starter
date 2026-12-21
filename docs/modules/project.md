# Module: project

A named list that groups todos. It sits **below** `todo` in the module graph: it knows nothing about todos and tells them what happened through events.

> **Status:** planned in step 008 ([ROADMAP.md](../ROADMAP.md)).

## Model

| Field       | Type     | Notes                |
| ----------- | -------- | -------------------- |
| `id`        | UUID     |                      |
| `name`      | string   | trimmed, 1–100 chars |
| `archived`  | boolean  | default `false`      |
| `createdAt` | datetime |                      |

Table `projects`, owned by this module.

## Rules

| Id     | Rule                                                                                                                                                 | Where                | Error                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------- |
| **P1** | `name` is required, trimmed, at most 100 characters.                                                                                                 | schema               | 422                     |
| **P2** | `name` is unique, ignoring case.                                                                                                                     | service + repository | 409 `ConflictError`     |
| **P3** | An archived project is read-only: it can't be renamed and takes no new todos.                                                                        | domain               | 422 `BusinessRuleError` |
| **P4** | Archiving is one-way in the starter (no unarchive endpoint).                                                                                         | routes               | —                       |
| **P5** | Deleting a project publishes `project.deleted` in the same transaction; subscribers clean up what they own, and any failure rolls the deletion back. | service              | —                       |

## Public API (`@/modules/project`)

| Export           | For                                                                |
| ---------------- | ------------------------------------------------------------------ |
| `projectRouter`  | `routes.ts`                                                        |
| `projectService` | `getById(id)`, `getOpenById(id)` (throws 404 / P3), used by `todo` |
| `Project`        | model type                                                         |
| `ProjectEvents`  | type: `project.deleted: { projectId }`                             |
| `projectEvents`  | the module's bus: `todo` subscribes to `project.deleted`           |

## Endpoints

| Method   | Path                    | Success | Errors                      |
| -------- | ----------------------- | ------- | --------------------------- |
| `GET`    | `/projects`             | 200     | —                           |
| `POST`   | `/projects`             | 201     | 409 (P2), 422 (P1)          |
| `GET`    | `/projects/:id`         | 200     | 404, 422 id                 |
| `PATCH`  | `/projects/:id`         | 200     | 404, 409 (P2), 422 (P1, P3) |
| `PATCH`  | `/projects/:id/archive` | 200     | 404, 422 id                 |
| `DELETE` | `/projects/:id`         | 200     | 404, 422 id                 |
