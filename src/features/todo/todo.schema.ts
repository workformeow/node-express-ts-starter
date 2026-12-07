import { z } from 'zod'
import { requiredString, uuidParam } from '@/shared/utils'

const TITLE_MAX_LENGTH = 200

const title = requiredString('Title', TITLE_MAX_LENGTH)
const id = uuidParam('todo id')

const createBody = z.object({
  title,
})

const idParams = z.object({
  id,
})

export const todoSchema = {
  create: { body: createBody },
  byId: { params: idParams },
} as const

export type CreateTodoInput = z.infer<typeof createBody>
export type TodoIdParams = z.infer<typeof idParams>
