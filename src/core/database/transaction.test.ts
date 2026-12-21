import { describe, expect, it } from 'vitest'
import { createTestDb } from '@/core/testing'
import { withTransaction } from './transaction'
import type { Transaction } from './transaction'

const PARENTS = 'CREATE TABLE parents (id TEXT PRIMARY KEY)'
const CHILDREN = 'CREATE TABLE children (id TEXT PRIMARY KEY, parentId TEXT NOT NULL)'

const addParent = (tx: Transaction, id: string) =>
  tx.prepare('INSERT INTO parents (id) VALUES (?)').run(id)
const addChild = (tx: Transaction, id: string, parentId: string) =>
  tx.prepare('INSERT INTO children (id, parentId) VALUES (?, ?)').run(id, parentId)
const countParents = (tx: Transaction) =>
  (tx.prepare('SELECT COUNT(*) AS n FROM parents').get() as { n: number }).n
const countChildren = (tx: Transaction) =>
  (tx.prepare('SELECT COUNT(*) AS n FROM children').get() as { n: number }).n

describe('withTransaction', () => {
  it('commits the work and returns its result', async () => {
    const db = createTestDb(PARENTS)

    const result = await withTransaction(db, async (tx) => {
      addParent(tx, 'p1')
      return 'done'
    })

    expect(result).toBe('done')
    expect(countParents(db)).toBe(1)
    expect(db.isTransaction).toBe(false)
  })

  it('rolls back every table and rethrows when the work throws', async () => {
    const db = createTestDb(PARENTS, CHILDREN)
    addParent(db, 'p1')
    addChild(db, 'c1', 'p1')

    const work = withTransaction(db, async (tx) => {
      tx.prepare('DELETE FROM parents WHERE id = ?').run('p1')
      throw new Error('child cleanup failed')
    })

    await expect(work).rejects.toThrow('child cleanup failed')
    expect(countParents(db)).toBe(1)
    expect(countChildren(db)).toBe(1)
    expect(db.isTransaction).toBe(false)
  })

  it('joins an open transaction, so the outer one decides', async () => {
    const db = createTestDb(PARENTS)

    const outer = withTransaction(db, async (tx) => {
      await withTransaction(tx, async (inner) => void addParent(inner, 'p1'))
      throw new Error('outer fails after inner finished')
    })

    await expect(outer).rejects.toThrow('outer fails after inner finished')
    expect(countParents(db)).toBe(0)
  })
})
