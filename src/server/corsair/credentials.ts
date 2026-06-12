import { setupCorsair } from "corsair";
import { and, eq, inArray } from "drizzle-orm";

import { env } from "~/env";
import { db } from "~/server/db";
import {
  account,
  corsairAccounts,
  corsairEntities,
  corsairEvents,
  corsairPermissions,
} from "~/server/db/schema";
import {
  getGoogleAccessToken,
  getIntegrationStatus,
  type IntegrationStatus,
} from "~/server/integrations";
import { getCorsair } from "./index";

const PLUGINS = ["gmail", "googlecalendar"] as const;

/** Tenants whose corsair_* rows have been provisioned in this process. */
const provisionedTenants = new Set<string>();

/**
 * Bridges better-auth's Google OAuth tokens into Corsair's per-tenant
 * credential store so Corsair tool calls run as this user. Returns the
 * integration status so callers know which plugins are usable.
 *
 * Tokens are re-synced on every call: getGoogleAccessToken refreshes the
 * access token through better-auth when it has expired.
 */
export async function syncCorsairCredentials(
  userId: string
): Promise<IntegrationStatus> {
  const status = await getIntegrationStatus(userId);
  if (!status.gmail && !status.calendar) return status;

  const corsair = getCorsair();

  if (!provisionedTenants.has(userId)) {
    await setupCorsair(corsair, { tenantId: userId, caller: "script" });
    for (const plugin of PLUGINS) {
      await corsair.keys[plugin].set_client_id(
        env.BETTER_AUTH_GOOGLE_CLIENT_ID ?? null
      );
      await corsair.keys[plugin].set_client_secret(
        env.BETTER_AUTH_GOOGLE_CLIENT_SECRET ?? null
      );
    }
    provisionedTenants.add(userId);
  }

  const accessToken = await getGoogleAccessToken(userId);
  const [googleAccount] = await db
    .select({
      refreshToken: account.refreshToken,
      accessTokenExpiresAt: account.accessTokenExpiresAt,
      scope: account.scope,
    })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "google")));

  const tenant = corsair.withTenant(userId);
  const enabledPlugins = PLUGINS.filter((plugin) =>
    plugin === "gmail" ? status.gmail : status.calendar
  );
  for (const plugin of enabledPlugins) {
    const keys = tenant[plugin].keys;
    await keys.set_access_token(accessToken ?? null);
    await keys.set_refresh_token(googleAccount?.refreshToken ?? null);
    await keys.set_expires_at(
      googleAccount?.accessTokenExpiresAt?.toISOString() ?? null
    );
    await keys.set_scope(googleAccount?.scope ?? null);
  }

  return status;
}

/**
 * Clears the copies of the user's Google tokens held in Corsair's encrypted
 * credential store. Called when the user disconnects Google — revocation at
 * Google plus token deletion in better-auth isn't enough, because Corsair
 * keeps its own encrypted copy.
 */
export async function clearCorsairCredentials(userId: string): Promise<void> {
  if (!env.CORSAIR_KEK) return;
  try {
    const tenant = getCorsair().withTenant(userId);
    for (const plugin of PLUGINS) {
      const keys = tenant[plugin].keys;
      await keys.set_access_token(null);
      await keys.set_refresh_token(null);
      await keys.set_expires_at(null);
      await keys.set_scope(null);
    }
  } catch {
    // The tenant may never have been provisioned; nothing to clear.
  }
  provisionedTenants.delete(userId);
}

/**
 * Permanently removes every Corsair row belonging to the tenant. The
 * corsair_* tables have no FK to `user`, so account deletion must purge
 * them explicitly (children first — entities/events reference accounts).
 */
export async function deleteCorsairTenant(userId: string): Promise<void> {
  const accounts = await db
    .select({ id: corsairAccounts.id })
    .from(corsairAccounts)
    .where(eq(corsairAccounts.tenantId, userId));
  const accountIds = accounts.map((row) => row.id);

  if (accountIds.length > 0) {
    await db
      .delete(corsairEntities)
      .where(inArray(corsairEntities.accountId, accountIds));
    await db
      .delete(corsairEvents)
      .where(inArray(corsairEvents.accountId, accountIds));
    await db
      .delete(corsairAccounts)
      .where(inArray(corsairAccounts.id, accountIds));
  }
  await db
    .delete(corsairPermissions)
    .where(eq(corsairPermissions.tenantId, userId));
  provisionedTenants.delete(userId);
}
