import { describe, expect, it } from 'vitest'
import { createTestDb } from '@/core/testing'
import { createTables } from './tables'
import { isUniqueViolation } from './unique'

const ITEMS = 'CREATE TABLE items (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE)'

// A DB holding ('i1', 'Milk'); returns what inserting (id, name) throws
const insertError = (id: string, name: string | null): unknown => {
  const db = createTestDb()
  createTables(db, ITEMS)
  const insert = db.prepare('INSERT INTO items (id, name) VALUES (?, ?)')
  insert.run('i1', 'Milk')
  try {
    return insert.run(id, name)
  } catch (error) {
    return error
  }
}

describe('isUniqueViolation', () => {
  it('is true for a duplicate in a UNIQUE column', () => {
    expect(isUniqueViolation(insertError('i2', 'Milk'))).toBe(true)
  })

  it('is false for another constraint', () => {
    const error = insertError('i2', null)

    expect(error).toBeInstanceOf(Error)
    expect(isUniqueViolation(error)).toBe(false)
  })

  it('is false for an error that is not from the DB', () => {
    expect(isUniqueViolation(new Error('boom'))).toBe(false)
    expect(isUniqueViolation('boom')).toBe(false)
  })
})
