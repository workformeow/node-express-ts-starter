import type { Todo } from './todo.model'

export type NewTodo = Pick<Todo, 'title'>
export type TodoChanges = Partial<Pick<Todo, 'title' | 'done'>>
