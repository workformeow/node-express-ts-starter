import express from 'express'
import { EventEmitter, once } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

beforeEach(() => {
  vi.resetModules() // the server keeps its shutdown state in the module
})

afterEach(() => {
  vi.restoreAllMocks()
})

// () → a started server with one request waiting in /slow until release()
const startWithOpenRequest = async (headers: Record<string, string> = {}) => {
  const { onShutdown, startServer } = await import('./server')
  const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
  const on = vi.spyOn(process, 'on').mockReturnValue(process) // no real signal handlers
  const steps: string[] = []
  const slowRoute = new EventEmitter()
  const app = express()
  const listen = vi.spyOn(app, 'listen')
  app.get('/slow', async (_req, res) => {
    slowRoute.emit('received')
    await once(slowRoute, 'release')
    steps.push('request')
    res.send('done')
  })
  onShutdown(async () => {
    steps.push('cleanup')
  })

  startServer(app, 0)
  const server = listen.mock.results[0].value as Server
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  const received = once(slowRoute, 'received')
  const response = fetch(`http://localhost:${port}/slow`, { headers })
  await received

  const sigterm = on.mock.calls.find(([name]) => name === 'SIGTERM')?.[1] as () => void
  const release = () => slowRoute.emit('release')
  return { sigterm, release, response, exit, steps }
}

describe('startServer', () => {
  it('lets an open request finish before running cleanups on SIGTERM', async () => {
    const { sigterm, release, response, exit, steps } = await startWithOpenRequest({
      connection: 'close',
    })

    sigterm()
    release()
    await response

    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0))
    expect(steps).toEqual(['request', 'cleanup'])
  })

  it('exits right after the last response on a keep-alive connection', async () => {
    const { sigterm, release, response, exit } = await startWithOpenRequest()

    sigterm()
    release()
    const body = await (await response).text()

    expect(body).toBe('done')
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0)) // 1 s; keep-alive lasts 5 s
  })
})
