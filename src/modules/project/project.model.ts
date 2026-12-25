// Table: projects, in core/database/tables.ts
export interface Project {
  id: string
  name: string
  archived: boolean
  createdAt: Date
}

export type NewProject = Pick<Project, 'name'>
export type ProjectChanges = Partial<Pick<Project, 'name' | 'archived'>>
