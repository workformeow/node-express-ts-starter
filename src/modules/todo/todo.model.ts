// Table: todos, in core/database/tables.ts
export interface Todo {
  id: string
  projectId: string
  title: string
  done: boolean
  createdAt: Date
}
