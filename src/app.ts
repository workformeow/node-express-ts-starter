import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { corsOptions, helmetOptions, rateLimitOptions } from '@/core/config'
import { db } from '@/core/database'
import { errorHandler, notFoundHandler, requestLogger } from '@/core/http'
import { mainRoutes } from '@/routes'
import { createAppTables } from '@/tables'
import type { Express } from 'express'

export const createApp = (): Express => {
  createAppTables(db)
  const app = express()

  app.use(cors(corsOptions))
  app.use(helmet(helmetOptions))
  app.use(rateLimit(rateLimitOptions))
  app.use(requestLogger)
  app.use(express.json())

  app.use(mainRoutes)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
