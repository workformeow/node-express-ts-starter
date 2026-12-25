import { logger } from '@/core/logger'
import { onShutdown } from '@/core/server'
import { openDatabase } from './open'
import { createTables } from './tables'

const DB_PATH = ':memory:'
export const db = openDatabase(DB_PATH)
createTables(db)

logger.info(`SQLite connected (${DB_PATH})`)

onShutdown(async () => {
  db.close()
  logger.info('SQLite connection closed')
})
