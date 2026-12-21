import { onTestFinished } from 'vitest'
import { openDatabase } from '@/core/database/open'
import { createTables } from '@/core/database/tables'
import type { DatabaseSync } from 'node:sqlite'

/** (PROJECT_TABLE, TODO_TABLE) → a fresh in-memory DB with those tables, closed when the test ends. */
export const createTestDb = (...tables: string[]): DatabaseSync => {
  const db = openDatabase(':memory:')
  createTables(db, ...tables)
  onTestFinished(() => db.close())
  return db
}
