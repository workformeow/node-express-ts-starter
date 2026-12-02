import { ERRORS, HttpStatus } from '@/shared/consts'

type Metadata = Record<string, unknown>

/**
 * An error the client may see: its `message`, `status` and `code` go into the response, `metadata`
 * only into the log (and the development response). Anything thrown that isn't an `AppError`
 * answers a generic 500 (`errorHandler`), so a driver's message never reaches a client.
 */
export class AppError extends Error {
  /** Machine-readable reason the client switches on (e.g. `TOKEN_EXPIRED`), sent beside `message`. */
  code?: string

  constructor(
    message: string,
    public status: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR,
    public metadata?: Metadata,
    options?: ErrorOptions
  ) {
    super(message, options)
    this.name = new.target.name
  }

  /** e.g. `new UnauthorizedError(AUTH_MESSAGE.TOKEN_EXPIRED).withCode(AuthErrorCode.TOKEN_EXPIRED)` */
  withCode(code: string): this {
    this.code = code
    return this
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, metadata?: Metadata) {
    super(ERRORS.notFound(resource), HttpStatus.NOT_FOUND, metadata)
  }
}

export class ConflictError extends AppError {
  constructor(message: string, metadata?: Metadata) {
    super(message, HttpStatus.CONFLICT, metadata)
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string, metadata?: Metadata) {
    super(message, HttpStatus.UNAUTHORIZED, metadata)
  }
}

export class BusinessRuleError extends AppError {
  constructor(message: string, metadata?: Metadata) {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, metadata)
  }
}
