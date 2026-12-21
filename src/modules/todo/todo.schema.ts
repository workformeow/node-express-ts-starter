import { z } from 'zod'
import { requiredString, uuidParam } from '@/shared/utils'

const TITLE_MAX_LENGTH = 200

const title = requiredString('Title', TITLE_MAX_LENGTH) // T1
const id = uuidParam('todo id')
const projectId = uuidParam('project id')

const createBody = z.object({ projectId, title })
const listQuery = z.object({ projectId: projectId.optional() })
const idParams = z.object({ id })

export const todoSchema = {
  list: { query: listQuery },
  create: { body: createBody },
  byId: { params: idParams },
} as const

export type CreateTodoInput = z.infer<typeof createBody>
export type TodoListQuery = z.infer<typeof listQuery>
export type TodoIdParams = z.infer<typeof idParams>
