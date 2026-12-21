import { DatabaseSync } from 'node:sqlite'
import { onTestFinished } from 'vitest'
import { createTables } from '@/core/database/tables'

/** (TODO_TABLE) → a fresh in-memory DB with that table, closed when the test ends. */
export const createTestDb = (...tables: string[]): DatabaseSync => {
  const db = new DatabaseSync(':memory:')
  createTables(db, ...tables)
  onTestFinished(() => db.close())
  return db
}
