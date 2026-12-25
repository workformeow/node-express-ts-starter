const SQLITE_CONSTRAINT_UNIQUE = 2067 // Postgres: code '23505'; Prisma: 'P2002'

/** error of a duplicate in a UNIQUE column → true; any other error → false. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && 'errcode' in error && error.errcode === SQLITE_CONSTRAINT_UNIQUE
