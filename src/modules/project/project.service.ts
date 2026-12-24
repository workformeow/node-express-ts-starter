import type { TransactionRunner } from '@/core/database'
import { NotFoundError } from '@/core/error'
import type { EventBus } from '@/core/events'
import * as projectDomain from './project.domain'
import type { ProjectEvents } from './project.events'
import type { Project } from './project.model'
import type { ProjectRepository } from './project.repository'
import type { NewProject } from './project.type'

export interface ProjectServiceDeps {
  projectRepo: ProjectRepository
  events: EventBus<ProjectEvents>
  transaction: TransactionRunner
}

const notFound = (id: string) => new NotFoundError('Project', { id })

export const createProjectService = ({ projectRepo, events, transaction }: ProjectServiceDeps) => {
  const list = async (): Promise<Project[]> => projectRepo.findAll()

  const getById = async (id: string): Promise<Project> => {
    const project = await projectRepo.findById(id)
    if (!project) throw notFound(id)

    return project
  }

  // T3 of todo calls this: exists (404) and open (P3, 422)
  const getOpenById = async (id: string): Promise<Project> => {
    const project = await getById(id)
    projectDomain.assertOpen(project)

    return project
  }

  const create = async (data: NewProject): Promise<Project> => {
    projectDomain.assertNameFree(data.name, await projectRepo.findByName(data.name))

    return projectRepo.create(data)
  }

  const rename = async (id: string, name: string): Promise<Project> => {
    await getOpenById(id)
    projectDomain.assertNameFree(name, await projectRepo.findByName(name), id)

    const updated = await projectRepo.update(id, { name })
    if (!updated) throw notFound(id)

    return updated
  }

  const archive = async (id: string): Promise<Project> => {
    const updated = await projectRepo.update(id, projectDomain.archive())
    if (!updated) throw notFound(id)

    return updated
  }

  // P5: subscribers delete their rows first, then the project; all commit or roll back together
  const remove = async (id: string) =>
    transaction(async () => {
      await getById(id)
      await events.publish('project.deleted', { projectId: id })

      const removed = await projectRepo.remove(id)
      if (!removed) throw notFound(id)
    })

  return { list, getById, getOpenById, create, rename, archive, remove }
}

export type ProjectService = ReturnType<typeof createProjectService>
