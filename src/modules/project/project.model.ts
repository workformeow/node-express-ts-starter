// Table: projects, in core/database/tables.ts
export interface Project {
  id: string
  name: string
  archived: boolean
  createdAt: Date
}
