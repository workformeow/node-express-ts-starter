import { ConflictError } from '@/core/error'
import { ERRORS } from '@/shared/consts'
import type { Todo } from './todo.model'
import type { TodoChanges } from './todo.type'

// T2: ('Buy milk', null) → ok; ('Buy milk', todo titled 'Buy milk') → ConflictError
export const assertTitleFree = (title: string, match: Todo | null) => {
  if (match) throw new ConflictError(ERRORS.alreadyExists('Todo title'), { title })
}

// T4: { done: false } → { done: true }
export const toggle = (todo: Pick<Todo, 'done'>): TodoChanges => ({ done: !todo.done })
