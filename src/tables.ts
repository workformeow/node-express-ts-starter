import { createTables, db } from '@/core/database'
import { PROJECT_TABLE } from '@/modules/project'
import { TODO_TABLE } from '@/modules/todo'

/** Every module's tables on the app DB; a referenced table before the one referencing it. */
export const createAppTables = () => createTables(db, PROJECT_TABLE, TODO_TABLE)
