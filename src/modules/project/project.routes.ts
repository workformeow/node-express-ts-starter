import { Router } from 'express'
import { validateRequest } from '@/core/http'
import { projectSchema } from './project.schema'
import type { ProjectController } from './project.controller'

export const createProjectRouter = (projectController: ProjectController): Router => {
  const router = Router()

  router.get('/', projectController.list)
  router.post('/', validateRequest(projectSchema.create), projectController.create)
  router.get('/:id', validateRequest(projectSchema.byId), projectController.getById)
  router.patch('/:id', validateRequest(projectSchema.rename), projectController.rename)
  router.patch('/:id/archive', validateRequest(projectSchema.byId), projectController.archive)
  router.delete('/:id', validateRequest(projectSchema.byId), projectController.remove)

  return router
}
