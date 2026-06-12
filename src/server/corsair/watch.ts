import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";

import { env } from "~/env";
import { db } from "~/server/db";
import { webhookChannel } from "~/server/db/schema";
import { createLogger } from "~/server/logger";
import {
  getGoogleAccessToken,
  type IntegrationStatus,
} from "~/server/integrations";

/**
 * Google push subscriptions expire (Gmail watch after 7 days, Calendar
 * channels after ~1 week), so they are re-registered lazily whenever the
 * user shows up and the stored subscription is missing or within a day of
 * expiring.
 */
const RENEWAL_MARGIN_MS = 24 * 60 * 60 * 1000;

const log = createLogger("watch");

/** Per-process throttle so hot paths don't hit the DB on every request. */
const lastChecked = new Map<string, number>();
const CHECK_INTERVAL_MS = 15 * 60 * 1000;

/**
 * Fire-and-forget entry point: never throws, never blocks the caller.
 * Realtime is an enhancement — chat must keep working if watch setup fails.
 */
export function ensureWatchesInBackground(
  userId: string,
  status: IntegrationStatus
) {
  if (!env.WEBHOOK_PUBLIC_URL) return;
  const last = lastChecked.get(userId) ?? 0;
  if (Date.now() - last < CHECK_INTERVAL_MS) return;
  lastChecked.set(userId, Date.now());

  void ensureWatches(userId, status).catch((error) => {
    // Allow a retry sooner than the normal interval after a failure.
    lastChecked.delete(userId);
    log.warn("Google watch setup failed", { userId, error: String(error) });
  });
}

async function ensureWatches(userId: string, status: IntegrationStatus) {
  const accessToken = await getGoogleAccessToken(userId);
  if (!accessToken) return;

  const rows = await db
    .select()
    .from(webhookChannel)
    .where(eq(webhookChannel.userId, userId));
  const byPlugin = new Map(rows.map((row) => [row.plugin, row]));
  const needsRenewal = (plugin: string) => {
    const row = byPlugin.get(plugin);
    return (
      !row || row.expiration.getTime() - Date.now() < RENEWAL_MARGIN_MS
    );
  };

  if (status.calendar && needsRenewal("googlecalendar")) {
    await watchCalendar(userId, accessToken, byPlugin.get("googlecalendar"));
  }
  if (status.gmail && env.GMAIL_PUBSUB_TOPIC && needsRenewal("gmail")) {
    await watchGmail(userId, accessToken);
  }
}

function webhookAddress(userId: string) {
  const base = env.WEBHOOK_PUBLIC_URL!.replace(/\/$/, "");
  return `${base}/api/webhooks/corsair?tenantId=${encodeURIComponent(userId)}`;
}

async function googleJson(
  url: string,
  accessToken: string,
  body: Record<string, unknown>
) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${url} -> ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

async function saveChannel(
  userId: string,
  plugin: string,
  values: {
    channelId: string | null;
    resourceId: string | null;
    expiration: Date;
  }
) {
  await db
    .insert(webhookChannel)
    .values({ id: `${userId}:${plugin}`, userId, plugin, ...values })
    .onConflictDoUpdate({
      target: webhookChannel.id,
      set: { ...values, updatedAt: new Date() },
    });
}

/**
 * Registers a Calendar events.watch channel pointing at our webhook route.
 * The previous channel (if any) is stopped best-effort so Google doesn't
 * deliver duplicates until it expires.
 */
async function watchCalendar(
  userId: string,
  accessToken: string,
  previous?: { channelId: string | null; resourceId: string | null }
) {
  const channelId = randomUUID();
  const result = await googleJson(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events/watch",
    accessToken,
    {
      id: channelId,
      type: "web_hook",
      address: webhookAddress(userId),
      ...(env.WEBHOOK_VERIFICATION_TOKEN && {
        token: env.WEBHOOK_VERIFICATION_TOKEN,
      }),
    }
  );

  await saveChannel(userId, "googlecalendar", {
    channelId,
    resourceId: (result.resourceId as string) ?? null,
    // Google returns expiration as epoch milliseconds in a string.
    expiration: new Date(Number(result.expiration ?? 0) || Date.now()),
  });

  if (previous?.channelId && previous.resourceId) {
    await googleJson(
      "https://www.googleapis.com/calendar/v3/channels/stop",
      accessToken,
      { id: previous.channelId, resourceId: previous.resourceId }
    ).catch(() => undefined);
  }
}

/**
 * Registers Gmail users.watch on the INBOX. Deliveries go through the
 * GMAIL_PUBSUB_TOPIC Pub/Sub topic, whose push subscription must point at
 * /api/webhooks/corsair (configured once in Google Cloud — see .env.example).
 */
async function watchGmail(userId: string, accessToken: string) {
  const result = await googleJson(
    "https://gmail.googleapis.com/gmail/v1/users/me/watch",
    accessToken,
    {
      topicName: env.GMAIL_PUBSUB_TOPIC,
      labelIds: ["INBOX"],
      labelFilterBehavior: "INCLUDE",
    }
  );

  await saveChannel(userId, "gmail", {
    channelId: null,
    resourceId: null,
    expiration: new Date(Number(result.expiration ?? 0) || Date.now()),
  });
}
