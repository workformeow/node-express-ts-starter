import type { DatabaseSync } from 'node:sqlite'

/** The handle repositories run on inside a transaction (`createTodoRepository(tx)`). */
export type Transaction = DatabaseSync

/** What a service gets injected: `transaction(async (tx) => …)` on the app DB. */
export type TransactionRunner = <T>(work: (tx: Transaction) => Promise<T>) => Promise<T>

/**
 * (db, work) → BEGIN, work(db), COMMIT; ROLLBACK and rethrow if work throws.
 * Inside an open transaction it joins it, so the outer one commits or rolls back.
 */
export const withTransaction = async <T>(
  db: DatabaseSync,
  work: (tx: Transaction) => Promise<T>
): Promise<T> => {
  if (db.isTransaction) return work(db)

  db.exec('BEGIN')
  try {
    const result = await work(db)
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
