import { onTestFinished } from 'vitest'
import { openDatabase } from '@/core/database/open'
import type { Database } from '@/core/database/open'

type CreateSchema = (db: Database) => void

let createSchema: CreateSchema = () => undefined

/** Called once by src/test-setup.ts: useTestSchema(createAppTables), so core knows no table. */
export const useTestSchema = (create: CreateSchema) => {
  createSchema = create
}

/** () → a fresh in-memory DB with the app's tables, closed when the test ends. */
export const createTestDb = (): Database => {
  const db = openDatabase(':memory:')
  createSchema(db)
  onTestFinished(() => db.close())
  return db
}
