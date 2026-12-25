import { ConflictError } from '@/core/error'
import { TODO_MESSAGE } from './todo.const'
import type { Todo } from './todo.model'
import type { TodoChanges } from './todo.type'

// T2: ('Buy milk', null) → ok; ('Buy milk', todo titled 'Buy milk') → ConflictError
export const assertTitleFree = (title: string, match: Todo | null) => {
  if (match) throw new ConflictError(TODO_MESSAGE.TITLE_TAKEN, { title })
}

// T4: { done: false } → { done: true }
export const toggle = (todo: Pick<Todo, 'done'>): TodoChanges => ({ done: !todo.done })
