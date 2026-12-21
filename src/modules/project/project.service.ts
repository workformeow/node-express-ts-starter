import type { TransactionRunner } from '@/core/database'
import { NotFoundError } from '@/core/error'
import type { EventBus } from '@/core/events'
import * as projectDomain from './project.domain'
import { createProjectRepository } from './project.repository'
import type { ProjectEvents } from './project.events'
import type { Project } from './project.model'
import type { ProjectRepository } from './project.repository'
import type { NewProject } from './project.type'

export interface ProjectServiceDeps {
  projectRepo: ProjectRepository
  events: EventBus<ProjectEvents>
  transaction: TransactionRunner
}

export const createProjectService = ({ projectRepo, events, transaction }: ProjectServiceDeps) => {
  const list = async (): Promise<Project[]> => projectRepo.findAll()

  const getById = async (id: string): Promise<Project> => {
    const project = await projectRepo.findById(id)
    if (!project) throw new NotFoundError('Project', { id })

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
    const project = await getOpenById(id)
    projectDomain.assertNameFree(name, await projectRepo.findByName(name), project.id)

    const updated = await projectRepo.update(id, { name })
    if (!updated) throw new NotFoundError('Project', { id })

    return updated
  }

  const archive = async (id: string): Promise<Project> => {
    await getById(id)
    const updated = await projectRepo.update(id, projectDomain.archive())
    if (!updated) throw new NotFoundError('Project', { id })

    return updated
  }

  // P5: the delete and every subscriber's cleanup commit or roll back together
  const remove = async (id: string) =>
    transaction(async (tx) => {
      if (!(await createProjectRepository(tx).remove(id))) {
        throw new NotFoundError('Project', { id })
      }
      await events.publish('project.deleted', { projectId: id }, { tx })
    })

  return { list, getById, getOpenById, create, rename, archive, remove }
}

export type ProjectService = ReturnType<typeof createProjectService>
