export const SUCCESS = {
  OK: 'Operation successful',

  list: (name: string) => `Listed ${name} successfully`,
  get: (name: string) => `Fetched ${name} successfully`,
  create: (name: string) => `Created ${name} successfully`,
  update: (name: string) => `Updated ${name} successfully`,
  delete: (name: string) => `Deleted ${name} successfully`,
}

export const ERRORS = {
  BAD_REQUEST: 'Bad request',
  UNAUTHORIZED: 'Unauthorized',
  INTERNAL_SERVER_ERROR: 'Internal server error',
  TOO_MANY_REQUESTS: 'Too many requests. Please try again later',
  INVALID_JSON_BODY: 'Invalid JSON in request body',
  INVALID_URL: 'Invalid URL encoding',
  PAYLOAD_TOO_LARGE: 'Request body is too large',
  UNSUPPORTED_BODY_ENCODING: 'Unsupported request body encoding',

  notFound: (item: string) => `${item} not found`,
  alreadyExists: (item: string) => `${item} already exists`,
  invalidField: (field: string) => `Invalid ${field} format`,
  requiredField: (field: string) => `${field} is required`,
  maxLength: (field: string, length: number) => `${field} must be at most ${length} characters`,
}
