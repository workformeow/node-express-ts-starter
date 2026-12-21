import { logger } from '@/core/logger'
import type { EventContext, EventHandler, EventMap, EventName } from './event-bus.type'

/**
 * A typed in-process bus. The publishing module creates one and exports it;
 * subscribers import it from the publisher's public API (ARCHITECTURE §6).
 */
export const createEventBus = <Events extends EventMap>() => {
  const handlers = new Map<EventName<Events>, EventHandler<never>[]>()

  // ('project.deleted', fn) → fn runs on each publish; the returned function stops it
  const subscribe = <Name extends EventName<Events>>(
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

  // Awaits each subscriber in order on the caller's transaction; the first to throw stops the rest
  const publish = async <Name extends EventName<Events>>(
    name: Name,
    payload: Events[Name],
    context: EventContext
  ) => {
    const subscribers = (handlers.get(name) ?? []) as EventHandler<Events[Name]>[]
    logger.debug('Event published', { event: name, subscribers: subscribers.length })

    for (const handler of subscribers) await handler(payload, context)
  }

  return { subscribe, publish }
}

export type EventBus<Events extends EventMap> = ReturnType<typeof createEventBus<Events>>
