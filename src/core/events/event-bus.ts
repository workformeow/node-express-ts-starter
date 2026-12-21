import { logger } from '@/core/logger'

/** Event name → payload, e.g. `{ 'project.deleted': { projectId: string } }`. Declare it as a `type`. */
export type EventMap = Record<string, object>

export type EventHandler<Payload> = (payload: Payload) => Promise<void> | void

/**
 * A typed in-process bus. The publishing module creates one and exports it;
 * subscribers import it from the publisher's public API (ARCHITECTURE §6).
 */
export const createEventBus = <Events extends EventMap>() => {
  const handlers = new Map<keyof Events, EventHandler<never>[]>()

  // ('project.deleted', fn) → fn runs on each publish; the returned function stops it
  const subscribe = <Name extends keyof Events>(
    name: Name,
    handler: EventHandler<Events[Name]>
  ): (() => void) => {
    handlers.set(name, [...(handlers.get(name) ?? []), handler])

    return () =>
      handlers.set(
        name,
        (handlers.get(name) ?? []).filter((h) => h !== handler)
      )
  }

  // Awaits each subscriber in order; the first to throw stops the rest and rejects
  const publish = async <Name extends keyof Events>(name: Name, payload: Events[Name]) => {
    const subscribers = (handlers.get(name) ?? []) as EventHandler<Events[Name]>[]
    logger.debug('Event published', { event: name, subscribers: subscribers.length })

    for (const handler of subscribers) await handler(payload)
  }

  return { subscribe, publish }
}

export type EventBus<Events extends EventMap> = ReturnType<typeof createEventBus<Events>>
