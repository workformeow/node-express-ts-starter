import { DatabaseSync } from 'node:sqlite'

/** The connection every repository and module factory takes; swap it with the DB tool (AGENTS §8). */
export type Database = DatabaseSync

/** (':memory:') → a connection with foreign keys enforced (SQLite leaves them off by default). */
export const openDatabase = (path: string): Database => {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON')
  return db
}
