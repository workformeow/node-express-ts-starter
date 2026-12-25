import { onTestFinished } from 'vitest'
import { openDatabase } from '@/core/database/open'
import type { Database } from '@/core/database/open'
import { createTables } from '@/core/database/tables'

/**
 * () → a fresh in-memory DB with the app's tables, closed when the test ends.
 * Async though SQLite doesn't need it: other engines do, and tests then stay as they are.
 */
export const createTestDb = async (): Promise<Database> => {
  const db = openDatabase(':memory:')
  createTables(db)
  onTestFinished(() => db.close())
  return db
}
