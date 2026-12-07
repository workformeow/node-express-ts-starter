import { z } from 'zod'
import { ERRORS } from '@/shared/consts'
import { requiredString, uuidParam } from '@/shared/utils'

const TITLE_MAX_LENGTH = 200

const createBody = z.object({
  title: requiredString('Title').max(TITLE_MAX_LENGTH, ERRORS.maxLength('Title', TITLE_MAX_LENGTH)),
})

const idParams = z.object({
  id: uuidParam('todo id'),
})

export const todoSchema = {
  create: { body: createBody },
  byId: { params: idParams },
} as const

export type CreateTodoInput = z.infer<typeof createBody>
export type TodoIdParams = z.infer<typeof idParams>
