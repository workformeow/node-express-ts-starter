import type { Project } from './project.model'

export type NewProject = Pick<Project, 'name'>
export type ProjectChanges = Partial<Pick<Project, 'name' | 'archived'>>
