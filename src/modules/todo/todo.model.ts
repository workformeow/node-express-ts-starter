// Table: todos, in core/database/tables.ts
export interface Todo {
  id: string
  projectId: string
  title: string
  done: boolean
  createdAt: Date
}

export type NewTodo = Pick<Todo, 'projectId' | 'title'>
export type TodoChanges = Partial<Pick<Todo, 'title' | 'done'>>
export type TodoFilter = Partial<Pick<Todo, 'projectId'>>
