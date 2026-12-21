import { createTables, db } from '@/core/database'
import type { EventBus } from '@/core/events'
import { projectEvents, projectService } from '@/modules/project'
import type { ProjectEvents } from '@/modules/project'
import { createTodoController } from './todo.controller'
import { TODO_TABLE } from './todo.model'
import { createTodoRepository } from './todo.repository'
import { createTodoRouter } from './todo.routes'
import { createTodoService } from './todo.service'
import type { TodoServiceDeps } from './todo.service'
import type { DatabaseSync } from 'node:sqlite'

export interface TodoModuleDeps {
  projectService: TodoServiceDeps['projectService']
  projectEvents: EventBus<ProjectEvents>
}

/** Wires the module on a DB with its project deps: the app instance below, or a test DB. */
export const createTodoModule = (database: DatabaseSync, deps: TodoModuleDeps) => {
  const todoService = createTodoService({
    todoRepo: createTodoRepository(database),
    projectService: deps.projectService,
  })
  const todoRouter = createTodoRouter(createTodoController(todoService))

  // T5
  deps.projectEvents.subscribe('project.deleted', async ({ projectId }) => {
    await todoService.removeByProject(projectId)
  })

  return { todoRouter }
}

// @/modules/project is imported above, so `projects` exists before `todos`
createTables(db, TODO_TABLE)
export const { todoRouter } = createTodoModule(db, { projectService, projectEvents })

export { TODO_TABLE } from './todo.model'
export type { Todo } from './todo.model'
