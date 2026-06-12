import { randomUUID } from "crypto";

import { db } from "~/server/db";
import { notification } from "~/server/db/schema";
import { createLogger } from "~/server/logger";
import { classifyInBackground } from "~/server/mail/classify";
import { publishNotification } from "~/server/realtime";

const log = createLogger("notify");

/**
 * Structural views of the Corsair webhook event payloads. Mirrored here
 * (like the tool input schemas in tools.ts) instead of importing the plugin
 * generics, so changes in Corsair's zod typings can't ripple into our code.
 */
type GmailMessage = {
  id?: string;
  threadId?: string;
  snippet?: string;
  payload?: { headers?: Array<{ name?: string; value?: string }> };
};

type CalendarEvent = {
  summary?: string;
  start?: { dateTime?: string; date?: string };
  organizer?: { email?: string; displayName?: string };
};

function header(message: GmailMessage, name: string) {
  return message.payload?.headers?.find(
    (h) => h.name?.toLowerCase() === name.toLowerCase()
  )?.value;
}

/**
 * Persists a notification for the user and pushes it to any open SSE
 * streams. Returns silently on failure — a webhook hook must never take the
 * webhook response down with it.
 */
async function record(
  tenantId: string,
  plugin: string,
  type: string,
  title: string,
  body: string | null,
  data: unknown
) {
  try {
    const row = {
      id: randomUUID(),
      userId: tenantId,
      plugin,
      type,
      title,
      body,
      data,
      createdAt: new Date(),
    };
    await db.insert(notification).values(row);
    publishNotification(tenantId, {
      id: row.id,
      plugin,
      type,
      title,
      body,
      createdAt: row.createdAt.toISOString(),
    });
  } catch (error) {
    log.error("failed to record notification", error, { tenantId, type });
  }
}

export async function recordGmailEvent(
  tenantId: string | undefined,
  event: { type?: string; message?: GmailMessage } | undefined
) {
  // Label changes fire on every read/archive — far too noisy for a feed.
  if (!tenantId || event?.type !== "messageReceived" || !event.message) return;
  const from = header(event.message, "From");
  const subject = header(event.message, "Subject");

  // Triage the new message now so the priority badge is already stored by
  // the time the inbox refetches off this notification.
  if (event.message.id) {
    classifyInBackground(tenantId, {
      id: event.message.id,
      threadId: event.message.threadId,
      from: from ?? "",
      subject: subject ?? "",
      snippet: event.message.snippet ?? "",
    });
  }

  await record(
    tenantId,
    "gmail",
    event.type,
    from ? `New email from ${from}` : "New email",
    subject ?? event.message.snippet ?? null,
    event
  );
}

export async function recordCalendarEvent(
  tenantId: string | undefined,
  event:
    | { type?: string; event?: CalendarEvent; eventId?: string }
    | undefined
) {
  if (!tenantId || !event?.type) return;
  const titles: Record<string, string> = {
    eventCreated: "New calendar invite",
    eventUpdated: "Calendar event updated",
    eventDeleted: "Calendar event removed",
  };
  const title = titles[event.type];
  if (!title) return;

  const summary = event.event?.summary;
  const when = event.event?.start?.dateTime ?? event.event?.start?.date;
  const body =
    [summary, when ? new Date(when).toLocaleString() : null]
      .filter(Boolean)
      .join(" — ") || null;
  await record(tenantId, "googlecalendar", event.type, title, body, event);
}
