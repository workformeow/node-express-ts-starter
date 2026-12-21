import type { Todo } from './todo.model'

export type NewTodo = Pick<Todo, 'projectId' | 'title'>
export type TodoChanges = Partial<Pick<Todo, 'title' | 'done'>>
export type TodoFilter = Partial<Pick<Todo, 'projectId'>>
