import { HttpStatus, SUCCESS } from '@/shared/consts'
import { createResponse } from '@/shared/utils'
import type { Project } from './project.model'
import type { ProjectIdParams, ProjectNameInput } from './project.schema'
import type { ProjectService } from './project.service'
import type { Request, Response } from 'express'

export const createProjectController = (projectService: ProjectService) => {
  const list = async (_req: Request, res: Response) => {
    const data: Project[] = await projectService.list()
    const response = createResponse(SUCCESS.list('projects'), data)
    res.status(HttpStatus.OK).json(response)
  }

  const getById = async (req: Request<ProjectIdParams>, res: Response) => {
    const data: Project = await projectService.getById(req.params.id)
    const response = createResponse(SUCCESS.get('project'), data)
    res.status(HttpStatus.OK).json(response)
  }

  const create = async (req: Request<unknown, unknown, ProjectNameInput>, res: Response) => {
    const data: Project = await projectService.create(req.body)
    const response = createResponse(SUCCESS.create('project'), data)
    res.status(HttpStatus.CREATED).json(response)
  }

  const rename = async (
    req: Request<ProjectIdParams, unknown, ProjectNameInput>,
    res: Response
  ) => {
    const data: Project = await projectService.rename(req.params.id, req.body.name)
    const response = createResponse(SUCCESS.update('project'), data)
    res.status(HttpStatus.OK).json(response)
  }

  const archive = async (req: Request<ProjectIdParams>, res: Response) => {
    const data: Project = await projectService.archive(req.params.id)
    const response = createResponse(SUCCESS.update('project'), data)
    res.status(HttpStatus.OK).json(response)
  }

  const remove = async (req: Request<ProjectIdParams>, res: Response) => {
    await projectService.remove(req.params.id)
    const response = createResponse(SUCCESS.delete('project'))
    res.status(HttpStatus.OK).json(response)
  }

  return { list, getById, create, rename, archive, remove }
}

export type ProjectController = ReturnType<typeof createProjectController>
