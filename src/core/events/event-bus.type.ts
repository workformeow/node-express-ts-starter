import type { Transaction } from '@/core/database/transaction'

/** Event name → payload, e.g. `{ 'project.deleted': { projectId: string } }`. Declare it as a `type`. */
export type EventMap = Record<string, object>

/** `EventName<ProjectEvents>` → `'project.deleted'` */
export type EventName<Events extends EventMap> = keyof Events & string

/** Travels with every publish: subscribers write on the publisher's transaction. */
export type EventContext = { tx: Transaction }

/** Returned by `subscribe`: call it to stop receiving the event. */
export type Unsubscribe = () => void

export type EventHandler<Payload> = (
  payload: Payload,
  context: EventContext
) => Promise<void> | void
