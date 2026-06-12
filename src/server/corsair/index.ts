import { gmail } from "@corsair-dev/gmail";
import { googlecalendar } from "@corsair-dev/googlecalendar";
import { createCorsair } from "corsair";

import { env } from "~/env";
import { conn } from "~/server/db";
import { recordCalendarEvent, recordGmailEvent } from "./notify";

function buildCorsair() {
  return createCorsair({
    plugins: [
      gmail({
        // Runs after Corsair processes a Gmail push notification (Pub/Sub →
        // /api/webhooks/corsair): fan the event out to the user's realtime
        // notification feed.
        webhookHooks: {
          messageChanged: {
            after: async (ctx, response) => {
              if (!response.success) return;
              await recordGmailEvent(ctx.tenantId, response.data);
            },
          },
        },
      }),
      googlecalendar({
        webhookHooks: {
          onEventChanged: {
            after: async (ctx, response) => {
              if (!response.success) return;
              await recordCalendarEvent(ctx.tenantId, response.data);
            },
          },
        },
      }),
    ],
    database: conn,
    kek: env.CORSAIR_KEK!,
    multiTenancy: true,
  });
}

export type CorsairInstance = ReturnType<typeof buildCorsair>;

/**
 * Cache the Corsair instance in development, mirroring the db connection
 * pattern, so HMR doesn't create a new instance on every update.
 */
const globalForCorsair = globalThis as unknown as {
  corsair: CorsairInstance | undefined;
};

export function getCorsair(): CorsairInstance {
  if (!env.CORSAIR_KEK) {
    throw new Error(
      "CORSAIR_KEK is not set. Generate one with `openssl rand -base64 32` and add it to .env."
    );
  }
  const instance = globalForCorsair.corsair ?? buildCorsair();
  if (env.NODE_ENV !== "production") globalForCorsair.corsair = instance;
  return instance;
}
