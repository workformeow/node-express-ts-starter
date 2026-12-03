import { DatabaseSync } from 'node:sqlite'
import { onTestFinished } from 'vitest'
import { createTables } from '@/core/database/models'

export const createTestDb = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  createTables(db)
  onTestFinished(() => db.close())
  return db
}
