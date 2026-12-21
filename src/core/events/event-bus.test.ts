import { describe, expect, it, vi } from 'vitest'
import { createTestDb } from '@/core/testing'
import { createEventBus } from './event-bus'
import type { EventContext } from './event-bus.type'

type TestEvents = {
  'thing.created': { id: string }
  'thing.deleted': { id: string }
}

const makeContext = (): EventContext => ({ tx: createTestDb() })

describe('createEventBus', () => {
  it('delivers the payload to every subscriber, in subscription order', async () => {
    const bus = createEventBus<TestEvents>()
    const calls: string[] = []
    bus.subscribe('thing.created', ({ id }) => void calls.push(`first ${id}`))
    bus.subscribe('thing.created', ({ id }) => void calls.push(`second ${id}`))

    await bus.publish('thing.created', { id: 'a' }, makeContext())

    expect(calls).toEqual(['first a', 'second a'])
  })

  it("hands every subscriber the publisher's transaction", async () => {
    const bus = createEventBus<TestEvents>()
    const context = makeContext()
    const seen: EventContext[] = []
    bus.subscribe('thing.created', (_payload, ctx) => void seen.push(ctx))

    await bus.publish('thing.created', { id: 'a' }, context)

    expect(seen).toEqual([context])
    expect(seen[0].tx).toBe(context.tx)
  })

  it('resolves only after async subscribers finish', async () => {
    const bus = createEventBus<TestEvents>()
    let finished = false
    bus.subscribe('thing.created', async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      finished = true
    })

    await bus.publish('thing.created', { id: 'a' }, makeContext())

    expect(finished).toBe(true)
  })

  it('resolves when the event has no subscribers', async () => {
    const bus = createEventBus<TestEvents>()

    await expect(bus.publish('thing.created', { id: 'a' }, makeContext())).resolves.toBeUndefined()
  })

  it('rejects with the error of a failing subscriber and skips the ones after it', async () => {
    const bus = createEventBus<TestEvents>()
    const later = vi.fn<() => void>()
    bus.subscribe('thing.created', () => {
      throw new Error('boom')
    })
    bus.subscribe('thing.created', later)

    await expect(bus.publish('thing.created', { id: 'a' }, makeContext())).rejects.toThrow('boom')
    expect(later).not.toHaveBeenCalled()
  })

  it('delivers only to subscribers of the published name', async () => {
    const bus = createEventBus<TestEvents>()
    const onDeleted = vi.fn<() => void>()
    bus.subscribe('thing.deleted', onDeleted)

    await bus.publish('thing.created', { id: 'a' }, makeContext())

    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('stops delivering after unsubscribe', async () => {
    const bus = createEventBus<TestEvents>()
    const handler = vi.fn<() => void>()
    const unsubscribe = bus.subscribe('thing.created', handler)

    unsubscribe()
    await bus.publish('thing.created', { id: 'a' }, makeContext())

    expect(handler).not.toHaveBeenCalled()
  })

  it('refuses unknown names, wrong payloads and a missing context at compile time', async () => {
    const bus = createEventBus<TestEvents>()
    const context = makeContext()

    // @ts-expect-error: not an event of TestEvents
    bus.subscribe('thing.renamed', () => undefined)
    // @ts-expect-error: payload needs `id: string`
    await bus.publish('thing.created', { id: 1 }, context)
    // @ts-expect-error: publish needs the transaction context
    await bus.publish('thing.created', { id: 'a' })

    expect(true).toBe(true) // the assertions are the @ts-expect-error lines (npm run typecheck)
  })

  it('keeps buses apart: a subscriber on one never hears another', async () => {
    const busA = createEventBus<TestEvents>()
    const busB = createEventBus<TestEvents>()
    const onB = vi.fn<() => void>()
    busB.subscribe('thing.created', onB)

    await busA.publish('thing.created', { id: 'a' }, makeContext())

    expect(onB).not.toHaveBeenCalled()
  })
})
