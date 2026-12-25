import { ERRORS } from '@/shared/consts'

export const TODO_MESSAGE = {
  TITLE_TAKEN: ERRORS.alreadyExists('Todo title'),
} as const
