import { onTestFinished } from 'vitest'
import { openDatabase } from '@/core/database/open'
import type { Database } from '@/core/database/open'
import { createTables } from '@/core/database/tables'

/** () → a fresh in-memory DB with the app's tables, closed when the test ends. */
export const createTestDb = (): Database => {
  const db = openDatabase(':memory:')
  createTables(db)
  onTestFinished(() => db.close())
  return db
}
