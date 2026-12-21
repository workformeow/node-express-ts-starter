import { logger } from '@/core/logger'
import type { EventContext, EventHandler, EventMap, EventName, Unsubscribe } from './event-bus.type'

/**
 * A typed in-process bus. The publishing module creates one and exports it;
 * subscribers import it from the publisher's public API (ARCHITECTURE §6).
 */
export const createEventBus = <Events extends EventMap>() => {
  const handlers = new Map<EventName<Events>, EventHandler<never>[]>()
  const subscribersOf = (name: EventName<Events>) => handlers.get(name) ?? []

  // ('project.deleted', fn) → fn runs on each publish; the returned function stops it
  const subscribe = <Name extends EventName<Events>>(
    name: Name,
    handler: EventHandler<Events[Name]>
  ): Unsubscribe => {
    handlers.set(name, [...subscribersOf(name), handler])

    const unsubscribe = () => {
      const others = subscribersOf(name).filter((h) => h !== handler)
      handlers.set(name, others)
    }
    return unsubscribe
  }

  // Awaits each subscriber in order on the caller's transaction; the first to throw stops the rest
  const publish = async <Name extends EventName<Events>>(
    name: Name,
    payload: Events[Name],
    context: EventContext
  ) => {
    const subscribers = subscribersOf(name) as EventHandler<Events[Name]>[]
    logger.debug('Event published', { event: name, subscribers: subscribers.length })

    for (const handler of subscribers) await handler(payload, context)
  }

  return { subscribe, publish }
}

export type EventBus<Events extends EventMap> = ReturnType<typeof createEventBus<Events>>
