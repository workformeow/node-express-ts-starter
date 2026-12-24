import { createTables } from '@/core/database'
import type { Database } from '@/core/database'
import { PROJECT_TABLE } from '@/modules/project'
import { TODO_TABLE } from '@/modules/todo'

/** Every module's tables on a DB (the app's or a test's); a referenced table before the one referencing it. */
export const createAppTables = (db: Database) => createTables(db, PROJECT_TABLE, TODO_TABLE)
