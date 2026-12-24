import type { Database } from './open'

/** (db, A, B) → runs A then B; pass a referenced table before the one that references it. */
export const createTables = (db: Database, ...tables: string[]) => {
  for (const ddl of tables) db.exec(ddl)
}
