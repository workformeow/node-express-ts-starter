import { env } from '@/core/config'
import { AppError } from '@/core/error'
import { logger } from '@/core/logger'
import { ERRORS, HttpStatus } from '@/shared/consts'
import type { ErrorDebugData } from '@/shared/types'
import { AppEnv } from '@/shared/types'
import { createResponse } from '@/shared/utils'
import type { NextFunction, Request, Response } from 'express'

// `error.type` set by express.json() → the client's mistake it stands for
const BODY_ERRORS = new Map<unknown, [message: string, status: HttpStatus]>([
  ['entity.parse.failed', [ERRORS.INVALID_JSON_BODY, HttpStatus.BAD_REQUEST]],
  ['entity.too.large', [ERRORS.PAYLOAD_TOO_LARGE, HttpStatus.PAYLOAD_TOO_LARGE]],
  ['encoding.unsupported', [ERRORS.UNSUPPORTED_BODY_ENCODING, HttpStatus.UNSUPPORTED_MEDIA_TYPE]],
  ['charset.unsupported', [ERRORS.UNSUPPORTED_BODY_ENCODING, HttpStatus.UNSUPPORTED_MEDIA_TYPE]],
])

// '/todos/%E0%A4%A' → true; a URIError from our own code has no status → false
const isBadUrlError = (error: Error): boolean =>
  error instanceof URIError && 'status' in error && error.status === HttpStatus.BAD_REQUEST

/** Known client mistakes → 4xx; anything else is a generic 500: its own message never leaves. */
const toAppError = (error: Error): AppError => {
  if (error instanceof AppError) return error
  if (isBadUrlError(error)) return new AppError(ERRORS.INVALID_URL, HttpStatus.BAD_REQUEST)

  const bodyError = 'type' in error ? BODY_ERRORS.get(error.type) : undefined
  if (bodyError) return new AppError(...bodyError)

  return new AppError(ERRORS.INTERNAL_SERVER_ERROR, HttpStatus.INTERNAL_SERVER_ERROR)
}

/**
 * The one place errors become responses: logs one line (`warn` under 500, `error` from 500, with
 * the original message and stack), then answers `{ message, timestamp, code? }`. Development
 * adds the name, metadata and stack as `data`. Express spots it by its 4 parameters.
 */
export const errorHandler = (error: Error, req: Request, res: Response, _next: NextFunction) => {
  const appError = toAppError(error)
  const level = appError.status >= HttpStatus.INTERNAL_SERVER_ERROR ? 'error' : 'warn'

  logger.log(level, error.message, {
    ...appError.metadata,
    status: appError.status,
    method: req.method,
    url: req.originalUrl,
    stack: error.stack,
  })

  const data: ErrorDebugData | undefined =
    env.NODE_ENV === AppEnv.DEVELOPMENT
      ? { name: error.name, metadata: appError.metadata, stack: error.stack?.split('\n') }
      : undefined
  const response = { ...createResponse(appError.message, data), code: appError.code }
  res.status(appError.status).json(response)
}
