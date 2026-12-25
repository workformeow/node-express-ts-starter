import { env } from '@/core/config'
import { logger } from '@/core/logger'
import type { Express } from 'express'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'

let serverInstance: Server | null = null
let isShuttingDown = false

export const startServer = (app: Express, port: number) => {
  serverInstance = app.listen(port, () => logger.info(`Server listening at ${env.BASE_URL}`))
  serverInstance.on('request', closeSocketOnShutdown)

  process.on('unhandledRejection', handleFatalError)
  process.on('uncaughtException', handleFatalError)

  // Wrap: Node passes the signal name ('SIGTERM') as the first argument, which would
  // otherwise land in `exitCode` and make process.exit() throw ERR_INVALID_ARG_TYPE.
  process.on('SIGTERM', () => void shutdown())
  process.on('SIGINT', () => void shutdown())
}

// Keep-alive would hold the socket, and the shutdown, for seconds after the last response
const closeSocketOnShutdown = (req: IncomingMessage, res: ServerResponse) => {
  res.on('finish', () => {
    if (isShuttingDown) req.socket.destroySoon()
  })
}

const handleFatalError = (error: unknown) => {
  logger.error(error)
  void shutdown(1)
}

type CleanupFn = () => Promise<void>
const cleanups: CleanupFn[] = []

/** Register a resource to close on shutdown (DB pool, queue…); runs after open requests finish. */
export const onShutdown = (fn: CleanupFn) => {
  cleanups.push(fn)
}

const shutdown = async (exitCode = 0) => {
  if (isShuttingDown) return
  isShuttingDown = true

  // Hard ceiling so a stuck connection can't block process exit past the orchestrator's grace period.
  const forceExit = setTimeout(() => {
    logger.error('Forced shutdown: server did not close in time')
    process.exit(exitCode)
  }, env.SHUTDOWN_TIMEOUT_MS)
  forceExit.unref()

  const closeServer = async () =>
    new Promise<void>((resolve) =>
      serverInstance ? serverInstance.close(() => resolve()) : resolve()
    )

  await closeServer() // open requests still need the DB, so cleanups wait for them
  const results = await Promise.allSettled(cleanups.map(async (fn) => fn()))
  for (const result of results) {
    if (result.status === 'rejected') logger.error(result.reason)
  }
  clearTimeout(forceExit)
  process.exit(exitCode)
}
