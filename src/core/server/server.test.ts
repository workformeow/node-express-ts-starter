import express from 'express'
import { EventEmitter, once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { onShutdown, startServer } from './server'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('startServer', () => {
  it('lets an open request finish before running cleanups on SIGTERM', async () => {
    const steps: string[] = []
    const slowRoute = new EventEmitter()
    const received = once(slowRoute, 'received')
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
    const on = vi.spyOn(process, 'on').mockReturnValue(process) // no real signal handlers
    const app = express()
    const listen = vi.spyOn(app, 'listen')
    app.get('/slow', async (_req, res) => {
      slowRoute.emit('received')
      await once(slowRoute, 'release')
      steps.push('request')
      res.end()
    })
    onShutdown(async () => {
      steps.push('cleanup')
    })
    startServer(app, 0)
    const server = listen.mock.results[0].value as Server
    await once(server, 'listening')
    const { port } = server.address() as AddressInfo
    const slow = fetch(`http://localhost:${port}/slow`, { headers: { connection: 'close' } })
    await received

    const sigterm = on.mock.calls.find(([name]) => name === 'SIGTERM')?.[1] as () => void
    sigterm()
    slowRoute.emit('release')
    await slow

    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0))
    expect(steps).toEqual(['request', 'cleanup'])
  })
})
