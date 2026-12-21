import type { Todo } from '@/core/database/models'

export type NewTodo = Pick<Todo, 'title'>
export type TodoChanges = Partial<Pick<Todo, 'title' | 'done'>>
