import { DatabaseSync } from 'node:sqlite'

/** (':memory:') → a connection with foreign keys enforced (SQLite leaves them off by default). */
export const openDatabase = (path: string): DatabaseSync => {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON')
  return db
}
