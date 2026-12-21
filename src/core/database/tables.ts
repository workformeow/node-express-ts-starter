import type { DatabaseSync } from 'node:sqlite'

/** (db, A, B) → runs A then B; pass a referenced table before the one that references it. */
export const createTables = (db: DatabaseSync, ...tables: string[]) => {
  for (const ddl of tables) db.exec(ddl)
}
