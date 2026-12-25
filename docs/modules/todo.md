# Module: todo

The reference module: copy its shape for a new one. It depends on `project` (call down) and reacts to its events.

## Model

| Field       | Type     | Notes                |
| ----------- | -------- | -------------------- |
| `id`        | UUID     |                      |
| `projectId` | UUID     | FK → `projects.id`   |
| `title`     | string   | trimmed, 1–200 chars |
| `done`      | boolean  | default `false`      |
| `createdAt` | datetime |                      |

Table `todos`, owned by this module. One project has many todos; a todo belongs to one project.

## Rules

| Id     | Rule                                                                                          | Where                                                                                                                             | Error                         |
| ------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| **T1** | `title` is required, trimmed, at most 200 characters.                                         | schema                                                                                                                            | 422                           |
| **T2** | `title` is unique within its project; another project may reuse it.                           | domain (service loads the match); the unique index stops a simultaneous duplicate, which the repository reports as the same error | 409 `ConflictError`           |
| **T3** | A todo is created in an existing, open project (`projectService.getOpenById`).                | service → `project`                                                                                                               | 404 `NotFoundError`, 422 (P3) |
| **T4** | Toggling flips `done`.                                                                        | domain                                                                                                                            | —                             |
| **T5** | When a project is deleted (`project.deleted`), its todos are deleted in the same transaction. | service `removeByProject`, subscribed in `index`                                                                                  | —                             |

## Public API (`@/modules/todo`)

| Export             | For                                                    |
| ------------------ | ------------------------------------------------------ |
| `todoRouter`       | `routes.ts`                                            |
| `createTodoModule` | wires the module on a given DB with its `project` deps |
| `TODO_TABLE`       | the table definition (DDL here), for `src/tables.ts`   |
| `Todo`             | model type                                             |

`todo` has no callers among modules, so it exports no service.

## Endpoints

| Method   | Path                | Success | Errors                              |
| -------- | ------------------- | ------- | ----------------------------------- |
| `GET`    | `/todos?projectId=` | 200     | 422 projectId                       |
| `POST`   | `/todos`            | 201     | 404 project, 409 (T2), 422 (T1, P3) |
| `GET`    | `/todos/:id`        | 200     | 404, 422 id                         |
| `PATCH`  | `/todos/:id/toggle` | 200     | 404, 422 id                         |
| `DELETE` | `/todos/:id`        | 200     | 404, 422 id                         |
