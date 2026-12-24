import { AsyncLocalStorage } from 'node:async_hooks'
import type { Database } from './open'

/** What a service gets injected: `transaction(async () => …)` on the app DB. */
export type TransactionRunner = <T>(work: () => Promise<T>) => Promise<T>

// The transaction this async call chain runs in: { db, tx } for the db it was opened on
const openTransaction = new AsyncLocalStorage<{ db: Database; tx: Database }>()

/**
 * db → the handle to query on: the open transaction's when this call runs inside
 * `withTransaction(db, …)`, else db. Repositories call it on every query.
 */
export const connectionFor = (db: Database): Database => {
  const open = openTransaction.getStore()
  return open?.db === db ? open.tx : db
}

/**
 * (db, work) → BEGIN, work(), COMMIT; ROLLBACK and rethrow if work throws.
 * Inside an open transaction on the same db it joins it, so the outer one decides.
 * On SQLite the handle is db itself; on Postgres it would be a client from the pool.
 */
export const withTransaction = async <T>(db: Database, work: () => Promise<T>): Promise<T> => {
  if (openTransaction.getStore()?.db === db) return work()

  db.exec('BEGIN')
  try {
    const result = await openTransaction.run({ db, tx: db }, work)
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK') // SQLite may have rolled back already: keep the real error
    throw error
  }
}
