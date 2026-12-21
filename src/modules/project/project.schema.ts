import { z } from 'zod'
import { requiredString, uuidParam } from '@/shared/utils'

const NAME_MAX_LENGTH = 100

const name = requiredString('Name', NAME_MAX_LENGTH) // P1
const id = uuidParam('project id')

const nameBody = z.object({ name })
const idParams = z.object({ id })

export const projectSchema = {
  create: { body: nameBody },
  rename: { params: idParams, body: nameBody },
  byId: { params: idParams },
} as const

export type ProjectNameInput = z.infer<typeof nameBody>
export type ProjectIdParams = z.infer<typeof idParams>
