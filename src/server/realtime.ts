import { EventEmitter } from "events";

/**
 * The shape pushed to the browser over SSE. Mirrors the `notification` table
 * row minus server-only fields.
 */
export type RealtimeNotification = {
  id: string;
  plugin: string;
  type: string;
  title: string;
  body: string | null;
  createdAt: string;
};

/**
 * In-process pub/sub bridging Corsair webhook hooks to open SSE streams.
 * Cached on globalThis (like the db connection) so HMR keeps one instance.
 * Note this only fans out within one server process; notifications are also
 * persisted, so missed events still show up via the tRPC list.
 */
const globalForBus = globalThis as unknown as {
  notificationBus: EventEmitter | undefined;
};

const notificationBus = globalForBus.notificationBus ?? new EventEmitter();
// One listener per open chat tab; no meaningful upper bound.
notificationBus.setMaxListeners(0);
if (process.env.NODE_ENV !== "production")
  globalForBus.notificationBus = notificationBus;

export function publishNotification(
  userId: string,
  notification: RealtimeNotification
) {
  notificationBus.emit(`user:${userId}`, notification);
}

export function subscribeNotifications(
  userId: string,
  listener: (notification: RealtimeNotification) => void
) {
  notificationBus.on(`user:${userId}`, listener);
  return () => notificationBus.off(`user:${userId}`, listener);
}
