import { eq } from "drizzle-orm";
import { processWebhook } from "corsair";

import { env } from "~/env";
import { getCorsair } from "~/server/corsair";
import { syncCorsairCredentials } from "~/server/corsair/credentials";
import { db } from "~/server/db";
import { user } from "~/server/db/schema";

export const maxDuration = 60;

/**
 * Receives Google push notifications and routes them through Corsair:
 * - Calendar channel pushes arrive with the tenantId in the query string
 *   (we set the channel address when registering the watch).
 * - Gmail Pub/Sub pushes share one subscription for all users, so the tenant
 *   is resolved from the emailAddress inside the Pub/Sub payload.
 *
 * Responses are always 2xx once the request is recognized — Google retries
 * (and eventually disables) endpoints that keep failing.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);

  if (env.WEBHOOK_VERIFICATION_TOKEN) {
    const token =
      url.searchParams.get("token") ?? req.headers.get("x-goog-channel-token");
    if (token !== env.WEBHOOK_VERIFICATION_TOKEN) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw) body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    // Calendar pushes have an empty body; Corsair rebuilds it from headers.
  }

  const tenantId =
    url.searchParams.get("tenantId") ?? (await resolveGmailTenant(body));
  if (!tenantId) {
    // Unroutable notification (e.g. push for a deleted user): ack so Google
    // doesn't retry forever.
    return Response.json({ success: true, skipped: "unknown tenant" });
  }

  // Refresh this tenant's Google tokens in Corsair's store; the webhook
  // handlers call the Gmail/Calendar APIs to fetch what changed.
  await syncCorsairCredentials(tenantId);

  const result = await processWebhook(
    getCorsair(),
    Object.fromEntries(req.headers.entries()),
    body,
    { tenantId }
  );

  return Response.json({
    plugin: result.plugin,
    action: result.action,
    ...(result.response ?? { success: true }),
  });
}

/**
 * Gmail Pub/Sub payloads carry `{ emailAddress, historyId }` base64-encoded
 * in message.data; the emailAddress maps back to our user.
 */
async function resolveGmailTenant(body: Record<string, unknown>) {
  const message = body.message as { data?: string } | undefined;
  if (!message?.data) return null;
  try {
    const decoded = JSON.parse(
      Buffer.from(message.data, "base64").toString("utf-8")
    ) as { emailAddress?: string };
    if (!decoded.emailAddress) return null;
    const [row] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, decoded.emailAddress));
    return row?.id ?? null;
  } catch {
    return null;
  }
}
