import { useTestSchema } from '@/core/testing'
import { createAppTables } from '@/tables'

// Every createTestDb() gets the app's tables; with migrations, globalSetup replaces this file
useTestSchema(createAppTables)
