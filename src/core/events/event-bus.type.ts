/** Event name → payload, e.g. `{ 'project.deleted': { projectId: string } }`. Declare it as a `type`. */
export type EventMap = Record<string, object>

/** `EventName<ProjectEvents>` → `'project.deleted'` */
export type EventName<Events extends EventMap> = keyof Events & string

/** Returned by `subscribe`: call it to stop receiving the event. */
export type Unsubscribe = () => void

/** Runs inside the publisher's transaction, if it opened one: its repositories join it. */
export type EventHandler<Payload> = (payload: Payload) => Promise<void> | void
