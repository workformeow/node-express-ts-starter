import { z } from 'zod'
import { ERRORS } from '@/shared/consts'

// Base schemas with the shared default messages. Each returns a plain Zod schema, so
// callers chain their own rules (.max, .regex, .pipe, …) and may override any message.

/** Trimmed, non-empty string. */
export const requiredString = (
  field: string,
  messages: { required?: string } = {}
): z.ZodString => {
  const required = messages.required ?? ERRORS.requiredField(field)

  // abort: an empty value reports only "required", not the rules chained after it
  return z.string({ error: required }).trim().min(1, { error: required, abort: true })
}

/** UUID path/query param. */
export const uuidParam = (field: string, messages: { invalid?: string } = {}): z.ZodUUID => {
  return z.uuid({ error: messages.invalid ?? ERRORS.invalidField(field) })
}

/**
 * Optional string stored as `null`: missing, `null` or empty (after trim) become `null`.
 * Wraps a finished schema because the transform ends the string chain:
 * `emptyToNull(z.string().trim().max(500, ERRORS.maxLength('Note', 500)))`
 */
export const emptyToNull = (schema: z.ZodString) => {
  return schema
    .nullable()
    .default(null)
    .transform((value) => (value === '' ? null : value))
}
