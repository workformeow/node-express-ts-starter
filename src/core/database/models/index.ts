import { TODO_TABLE } from './todo'
import type { DatabaseSync } from 'node:sqlite'

const TABLES = [TODO_TABLE]

export const createTables = (db: DatabaseSync) => {
  for (const ddl of TABLES) db.exec(ddl)
}

export type * from './todo'
