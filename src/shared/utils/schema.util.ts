import z from 'zod'
import { ERRORS } from '@/shared/consts'

type StringMessages = {
  required?: string
  maxLength?: string
}

export const requiredString = (field: string, max: number, messages: StringMessages = {}) => {
  const required = messages.required ?? ERRORS.requiredField(field)
  const maxLength = messages.maxLength ?? ERRORS.maxLength(field, max)
  const schema = z
    .string({ error: required })
    .trim()
    .min(1, { error: required, abort: true })
    .max(max, { error: maxLength })

  return schema
}

export const optionalString = (
  field: string,
  max: number,
  messages: Pick<StringMessages, 'maxLength'> = {}
) => {
  const maxLength = messages.maxLength ?? ERRORS.maxLength(field, max)
  const schema = z
    .string()
    .trim()
    .max(max, { error: maxLength })
    .nullable()
    .default(null)
    .transform((value) => (value === '' ? null : value))

  return schema
}

export const uuidParam = (field: string, messages: { invalid?: string } = {}) => {
  const schema = z.uuid({ error: messages.invalid ?? ERRORS.invalidField(field) })
  return schema
}
