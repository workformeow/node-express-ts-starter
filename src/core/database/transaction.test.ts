import { describe, expect, it } from 'vitest'
import { createTestDb } from '@/core/testing'
import { connectionFor, withTransaction } from './transaction'
import type { Database } from './open'

const PARENTS = 'CREATE TABLE parents (id TEXT PRIMARY KEY)'
const CHILDREN = 'CREATE TABLE children (id TEXT PRIMARY KEY, parentId TEXT NOT NULL)'

// The app's tables plus these test-only ones
const testDbWith = async (...tables: string[]) => {
  const db = await createTestDb()
  db.exec(tables.join(';'))
  return db
}

// Written like a repository: every query goes through connectionFor(db)
const addParent = (db: Database, id: string) =>
  connectionFor(db).prepare('INSERT INTO parents (id) VALUES (?)').run(id)
const addChild = (db: Database, id: string, parentId: string) =>
  connectionFor(db).prepare('INSERT INTO children (id, parentId) VALUES (?, ?)').run(id, parentId)
const countParents = (db: Database) =>
  (db.prepare('SELECT COUNT(*) AS n FROM parents').get() as { n: number }).n
const countChildren = (db: Database) =>
  (db.prepare('SELECT COUNT(*) AS n FROM children').get() as { n: number }).n

describe('withTransaction', () => {
  it('commits the work and returns its result', async () => {
    const db = await testDbWith(PARENTS)

    const result = await withTransaction(db, async () => {
      addParent(db, 'p1')
      return 'done'
    })

    expect(result).toBe('done')
    expect(countParents(db)).toBe(1)
    expect(db.isTransaction).toBe(false)
  })

  it('rolls back every table and rethrows when the work throws', async () => {
    const db = await testDbWith(PARENTS, CHILDREN)
    addParent(db, 'p1')
    addChild(db, 'c1', 'p1')

    const work = withTransaction(db, async () => {
      connectionFor(db).prepare('DELETE FROM parents WHERE id = ?').run('p1')
      throw new Error('child cleanup failed')
    })

    await expect(work).rejects.toThrow('child cleanup failed')
    expect(countParents(db)).toBe(1)
    expect(countChildren(db)).toBe(1)
    expect(db.isTransaction).toBe(false)
  })

  it('joins an open transaction, so the outer one decides', async () => {
    const db = await testDbWith(PARENTS)

    const outer = withTransaction(db, async () => {
      await withTransaction(db, async () => void addParent(db, 'p1'))
      throw new Error('outer fails after inner finished')
    })

    await expect(outer).rejects.toThrow('outer fails after inner finished')
    expect(countParents(db)).toBe(0)
  })
})

describe('connectionFor', () => {
  it('returns the db itself outside a transaction', async () => {
    const db = await createTestDb()

    expect(connectionFor(db)).toBe(db)
  })

  it("leaves another db alone while one db's transaction is open", async () => {
    const db = await createTestDb()
    const other = await createTestDb()

    const seen = await withTransaction(db, async () => connectionFor(other))

    expect(seen).toBe(other)
    expect(other.isTransaction).toBe(false)
  })
})
