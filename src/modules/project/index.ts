import { createTables, db, withTransaction } from '@/core/database'
import { createEventBus } from '@/core/events'
import { createProjectController } from './project.controller'
import { PROJECT_TABLE } from './project.model'
import { createProjectRepository } from './project.repository'
import { createProjectRouter } from './project.routes'
import { createProjectService } from './project.service'
import type { ProjectEvents } from './project.events'
import type { DatabaseSync } from 'node:sqlite'

/** Wires the module on a DB: the app instance below, or a test DB in other modules' tests. */
export const createProjectModule = (database: DatabaseSync) => {
  const projectEvents = createEventBus<ProjectEvents>()
  const projectService = createProjectService({
    projectRepo: createProjectRepository(database),
    events: projectEvents,
    transaction: async (work) => withTransaction(database, work),
  })
  const projectRouter = createProjectRouter(createProjectController(projectService))

  return { projectService, projectEvents, projectRouter }
}

createTables(db, PROJECT_TABLE)
export const { projectService, projectEvents, projectRouter } = createProjectModule(db)

export { PROJECT_TABLE } from './project.model'
export type { Project } from './project.model'
export type { ProjectEvents } from './project.events'
export type { ProjectService } from './project.service'
